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

/** Las que se proponen al terminar un plan de lectura, para quedarse con algo de él. */
const PARA_SEGUIR = [
  { clave: 'orar', categoria: 'oracion', frecuencia: 'daily' },
  { clave: 'leer', categoria: 'lectura', frecuencia: 'daily' },
  { clave: 'pareja', categoria: 'comunidad', frecuencia: 'weekly' },
  { clave: 'familia', categoria: 'comunidad', frecuencia: 'weekly' },
  { clave: 'servir', categoria: 'servicio', frecuencia: 'weekly' },
  { clave: 'cuentas', categoria: 'otro', frecuencia: 'weekly' },
] as const satisfies readonly {
  readonly clave: string;
  readonly categoria: CategoriaHabito;
  readonly frecuencia: Frecuencia;
}[];

export type Idea = (typeof IDEAS)[number] | (typeof PARA_SEGUIR)[number];
export type ClaveDeIdea = Idea['clave'];

/** La que se pide desde otro módulo. `undefined` si no se conoce. */
export const ideaDeHabito = (clave: string | undefined): Idea | undefined =>
  [...IDEAS, ...PARA_SEGUIR].find((idea) => idea.clave === clave);
