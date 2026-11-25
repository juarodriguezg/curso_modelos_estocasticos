import { describe, expect, it } from "vitest";
import { WEIGHTS } from "./config";
import { applyFactor, recoveredWeight } from "./pesos";
import { bogotaHour, openUntilFrom, turnDeadlines } from "./plazos";
import {
  cryptoRng,
  currentCycle,
  drawCandidates,
  NotEnoughStudentsError,
  type PastCandidate,
  type Rng,
  weightedPick,
} from "./sorteo";

// Generador determinista (LCG) para las pruebas.
function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const students = ["a", "b", "c", "d", "e"];

describe("plazos (hora de Bogotá, UTC-5)", () => {
  it("publicación a las 08:00 del lunes", () => {
    // Lunes 24-nov-2026 08:00 Bogotá = 13:00 UTC
    const [d1, d2, d3] = turnDeadlines(new Date("2026-11-24T13:00:00Z"));
    expect(d1.toISOString()).toBe("2026-11-25T04:59:00.000Z"); // lun 23:59
    expect(d2.toISOString()).toBe("2026-11-25T17:00:00.000Z"); // mar 12:00
    expect(d3.toISOString()).toBe("2026-11-25T23:00:00.000Z"); // mar 18:00
  });

  it("publicación a las 23:30: el día de Bogotá, no el de UTC", () => {
    // Lunes 23:30 Bogotá = martes 04:30 UTC
    const [d1] = turnDeadlines(new Date("2026-11-25T04:30:00Z"));
    expect(d1.toISOString()).toBe("2026-11-25T04:59:00.000Z");
  });

  it("fin de mes", () => {
    const [, d2] = turnDeadlines(new Date("2026-11-30T15:00:00Z"));
    expect(d2.toISOString()).toBe("2026-12-01T17:00:00.000Z");
  });

  it("apertura de 24 h y hora local", () => {
    const vacant = new Date("2026-11-25T23:00:00Z");
    expect(openUntilFrom(vacant).toISOString()).toBe(
      "2026-11-26T23:00:00.000Z",
    );
    expect(bogotaHour(new Date("2026-11-25T01:30:00Z"))).toBe(20);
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
    const recent = new Date("2026-11-20T12:00:00Z");
    const old = new Date("2026-10-01T12:00:00Z");
    expect(recoveredWeight(0.5, recent, now)).toBe(0.5);
    expect(recoveredWeight(0.5, old, now)).toBeCloseTo(0.55);
    expect(recoveredWeight(0.5, null, now)).toBeCloseTo(0.55);
    expect(recoveredWeight(0.95, null, now)).toBe(1);
  });
});

describe("ciclo", () => {
  it("se reinicia cuando todos fueron candidatos", () => {
    const h = (ids: string): PastCandidate[] =>
      ids
        .split("")
        .map((studentId, i) => ({ studentId, position: (i % 3) + 1 }));
    expect([...currentCycle(students, h("abc"))].sort()).toEqual([
      "a",
      "b",
      "c",
    ]);
    // a b c | d e (ciclo completo) | a → ciclo nuevo con a
    expect([...currentCycle(students, h("abcdea"))]).toEqual(["a"]);
  });

  it("ignora a quienes ya no están matriculados", () => {
    expect(
      currentCycle(["a", "b"], [{ studentId: "z", position: 1 }]).size,
    ).toBe(0);
  });
});

describe("sorteo", () => {
  it("lista de 3 sin repetidos y solo con elegibles del ciclo", () => {
    const history: PastCandidate[] = [
      { studentId: "a", position: 1 },
      { studentId: "b", position: 2 },
    ];
    for (let seed = 1; seed < 200; seed++) {
      const list = drawCandidates({
        students,
        history,
        weights: new Map(),
        rng: seeded(seed),
      });
      expect(new Set(list).size).toBe(3);
      expect(list).not.toContain("a");
      expect(list).not.toContain("b");
    }
  });

  it("fin de ciclo: primero los que faltan, luego el resto", () => {
    const history: PastCandidate[] = "abcd"
      .split("")
      .map((studentId, i) => ({ studentId, position: (i % 3) + 1 }));
    for (let seed = 1; seed < 100; seed++) {
      const list = drawCandidates({
        students,
        history,
        weights: new Map(),
        rng: seeded(seed),
      });
      expect(list[0]).toBe("e");
      expect(new Set(list).size).toBe(3);
    }
  });

  it("la posición k prefiere a quien no la ha ocupado", () => {
    // Ciclo nuevo (todos fueron candidatos una vez); a y b ya fueron primeros.
    const history: PastCandidate[] = [
      { studentId: "a", position: 1 },
      { studentId: "c", position: 2 },
      { studentId: "d", position: 3 },
      { studentId: "b", position: 1 },
      { studentId: "e", position: 2 },
    ];
    for (let seed = 1; seed < 100; seed++) {
      const [first] = drawCandidates({
        students,
        history,
        weights: new Map(),
        rng: seeded(seed),
      });
      expect(["c", "d", "e"]).toContain(first);
    }
  });

  it("menos de 3 estudiantes: error", () => {
    expect(() =>
      drawCandidates({ students: ["a", "b"], history: [], weights: new Map() }),
    ).toThrow(NotEnoughStudentsError);
  });

  it("el generador criptográfico por defecto funciona", () => {
    for (let i = 0; i < 100; i++) {
      const x = cryptoRng();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(
      drawCandidates({ students, history: [], weights: new Map() }),
    ).toHaveLength(3);
  });

  it("la frecuencia ponderada se acerca a la teórica", () => {
    const rng = seeded(42);
    const items = ["x", "y"];
    const w = new Map([
      ["x", 1],
      ["y", 0.25],
    ]);
    let x = 0;
    const runs = 10_000;
    for (let i = 0; i < runs; i++) {
      if (weightedPick(items, (id) => w.get(id) ?? 1, rng) === "x") x++;
    }
    expect(x / runs).toBeGreaterThan(0.77);
    expect(x / runs).toBeLessThan(0.83); // teórico 0,8
  });

  it("un peso penalizado baja la probabilidad de ser primero", () => {
    const weights = new Map([["a", WEIGHTS.MIN]]);
    let a = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const [first] = drawCandidates({
        students,
        history: [],
        weights,
        rng: seeded(seed),
      });
      if (first === "a") a++;
    }
    // teórico 0,1 / 4,1 ≈ 2,4 %
    expect(a / 2000).toBeLessThan(0.06);
  });
});
