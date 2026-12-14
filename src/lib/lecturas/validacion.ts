import { isSafeLinkUrl } from "@/lib/url";
import { parseBogotaLocal } from "./plazos";

type Parsed<T> = { ok: true; data: T } | { ok: false; errors: string[] };

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Datos de lectura del curso: libro, pasajes, lineamientos y lista de correo.
export function parseReadingSettings(body: Record<string, unknown>): Parsed<{
  bookName: string;
  bookUrl: string;
  passagesUrl: string | null;
  guidelinesUrl: string | null;
  groupEmail: string | null;
}> {
  const errors: string[] = [];
  const bookName = str(body.bookName);
  const bookUrl = str(body.bookUrl);
  const passagesUrl = str(body.passagesUrl) || null;
  const guidelinesUrl = str(body.guidelinesUrl) || null;
  const groupEmail = str(body.groupEmail).toLowerCase() || null;
  if (!bookName) errors.push("El nombre del libro es obligatorio.");
  if (!bookUrl || !isSafeLinkUrl(bookUrl)) {
    errors.push("El enlace al libro debe ser http(s).");
  }
  for (const [label, url] of [
    ["pasajes", passagesUrl],
    ["lineamientos", guidelinesUrl],
  ] as const) {
    if (url && !isSafeLinkUrl(url)) {
      errors.push(`El enlace de ${label} debe ser http(s).`);
    }
  }
  if (groupEmail && !EMAIL.test(groupEmail)) {
    errors.push("El correo del grupo no es válido.");
  }
  return errors.length > 0
    ? { ok: false, errors }
    : {
        ok: true,
        data: { bookName, bookUrl, passagesUrl, guidelinesUrl, groupEmail },
      };
}

export interface ReadingInput {
  name: string;
  drawAt: Date;
  winnerDeadline: Date;
  eligible1Deadline: Date;
  eligible2Deadline: Date;
  deliveryAt: Date;
  guideSubject: string | null;
  guideDocUrl: string | null;
}

export const DATE_FIELDS = [
  ["drawAt", "Fecha del sorteo"],
  ["winnerDeadline", "Límite del elegido"],
  ["eligible1Deadline", "Límite del primer elegible"],
  ["eligible2Deadline", "Límite del segundo elegible"],
  ["deliveryAt", "Entrega de la lectura"],
] as const;

// Una lectura del cronograma (validarFilaPlanificacion de Planificacion.gs):
// fechas en hora de Bogotá ("AAAA-MM-DDTHH:mm") en orden estricto
// sorteo < elegido < 1.er elegible < 2.º elegible < entrega.
export function parseReadingInput(
  body: Record<string, unknown>,
): Parsed<ReadingInput> {
  const errors: string[] = [];
  const name = str(body.name);
  if (!name) errors.push("Falta el nombre de la lectura.");

  const dates: Partial<Record<(typeof DATE_FIELDS)[number][0], Date>> = {};
  for (const [key, label] of DATE_FIELDS) {
    const d = parseBogotaLocal(body[key]);
    if (d) dates[key] = d;
    else errors.push(`Fecha vacía o inválida: ${label}.`);
  }
  if (Object.keys(dates).length === DATE_FIELDS.length) {
    for (let i = 1; i < DATE_FIELDS.length; i++) {
      const [prev, prevLabel] = DATE_FIELDS[i - 1];
      const [cur, curLabel] = DATE_FIELDS[i];
      if (!((dates[prev] as Date) < (dates[cur] as Date))) {
        errors.push(`«${prevLabel}» debe ser anterior a «${curLabel}».`);
      }
    }
  }

  const guideSubject = str(body.guideSubject) || null;
  const guideDocUrl = str(body.guideDocUrl) || null;
  if (guideDocUrl && !driveFileId(guideDocUrl)) {
    errors.push("La URL del correo guía no es un archivo de Google Drive.");
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      name,
      drawAt: dates.drawAt as Date,
      winnerDeadline: dates.winnerDeadline as Date,
      eligible1Deadline: dates.eligible1Deadline as Date,
      eligible2Deadline: dates.eligible2Deadline as Date,
      deliveryAt: dates.deliveryAt as Date,
      guideSubject,
      guideDocUrl,
    },
  };
}

// ID de un archivo de Drive o Docs a partir de su URL (_extraerIdDoc de
// Correos.gs). El relé lo usa para leer el correo guía.
export function driveFileId(url: string): string | null {
  const m =
    /\/d\/([a-zA-Z0-9_-]{10,})/.exec(url) ??
    /[?&]id=([a-zA-Z0-9_-]{10,})/.exec(url);
  return m ? m[1] : null;
}
