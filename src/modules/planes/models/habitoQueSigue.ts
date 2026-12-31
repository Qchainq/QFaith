// Qué hábito continúa lo que se ha vivido en un plan. Terminar uno es buen momento para quedarse
// con algo pequeño, y se propone uno solo: el que mejor le viene.
import type { ClaveDeIdea } from '@modules/habitos/models/ideas';

const DE_CADA_PLAN: Readonly<Record<number, ClaveDeIdea>> = {
  1: 'orar',
  2: 'orar',
  3: 'pareja',
  4: 'familia',
  5: 'servir',
  6: 'llamar',
  7: 'equipo',
  11: 'gracias',
  18: 'equipo',
  19: 'orar',
  22: 'gracias',
  25: 'descansar',
  26: 'cuentas',
  29: 'gracias',
  30: 'llamar',
  31: 'llamar',
  32: 'pareja',
  33: 'pareja',
  34: 'familia',
  35: 'familia',
  36: 'familia',
  38: 'descansar',
  39: 'equipo',
  41: 'llamar',
};

/** Si no hay otro mejor, seguir leyendo. */
export const habitoQueSigue = (numeroDePlan: number): ClaveDeIdea =>
  DE_CADA_PLAN[numeroDePlan] ?? 'leer';
