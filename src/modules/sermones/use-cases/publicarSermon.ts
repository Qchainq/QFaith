// Publicar un sermón en la iglesia: lo que se escribe de él y cómo se manda.
import type { TFunction } from 'i18next';

import { pasajesAlGuardar, referenciasEscritas } from '@modules/biblia/use-cases/enlazarPasajes';
import {
  direccionWeb,
  exigirTexto,
  noVale,
  oNada,
} from '@modules/iglesia/use-cases/loQueSeEscribe';
import {
  MAXIMO_DE_PASAJES,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import type {
  DatosDeSermon,
  SermonDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { FormularioPublicacion } from '../models/publicacion';

export function formularioDePublicacion(
  t: TFunction,
  id: string,
  sermon: SermonDeIglesia | undefined,
  hoy: string,
): FormularioPublicacion {
  const pasajes: Referencia[] = [];
  const sueltos: string[] = [];
  for (const escrito of sermon?.pasajes ?? []) {
    const [uno, ...otros] = referenciasEscritas(t, escrito);
    if (uno === undefined || otros.length > 0) sueltos.push(escrito);
    else pasajes.push(uno);
  }
  return {
    id,
    titulo: sermon?.titulo ?? '',
    quienPredico: sermon?.quienPredico ?? '',
    // Casi siempre es el de hoy.
    fecha: sermon === undefined ? hoy : (sermon.fecha ?? ''),
    pasajes,
    pasaje: '',
    sueltos,
    resumen: sermon?.resumen ?? '',
    video: sermon?.video ?? '',
    audio: sermon?.audio ?? '',
    // Retirado o a medias: guardarlo no lo publica sin querer.
    publicado: sermon === undefined || sermon.estado === 'published',
  };
}

export function sermonQueSeGuarda(
  t: TFunction,
  escrito: FormularioPublicacion,
  iglesiaId: string,
): DatosDeSermon {
  const pasajes = [
    ...pasajesAlGuardar(t, escrito).map((uno) => referenciaLegible(t, uno)),
    ...escrito.sueltos,
  ];
  if (pasajes.length > MAXIMO_DE_PASAJES) throw noVale('biblia.errores.demasiadosPasajes');
  return {
    id: escrito.id,
    iglesiaId,
    titulo: exigirTexto(escrito.titulo, 'iglesia.organizar.errores.faltaTitulo'),
    quienPredico: oNada(escrito.quienPredico),
    fecha: escrito.fecha === '' ? null : escrito.fecha,
    pasajes,
    resumen: oNada(escrito.resumen),
    video: direccionWeb(escrito.video, 'iglesia.organizar.errores.webMal'),
    audio: direccionWeb(escrito.audio, 'iglesia.organizar.errores.webMal'),
  };
}

/**
 * Lo que se copia de una predicación propia. **Nada más:** el bosquejo, las notas y las
 * ilustraciones son privados, y lo que se publica va en claro.
 */
export const deUnaPredicacion = ({
  titulo,
  fecha,
  pasajes,
}: {
  readonly titulo: string;
  readonly fecha: string | null;
  readonly pasajes: readonly Referencia[];
}): Pick<FormularioPublicacion, 'titulo' | 'pasajes'> &
  Partial<Pick<FormularioPublicacion, 'fecha'>> => ({
  titulo,
  // La que no tiene día no borra el que ya estaba puesto.
  ...(fecha === null ? {} : { fecha }),
  pasajes: [...pasajes],
});

/** Lo que está a medias, primero; luego, del más reciente al más antiguo. Los retirados, al final. */
export function ordenarPublicaciones(
  sermones: readonly SermonDeIglesia[],
): readonly SermonDeIglesia[] {
  const peso = { draft: 0, published: 1, archived: 2 } as const;
  return [...sermones].sort(
    (uno, otro) =>
      peso[uno.estado] - peso[otro.estado] || (otro.fecha ?? '').localeCompare(uno.fecha ?? ''),
  );
}
