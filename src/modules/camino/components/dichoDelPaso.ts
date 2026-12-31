// Cómo se dice cada paso en la tarjeta de Inicio, y con qué dibujo.
import type { TFunction } from 'i18next';

import type { Renglon } from '@modules/agenda/models/renglon';
import { nombreDeMeta } from '@modules/metas/use-cases/frases';
import { tiempoEnCorto } from '@modules/planes/models/lectura';
import type { NombreIcono } from '@shared/components/Icono';
import {
  referenciaLegible,
  tituloDeCapitulo,
  type Referencia,
} from '@shared/services/contenido/referencia';

import type { Cuida, LeeDelPlan, Paso } from '../models/camino';

export interface DichoDelPaso {
  readonly icono: NombreIcono;
  /** «Lee». */
  readonly verbo: string;
  /** «Salmo 91 · 5 min». */
  readonly detalle: string;
  /** «Para tu meta: Leer la Biblia». `null` si no es de ninguna, o si ya está hecho. */
  readonly paraQue: string | null;
}

const ICONO_DE_LO_QUE_SE_ATIENDE: Readonly<Partial<Record<Renglon['de'], NombreIcono>>> = {
  tarea: 'tarea',
  paso: 'tarea',
  sermon: 'tarea',
  habito: 'habitos',
  iglesia: 'iglesia',
  predicacion: 'predicacion',
  ensenanza: 'predicacion',
};

const juntar = (...partes: readonly (string | null)[]): string =>
  partes.filter((parte) => parte !== null && parte !== '').join(' · ');

const tiempo = (t: TFunction, minutos: number): string | null =>
  minutos === 0 ? null : tiempoEnCorto(t, minutos);

/** Un capítulo entero se cita como lo cita cualquiera: «Salmo 91», y no «Salmos 91». */
export const citaDe = (t: TFunction, pasaje: Referencia): string =>
  pasaje.versiculoInicio === null ? tituloDeCapitulo(t, pasaje) : referenciaLegible(t, pasaje);

/** Lo del plan: lo que toca o, a medio leer, por qué capítulo se sigue. */
const loDelPlan = (t: TFunction, { titulo, pasaje, aMedias }: LeeDelPlan): string =>
  aMedias && pasaje !== null
    ? t('camino.detalle.sigueEn', { capitulo: tituloDeCapitulo(t, pasaje) })
    : titulo;

/** Cuidar a alguien se dice acompañar, sea por una meta o porque le toca. */
export const esDeAlguien = ({ persona, meta }: Cuida): boolean =>
  persona !== null || meta?.clase === 'personas';

function queCuida(t: TFunction, paso: Cuida): string {
  if (paso.persona !== null) return t('camino.detalle.acercate', { nombre: paso.persona.nombre });
  if (paso.meta === undefined || esDeAlguien(paso)) return t('camino.detalle.acercateAAlguien');
  return t('camino.detalle.unRato', { nombre: nombreDeMeta(t, paso.meta) });
}

function detalleDe(t: TFunction, paso: Paso, legible: (hora: string) => string): string {
  const aQueHora = (hora: string | null): string | null => (hora === null ? null : legible(hora));
  switch (paso.que) {
    case 'lee':
      return juntar(
        paso.origen === 'plan' ? loDelPlan(t, paso) : citaDe(t, paso.pasaje),
        tiempo(t, paso.minutos),
      );
    case 'ora':
      return t(`camino.oracion.${paso.tema}.detalle`);
    case 'reflexiona':
      return paso.esElQueSeLee
        ? t('camino.detalle.estePasaje')
        : t('camino.detalle.unPasaje', { cita: citaDe(t, paso.pasaje) });
    case 'acompana':
      return juntar(
        paso.seNombra
          ? t('camino.detalle.con', { nombre: paso.persona.nombre })
          : t('camino.detalle.conAlguien'),
        aQueHora(paso.hora),
      );
    case 'atiende':
      return juntar(paso.renglon.titulo, aQueHora(paso.renglon.hora));
    case 'cuida':
      return queCuida(t, paso);
  }
}

function iconoDe(paso: Paso): NombreIcono {
  switch (paso.que) {
    case 'lee':
      return paso.origen === 'plan' && paso.guiada ? 'planes' : 'biblia';
    case 'ora':
      return 'oracion';
    case 'reflexiona':
      return 'diario';
    case 'acompana':
      return 'persona';
    case 'atiende':
      return ICONO_DE_LO_QUE_SE_ATIENDE[paso.renglon.de] ?? 'calendario';
    case 'cuida':
      return esDeAlguien(paso) ? 'persona' : 'metas';
  }
}

/** «Lee». */
export const verboDe = (t: TFunction, paso: Paso): string =>
  t(`camino.pasos.${paso.que === 'cuida' && esDeAlguien(paso) ? 'acompana' : paso.que}`);

export const dichoDelPaso = (
  t: TFunction,
  paso: Paso,
  /** La hora como la escribe el teléfono: de 24 horas o de 12. */
  legible: (hora: string) => string,
): DichoDelPaso => ({
  icono: iconoDe(paso),
  verbo: verboDe(t, paso),
  detalle: detalleDe(t, paso, legible),
  paraQue:
    paso.meta === undefined || paso.hecho
      ? null
      : t('camino.paraTuMeta', { nombre: nombreDeMeta(t, paso.meta) }),
});
