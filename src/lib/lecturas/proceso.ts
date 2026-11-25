import { Prisma } from "@prisma/client";
import { courseLabel } from "@/lib/courses";
import { parseDateOnly, todayInBogota } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { WEIGHTS } from "./config";
import {
  appUrl,
  assignedEmail,
  type ChapterInfo,
  chapterOpenEmail,
  listPublishedEmail,
  yourTurnEmail,
} from "./correos";
import { signLink } from "./enlaces";
import { enqueueEmail, notify } from "./notificaciones";
import { applyFactor, recoveredWeight } from "./pesos";
import { openUntilFrom, turnDeadlines } from "./plazos";
import { drawCandidates, NotEnoughStudentsError, type Rng } from "./sorteo";

// Máquina de estados de un capítulo en un curso (RF-LEC-03..08):
//   DRAFT ─publicar─► PUBLISHED ─acepta el del turno─► ASSIGNED
//                        │ rechazan o vencen los 3
//                        ▼
//                      OPEN (24 h) ─acepta cualquiera─► ASSIGNED
//                        │ vence
//                        ▼
//                      CLOSED
// Los vencimientos se aplican de forma perezosa (advance) en cada lectura o
// escritura del proceso y en el tick del relé: las reglas se cumplen aunque el
// tick se atrase; solo los avisos dependen de él.

type Tx = Prisma.TransactionClient;

export class ReadingError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const userSelect = {
  id: true,
  email: true,
  name: true,
  firstName: true,
  lastName: true,
} satisfies Prisma.UserSelect;

type UserRef = Prisma.UserGetPayload<{ select: typeof userSelect }>;

export function displayName(u: UserRef): string {
  const full = [u.firstName, u.lastName].filter(Boolean).join(" ");
  return full || u.name || u.email;
}

export const processInclude = {
  chapter: { include: { material: true } },
  course: {
    include: {
      subject: { select: { code: true } },
      period: { select: { name: true } },
    },
  },
  candidates: {
    orderBy: { position: "asc" },
    include: { student: { select: userSelect } },
  },
  assignment: { include: { student: { select: userSelect } } },
} satisfies Prisma.ChapterProcessInclude;

export type ProcessFull = Prisma.ChapterProcessGetPayload<{
  include: typeof processInclude;
}>;

type CandidateFull = ProcessFull["candidates"][number];

// Turno vigente: el primer candidato pendiente (los anteriores ya respondieron
// o vencieron).
export function activeCandidate<T extends { status: string }>(
  candidates: T[],
): T | undefined {
  return candidates.find((c) => c.status === "PENDING");
}

function chapterInfo(p: ProcessFull): ChapterInfo {
  return {
    courseLabel: courseLabel(p.course),
    chapterName: p.chapter.name,
    pages: `pp. ${p.chapter.startPage}–${p.chapter.endPage}`,
  };
}

async function loadProcess(tx: Tx, id: string): Promise<ProcessFull> {
  const p = await tx.chapterProcess.findUnique({
    where: { id },
    include: processInclude,
  });
  if (!p) throw new ReadingError(404, "Proceso de lectura no encontrado");
  return p;
}

