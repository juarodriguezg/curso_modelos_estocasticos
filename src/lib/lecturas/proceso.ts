import type { Prisma } from "@prisma/client";
import { parseDateOnly, todayInBogota } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { MAX_ACTIVE_PER_COURSE, WEIGHTS } from "./config";
import {
  announcementEmail,
  appUrl,
  assignedCourseEmail,
  confirmedEmail,
  lastNameFirst,
  openCourseEmail,
  selectedEmail,
  turnEmail,
  waitingEmail,
} from "./correos";
import { signLink } from "./enlaces";
import { courseRecipients, enqueueEmail, notify } from "./notificaciones";
import { applyFactor, recoveredWeight } from "./pesos";
import { earliest, endOfBogotaDay, formatDeadline, withPeriod } from "./plazos";
import { drawCandidates, NotEnoughStudentsError, type Rng } from "./sorteo";

// Máquina de estados de una lectura del cronograma (portada de Sorteo.gs,
// Verificacion.gs y Planificacion.gs):
//
//   SCHEDULED ─(fecha del sorteo, máx. 2 activos)─► ACTIVE: turno del ganador,
//     luego del 1.er y 2.º elegible, cada uno hasta su plazo
//   ACTIVE ─acepta el del turno─► ASSIGNED
//   ACTIVE ─vence o rechaza el 2.º elegible─► OPEN ─primero que acepte─► ASSIGNED
//   OPEN ─inicia el siguiente sorteo del curso (o termina el periodo)─► CLOSED
//
// Los vencimientos se aplican de forma perezosa (advance) en cada lectura o
// escritura y en el tick del relé: las reglas se cumplen aunque el tick se
// atrase; solo los correos dependen de él. Cada paso queda en ReadingEvent
// (antes la hoja "Log").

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

export const readingInclude = {
  course: {
    include: {
      reading: true,
      period: true,
      subject: { select: { code: true } },
    },
  },
  candidates: {
    orderBy: { position: "asc" },
    include: { student: { select: userSelect } },
  },
  assignedTo: { select: userSelect },
} satisfies Prisma.ReadingInclude;

export type ReadingFull = Prisma.ReadingGetPayload<{
  include: typeof readingInclude;
}>;

type CandidateFull = ReadingFull["candidates"][number];

// Plazo de la posición 1 (ganador), 2 o 3 (elegibles).
export function deadlineFor(
  r: {
    winnerDeadline: Date;
    eligible1Deadline: Date;
    eligible2Deadline: Date;
  },
  position: number,
): Date {
  return position === 1
    ? r.winnerDeadline
    : position === 2
      ? r.eligible1Deadline
      : r.eligible2Deadline;
}

// Turno vigente: el primer candidato pendiente.
export function currentCandidate<T extends { status: string }>(
  candidates: T[],
): T | undefined {
  return candidates.find((c) => c.status === "PENDING");
}

async function load(tx: Tx, id: string): Promise<ReadingFull> {
  const r = await tx.reading.findUnique({
    where: { id },
    include: readingInclude,
  });
  if (!r) throw new ReadingError(404, "Lectura no encontrada");
  return r;
}

// Bloquea la fila de la lectura hasta el fin de la transacción (reemplaza a
// LockService): evita dos asignaciones o dos avances simultáneos.
async function lock(tx: Tx, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Reading" WHERE id = ${id} FOR UPDATE`;
}

export async function logEvent(
  tx: Tx,
  r: { id: string; courseId: string },
  type: string,
  detail: string,
  actor = "sistema",
): Promise<void> {
  await tx.readingEvent.create({
    data: { courseId: r.courseId, readingId: r.id, type, detail, actor },
  });
}

async function activeStudents(tx: Tx, courseId: string): Promise<UserRef[]> {
  const enrollments = await tx.courseEnrollment.findMany({
    where: { courseId, active: true, user: { role: "student" } },
    select: { user: { select: userSelect } },
  });
  return enrollments.map((e) => e.user);
}

function assertCourseActive(course: { status: string }) {
  if (course.status !== "ACTIVE") {
    throw new ReadingError(409, "Curso finalizado: solo lectura");
  }
}

