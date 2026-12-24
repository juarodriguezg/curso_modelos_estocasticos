import { formatDateOnly } from "@/lib/dates";
import { CANDIDATES_PER_DRAW } from "./config";
import { bogotaInstant, endOfBogotaDay } from "./plazos";

// Avisos que no impiden programar una lectura pero que el administrador debe
// ver (RF-CUR-07: advertir, sin bloquear, si una fecha queda fuera del
// periodo). Funciones puras: las usan la API (con scheduleContext, en
// contexto.ts) y la pestaña Lecturas del panel.

export interface ScheduleInput {
  drawAt: Date;
  deliveryAt: Date;
  guideDocUrl?: string | null;
  guideSubject?: string | null;
}

export interface PeriodRange {
  startDate: Date; // columnas @db.Date
  endDate: Date;
}

// Avisos de una lectura concreta.
export function scheduleWarnings(
  input: ScheduleInput,
  period: PeriodRange,
  now = new Date(),
): string[] {
  const warnings: string[] = [];
  if (input.drawAt <= now) {
    warnings.push(
      "La fecha del sorteo ya pasó: se lanzará en el próximo tick si sus plazos siguen vigentes.",
    );
  }
  const start = bogotaInstant(formatDateOnly(period.startDate), 0, 0, 0);
  const end = endOfBogotaDay(period.endDate);
  if (input.drawAt < start || input.deliveryAt > end) {
    warnings.push(
      `Fuera del periodo del curso (${formatDateOnly(period.startDate)} a ${formatDateOnly(period.endDate)}): revisa las fechas.`,
    );
  }
  if (!input.guideDocUrl || !input.guideSubject) {
    warnings.push(
      "Sin correo guía: al asignarse solo se enviará la confirmación.",
    );
  }
  return warnings;
}

// Avisos del curso que afectan a todo el cronograma.
export function courseScheduleWarnings(course: {
  hasSettings: boolean;
  activeStudents: number;
}): string[] {
  const warnings: string[] = [];
  if (!course.hasSettings) {
    warnings.push(
      "Faltan los datos del libro del curso: guárdalos antes del primer sorteo (el anuncio al curso los incluye).",
    );
  }
  if (course.activeStudents < CANDIDATES_PER_DRAW) {
    warnings.push(
      `El curso tiene ${course.activeStudents} ${course.activeStudents === 1 ? "estudiante activo" : "estudiantes activos"}; cada sorteo necesita al menos ${CANDIDATES_PER_DRAW}. Si no los hay en la fecha, el sorteo se omite.`,
    );
  }
  return warnings;
}
