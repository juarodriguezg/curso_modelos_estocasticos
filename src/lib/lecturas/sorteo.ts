import { randomInt } from "node:crypto";
import { CANDIDATES_PER_LIST, WEIGHTS } from "./config";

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

// Candidatos ya sorteados en el curso, en orden cronológico (por publicación y
// posición). Sirve para el ciclo y para contar posiciones ocupadas.
export interface PastCandidate {
  studentId: string;
  position: number; // 1..3
}

// Estudiantes que ya fueron candidatos en el ciclo vigente. El ciclo se
// reinicia cuando todos los estudiantes activos fueron candidatos al menos una
// vez; los candidatos que siguen en la misma lista ya cuentan para el ciclo
// nuevo (RF-LEC-03).
export function currentCycle(
  students: string[],
  history: PastCandidate[],
): Set<string> {
  const active = new Set(students);
  let cycle = new Set<string>();
  for (const { studentId } of history) {
    if (!active.has(studentId)) continue;
    cycle.add(studentId);
    if (cycle.size === active.size) cycle = new Set();
  }
  return cycle;
}

export interface DrawInput {
  students: string[]; // matrículas activas del curso
  history: PastCandidate[];
  weights: Map<string, number>; // ausente = peso inicial
  rng?: Rng;
  size?: number;
}

// Lista ordenada de candidatos (RF-LEC-03):
// 1. Elegibles: activos que no han sido candidatos en el ciclo vigente. Si se
//    acaban, se completa con el resto del curso (inicio del ciclo siguiente).
// 2. Para la posición k, entre los elegibles, los que menos veces han ocupado la
//    posición k en el curso (0 = "no la han ocupado").
// 3. Entre ellos, elección ponderada por peso (penalizaciones). Con pesos
//    iguales es un sorteo uniforme. Nunca se repite un estudiante en la lista.
export function drawCandidates({
  students,
  history,
  weights,
  rng = cryptoRng,
  size = CANDIDATES_PER_LIST,
}: DrawInput): string[] {
  if (students.length < size) {
    throw new NotEnoughStudentsError(
      `Se necesitan al menos ${size} estudiantes activos para sortear`,
    );
  }

  const positionCounts = new Map<string, number[]>();
  for (const { studentId, position } of history) {
    const counts = positionCounts.get(studentId) ?? Array(size).fill(0);
    if (position >= 1 && position <= size) counts[position - 1] += 1;
    positionCounts.set(studentId, counts);
  }
  const countAt = (id: string, k: number) => positionCounts.get(id)?.[k] ?? 0;
  const weightOf = (id: string) =>
    Math.max(weights.get(id) ?? WEIGHTS.INITIAL, WEIGHTS.MIN);

  const cycle = currentCycle(students, history);
  let pool = students.filter((id) => !cycle.has(id));
  const chosen: string[] = [];

  for (let k = 0; k < size; k++) {
    let available = pool.filter((id) => !chosen.includes(id));
    if (available.length === 0) {
      // Ciclo agotado: el resto de la lista abre el ciclo siguiente.
      pool = students;
      available = pool.filter((id) => !chosen.includes(id));
    }
    const min = Math.min(...available.map((id) => countAt(id, k)));
    const tier = available.filter((id) => countAt(id, k) === min);
    chosen.push(weightedPick(tier, weightOf, rng));
  }
  return chosen;
}
