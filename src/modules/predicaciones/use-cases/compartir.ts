// El bosquejo en texto limpio, para mandarlo por donde se quiera.
//
// Sale de la aplicación sin cifrar, y la pantalla lo dice antes. Por eso solo va lo que se
// dice delante de la gente: ni el estudio, ni los apuntes, ni cómo fue.
import type { TFunction } from 'i18next';

import { fechaLegible } from '@shared/i18n/fechas';
import { nombreDelBloque } from '@shared/services/contenido/enPalabras';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import type { Predicacion } from '../models/predicacion';
import { tieneAlgo } from './bloques';
import { bloquesDe } from './taller';

/** Entero, o la hoja para quien va a escuchar. */
export type QueSeComparte = 'entero' | 'grupo';

/** Las de Aplica, dichas para un grupo y no para quien prepara. */
const PREGUNTAS_PARA_EL_GRUPO = ['queCambia', 'quienLoNecesita', 'queTeDice'] as const;

const losPasajes = (t: TFunction, pasajes: readonly Referencia[]): string =>
  pasajes.map((uno) => referenciaLegible(t, uno)).join(' · ');

const enParrafos = (partes: readonly string[]): string =>
  partes.filter((parte) => parte !== '').join('\n\n');
const enLineas = (partes: readonly string[]): string =>
  partes.filter((parte) => parte !== '').join('\n');

export function textoParaCompartir(
  t: TFunction,
  idioma: string,
  predicacion: Predicacion,
  que: QueSeComparte,
): string {
  const { titulo, clase, fecha, lugar, serie, pasajes, idea } = predicacion;
  const pasajesEscritos = losPasajes(t, pasajes);

  if (que === 'grupo') {
    return enParrafos([
      titulo.trim(),
      pasajesEscritos,
      idea.trim(),
      enLineas([
        t('predicaciones.compartir.paraHablarlo'),
        ...PREGUNTAS_PARA_EL_GRUPO.map(
          (cual, i) => `${i + 1}. ${t(`predicaciones.compartir.preguntas.${cual}`)}`,
        ),
      ]),
    ]);
  }

  return enParrafos([
    enLineas([
      titulo.trim(),
      [
        t(`predicaciones.clases.${clase}`),
        fecha === null ? '' : fechaLegible(fecha, idioma),
        lugar.trim(),
      ]
        .filter((parte) => parte !== '')
        .join(' · '),
      serie.trim() === '' ? '' : t('predicaciones.compartir.serie', { serie: serie.trim() }),
      pasajesEscritos,
    ]),
    idea.trim() === '' ? '' : t('predicaciones.compartir.idea', { idea: idea.trim() }),
    // Los huecos que puso una forma y no se llenaron no son del bosquejo todavía.
    ...bloquesDe(predicacion)
      .filter(tieneAlgo)
      .map((bloque) =>
        enLineas([
          // El que se escribió de una pieza no necesita que se diga que es texto libre.
          bloque.clase === 'libre' ? bloque.titulo.trim() : nombreDelBloque(t, bloque),
          losPasajes(t, bloque.pasajes),
          bloque.texto.trim(),
        ]),
      ),
  ]);
}
