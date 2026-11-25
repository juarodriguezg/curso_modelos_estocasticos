import { WEIGHTS } from "./config";

// Mismas fórmulas que aut-sorteo-lecturas/Probabilidades.gs.

export function applyFactor(weight: number, factor: number): number {
  return Math.max(weight * factor, WEIGHTS.MIN);
}

// Recuperación diaria: quien nunca participó o lleva más de
// RECOVERY_AFTER_WEEKS semanas sin participar sube ×RECOVERY, sin pasar del
// peso inicial. Nadie queda por debajo del mínimo.
export function recoveredWeight(
  weight: number,
  lastParticipationAt: Date | null,
  now: Date,
): number {
  const threshold = WEIGHTS.RECOVERY_AFTER_WEEKS * 7 * 24 * 3_600_000;
  const inactive =
    !lastParticipationAt ||
    now.getTime() - lastParticipationAt.getTime() > threshold;
  const next = inactive
    ? Math.min(weight * WEIGHTS.RECOVERY, WEIGHTS.INITIAL)
    : weight;
  return Math.max(next, WEIGHTS.MIN);
}
