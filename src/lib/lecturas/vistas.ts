import { courseLabel } from "@/lib/courses";
import { prisma } from "@/lib/prisma";
import { LATE_PUBLISH_HOUR } from "./config";
import { bogotaHour } from "./plazos";
import {
  activeCandidate,
  displayName,
  type ProcessFull,
  processInclude,
  refreshProcess,
} from "./proceso";

// Datos de lecturas para las pantallas. Antes de armarlos se aplican los
// vencimientos pendientes (evaluación perezosa), así lo que se muestra está al
// día aunque el tick del relé no haya corrido.

async function refreshCourse(courseId: string, now: Date): Promise<void> {
  const pending = await prisma.chapterProcess.findMany({
    where: { courseId, status: { in: ["PUBLISHED", "OPEN"] } },
    select: { id: true },
  });
  for (const { id } of pending) await refreshProcess(id, now);
}

async function courseProcesses(courseId: string): Promise<ProcessFull[]> {
  return prisma.chapterProcess.findMany({
    where: { courseId },
    orderBy: { roundNumber: "asc" },
    include: processInclude,
  });
}

function serializeProcess(p: ProcessFull, withEmails: boolean) {
  const active =
    p.status === "PUBLISHED" ? activeCandidate(p.candidates) : undefined;
  return {
    id: p.id,
    roundNumber: p.roundNumber,
    status: p.status,
    publishedAt: p.publishedAt,
    openUntil: p.openUntil,
    activeCandidateId: active?.id ?? null,
    candidates: p.candidates.map((c) => ({
      id: c.id,
      studentId: c.studentId,
      name: displayName(c.student),
      ...(withEmails ? { email: c.student.email } : {}),
      position: c.position,
      status: c.status,
      turnExpiresAt: c.turnExpiresAt,
      respondedAt: c.respondedAt,
      respondedVia: c.respondedVia,
    })),
    assignment: p.assignment
      ? {
          studentId: p.assignment.studentId,
          name: displayName(p.assignment.student),
          acceptedAt: p.assignment.acceptedAt,
          outcome: p.assignment.outcome,
        }
      : null,
  };
}

// Vista del administrador para la sección "Lectura" del curso.
export async function adminReadingView(courseId: string, now = new Date()) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      reading: {
        include: {
          material: {
            include: {
              chapters: { orderBy: [{ order: "asc" }, { startPage: "asc" }] },
            },
          },
        },
      },
    },
  });
  if (!course) return null;

  await refreshCourse(courseId, now);
  const processes = await courseProcesses(courseId);

  const [students, participants, emails] = await Promise.all([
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
    prisma.emailOutbox.groupBy({ by: ["status"], _count: true }),
  ]);
  const byUser = new Map(participants.map((x) => [x.userId, x]));

  return {
    status: course.status,
    lateToPublish: bogotaHour(now) >= LATE_PUBLISH_HOUR,
    material: course.reading
      ? {
          id: course.reading.material.id,
          name: course.reading.material.name,
          url: course.reading.material.url,
        }
      : null,
    chapters: (course.reading?.material.chapters ?? []).map((ch) => {
      const rounds = processes.filter((p) => p.chapterId === ch.id);
      const latest = rounds[rounds.length - 1];
      return {
        id: ch.id,
        name: ch.name,
        startPage: ch.startPage,
        endPage: ch.endPage,
        rounds: rounds.length,
        process: latest ? serializeProcess(latest, true) : null,
      };
    }),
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
          lastParticipationAt: x?.lastParticipationAt ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "es")),
    emails: Object.fromEntries(emails.map((e) => [e.status, e._count])),
  };
}

// Vista del estudiante (/lecturas): solo sus cursos activos con lectura
// (RF-ACC-02). Muestra los nombres de las listas publicadas, que también se
// anuncian por correo al curso, pero nunca correos ni pesos de otros.
export async function studentReadingsView(userId: string, now = new Date()) {
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { userId, active: true, course: { reading: { isNot: null } } },
    include: {
      course: {
        include: {
          subject: { select: { code: true, name: true } },
          period: { select: { name: true } },
          reading: {
            include: {
              material: {
                include: {
                  chapters: {
                    orderBy: [{ order: "asc" }, { startPage: "asc" }],
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const courses = [];
  for (const { course } of enrollments) {
    if (!course.reading) continue;
    await refreshCourse(course.id, now);
    const processes = (await courseProcesses(course.id)).filter(
      (p) => p.status !== "DRAFT",
    );

    const chapters = course.reading.material.chapters.map((ch) => {
      const rounds = processes.filter((p) => p.chapterId === ch.id);
      const latest = rounds[rounds.length - 1];
      const process = latest ? serializeProcess(latest, false) : null;
      const mine = process?.candidates.find((c) => c.studentId === userId);
      const canAccept =
        !!mine &&
        mine.status === "PENDING" &&
        process?.activeCandidateId === mine.id;
      return {
        id: ch.id,
        name: ch.name,
        startPage: ch.startPage,
        endPage: ch.endPage,
        process,
        me: mine
          ? {
              position: mine.position,
              status: mine.status,
              turnExpiresAt: mine.turnExpiresAt,
              canAccept,
              canReject:
                mine.status === "PENDING" && process?.status === "PUBLISHED",
            }
          : null,
        canTakeOpen:
          course.status === "ACTIVE" &&
          process?.status === "OPEN" &&
          !!process.openUntil &&
          new Date(process.openUntil) > now,
        assignedToMe: process?.assignment?.studentId === userId,
      };
    });

    courses.push({
      id: course.id,
      label: courseLabel(course),
      subject: course.subject.name,
      status: course.status,
      material: {
        name: course.reading.material.name,
        url: course.reading.material.url,
      },
      chapters,
    });
  }
  return { courses };
}