// Aplica un factor de penalización al peso del estudiante en el curso y
// registra la fecha: la recuperación diaria solo empieza tras
// RECOVERY_AFTER_WEEKS semanas sin salir en un sorteo ni ser penalizado (si
// no, quien nunca había aceptado recuperaba ×1,1 el mismo día del rechazo).
// Devuelve el cambio de peso para el registro de eventos.
async function penalize(
  tx: Tx,
  courseId: string,
  userId: string,
  factor: number,
  at: Date,
  extra: Prisma.ReadingParticipantUpdateInput = {},
): Promise<string> {
  const current = await tx.readingParticipant.upsert({
    where: { courseId_userId: { courseId, userId } },
    create: { courseId, userId },
    update: {},
  });
  const weight = applyFactor(current.weight, factor);
  await tx.readingParticipant.update({
    where: { id: current.id },
    data: { weight, lastParticipationAt: at, ...extra },
  });
  return `Peso ${current.weight.toFixed(2)} → ${weight.toFixed(2)}.`;
}

function responseLinks(c: { id: string }, deadline: Date) {
  const link = (a: "accept" | "reject") => {
    const token = signLink({ c: c.id, a, e: deadline.getTime() });
    return token ? appUrl(`/lecturas/responder?t=${token}`) : null;
  };
  return { accept: link("accept"), reject: link("reject") };
}

// Aviso de turno (plataforma + correo) y marca notifiedAt. Al ganador, en el
// sorteo, va "Fuiste seleccionado"; a los elegibles, "Ahora es tu turno".
async function notifyTurn(
  tx: Tx,
  r: ReadingFull,
  c: CandidateFull,
  now: Date,
): Promise<void> {
  const deadline = deadlineFor(r, c.position);
  await notify(tx, [c.studentId], {
    type: "READING_TURN",
    title:
      c.position === 1
        ? `Fuiste seleccionado: ${r.name}`
        : `Ahora es tu turno: ${r.name}`,
    body: `Tienes hasta el ${formatDeadline(deadline)} para aceptar o rechazar la lectura.`,
  });
  const email =
    c.position === 1
      ? selectedEmail(r, deadline, responseLinks(c, deadline))
      : turnEmail(r, deadline, responseLinks(c, deadline));
  await enqueueEmail(tx, { to: c.student.email, ...email });
  await tx.readingCandidate.update({
    where: { id: c.id },
    data: { notifiedAt: now },
  });
  await logEvent(
    tx,
    r,
    "correo",
    `Turno notificado a ${c.student.email} (posición ${c.position}).`,
  );
}

// Fin de la fase abierta: el inicio del siguiente sorteo programado del curso
// o el fin del periodo académico, lo que llegue primero.
async function openPhaseEnd(tx: Tx, r: ReadingFull, from: Date): Promise<Date> {
  const next = await tx.reading.findFirst({
    where: { courseId: r.courseId, status: "SCHEDULED", drawAt: { gt: from } },
    orderBy: { drawAt: "asc" },
    select: { drawAt: true },
  });
  return earliest(next?.drawAt, endOfBogotaDay(r.course.period.endDate));
}

async function openToCourse(
  tx: Tx,
  r: ReadingFull,
  openedAt: Date,
  now: Date,
  reason: string,
): Promise<void> {
  const openUntil = await openPhaseEnd(tx, r, openedAt);
  await tx.reading.update({
    where: { id: r.id },
    data: { status: "OPEN", openedAt, openUntil },
  });
  await logEvent(tx, r, "escalamiento", `Abierta al curso: ${reason}.`);
  if (openUntil <= now) return;

  const students = await activeStudents(tx, r.courseId);
  await notify(
    tx,
    students.map((s) => s.id),
    {
      type: "READING_OPEN",
      title: `Lectura abierta al curso: ${r.name}`,
      body: `La primera persona que la acepte queda asignada. Disponible hasta el ${withPeriod(formatDeadline(openUntil))}`,
    },
  );
  await enqueueEmail(tx, {
    ...courseRecipients(
      r.course.reading?.groupEmail,
      students.map((s) => s.email),
    ),
    ...openCourseEmail(r, openUntil),
  });
}

