// Lo que se manda a alguien para que elija cuándo quedar.
//
// **Solo días y horas.** Ni qué hay apuntado, ni que hay algo: quien lo lee ve cuándo se puede, y
// nada más. Los días van con su fecha: «mañana» ya no lo sería cuando se lea.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';
import { diaDeLaSemanaEnFrase } from '@shared/i18n/fechas';

import type { DiaLibre } from '../organizar/cuandoPuedo';

export function textoDeLosHuecos(
  t: TFunction,
  idioma: string,
  legible: (hora: string) => string,
  dias: readonly DiaLibre[],
): string {
  const horas = ({ ratos }: DiaLibre): string =>
    enumerar(
      ratos.map(({ desde, hasta }) =>
        t('agenda.organizar.cuandoPuedo.texto.rato', {
          desde: legible(desde),
          hasta: legible(hasta),
        }),
      ),
      idioma,
    );
  const suDia = ({ dia }: DiaLibre): string => {
    const [semana = '', cual = ''] = diaDeLaSemanaEnFrase(dia, idioma).split(', ');
    return t('agenda.organizar.cuandoPuedo.texto.elDia', { semana, dia: cual });
  };
  const conMayuscula = (escrito: string): string =>
    escrito.charAt(0).toLocaleUpperCase(idioma) + escrito.slice(1);
  const [primero, ...resto] = dias;
  if (primero === undefined) return '';
  if (resto.length === 0) {
    return t('agenda.organizar.cuandoPuedo.texto.uno', {
      dia: suDia(primero),
      horas: horas(primero),
    });
  }
  return [
    t('agenda.organizar.cuandoPuedo.texto.varios'),
    ...dias.map((uno) =>
      t('agenda.organizar.cuandoPuedo.texto.dia', {
        dia: conMayuscula(suDia(uno)),
        horas: horas(uno),
      }),
    ),
  ].join('\n');
}
