import { randomInt } from "node:crypto";
import { CANDIDATES_PER_DRAW, WEIGHTS } from "./config";

// Generador de números en [0, 1). Se inyecta en las pruebas.
export type Rng = () => number;

// randomInt admite como máximo 2^48 - 1.
const RNG_SCALE = 2 ** 48 - 1;
export const cryptoRng: Rng = () => randomInt(RNG_SCALE) / RNG_SCALE;

export class NotEnoughStudentsError extends Error {}

// Ruleta ponderada (como _seleccionarPonderado de Sorteo.gs).
export function weightedPick<T>(
  items: T[],
  weightOf: (item: T) => number,
  rng: Rng,
): T {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0);
  let r = rng() * total;
  for (const item of items) {
    r -= weightOf(item);
    if (r < 0) return item;
  }
  return items[items.length - 1]; // redondeo de punto flotante
}

export interface DrawInput {
  students: string[]; // matrículas activas del curso
  weights: Map<string, number>; // ausente = peso inicial
  rng?: Rng;
  size?: number;
}

// Ganador y elegibles: ruleta ponderada sin reemplazo entre los estudiantes con
// peso > 0, igual que ejecutarSorteo de Sorteo.gs. Las penalizaciones del peso
// son las que reparten las lecturas a lo largo del semestre.
export function drawCandidates({
  students,
  weights,
  rng = cryptoRng,
  size = CANDIDATES_PER_DRAW,
}: DrawInput): string[] {
  const weightOf = (id: string) => weights.get(id) ?? WEIGHTS.INITIAL;
  const pool = students.filter((id) => weightOf(id) > 0);
  if (pool.length < size) {
    throw new NotEnoughStudentsError(
      `Se necesitan al menos ${size} estudiantes activos para sortear (hay ${pool.length})`,
    );
  }
  const chosen: string[] = [];
  for (let k = 0; k < size; k++) {
    const available = pool.filter((id) => !chosen.includes(id));
    chosen.push(weightedPick(available, weightOf, rng));
  }
  return chosen;
}