// Aplica los vencimientos pendientes de la lectura.
async function advance(tx: Tx, id: string, now: Date): Promise<ReadingFull> {
  let r = await load(tx, id);

  if (r.status === "ACTIVE") {
    let c = currentCandidate(r.candidates);
    while (c && deadlineFor(r, c.position) <= now) {
      const deadline = deadlineFor(r, c.position);
      await tx.readingCandidate.update({
        where: { id: c.id },
        data: {
          status: "EXPIRED",
          respondedAt: deadline,
          respondedVia: "system",
        },
      });
      const change = await penalize(
        tx,
        r.courseId,
        c.studentId,
        WEIGHTS.REJECT,
        deadline,
        { rejectedCount: { increment: 1 } },
      );
      await logEvent(
        tx,
        r,
        "escalamiento",
        `Ventana ${c.position} vencida sin respuesta de ${c.student.email}. ${change}`,
      );
      r = await load(tx, id);
      c = currentCandidate(r.candidates);
    }
    if (!c) {
      const vacantAt = new Date(
        Math.max(...r.candidates.map((x) => (x.respondedAt ?? now).getTime())),
      );
      await openToCourse(tx, r, vacantAt, now, "ningún candidato aceptó");
    } else if (!c.notifiedAt) {
      await notifyTurn(tx, r, c, now);
    }
    r = await load(tx, id);
  }

  if (r.status === "OPEN" && r.openedAt) {
    const end = await openPhaseEnd(tx, r, r.openedAt);
    if (end <= now) {
      await tx.reading.update({
        where: { id },
        data: { status: "CLOSED", openUntil: end, closedAt: end },
      });
      await logEvent(tx, r, "cierre", "Fase abierta terminada sin asignar.");
      r = await load(tx, id);
    } else if (r.openUntil?.getTime() !== end.getTime()) {
      await tx.reading.update({ where: { id }, data: { openUntil: end } });
      r = await load(tx, id);
    }
  }
  return r;
}

function withTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(fn, { timeout: 20_000 });
}

// Aplica vencimientos y devuelve la lectura actualizada (para las vistas).
export function refreshReading(
  id: string,
  now = new Date(),
): Promise<ReadingFull> {
  return withTransaction(async (tx) => {
    await lock(tx, id);
    return advance(tx, id, now);
  });
}

// ─── Sorteo ──────────────────────────────────────────────────────────────────

// Una lectura abierta al curso se cierra cuando empieza el siguiente sorteo del
// curso, aunque se lance antes de su fecha ("Sortear ahora").
async function closeOpenReadings(
  tx: Tx,
  next: ReadingFull,
  now: Date,
): Promise<void> {
  const open = await tx.reading.findMany({
    where: { courseId: next.courseId, status: "OPEN", id: { not: next.id } },
    select: { id: true, courseId: true },
  });
  for (const r of open) {
    await lock(tx, r.id);
    const { count } = await tx.reading.updateMany({
      where: { id: r.id, status: "OPEN" },
      data: { status: "CLOSED", openUntil: now, closedAt: now },
    });
    if (count > 0) {
      await logEvent(
        tx,
        r,
        "cierre",
        `Fase abierta terminada sin asignar: inicia el sorteo de «${next.name}».`,
      );
    }
  }
}

