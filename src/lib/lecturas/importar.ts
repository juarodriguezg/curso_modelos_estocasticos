import { parse } from "csv-parse/sync";
import { parseBogotaLocal, suggestDeadlines, toBogotaLocal } from "./plazos";
import {
  DATE_FIELDS,
  parseReadingInput,
  type ReadingInput,
} from "./validacion";

// Importación del cronograma del semestre desde un CSV con las columnas de la
// hoja "Planificación" del sistema anterior (aut-sorteo-lecturas). Se puede
// exportar esa hoja tal cual: "Liberar al Curso" se ignora.

export const MAX_IMPORT_ROWS = 200;

// Columnas reconocidas (encabezado normalizado → campo). Solo nombre y fecha
// del sorteo son obligatorias; los plazos vacíos toman los valores sugeridos.
const COLUMNS: Record<string, keyof RawRow> = {
  "nombre de lectura": "name",
  nombre: "name",
  lectura: "name",
  "fecha de sorteo": "drawAt",
  "fecha del sorteo": "drawAt",
  sorteo: "drawAt",
  "limite elegido": "winnerDeadline",
  "limite del elegido": "winnerDeadline",
  "limite primer elegible": "eligible1Deadline",
  "limite 1er elegible": "eligible1Deadline",
  "limite segundo elegible": "eligible2Deadline",
  "limite 2do elegible": "eligible2Deadline",
  "fecha limite entrega lectura": "deliveryAt",
  "entrega de la lectura": "deliveryAt",
  entrega: "deliveryAt",
  "asunto del correo guia": "guideSubject",
  "asunto correo guia": "guideSubject",
  "url correo guia": "guideDocUrl",
  "url del correo guia": "guideDocUrl",
  "correo guia": "guideDocUrl",
};

interface RawRow {
  name: string;
  drawAt: string;
  winnerDeadline: string;
  eligible1Deadline: string;
  eligible2Deadline: string;
  deliveryAt: string;
  guideSubject: string;
  guideDocUrl: string;
}

function normalizeHeader(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[.º°]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Fecha y hora de Bogotá a "AAAA-MM-DDTHH:mm". Acepta el formato de Google
// Sheets en español ("18/07/2026 15:00:00", "18/07/2026 15:00") y el ISO
// ("2026-07-18 15:00", "2026-07-18T15:00"). Devuelve "" si viene vacía y el
// texto original si no se reconoce (la validación lo reporta).
export function normalizeDateTime(value: string): string {
  const v = value.trim();
  if (!v) return "";
  const dmy =
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})(?::\d{2})?$/.exec(v);
  if (dmy) {
    const [, d, m, y, h, mi] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T${h.padStart(2, "0")}:${mi}`;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::\d{2})?$/.exec(
    v,
  );
  if (iso) {
    const [, y, m, d, h, mi] = iso;
    return `${y}-${m}-${d}T${h.padStart(2, "0")}:${mi}`;
  }
  return v;
}

export interface ImportRow {
  line: number; // línea del archivo (1 = encabezado)
  name: string;
  input: Record<string, string>; // fechas ya normalizadas (para mostrarlas)
  result: { ok: true; data: ReadingInput } | { ok: false; errors: string[] };
}

export type ParseResult =
  | { ok: true; rows: ImportRow[]; ignoredColumns: string[] }
  | { ok: false; error: string };

// Lee el CSV (separado por comas o punto y coma) y valida cada fila con las
// mismas reglas que el formulario de la página.
export function parseScheduleCsv(text: string): ParseResult {
  let records: string[][];
  try {
    records = parse(text, {
      bom: true,
      delimiter: [",", ";"],
      relax_column_count: true,
      skip_empty_lines: true,
      trim: true,
    });
  } catch {
    return { ok: false, error: "El archivo no es un CSV válido" };
  }
  if (records.length < 2) {
    return { ok: false, error: "El CSV no tiene filas de lecturas" };
  }
  if (records.length - 1 > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      error: `El CSV tiene más de ${MAX_IMPORT_ROWS} filas`,
    };
  }

  const header = records[0];
  const fields = header.map((h) => COLUMNS[normalizeHeader(h)] ?? null);
  if (!fields.includes("name") || !fields.includes("drawAt")) {
    return {
      ok: false,
      error:
        "Faltan las columnas obligatorias «Nombre de Lectura» y «Fecha de Sorteo»",
    };
  }
  const ignoredColumns = header.filter((_, i) => fields[i] === null);

  const rows: ImportRow[] = [];
  records.slice(1).forEach((cells, i) => {
    const raw: Partial<RawRow> = {};
    fields.forEach((field, col) => {
      if (field && !raw[field]) raw[field] = (cells[col] ?? "").trim();
    });
    if (!Object.values(raw).some(Boolean)) return; // fila vacía

    const input: Record<string, string> = {
      name: raw.name ?? "",
      drawAt: normalizeDateTime(raw.drawAt ?? ""),
      winnerDeadline: normalizeDateTime(raw.winnerDeadline ?? ""),
      eligible1Deadline: normalizeDateTime(raw.eligible1Deadline ?? ""),
      eligible2Deadline: normalizeDateTime(raw.eligible2Deadline ?? ""),
      deliveryAt: normalizeDateTime(raw.deliveryAt ?? ""),
      guideSubject: raw.guideSubject ?? "",
      guideDocUrl: raw.guideDocUrl ?? "",
    };

    // Plazos vacíos: los sugeridos a partir de la fecha del sorteo.
    const draw = parseBogotaLocal(input.drawAt);
    if (draw) {
      const s = suggestDeadlines(draw);
      for (const k of [
        "winnerDeadline",
        "eligible1Deadline",
        "eligible2Deadline",
        "deliveryAt",
      ] as const) {
        if (!input[k]) input[k] = toBogotaLocal(s[k]);
      }
    }

    // Sin fecha de sorteo válida no hay plazos sugeridos: no se reporta cada
    // plazo vacío por separado, solo la fecha del sorteo.
    let result = parseReadingInput(input);
    if (!draw && !result.ok) {
      const emptyLabels = DATE_FIELDS.filter(
        ([key]) => key !== "drawAt" && !input[key],
      ).map(([, label]) => `Fecha vacía o inválida: ${label}.`);
      result = {
        ok: false,
        errors: result.errors.filter((e) => !emptyLabels.includes(e)),
      };
    }

    rows.push({ line: i + 2, name: input.name, input, result });
  });

  if (rows.length === 0) {
    return { ok: false, error: "El CSV no tiene filas de lecturas" };
  }
  return { ok: true, rows, ignoredColumns };
}
