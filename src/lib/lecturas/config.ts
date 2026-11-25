// Constantes del módulo de lecturas (4.5). Ningún otro archivo debe repetir
// estos valores: cambiar una regla de plazos o de pesos se hace solo aquí.

// Plazo de cada posición de la lista, contado desde el día de publicación en
// hora de Bogotá (RNF-LEC-01). Igual que el sistema anterior en Apps Script:
// publicación el día D → 1.º hasta D 23:59, 2.º hasta D+1 12:00, 3.º hasta D+1
// 18:00. Para el texto literal del requisito, el 3.º sería { dayOffset: 2 }.
export const TURN_DEADLINES = [
  { dayOffset: 0, hour: 23, minute: 59 },
  { dayOffset: 1, hour: 12, minute: 0 },
  { dayOffset: 1, hour: 18, minute: 0 },
] as const;

export const CANDIDATES_PER_LIST = TURN_DEADLINES.length;

// Horas que un capítulo vacante queda abierto a todo el curso (RF-LEC-06).
export const OPEN_HOURS = 24;

// Publicar después de esta hora deja poco plazo al primer candidato: la
// interfaz lo advierte.
export const LATE_PUBLISH_HOUR = 20;

// Pesos de los sorteos (mismos factores que aut-sorteo-lecturas/Config.gs).
export const WEIGHTS = {
  INITIAL: 1.0,
  MIN: 0.1,
  REJECT: 0.5, // rechazó o dejó vencer su turno
  PARTICIPATION: 0.7, // aceptó un capítulo
  FAILURE: 0.5, // aceptó y no cumplió
  RECOVERY: 1.1, // por día, si lleva tiempo sin participar
  RECOVERY_AFTER_WEEKS: 3,
} as const;

// Cola de correos que vacía el relé de Apps Script.
export const EMAIL = {
  BATCH: 20,
  LEASE_MINUTES: 10,
  MAX_ATTEMPTS: 5,
  PURGE_SENT_DAYS: 90,
} as const;
