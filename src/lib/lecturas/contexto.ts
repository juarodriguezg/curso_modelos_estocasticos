import { prisma } from "@/lib/prisma";
import { courseScheduleWarnings } from "./advertencias";

// Periodo del curso y avisos generales, para las rutas que programan lecturas.
export async function scheduleContext(courseId: string) {
  const [course, settings, activeStudents] = await Promise.all([
    prisma.course.findUnique({
      where: { id: courseId },
      select: { period: { select: { startDate: true, endDate: true } } },
    }),
    prisma.courseReading.findUnique({
      where: { courseId },
      select: { id: true },
    }),
    prisma.courseEnrollment.count({ where: { courseId, active: true } }),
  ]);
  return {
    period: course?.period ?? null,
    warnings: courseScheduleWarnings({
      hasSettings: !!settings,
      activeStudents,
    }),
  };
}
