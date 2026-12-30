// Preparar algo para predicar o enseñar, marcar lo que falta y volver a darlo otro día.
import { ErrorApp } from '@shared/errores/erroresApp';
import { diaDe } from '@shared/i18n/fechas';
import type { Paso } from '@shared/services/contenido/lider';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { aHora } from '@shared/services/notificaciones/programacion';

import {
  LARGO_DE_LA_IDEA,
  LARGO_DEL_BOSQUEJO,
  LARGO_DEL_LUGAR,
  LARGO_DEL_TITULO,
  type BorradorPredicacion,
  type ContenidoPredicacion,
  type Predicacion,
} from '../models/predicacion';
import { juntarPasos, type CambioDePasos } from './pasos';

function noVale(falta: string): never {
  throw new ErrorApp({
    codigo: 'PREDICACION_INVALIDA',
    categoria: 'validacion',
    claveMensaje: `predicaciones.errores.${falta}`,
    puedeReintentarse: false,
  });
}

/** Lo escrito, comprobado y listo para guardar. Lanza si no vale. */
export function prepararContenido({
  id: _,
  marca: __,
  ...borrador
}: BorradorPredicacion): ContenidoPredicacion {
  const titulo = borrador.titulo.trim();
  const lugar = borrador.lugar.trim();
  const idea = borrador.idea.trim();
  const bosquejo = borrador.bosquejo.trim();
  if (titulo === '') noVale('sinTitulo');
  if (titulo.length > LARGO_DEL_TITULO) noVale('tituloLargo');
  if (lugar.length > LARGO_DEL_LUGAR) noVale('lugarLargo');
  if (idea.length > LARGO_DE_LA_IDEA) noVale('ideaLarga');
  if (bosquejo.length > LARGO_DEL_BOSQUEJO) noVale('bosquejoLargo');
  return {
    ...borrador,
    titulo,
    lugar,
    idea,
    bosquejo,
    // Sin día no hay a qué hora, ni de qué avisar.
    ...(borrador.fecha === null ? { hora: null, aviso: null } : {}),
  };
}

/**
 * Cambia solo los pasos, sobre lo que haya guardado en este momento.
 *
 * Mientras se tenían delante ha podido llegar de otro teléfono un bosquejo nuevo, u otro
 * paso marcado: guardar lo que tenía la pantalla lo borraría (invariante 5).
 */
export async function guardarPasos(
  {
    obtener,
    escribir,
  }: {
    readonly obtener: (id: string) => Promise<Predicacion | null>;
    readonly escribir: (id: string, contenido: ContenidoPredicacion) => Promise<Predicacion>;
  },
  id: string,
  cambio: CambioDePasos,
): Promise<Predicacion> {
  const vigente = await loQueHay(obtener, id);
  return escribir(id, { ...vigente, pasos: [...juntarPasos(cambio, vigente.pasos)] });
}

/** Lo guardado. Si se quitó en otro teléfono, se dice: escribirlo lo traería de vuelta. */
export async function loQueHay(
  obtener: (id: string) => Promise<Predicacion | null>,
  id: string,
): Promise<Predicacion> {
  const vigente = await obtener(id);
  if (vigente !== null) return vigente;
  throw new ErrorApp({
    codigo: 'PREDICACION_AUSENTE',
    categoria: 'validacion',
    claveMensaje: 'notificaciones.apertura.noExiste',
    puedeReintentarse: false,
  });
}

/** Lo mismo para otro día: sin fecha y con los pasos por hacer. */
export const paraOtraVez = (predicacion: Predicacion): ContenidoPredicacion => ({
  ...predicacion,
  fecha: null,
  hora: null,
  aviso: null,
  pasos: predicacion.pasos.map(({ texto }) => ({ id: generarUuid(), texto, hecho: false })),
});

export const cuantosQuedan = (pasos: readonly Paso[]): number =>
  pasos.filter(({ hecho }) => !hecho).length;

type Cuando = Pick<Predicacion, 'fecha' | 'hora'>;

/** ¿Ya se dio? Sin hora, es de todo el día: lo sigue siendo hasta la medianoche. */
export function yaSeDio({ fecha, hora }: Cuando, ahora: Date): boolean {
  if (fecha === null) return false;
  const hoy = diaDe(ahora.toISOString());
  if (fecha !== hoy) return fecha < hoy;
  return hora !== null && hora <= aHora(ahora.getHours() * 60 + ahora.getMinutes());
}

export interface Reparto {
  /** La más próxima, primero. */
  readonly vienen: readonly Predicacion[];
  /** Ideas. La última que se apuntó, primero. */
  readonly sinFecha: readonly Predicacion[];
  /** La más reciente, primero. */
  readonly yaDadas: readonly Predicacion[];
}

const porTexto = (uno: string, otro: string): number => (uno < otro ? -1 : uno > otro ? 1 : 0);
const cuandoEs = ({ fecha, hora }: Cuando): string => `${fecha ?? ''} ${hora ?? ''}`;

export function repartir(todas: readonly Predicacion[], ahora: Date): Reparto {
  // Con la misma hora, siempre en el mismo orden: el almacén no promete ninguno.
  const enOrden = [...todas].sort(
    (una, otra) =>
      porTexto(cuandoEs(una), cuandoEs(otra)) ||
      porTexto(una.creadoEn, otra.creadoEn) ||
      porTexto(una.id, otra.id),
  );
  const conFecha = enOrden.filter(({ fecha }) => fecha !== null);
  return {
    vienen: conFecha.filter((una) => !yaSeDio(una, ahora)),
    sinFecha: enOrden.filter(({ fecha }) => fecha === null).reverse(),
    yaDadas: conFecha.filter((una) => yaSeDio(una, ahora)).reverse(),
  };
}
