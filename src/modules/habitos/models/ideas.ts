import type { CategoriaHabito, Frecuencia } from './habito';

/** Hábitos que se proponen. El nombre está en `habitos.ideas`, y se puede cambiar. */
export const IDEAS = [
  { clave: 'salmo', categoria: 'lectura', frecuencia: 'daily' },
  { clave: 'gracias', categoria: 'gratitud', frecuencia: 'daily' },
  { clave: 'equipo', categoria: 'oracion', frecuencia: 'daily' },
  { clave: 'llamar', categoria: 'comunidad', frecuencia: 'weekly' },
  { clave: 'descansar', categoria: 'descanso', frecuencia: 'weekly' },
] as const satisfies readonly {
  readonly clave: string;
  readonly categoria: CategoriaHabito;
  readonly frecuencia: Frecuencia;
}[];

export type Idea = (typeof IDEAS)[number];
