// Dos cosas a la vez, o tan seguidas que no da tiempo a llegar.
//
// **Se dice, y no se impide.** A veces se apunta a sabiendas: quien organiza un congreso está en
// dos sitios. Y lo que en realidad es lo mismo no choca: la predicación dentro del culto, la
// cena con los suegros dentro del rato de familia.
import { igualar } from '@shared/services/contenido/palabras';

import { ambitoDe, claveDe, type Renglon } from '../../models/renglon';
import type { Ocupado } from './ocupado';

export interface Choque {
  /** `encima`: a la misma hora. `sinLlegar`: seguidas, y en medio no da tiempo a ir. */
  readonly clase: 'encima' | 'sinLlegar';
  /** El que empieza antes. */
  readonly uno: Renglon;
  readonly otro: Renglon;
  /** Los que coinciden, o los que faltan para llegar. */
  readonly minutos: number;
  /** No se sabe cuándo acaba el primero: puede que no se junten. */
  readonly quizas: boolean;
}

const igual = (texto: string): string => igualar(texto).trim();

const seHabla = ({ de }: Renglon): boolean => de === 'predicacion' || de === 'ensenanza';
const esUnRato = ({ bloque }: Renglon): boolean => bloque !== undefined;

/** ¿Es una parte de la otra, o la misma apuntada en dos sitios? */
function sonLoMismo(uno: Ocupado, otro: Ocupado): boolean {
  const [a, b] = [uno.renglon, otro.renglon];
  // Dos actos de la iglesia a la vez no los ha puesto quien los lee.
  if (a.de === 'iglesia' && b.de === 'iglesia') return true;
  if (uno.desde === otro.desde && igual(a.titulo) === igual(b.titulo)) return true;
  // Se predica en un culto, y se enseña en una reunión.
  if (seHabla(a) !== seHabla(b)) return !esUnRato(a) && !esUnRato(b);
  if (esUnRato(a) === esUnRato(b)) return false;
  // Dentro de un rato apartado cabe lo que es de lo mismo.
  const [rato, cosa] = esUnRato(a) ? [a, b] : [b, a];
  if (rato.bloque === 'pendientes') return cosa.de === 'tarea';
  const suyo = ambitoDe(rato);
  return suyo !== null && suyo === ambitoDe(cosa) && cosa.de !== 'tarea';
}

/** Los minutos que hacen falta entre acabar una y empezar la otra. */
export function camino(antes: Renglon, despues: Renglon): number {
  if (antes.lugar !== '' && igual(antes.lugar) === igual(despues.lugar)) return 0;
  return Math.max(antes.traslado ?? 0, despues.traslado ?? 0);
}

/** Lo que se junta de un día, por orden. `ocupado` tiene que venir ordenado. */
export function choquesDe(ocupado: readonly Ocupado[]): readonly Choque[] {
  const choques: Choque[] = [];
  ocupado.forEach((uno, i) => {
    for (const otro of ocupado.slice(i + 1)) {
      const entre = otro.desde - uno.hasta;
      const falta = camino(uno.renglon, otro.renglon) - entre;
      if (falta <= 0 || sonLoMismo(uno, otro)) continue;
      choques.push({
        clase: entre < 0 ? 'encima' : 'sinLlegar',
        uno: uno.renglon,
        otro: otro.renglon,
        minutos: entre < 0 ? Math.min(-entre, otro.hasta - otro.desde) : falta,
        quizas: uno.supuesto && otro.desde > uno.desde,
      });
    }
  });
  return choques;
}

/** Los de una cosa que todavía no está guardada, con las que ya hay. */
export const choquesCon = (nuevo: Ocupado, ocupado: readonly Ocupado[]): readonly Choque[] => {
  const clave = claveDe(nuevo.renglon);
  return choquesDe(
    [...ocupado.filter(({ renglon }) => claveDe(renglon) !== clave), nuevo].sort(
      (uno, otro) => uno.desde - otro.desde || uno.hasta - otro.hasta,
    ),
  ).filter(({ uno, otro }) => claveDe(uno) === clave || claveDe(otro) === clave);
};
