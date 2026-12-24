import { TIME_ZONE, todayInBogota } from "@/lib/dates";
import { SUGGESTED_DEADLINES } from "./config";

// Bogotá está en UTC-5 todo el año (sin horario de verano).
const BOGOTA_OFFSET_HOURS = 5;
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

// Instante UTC de una hora local de Bogotá, `dayOffset` días después de `date`
// ("AAAA-MM-DD").
export function bogotaInstant(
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

// "AAAA-MM-DDTHH:mm" en hora de Bogotá (valor de un <input type=
// "datetime-local">) → instante. null si el formato o la fecha no son válidos.
export function parseBogotaLocal(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const m = LOCAL.exec(value);
  if (!m) return null;
  const date = bogotaInstant(
    `${m[1]}-${m[2]}-${m[3]}`,
    0,
    Number(m[4]),
    Number(m[5]),
  );
  // Ida y vuelta: rechaza "2026-02-30T10:00" o "…T25:00".
  return toBogotaLocal(date) === value ? date : null;
}

// Instante → "AAAA-MM-DDTHH:mm" en hora de Bogotá.
export function toBogotaLocal(date: Date): string {
  const local = new Date(date.getTime() - BOGOTA_OFFSET_HOURS * 3_600_000);
  return local.toISOString().slice(0, 16);
}

// Plazos sugeridos para un sorteo en `drawAt` (SUGGESTED_DEADLINES).
export function suggestDeadlines(drawAt: Date) {
  const day = todayInBogota(drawAt);
  const at = (k: keyof typeof SUGGESTED_DEADLINES) => {
    const s = SUGGESTED_DEADLINES[k];
    return bogotaInstant(day, s.dayOffset, s.hour, s.minute);
  };
  return {
    winnerDeadline: at("winner"),
    eligible1Deadline: at("eligible1"),
    eligible2Deadline: at("eligible2"),
    deliveryAt: at("delivery"),
  };
}

// Fin del día `endDate` (columna @db.Date) en hora de Bogotá.
export function endOfBogotaDay(endDate: Date): Date {
  return new Date(endDate.getTime() + (24 + BOGOTA_OFFSET_HOURS) * 3_600_000);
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

// La fecha más temprana entre una opcional y otra obligatoria.
export function earliest(a: Date | null | undefined, b: Date): Date {
  return a && a < b ? a : b;
}

// Cierra una frase con punto sin duplicarlo: las horas formateadas ya
// terminan en punto ("8:00 p. m.").
export function withPeriod(text: string): string {
  return text.endsWith(".") ? text : `${text}.`;
}