// Bloquea la fila del proceso hasta el fin de la transacción: evita dos
// asignaciones o dos avances simultáneos.
async function lockProcess(tx: Tx, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "ChapterProcess" WHERE id = ${id} FOR UPDATE`;
}

async function activeStudents(tx: Tx, courseId: string): Promise<UserRef[]> {
  const enrollments = await tx.courseEnrollment.findMany({
    where: { courseId, active: true, user: { role: "student" } },
    select: { user: { select: userSelect } },
    orderBy: { enrolledAt: "asc" },
  });
  return enrollments.map((e) => e.user);
}

function assertWritable(course: { status: string }) {
  if (course.status !== "ACTIVE") {
    throw new ReadingError(409, "Curso finalizado: solo lectura");
  }
}

async function ensureParticipants(
  tx: Tx,
  courseId: string,
  userIds: string[],
): Promise<void> {
  await tx.readingParticipant.createMany({
    data: userIds.map((userId) => ({ courseId, userId })),
    skipDuplicates: true,
  });
}

// Aplica un factor de penalización al peso del estudiante en el curso.
async function penalize(
  tx: Tx,
  courseId: string,
  userId: string,
  factor: number,
  extra: Prisma.ReadingParticipantUpdateInput = {},
): Promise<void> {
  const current = await tx.readingParticipant.upsert({
    where: { courseId_userId: { courseId, userId } },
    create: { courseId, userId },
    update: {},
  });
  await tx.readingParticipant.update({
    where: { id: current.id },
    data: { weight: applyFactor(current.weight, factor), ...extra },
  });
}

async function notifyTurn(
  tx: Tx,
  p: ProcessFull,
  c: CandidateFull,
): Promise<void> {
  if (!c.turnExpiresAt) return;
  const info = chapterInfo(p);
  const name = displayName(c.student);
  await notify(tx, [c.studentId], {
    type: "READING_TURN",
    title: `Es tu turno: ${info.chapterName}`,
    body: `Tienes turno para aceptar o rechazar esta lectura (${info.courseLabel}).`,
  });
  const e = c.turnExpiresAt.getTime();
  const link = (a: "accept" | "reject") => {
    const token = signLink({ c: c.id, a, e });
    return token ? appUrl(`/lecturas/responder?t=${token}`) : null;
  };
  await enqueueEmail(tx, {
    to: c.student.email,
    ...yourTurnEmail(info, name, c.turnExpiresAt, {
      accept: link("accept"),
      reject: link("reject"),
    }),
  });
}

// Aplica los vencimientos pendientes del proceso. `prevActiveId` es el
// candidato que tenía el turno antes del cambio que provocó la llamada (para
// avisar al siguiente solo si el turno cambió).
async function advance(
  tx: Tx,
  id: string,
  now: Date,
  prevActiveId?: string,
): Promise<ProcessFull> {
  let p = await loadProcess(tx, id);

  if (p.status === "PUBLISHED") {
    const before = prevActiveId ?? activeCandidate(p.candidates)?.id;
    for (const c of p.candidates) {
      if (c.status === "PENDING" && c.turnExpiresAt && c.turnExpiresAt <= now) {
        await tx.chapterCandidate.update({
          where: { id: c.id },
          data: {
            status: "EXPIRED",
            respondedAt: c.turnExpiresAt,
            respondedVia: "system",
          },
        });
        await penalize(tx, p.courseId, c.studentId, WEIGHTS.REJECT, {
          rejectedCount: { increment: 1 },
        });
      }
    }
    p = await loadProcess(tx, id);

    const next = activeCandidate(p.candidates);
    if (!next) {
      // Los tres rechazaron o vencieron: abierto 24 h a todo el curso.
      const vacantAt = new Date(
        Math.max(...p.candidates.map((c) => (c.respondedAt ?? now).getTime())),
      );
      const openUntil = openUntilFrom(vacantAt);
      await tx.chapterProcess.update({
        where: { id },
        data: { status: "OPEN", openUntil },
      });
      p = await loadProcess(tx, id);
      if (openUntil > now) {
        const info = chapterInfo(p);
        const students = await activeStudents(tx, p.courseId);
        await notify(
          tx,
          students.map((s) => s.id),
          {
            type: "READING_OPEN",
            title: `Capítulo disponible: ${info.chapterName}`,
            body: `Cualquier estudiante del curso puede tomarlo; lo obtiene el primero que acepte (${info.courseLabel}).`,
          },
        );
        await enqueueEmail(tx, {
          to: "",
          bcc: students.map((s) => s.email),
          ...chapterOpenEmail(info, openUntil),
        });
      }
    } else if (next.id !== before) {
      await notifyTurn(tx, p, next);
    }
  }

  if (p.status === "OPEN" && p.openUntil && p.openUntil <= now) {
    await tx.chapterProcess.update({
      where: { id },
      data: { status: "CLOSED" },
    });
    p = await loadProcess(tx, id);
  }
  return p;
}

function withTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(fn, { timeout: 20_000 });
}

// Aplica vencimientos y devuelve el proceso actualizado (para las vistas).
export function refreshProcess(
  id: string,
  now = new Date(),
): Promise<ProcessFull> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    return advance(tx, id, now);
  });
}

// ─── Administrador ───────────────────────────────────────────────────────────

async function drawFor(tx: Tx, courseId: string, rng?: Rng) {
  const students = await activeStudents(tx, courseId);
  const history = await tx.chapterCandidate.findMany({
    where: { process: { courseId, status: { not: "DRAFT" } } },
    orderBy: [{ process: { publishedAt: "asc" } }, { position: "asc" }],
    select: { studentId: true, position: true },
  });
  const participants = await tx.readingParticipant.findMany({
    where: { courseId },
    select: { userId: true, weight: true },
  });
  try {
    return drawCandidates({
      students: students.map((s) => s.id),
      history,
      weights: new Map(participants.map((x) => [x.userId, x.weight])),
      rng,
    });
  } catch (error) {
    if (error instanceof NotEnoughStudentsError) {
      throw new ReadingError(409, error.message);
    }
    throw error;
  }
}

// Genera la lista de un capítulo como borrador (RF-LEC-07). Si el capítulo ya
// tuvo un proceso, solo se permite una ronda nueva cuando el anterior quedó
// cerrado o su asignado no cumplió.
export function generateDraft(
  courseId: string,
  chapterId: string,
  rng?: Rng,
): Promise<string> {
  return withTransaction(async (tx) => {
    const course = await tx.course.findUnique({
      where: { id: courseId },
      include: { reading: true },
    });
    if (!course) throw new ReadingError(404, "Curso no encontrado");
    assertWritable(course);
    if (!course.reading) {
      throw new ReadingError(400, "El curso no tiene un libro asignado");
    }
    const chapter = await tx.chapter.findUnique({ where: { id: chapterId } });
    if (!chapter || chapter.materialId !== course.reading.materialId) {
      throw new ReadingError(
        400,
        "El capítulo no pertenece al libro del curso",
      );
    }

    const last = await tx.chapterProcess.findFirst({
      where: { courseId, chapterId },
      orderBy: { roundNumber: "desc" },
      include: { assignment: true },
    });
    if (last) {
      const canRetry =
        last.status === "CLOSED" ||
        (last.status === "ASSIGNED" && last.assignment?.outcome === "FAILED");
      if (!canRetry) {
        const reason: Record<string, string> = {
          DRAFT: "Ya hay un borrador para este capítulo",
          PUBLISHED: "El capítulo tiene una lista publicada en curso",
          OPEN: "El capítulo está abierto al curso",
          ASSIGNED: "El capítulo ya está asignado",
        };
        throw new ReadingError(409, reason[last.status] ?? "No disponible");
      }
    }

    const list = await drawFor(tx, courseId, rng);
    const process = await tx.chapterProcess.create({
      data: {
        courseId,
        chapterId,
        roundNumber: (last?.roundNumber ?? 0) + 1,
        candidates: {
          create: list.map((studentId, i) => ({ studentId, position: i + 1 })),
        },
      },
    });
    return process.id;
  });
}

export function regenerateDraft(id: string, rng?: Rng): Promise<void> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    const p = await loadProcess(tx, id);
    assertWritable(p.course);
    if (p.status !== "DRAFT") {
      throw new ReadingError(409, "Solo se puede volver a sortear un borrador");
    }
    const list = await drawFor(tx, p.courseId, rng);
    await tx.chapterCandidate.deleteMany({ where: { processId: id } });
    await tx.chapterCandidate.createMany({
      data: list.map((studentId, i) => ({
        processId: id,
        studentId,
        position: i + 1,
      })),
    });
  });
}

export function discardDraft(id: string): Promise<void> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    const p = await loadProcess(tx, id);
    if (p.status !== "DRAFT") {
      throw new ReadingError(409, "Solo se puede descartar un borrador");
    }
    await tx.chapterProcess.delete({ where: { id } });
  });
}

// Publica la lista: fija los plazos (RNF-LEC-01) y avisa al curso y al primero.
export function publish(id: string, now = new Date()): Promise<void> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    const p = await loadProcess(tx, id);
    assertWritable(p.course);
    if (p.status !== "DRAFT") {
      throw new ReadingError(409, "Esta lista ya fue publicada");
    }

    const deadlines = turnDeadlines(now);
    if (deadlines[0] <= now) {
      throw new ReadingError(
        409,
        "El plazo del primer candidato ya pasó; publica mañana",
      );
    }
    const students = await activeStudents(tx, p.courseId);
    const activeIds = new Set(students.map((s) => s.id));
    if (p.candidates.some((c) => !activeIds.has(c.studentId))) {
      throw new ReadingError(
        409,
        "Un candidato ya no está matriculado; vuelve a sortear",
      );
    }

    await tx.chapterProcess.update({
      where: { id },
      data: { status: "PUBLISHED", publishedAt: now },
    });
    for (const c of p.candidates) {
      await tx.chapterCandidate.update({
        where: { id: c.id },
        data: { turnExpiresAt: deadlines[c.position - 1] },
      });
    }
    await ensureParticipants(tx, p.courseId, [...activeIds]);

    const published = await loadProcess(tx, id);
    const info = chapterInfo(published);
    await notify(tx, [...activeIds], {
      type: "READING_LIST",
      title: `Lista de candidatos: ${info.chapterName}`,
      body: `Candidatos: ${published.candidates.map((c) => displayName(c.student)).join(", ")} (${info.courseLabel}).`,
    });
    await enqueueEmail(tx, {
      to: "",
      bcc: students.map((s) => s.email),
      ...listPublishedEmail(
        info,
        published.candidates.map((c) => ({
          name: displayName(c.student),
          deadline: c.turnExpiresAt as Date,
        })),
      ),
    });
    const first = activeCandidate(published.candidates);
    if (first) await notifyTurn(tx, published, first);
  });
}

// Resultado de un capítulo asignado: cumplió o no cumplió (penaliza como un
// rechazo y permite abrir una ronda nueva).
export function markOutcome(
  id: string,
  outcome: "COMPLETED" | "FAILED",
  now = new Date(),
): Promise<void> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    const p = await loadProcess(tx, id);
    assertWritable(p.course);
    if (!p.assignment) {
      throw new ReadingError(409, "El capítulo no está asignado");
    }
    if (p.assignment.outcome !== "PENDING") {
      throw new ReadingError(409, "El resultado ya fue registrado");
    }
    await tx.chapterAssignment.update({
      where: { id: p.assignment.id },
      data: { outcome, outcomeAt: now },
    });
    if (outcome === "COMPLETED") {
      await tx.readingParticipant.upsert({
        where: {
          courseId_userId: {
            courseId: p.courseId,
            userId: p.assignment.studentId,
          },
        },
        create: {
          courseId: p.courseId,
          userId: p.assignment.studentId,
          completedCount: 1,
        },
        update: { completedCount: { increment: 1 } },
      });
    } else {
      await penalize(tx, p.courseId, p.assignment.studentId, WEIGHTS.FAILURE, {
        failedCount: { increment: 1 },
      });
    }
  });
}

// ─── Estudiante ──────────────────────────────────────────────────────────────

async function assign(
  tx: Tx,
  p: ProcessFull,
  userId: string,
  now: Date,
): Promise<void> {
  try {
    await tx.chapterAssignment.create({
      data: { processId: p.id, studentId: userId, acceptedAt: now },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ReadingError(409, "Otro estudiante ya tomó este capítulo");
    }
    throw error;
  }
  await tx.chapterProcess.update({
    where: { id: p.id },
    data: { status: "ASSIGNED" },
  });
  await penalize(tx, p.courseId, userId, WEIGHTS.PARTICIPATION, {
    lastParticipationAt: now,
  });

  const student = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: userSelect,
  });
  const info = chapterInfo(p);
  await notify(tx, [userId], {
    type: "READING_ASSIGNED",
    title: `Lectura asignada: ${info.chapterName}`,
    body: `Quedó asignada a ti (${info.courseLabel}).`,
  });
  await enqueueEmail(tx, {
    to: student.email,
    ...assignedEmail(info, displayName(student), p.chapter.material.url),
  });
}

// Respuesta de un candidato (RF-LEC-04, RF-LEC-05, RF-LEC-08). Aceptar exige el
// turno vigente; rechazar se permite a cualquier candidato pendiente.
export function respond(
  id: string,
  userId: string,
  accept: boolean,
  via: "session" | "link",
  now = new Date(),
): Promise<void> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    const p = await advance(tx, id, now);
    assertWritable(p.course);

    const candidate = p.candidates.find((c) => c.studentId === userId);
    if (!candidate) {
      throw new ReadingError(403, "No eres candidato de este capítulo");
    }
    if (candidate.status !== "PENDING" || p.status !== "PUBLISHED") {
      const reason: Record<string, string> = {
        ACCEPTED: "Ya aceptaste este capítulo",
        REJECTED: "Ya rechazaste este capítulo",
        EXPIRED: "Tu turno venció",
      };
      throw new ReadingError(
        409,
        reason[candidate.status] ?? "El capítulo ya no está en sorteo",
      );
    }

    const active = activeCandidate(p.candidates);
    if (accept) {
      if (active?.id !== candidate.id) {
        throw new ReadingError(409, "Aún no es tu turno");
      }
      await tx.chapterCandidate.update({
        where: { id: candidate.id },
        data: { status: "ACCEPTED", respondedAt: now, respondedVia: via },
      });
      await assign(tx, p, userId, now);
      return;
    }

    await tx.chapterCandidate.update({
      where: { id: candidate.id },
      data: { status: "REJECTED", respondedAt: now, respondedVia: via },
    });
    await penalize(tx, p.courseId, userId, WEIGHTS.REJECT, {
      rejectedCount: { increment: 1 },
    });
    // Si rechazó quien tenía el turno, el siguiente lo recibe de inmediato con
    // su plazo original.
    await advance(tx, id, now, active?.id);
  });
}

// Capítulo abierto: lo toma el primer estudiante activo que acepte (RF-LEC-06).
export function acceptOpen(
  id: string,
  userId: string,
  now = new Date(),
): Promise<void> {
  return withTransaction(async (tx) => {
    await lockProcess(tx, id);
    const p = await advance(tx, id, now);
    assertWritable(p.course);
    if (p.status !== "OPEN" || !p.openUntil || p.openUntil <= now) {
      throw new ReadingError(409, "El capítulo no está abierto");
    }
    const enrolled = await tx.courseEnrollment.findFirst({
      where: { courseId: p.courseId, userId, active: true },
    });
    if (!enrolled) {
      throw new ReadingError(403, "No estás matriculado en este curso");
    }
    await assign(tx, p, userId, now);
  });
}

// ─── Tick del relé ───────────────────────────────────────────────────────────

// Aplica los vencimientos de todos los procesos en curso.
export async function advanceAll(now = new Date()): Promise<number> {
  const pending = await prisma.chapterProcess.findMany({
    where: {
      status: { in: ["PUBLISHED", "OPEN"] },
      course: { status: "ACTIVE" },
    },
    select: { id: true },
  });
  for (const { id } of pending) {
    await refreshProcess(id, now);
  }
  return pending.length;
}

// Recuperación diaria de pesos (una vez por día de Bogotá por estudiante).
export async function recoverWeights(now = new Date()): Promise<number> {
  const today = parseDateOnly(todayInBogota(now)) as Date;
  const due = await prisma.readingParticipant.findMany({
    where: {
      course: { status: "ACTIVE" },
      OR: [{ lastRecoveryOn: null }, { lastRecoveryOn: { lt: today } }],
    },
  });
  for (const x of due) {
    await prisma.readingParticipant.update({
      where: { id: x.id },
      data: {
        weight: recoveredWeight(x.weight, x.lastParticipationAt, now),
        lastRecoveryOn: today,
      },
    });
  }
  return due.length;
}
