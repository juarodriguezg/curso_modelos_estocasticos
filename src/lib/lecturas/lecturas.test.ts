import { describe, expect, it } from "vitest";
import { WEIGHTS } from "./config";
import {
  announcementEmail,
  confirmedEmail,
  escapeHtml,
  lastNameFirst,
  openCourseEmail,
  waitingEmail,
} from "./correos";
import { normalizeDateTime, parseScheduleCsv } from "./importar";
import { applyFactor, recoveredWeight } from "./pesos";
import { CSV_TEMPLATE } from "./plantilla";
import {
  earliest,
  endOfBogotaDay,
  parseBogotaLocal,
  suggestDeadlines,
  toBogotaLocal,
  withPeriod,
} from "./plazos";
import { currentCandidate, deadlineFor } from "./proceso";
import {
  cryptoRng,
  drawCandidates,
  NotEnoughStudentsError,
  type Rng,
  weightedPick,
} from "./sorteo";
import { driveFileId, parseReadingInput } from "./validacion";

// Generador determinista (LCG) para las pruebas.
function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const students = ["a", "b", "c", "d", "e"];

describe("fechas en hora de Bogotá (UTC-5)", () => {
  it("ida y vuelta de datetime-local", () => {
    const d = parseBogotaLocal("2026-11-24T23:59");
    expect(d?.toISOString()).toBe("2026-11-25T04:59:00.000Z");
    expect(toBogotaLocal(d as Date)).toBe("2026-11-24T23:59");
  });

  it("rechaza fechas imposibles o mal formadas", () => {
    expect(parseBogotaLocal("2026-02-30T10:00")).toBeNull();
    expect(parseBogotaLocal("2026-11-24T25:00")).toBeNull();
    expect(parseBogotaLocal("24/11/2026 10:00")).toBeNull();
  });

  it("plazos sugeridos como Planificación: 23:59, 12:00, 18:00 y entrega +6 días", () => {
    const s = suggestDeadlines(parseBogotaLocal("2026-11-30T08:00") as Date);
    expect(toBogotaLocal(s.winnerDeadline)).toBe("2026-11-30T23:59");
    expect(toBogotaLocal(s.eligible1Deadline)).toBe("2026-12-01T12:00");
    expect(toBogotaLocal(s.eligible2Deadline)).toBe("2026-12-01T18:00");
    expect(toBogotaLocal(s.deliveryAt)).toBe("2026-12-06T20:00");
  });

  it("fin del último día del periodo", () => {
    const end = endOfBogotaDay(new Date("2026-11-28T00:00:00Z"));
    expect(toBogotaLocal(end)).toBe("2026-11-29T00:00");
  });
});

