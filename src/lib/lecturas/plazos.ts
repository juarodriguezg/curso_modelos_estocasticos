import { TIME_ZONE, todayInBogota } from "@/lib/dates";
import { OPEN_HOURS, TURN_DEADLINES } from "./config";

// Bogotá está en UTC-5 todo el año (sin horario de verano).
const BOGOTA_OFFSET_HOURS = 5;

// Instante UTC de una hora local de Bogotá, `dayOffset` días después de `date`.
function bogotaInstant(
  date: string,
  dayOffset: number,
  hour: number,
  minute: number,
): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(
    Date.UTC(y, m - 1, d + dayOffset, hour + BOGOTA_OFFSET_HOURS, minute),
  );
}

// Plazos fijos de las posiciones 1..3 para una lista publicada en `publishedAt`
// (RNF-LEC-01). Se calculan una sola vez al publicar (RF-LEC-08).
export function turnDeadlines(publishedAt: Date): Date[] {
  const day = todayInBogota(publishedAt);
  return TURN_DEADLINES.map((t) =>
    bogotaInstant(day, t.dayOffset, t.hour, t.minute),
  );
}

// Fin de la apertura a todo el curso, contado desde que el capítulo quedó vacante.
export function openUntilFrom(vacantAt: Date): Date {
  return new Date(vacantAt.getTime() + OPEN_HOURS * 3_600_000);
}

// Hora local de Bogotá (0-23) de un instante.
export function bogotaHour(date: Date): number {
  return (date.getUTCHours() - BOGOTA_OFFSET_HOURS + 24) % 24;
}

// "lunes 24 de noviembre, 11:59 p. m." en hora de Bogotá.
export function formatDeadline(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