// Lanza el sorteo de una lectura programada (ejecutarSorteo de Sorteo.gs).
async function launch(
  tx: Tx,
  r: ReadingFull,
  now: Date,
  actor: string,
  rng?: Rng,
): Promise<void> {
  await closeOpenReadings(tx, r, now);
  const active = await tx.reading.count({
    where: { courseId: r.courseId, status: { in: ["ACTIVE", "OPEN"] } },
  });
  if (active >= MAX_ACTIVE_PER_COURSE) {
    throw new ReadingError(
      409,
      `Ya hay ${MAX_ACTIVE_PER_COURSE} sorteos activos en el curso; este espera a que se resuelva uno`,
    );
  }

  const students = await activeStudents(tx, r.courseId);
  await tx.readingParticipant.createMany({
    data: students.map((s) => ({ courseId: r.courseId, userId: s.id })),
    skipDuplicates: true,
  });
  const participants = await tx.readingParticipant.findMany({
    where: { courseId: r.courseId },
    select: { userId: true, weight: true },
  });

  let list: string[];
  try {
    list = drawCandidates({
      students: students.map((s) => s.id),
      weights: new Map(participants.map((x) => [x.userId, x.weight])),
      rng,
    });
  } catch (error) {
    if (error instanceof NotEnoughStudentsError) {
      await logEvent(tx, r, "error", `Sorteo abortado: ${error.message}.`);
      throw new ReadingError(409, error.message);
    }
    throw error;
  }

  await tx.readingCandidate.createMany({
    data: list.map((studentId, i) => ({
      readingId: r.id,
      studentId,
      position: i + 1,
    })),
  });
  await tx.reading.update({
    where: { id: r.id },
    data: { status: "ACTIVE", launchedAt: now },
  });
  const launched = await load(tx, r.id);
  const [winner, e1, e2] = launched.candidates;
  await logEvent(
    tx,
    launched,
    "sorteo",
    `Sorteo ejecutado. Ganador: ${winner.student.email}; elegibles: ${e1.student.email}, ${e2.student.email}.`,
    actor,
  );

  await notifyTurn(tx, launched, winner, now);
  await enqueueEmail(tx, {
    to: e1.student.email,
    ...waitingEmail(
      launched,
      2,
      launched.winnerDeadline,
      launched.eligible1Deadline,
    ),
  });
  await enqueueEmail(tx, {
    to: e2.student.email,
    ...waitingEmail(
      launched,
      3,
      launched.eligible1Deadline,
      launched.eligible2Deadline,
    ),
  });

  // Anuncio ME01 al curso, con copia oculta a ganador y elegibles.
  const settings = launched.course.reading;
  await enqueueEmail(tx, {
    ...courseRecipients(
      settings?.groupEmail,
      students.map((s) => s.email),
      launched.candidates.map((c) => c.student.email),
    ),
    ...announcementEmail(launched, {
      winner: lastNameFirst(winner.student),
      eligible1: lastNameFirst(e1.student),
      eligible2: lastNameFirst(e2.student),
      deliveryAt: launched.deliveryAt,
      guidelinesUrl: settings?.guidelinesUrl ?? null,
      passagesUrl: settings?.passagesUrl ?? null,
    }),
  });
  await notify(
    tx,
    students.map((s) => s.id),
    {
      type: "READING_DRAW",
      title: `Sorteo: ${launched.name}`,
      body: `Ganador: ${displayName(winner.student)}. Elegibles: ${displayName(e1.student)} y ${displayName(e2.student)}.`,
    },
  );
}

// "Lanzar ahora" desde el panel (sorteo manual con los plazos de la lectura).
export function launchNow(id: string, now = new Date(), rng?: Rng) {
  return withTransaction(async (tx) => {
    await lock(tx, id);
    const r = await load(tx, id);
    assertCourseActive(r.course);
    if (r.status !== "SCHEDULED") {
      throw new ReadingError(
        409,
        "Solo se puede lanzar una lectura programada",
      );
    }
    if (r.winnerDeadline <= now) {
      throw new ReadingError(
        409,
        "El plazo del elegido ya pasó: edita las fechas antes de lanzar",
      );
    }
    await launch(tx, r, now, "administrador", rng);
    await advance(tx, id, now);
  });
}

// Lanza las lecturas cuya fecha de sorteo llegó (planificadorDiario). Una
// lectura cuyas ventanas ya vencieron se omite; si el curso ya tiene el máximo
// de sorteos activos, espera al siguiente tick.
export async function launchDue(now = new Date(), rng?: Rng): Promise<number> {
  const due = await prisma.reading.findMany({
    where: {
      status: "SCHEDULED",
      drawAt: { lte: now },
      course: { status: "ACTIVE" },
    },
    orderBy: { drawAt: "asc" },
    select: { id: true },
  });
  let launched = 0;
  for (const { id } of due) {
    await withTransaction(async (tx) => {
      await lock(tx, id);
      const r = await load(tx, id);
      if (r.status !== "SCHEDULED") return;
      if (r.eligible2Deadline <= now) {
        await tx.reading.update({
          where: { id },
          data: { status: "SKIPPED", closedAt: now },
        });
        await logEvent(
          tx,
          r,
          "error",
          "No se lanzó: todas sus ventanas ya habían vencido.",
        );
        return;
      }
      // Las abiertas no cuentan: launch las cierra al iniciar este sorteo.
      const active = await tx.reading.count({
        where: { courseId: r.courseId, status: "ACTIVE" },
      });
      if (active >= MAX_ACTIVE_PER_COURSE) return; // espera cupo
      try {
        await launch(tx, r, now, "sistema", rng);
        await advance(tx, id, now);
        launched++;
      } catch (error) {
        if (!(error instanceof ReadingError)) throw error;
        // Sin estudiantes suficientes: se omite en vez de reintentar cada tick.
        await tx.reading.update({
          where: { id },
          data: { status: "SKIPPED", closedAt: now },
        });
      }
    });
  }
  return launched;
}

