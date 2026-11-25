import { courseLabel } from "@/lib/courses";
import { prisma } from "@/lib/prisma";
import { suggestDeadlines, toBogotaLocal } from "./plazos";
import {
  currentCandidate,
  deadlineFor,
  displayName,
  type ReadingFull,
  readingInclude,
  refreshReading,
} from "./proceso";

// Datos de lecturas para las pantallas. Antes de armarlos se aplican los
// vencimientos pendientes (evaluación perezosa), así lo que se muestra está al
// día aunque el tick del relé no haya corrido.

async function refreshCourse(courseId: string, now: Date): Promise<void> {
  const pending = await prisma.reading.findMany({
    where: { courseId, status: { in: ["ACTIVE", "OPEN"] } },
    select: { id: true },
  });
  for (const { id } of pending) await refreshReading(id, now);
}

function courseReadings(courseId: string): Promise<ReadingFull[]> {
  return prisma.reading.findMany({
    where: { courseId },
    orderBy: [{ drawAt: "asc" }, { createdAt: "asc" }],
    include: readingInclude,
  });
}

// Fechas como "AAAA-MM-DDTHH:mm" en hora de Bogotá (para <input datetime-local>).
function localDates(r: ReadingFull) {
  return {
    drawAt: toBogotaLocal(r.drawAt),
    winnerDeadline: toBogotaLocal(r.winnerDeadline),
    eligible1Deadline: toBogotaLocal(r.eligible1Deadline),
    eligible2Deadline: toBogotaLocal(r.eligible2Deadline),
    deliveryAt: toBogotaLocal(r.deliveryAt),
  };
}

function serializeReading(r: ReadingFull, withEmails: boolean) {
  const current =
    r.status === "ACTIVE" ? currentCandidate(r.candidates) : undefined;
  return {
    id: r.id,
    name: r.name,
    status: r.status,
    ...localDates(r),
    guideSubject: r.guideSubject,
    guideDocUrl: r.guideDocUrl,
    openUntil: r.openUntil ? toBogotaLocal(r.openUntil) : null,
    currentCandidateId: current?.id ?? null,
    candidates: r.candidates.map((c) => ({
      id: c.id,
      studentId: c.studentId,
      name: displayName(c.student),
      ...(withEmails ? { email: c.student.email } : {}),
      position: c.position,
      status: c.status,
      deadline: toBogotaLocal(deadlineFor(r, c.position)),
      respondedVia: c.respondedVia,
    })),
    assignedTo: r.assignedTo
      ? { id: r.assignedTo.id, name: displayName(r.assignedTo) }
      : null,
    outcome: r.outcome,
  };
}

// Vista del administrador: datos del curso, cronograma, pesos, registro y correos.
export async function adminReadingView(courseId: string, now = new Date()) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { reading: true },
  });
  if (!course) return null;
  await refreshCourse(courseId, now);

  const [readings, students, participants, events, emails] = await Promise.all([
    courseReadings(courseId),
    prisma.courseEnrollment.findMany({
      where: { courseId, active: true, user: { role: "student" } },
      select: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    }),
    prisma.readingParticipant.findMany({ where: { courseId } }),
    prisma.readingEvent.findMany({
      where: { courseId },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: { reading: { select: { name: true } } },
    }),
    prisma.emailOutbox.groupBy({ by: ["status"], _count: true }),
  ]);
  const byUser = new Map(participants.map((x) => [x.userId, x]));

  return {
    status: course.status,
    settings: course.reading
      ? {
          bookName: course.reading.bookName,
          bookUrl: course.reading.bookUrl,
          passagesUrl: course.reading.passagesUrl,
          guidelinesUrl: course.reading.guidelinesUrl,
          groupEmail: course.reading.groupEmail,
        }
      : null,
    readings: readings.map((r) => serializeReading(r, true)),
    participants: students
      .map(({ user }) => {
        const x = byUser.get(user.id);
        return {
          userId: user.id,
          name: displayName(user),
          weight: x?.weight ?? 1,
          rejectedCount: x?.rejectedCount ?? 0,
          completedCount: x?.completedCount ?? 0,
          failedCount: x?.failedCount ?? 0,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "es")),
    events: events.map((e) => ({
      id: e.id,
      at: toBogotaLocal(e.createdAt),
      reading: e.reading?.name ?? null,
      type: e.type,
      detail: e.detail,
      actor: e.actor,
    })),
    emails: Object.fromEntries(emails.map((e) => [e.status, e._count])),
  };
}

// Plazos sugeridos para un sorteo (el formulario los propone al elegir la fecha).
export function suggestedDeadlines(drawAtLocal: Date) {
  const s = suggestDeadlines(drawAtLocal);
  return {
    winnerDeadline: toBogotaLocal(s.winnerDeadline),
    eligible1Deadline: toBogotaLocal(s.eligible1Deadline),
    eligible2Deadline: toBogotaLocal(s.eligible2Deadline),
    deliveryAt: toBogotaLocal(s.deliveryAt),
  };
}

// Vista del estudiante (/lecturas): solo sus cursos activos con lectura
// (RF-ACC-02). Muestra nombres de ganador y elegibles (también se anuncian al
// curso), nunca correos ni pesos de otros.
export async function studentReadingsView(userId: string, now = new Date()) {
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { userId, active: true, course: { reading: { isNot: null } } },
    include: {
      course: {
        include: {
          reading: true,
          subject: { select: { code: true, name: true } },
          period: { select: { name: true } },
        },
      },
    },
  });

  const courses = [];
  for (const { course } of enrollments) {
    if (!course.reading) continue;
    await refreshCourse(course.id, now);
    const readings = (await courseReadings(course.id)).filter(
      (r) => r.status !== "CANCELLED",
    );

    courses.push({
      id: course.id,
      label: courseLabel(course),
      subject: course.subject.name,
      status: course.status,
      book: {
        name: course.reading.bookName,
        url: course.reading.bookUrl,
        passagesUrl: course.reading.passagesUrl,
        guidelinesUrl: course.reading.guidelinesUrl,
      },
      readings: readings.map((r) => {
        const view = serializeReading(r, false);
        const mine = view.candidates.find((c) => c.studentId === userId);
        return {
          ...view,
          guideDocUrl: undefined,
          guideSubject: undefined,
          me: mine
            ? {
                position: mine.position,
                status: mine.status,
                deadline: mine.deadline,
                isTurn: view.currentCandidateId === mine.id,
              }
            : null,
          canTakeOpen:
            course.status === "ACTIVE" &&
            r.status === "OPEN" &&
            !!r.openUntil &&
            r.openUntil > now,
          assignedToMe: r.assignedToId === userId,
        };
      }),
    });
  }
  return { courses };
}
