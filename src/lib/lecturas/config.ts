// Constantes del módulo de lecturas (4.5), portadas de aut-sorteo-lecturas/
// Config.gs. Ningún otro archivo debe repetir estos valores.

// Plazos que se proponen al crear una lectura, relativos al día del sorteo
// (hora de Bogotá). Cada lectura guarda los suyos y se pueden editar.
export const SUGGESTED_DEADLINES = {
  winner: { dayOffset: 0, hour: 23, minute: 59 },
  eligible1: { dayOffset: 1, hour: 12, minute: 0 },
  eligible2: { dayOffset: 1, hour: 18, minute: 0 },
  delivery: { dayOffset: 6, hour: 20, minute: 0 },
} as const;

// Ganador + 2 elegibles; el sorteo necesita al menos este número de
// estudiantes con peso > 0.
export const CANDIDATES_PER_DRAW = 3;

// Sorteos activos (con turnos o abiertos al curso) a la vez en un curso: dos
// cubren el caso de una clase que cae en festivo.
export const MAX_ACTIVE_PER_COURSE = 2;

// Pesos de los sorteos (mismos factores que Config.gs).
export const WEIGHTS = {
  INITIAL: 1.0,
  MIN: 0.1,
  REJECT: 0.5, // rechazó o dejó vencer su turno
  PARTICIPATION: 0.7, // aceptó una lectura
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

export const EMAIL_SIGNATURE = "Sistema automático de Sorteo de Lecturas";