// ─── Respuestas ──────────────────────────────────────────────────────────────

async function assign(
  tx: Tx,
  r: ReadingFull,
  userId: string,
  now: Date,
  actor: string,
): Promise<void> {
  const { count } = await tx.reading.updateMany({
    where: { id: r.id, status: { in: ["ACTIVE", "OPEN"] } },
    data: {
      status: "ASSIGNED",
      assignedToId: userId,
      assignedAt: now,
      outcome: "PENDING",
      closedAt: now,
    },
  });
  if (count === 0) {
    throw new ReadingError(409, "Otra persona ya tomó esta lectura");
  }
  const change = await penalize(
    tx,
    r.courseId,
    userId,
    WEIGHTS.PARTICIPATION,
    now,
  );

  const student = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: userSelect,
  });
  const settings = r.course.reading;
  await logEvent(
    tx,
    r,
    "confirmacion",
    `Lectura asignada a ${student.email}. ${change}`,
    actor,
  );
  await notify(tx, [userId], {
    type: "READING_ASSIGNED",
    title: `Lectura confirmada: ${r.name}`,
    body: `Quedó asignada a ti. Entrega: ${withPeriod(formatDeadline(r.deliveryAt))}`,
  });
  await enqueueEmail(tx, {
    to: student.email,
    ...confirmedEmail(r, {
      deliveryAt: r.deliveryAt,
      bookUrl: settings?.bookUrl ?? appUrl("/lecturas"),
      passagesUrl: settings?.passagesUrl ?? null,
    }),
  });
  const students = await activeStudents(tx, r.courseId);
  await enqueueEmail(tx, {
    ...courseRecipients(
      settings?.groupEmail,
      students.map((s) => s.email),
    ),
    ...assignedCourseEmail(r, displayName(student)),
  });

  // Correo guía (enviarCorreoGuia): el relé lee el archivo de Drive.
  if (r.guideDocUrl && r.guideSubject) {
    await enqueueEmail(tx, {
      to: student.email,
      subject: r.guideSubject,
      html: "",
      docUrl: r.guideDocUrl,
    });
  } else {
    await logEvent(
      tx,
      r,
      "error",
      "Sin correo guía configurado: se envió solo la confirmación.",
    );
  }
}

// Respuesta de un candidato (onFormSubmit). Solo cuenta la del estudiante con
// el turno vigente; la de un elegible que aún no tiene turno se ignora.
export async function respond(
  id: string,
  userId: string,
  accept: boolean,
  via: "session" | "link",
  now = new Date(),
): Promise<void> {
  // La respuesta fuera de turno se registra (como en el Log del Apps Script) y
  // después se informa con un 409, fuera de la transacción para no revertirla.
  const ignored = await withTransaction(async (tx) => {
    await lock(tx, id);
    const r = await advance(tx, id, now);
    assertCourseActive(r.course);

    const c = r.candidates.find((x) => x.studentId === userId);
    if (!c) throw new ReadingError(403, "No eres candidato de esta lectura");
    if (r.status !== "ACTIVE" || c.status !== "PENDING") {
      const reason: Record<string, string> = {
        ACCEPTED: "Ya aceptaste esta lectura",
        REJECTED: "Ya rechazaste esta lectura",
        EXPIRED: "Tu turno venció",
      };
      throw new ReadingError(
        409,
        reason[c.status] ?? "La lectura ya no está en sorteo",
      );
    }
    if (currentCandidate(r.candidates)?.id !== c.id) {
      await logEvent(
        tx,
        r,
        "respuesta",
        `Respuesta ignorada de ${c.student.email}: aún no es su turno.`,
        c.student.email,
      );
      return true;
    }

    await tx.readingCandidate.update({
      where: { id: c.id },
      data: {
        status: accept ? "ACCEPTED" : "REJECTED",
        respondedAt: now,
        respondedVia: via,
      },
    });
    if (accept) {
      await assign(tx, r, userId, now, c.student.email);
      return false;
    }
    const change = await penalize(tx, r.courseId, userId, WEIGHTS.REJECT, now, {
      rejectedCount: { increment: 1 },
    });
    await logEvent(
      tx,
      r,
      "respuesta",
      `${c.student.email} rechazó (ventana ${c.position}). ${change}`,
      c.student.email,
    );
    await advance(tx, id, now); // pasa el turno de inmediato
    return false;
  });
  if (ignored) {
    throw new ReadingError(
      409,
      "Aún no es tu turno: te avisaremos por correo si llega",
    );
  }
}

