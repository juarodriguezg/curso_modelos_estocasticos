import { describe, expect, it } from "vitest";
import { WEIGHTS } from "./config";
import { escapeHtml, lastNameFirst } from "./correos";
import { applyFactor, recoveredWeight } from "./pesos";
import {
  endOfBogotaDay,
  parseBogotaLocal,
  suggestDeadlines,
  toBogotaLocal,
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
