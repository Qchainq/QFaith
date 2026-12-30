// Hacer el bosquejo por bloques: añadir, mover, duplicar y quitar, con vuelta atrás.
//
// Ninguna guarda nada: devuelven cómo queda la lista, y de guardarla se encarga la parada.
import {
  MAXIMO_DE_BLOQUES,
  type Bloque,
  type ClaseDeBloque,
} from '@shared/services/contenido/predicacion';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

export type Bloques = readonly Bloque[];

export const bloqueNuevo = (clase: ClaseDeBloque, con: Partial<Bloque> = {}): Bloque => ({
  id: generarUuid(),
  clase,
  titulo: '',
  texto: '',
  pasajes: [],
  minutos: null,
  deIlustracion: null,
  guia: '',
  ...con,
});

export const cabeOtroBloque = (bloques: Bloques): boolean => bloques.length < MAXIMO_DE_BLOQUES;

/** Lo pone detrás de `trasId`, o al final si no se dice. Si no cabe, queda como estaba. */
export function anadirBloque(bloques: Bloques, nuevo: Bloque, trasId?: string | null): Bloques {
  if (!cabeOtroBloque(bloques)) return bloques;
  if (trasId === null) return [nuevo, ...bloques];
  const tras = bloques.findIndex(({ id }) => id === trasId);
  const donde = tras === -1 ? bloques.length : tras + 1;
  return [...bloques.slice(0, donde), nuevo, ...bloques.slice(donde)];
}

export const cambiarBloque = (
  bloques: Bloques,
  id: string,
  cambio: Partial<Omit<Bloque, 'id'>>,
): Bloques => bloques.map((bloque) => (bloque.id === id ? { ...bloque, ...cambio } : bloque));

/** `-1` es subirlo y `1`, bajarlo. En la punta no se mueve. */
export function moverBloque(bloques: Bloques, id: string, hacia: -1 | 1): Bloques {
  const desde = bloques.findIndex((bloque) => bloque.id === id);
  const [uno, otro] = [bloques[desde], bloques[desde + hacia]];
  if (uno === undefined || otro === undefined) return bloques;
  return bloques.map((bloque, i) => (i === desde ? otro : i === desde + hacia ? uno : bloque));
}

/** Uno igual, justo detrás. */
export function duplicarBloque(bloques: Bloques, id: string): Bloques {
  const cual = bloques.find((bloque) => bloque.id === id);
  return cual === undefined ? bloques : anadirBloque(bloques, { ...cual, id: generarUuid() }, id);
}

/** Lo que hace falta para deshacer que se quitara. */
export interface BloqueQuitado {
  readonly bloque: Bloque;
  /** Los que tenía delante, del más cercano al primero. */
  readonly delante: readonly string[];
}

export function quitarBloque(
  bloques: Bloques,
  id: string,
): { readonly bloques: Bloques; readonly quitado: BloqueQuitado | null } {
  const donde = bloques.findIndex((bloque) => bloque.id === id);
  const bloque = bloques[donde];
  if (bloque === undefined) return { bloques, quitado: null };
  return {
    bloques: bloques.filter((uno) => uno !== bloque),
    quitado: {
      bloque,
      delante: bloques
        .slice(0, donde)
        .map((uno) => uno.id)
        .reverse(),
    },
  };
}

/**
 * Lo devuelve a su sitio: detrás del que tenía delante, aunque mientras tanto se hayan
 * movido o quitado otros.
 */
export function devolverBloque(bloques: Bloques, { bloque, delante }: BloqueQuitado): Bloques {
  if (bloques.some(({ id }) => id === bloque.id)) return bloques;
  const tras = delante.find((id) => bloques.some((uno) => uno.id === id));
  return anadirBloque(bloques, bloque, tras ?? null);
}

/** ¿Hay algo escrito, o solo los huecos que puso una forma? */
export const tieneAlgo = ({ titulo, texto, pasajes }: Bloque): boolean =>
  titulo.trim() !== '' || texto.trim() !== '' || pasajes.length > 0;