// Lectura abierta: la toma el primer estudiante activo que acepte.
export function acceptOpen(id: string, userId: string, now = new Date()) {
  return withTransaction(async (tx) => {
    await lock(tx, id);
    const r = await advance(tx, id, now);
    assertCourseActive(r.course);
    if (r.status !== "OPEN" || !r.openUntil || r.openUntil <= now) {
      throw new ReadingError(409, "La lectura no está abierta");
    }
    const enrolled = await tx.courseEnrollment.findFirst({
      where: { courseId: r.courseId, userId, active: true },
      include: { user: { select: { email: true } } },
    });
    if (!enrolled) {
      throw new ReadingError(403, "No estás matriculado en este curso");
    }
    await assign(tx, r, userId, now, enrolled.user.email);
  });
}

// ─── Acciones del administrador ──────────────────────────────────────────────

// "Abrir lectura al curso" (_menuAbrirAlCurso): sin esperar las ventanas.
export function forceOpen(id: string, now = new Date()) {
  return withTransaction(async (tx) => {
    await lock(tx, id);
    const r = await advance(tx, id, now);
    assertCourseActive(r.course);
    if (r.status !== "ACTIVE") {
      throw new ReadingError(409, "Solo se puede abrir una lectura en sorteo");
    }
    await openToCourse(tx, r, now, now, "apertura manual del administrador");
  });
}

export function cancelReading(id: string, now = new Date()) {
  return withTransaction(async (tx) => {
    await lock(tx, id);
    const r = await load(tx, id);
    assertCourseActive(r.course);
    if (!["SCHEDULED", "ACTIVE", "OPEN"].includes(r.status)) {
      throw new ReadingError(409, "La lectura ya terminó");
    }
    await tx.reading.update({
      where: { id },
      data: { status: "CANCELLED", closedAt: now },
    });
    await logEvent(
      tx,
      r,
      "cierre",
      "Cancelada por el administrador.",
      "administrador",
    );
  });
}

// Resultado de una lectura asignada: cumplió o no cumplió (penaliza ×0,5).
export function markOutcome(
  id: string,
  outcome: "COMPLETED" | "FAILED",
  now = new Date(),
) {
  return withTransaction(async (tx) => {
    await lock(tx, id);
    const r = await load(tx, id);
    assertCourseActive(r.course);
    if (r.status !== "ASSIGNED" || !r.assignedToId) {
      throw new ReadingError(409, "La lectura no está asignada");
    }
    if (r.outcome !== "PENDING") {
      throw new ReadingError(409, "El resultado ya fue registrado");
    }
    await tx.reading.update({
      where: { id },
      data: { outcome, outcomeAt: now },
    });
    if (outcome === "COMPLETED") {
      await tx.readingParticipant.upsert({
        where: {
          courseId_userId: { courseId: r.courseId, userId: r.assignedToId },
        },
        create: {
          courseId: r.courseId,
          userId: r.assignedToId,
          completedCount: 1,
        },
        update: { completedCount: { increment: 1 } },
      });
    }
    const change =
      outcome === "COMPLETED"
        ? ""
        : ` ${await penalize(tx, r.courseId, r.assignedToId, WEIGHTS.FAILURE, now, { failedCount: { increment: 1 } })}`;
    await logEvent(
      tx,
      r,
      "resultado",
      outcome === "COMPLETED"
        ? "Registrado: cumplió."
        : `Registrado: no cumplió.${change}`,
      "administrador",
    );
  });
}

// ─── Tick del relé ───────────────────────────────────────────────────────────

// Aplica los vencimientos de todas las lecturas en curso.
export async function advanceAll(now = new Date()): Promise<number> {
  const pending = await prisma.reading.findMany({
    where: {
      status: { in: ["ACTIVE", "OPEN"] },
      course: { status: "ACTIVE" },
    },
    select: { id: true },
  });
  for (const { id } of pending) await refreshReading(id, now);
  return pending.length;
}

// Recuperación diaria de pesos (recalcularPesos), una vez por día de Bogotá.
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