describe("validación del cronograma (validarFilaPlanificacion)", () => {
  const row = {
    name: "Vigésima sexta lectura",
    drawAt: "2026-11-30T08:00",
    winnerDeadline: "2026-11-30T23:59",
    eligible1Deadline: "2026-12-01T12:00",
    eligible2Deadline: "2026-12-01T18:00",
    deliveryAt: "2026-12-06T20:00",
    guideSubject: "Material de lectura",
    guideDocUrl: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view",
  };

  it("fila válida", () => {
    expect(parseReadingInput(row).ok).toBe(true);
  });

  it("orden estricto de fechas", () => {
    const r = parseReadingInput({ ...row, winnerDeadline: "2026-11-30T07:00" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toContain("Fecha del sorteo");
  });

  it("nombre y fechas obligatorios; correo guía opcional", () => {
    const r = parseReadingInput({ ...row, name: "", deliveryAt: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(2);
    expect(
      parseReadingInput({ ...row, guideSubject: "", guideDocUrl: "" }).ok,
    ).toBe(true);
  });

  it("URL del correo guía de Drive", () => {
    expect(
      driveFileId("https://docs.google.com/document/d/1AbCdEfGhIjKl/edit"),
    ).toBe("1AbCdEfGhIjKl");
    expect(driveFileId("https://drive.google.com/open?id=1AbCdEfGhIjKl")).toBe(
      "1AbCdEfGhIjKl",
    );
    expect(
      parseReadingInput({ ...row, guideDocUrl: "https://ejemplo.com" }).ok,
    ).toBe(false);
  });
});

describe("turnos", () => {
  const r = {
    winnerDeadline: new Date(1),
    eligible1Deadline: new Date(2),
    eligible2Deadline: new Date(3),
  };
  it("plazo por posición y turno vigente", () => {
    expect(deadlineFor(r, 1).getTime()).toBe(1);
    expect(deadlineFor(r, 3).getTime()).toBe(3);
    expect(
      currentCandidate([
        { id: 1, status: "EXPIRED" },
        { id: 2, status: "PENDING" },
        { id: 3, status: "PENDING" },
      ])?.id,
    ).toBe(2);
  });
});

describe("pesos (Probabilidades.gs)", () => {
  it("factores y mínimo", () => {
    expect(applyFactor(1, WEIGHTS.REJECT)).toBe(0.5);
    expect(applyFactor(1, WEIGHTS.PARTICIPATION)).toBeCloseTo(0.7);
    expect(applyFactor(0.15, WEIGHTS.REJECT)).toBe(WEIGHTS.MIN);
  });

  it("recuperación solo si lleva 3 semanas sin participar, con tope 1", () => {
    const now = new Date("2026-11-24T12:00:00Z");
    expect(recoveredWeight(0.5, new Date("2026-11-20T12:00:00Z"), now)).toBe(
      0.5,
    );
    expect(
      recoveredWeight(0.5, new Date("2026-10-01T12:00:00Z"), now),
    ).toBeCloseTo(0.55);
    expect(recoveredWeight(0.5, null, now)).toBeCloseTo(0.55);
    expect(recoveredWeight(0.95, null, now)).toBe(1);
  });
});

describe("sorteo ponderado (_seleccionarPonderado)", () => {
  it("3 distintos; quien tiene peso 0 no participa", () => {
    const weights = new Map([["a", 0]]);
    for (let seed = 1; seed < 300; seed++) {
      const list = drawCandidates({ students, weights, rng: seeded(seed) });
      expect(new Set(list).size).toBe(3);
      expect(list).not.toContain("a");
    }
  });

  it("menos de 3 con peso > 0: error", () => {
    expect(() =>
      drawCandidates({
        students: ["a", "b", "c"],
        weights: new Map([["c", 0]]),
      }),
    ).toThrow(NotEnoughStudentsError);
  });

  it("la frecuencia de ganador sigue los pesos", () => {
    const weights = new Map([["a", WEIGHTS.MIN]]);
    let a = 0;
    const runs = 4000;
    for (let seed = 1; seed <= runs; seed++) {
      const [first] = drawCandidates({ students, weights, rng: seeded(seed) });
      if (first === "a") a++;
    }
    // teórico 0,1 / 4,1 ≈ 2,4 %
    expect(a / runs).toBeLessThan(0.05);
  });

  it("ruleta: 1 contra 0,25 → ~80 %", () => {
    const rng = seeded(42);
    const w = new Map([
      ["x", 1],
      ["y", 0.25],
    ]);
    let x = 0;
    for (let i = 0; i < 10_000; i++) {
      if (weightedPick(["x", "y"], (id) => w.get(id) ?? 1, rng) === "x") x++;
    }
    expect(x / 10_000).toBeGreaterThan(0.77);
    expect(x / 10_000).toBeLessThan(0.83);
  });

  it("el generador criptográfico por defecto funciona", () => {
    const x = cryptoRng();
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(1);
    expect(drawCandidates({ students, weights: new Map() })).toHaveLength(3);
  });
});

describe("correos", () => {
  it("nombre como en ME01 y escape HTML", () => {
    expect(
      lastNameFirst({
        firstName: "Ana",
        lastName: "Pérez Gil",
        name: null,
        email: "x",
      }),
    ).toBe("Pérez Gil, Ana");
    expect(escapeHtml(`<b>"x"&`)).toBe("&lt;b&gt;&quot;x&quot;&amp;");
  });
});

describe("importar cronograma (CSV de Planificación)", () => {
  it("formatos de fecha de Sheets en español e ISO", () => {
    expect(normalizeDateTime("18/07/2026 15:00:00")).toBe("2026-07-18T15:00");
    expect(normalizeDateTime("8/7/2026 9:05")).toBe("2026-07-08T09:05");
    expect(normalizeDateTime("2026-07-18 15:00")).toBe("2026-07-18T15:00");
    expect(normalizeDateTime("")).toBe("");
    expect(normalizeDateTime("mañana")).toBe("mañana");
  });

  it("lee la hoja Planificación exportada e ignora «Liberar al Curso»", () => {
    const csv = [
      "Nombre de Lectura,Fecha de Sorteo,Límite Elegido,Límite Primer Elegible,Límite Segundo Elegible,Liberar al Curso,Asunto del Correo Guía,URL Correo Guía,Fecha Límite Entrega Lectura",
      "Día 1,18/07/2026 15:00:00,18/07/2026 17:00:00,18/07/2026 19:00:00,18/07/2026 21:00:00,18/07/2026 23:00:00,Asunto 1,https://docs.google.com/document/d/1AbCdEfGhIjKl/edit,24/07/2026 20:00:00",
      "Inválida,25/07/2026 10:00:00,25/07/2026 09:00:00,25/07/2026 12:00:00,25/07/2026 18:00:00,26/07/2026 08:00:00,Asunto,https://docs.google.com/document/d/1AbCdEfGhIjKl/edit,27/07/2026 20:00:00",
    ].join("\n");
    const r = parseScheduleCsv(csv);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ignoredColumns).toEqual(["Liberar al Curso"]);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].result.ok).toBe(true);
    expect(r.rows[0].input.deliveryAt).toBe("2026-07-24T20:00");
    expect(r.rows[1].result.ok).toBe(false);
    expect(r.rows[1].line).toBe(3);
  });

  it("punto y coma y plazos vacíos → sugeridos", () => {
    const r = parseScheduleCsv(
      "Nombre de Lectura;Fecha de Sorteo\nSegunda;2027-02-09 08:00\n",
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows[0].input.winnerDeadline).toBe("2027-02-09T23:59");
    expect(r.rows[0].input.deliveryAt).toBe("2027-02-15T20:00");
    expect(r.rows[0].result.ok).toBe(true);
  });

  it("sin columnas obligatorias o vacío: error claro", () => {
    expect(parseScheduleCsv("Lectura,Asunto\nX,Y").ok).toBe(false);
    expect(parseScheduleCsv("Nombre de Lectura,Fecha de Sorteo\n").ok).toBe(
      false,
    );
  });

  it("la plantilla es válida", () => {
    const r = parseScheduleCsv(CSV_TEMPLATE);
    expect(r.ok && r.rows.every((x) => x.result.ok)).toBe(true);
  });
});

describe("importar: fecha de sorteo inválida", () => {
  it("un solo error si los plazos venían vacíos", () => {
    const r = parseScheduleCsv(
      "Nombre de Lectura,Fecha de Sorteo\nMala,30/02/2027 08:00\n",
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const res = r.rows[0].result;
    expect(res.ok).toBe(false);
    if (!res.ok)
      expect(res.errors).toEqual(["Fecha vacía o inválida: Fecha del sorteo."]);
  });
});

describe("puntuación de fechas y fin de la fase abierta", () => {
  it("withPeriod no duplica el punto de «p. m.»", () => {
    expect(withPeriod("lunes, 4 de enero, 8:00 p. m.")).toBe(
      "lunes, 4 de enero, 8:00 p. m.",
    );
    expect(withPeriod("sin hora")).toBe("sin hora.");
  });

  it("ningún correo con fecha termina en doble punto", () => {
    const r = { name: "Lectura" };
    const d = new Date("2027-01-04T01:00:00Z"); // 8:00 p. m. en Bogotá
    const htmls = [
      waitingEmail(r, 2, d, d).html,
      announcementEmail(r, {
        winner: "A",
        eligible1: "B",
        eligible2: "C",
        deliveryAt: d,
        guidelinesUrl: null,
        passagesUrl: null,
      }).html,
      confirmedEmail(r, {
        deliveryAt: d,
        bookUrl: "https://x.co",
        passagesUrl: null,
      }).html,
      openCourseEmail(r, d).html,
    ];
    for (const html of htmls) {
      expect(html.replace(/<[^>]+>/g, "")).not.toMatch(/m\.\./);
    }
  });

  it("la fase abierta cierra en lo que llegue primero", () => {
    const fin = new Date("2026-11-29T04:59:59Z");
    expect(earliest(new Date("2027-02-02T13:00:00Z"), fin)).toBe(fin);
    const antes = new Date("2026-11-20T13:00:00Z");
    expect(earliest(antes, fin)).toBe(antes);
    expect(earliest(null, fin)).toBe(fin);
  });
});
