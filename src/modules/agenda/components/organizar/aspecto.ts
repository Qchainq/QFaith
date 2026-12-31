// Qué dibujo y qué color lleva cada cosa de organizarse, y cómo se dice un hueco. El color
// nunca va solo: siempre con su nombre al lado.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { NombreIcono } from '@shared/components/Icono';
import type { Ambito, ClaseDeBloque } from '@shared/services/contenido/agenda';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Renglon } from '../../models/renglon';
import type { Hueco } from '../../use-cases/organizar/huecos';
import { TINTE_DE, useDeQueHoraAQueHora, useTituloDelDia } from '../aspecto';

export const TINTE_DE_AMBITO: Readonly<Record<Ambito, NombreTinte>> = {
  ministerio: 'marino',
  familia: 'arcilla',
  personal: 'oliva',
  trabajo: 'dorado',
};

export const ICONO_DE_AMBITO: Readonly<Record<Ambito, NombreIcono>> = {
  ministerio: 'iglesia',
  familia: 'inicio',
  personal: 'persona',
  trabajo: 'trabajo',
};

export const TINTE_DE_BLOQUE: Readonly<Record<ClaseDeBloque, NombreTinte>> = {
  oracion: 'arcilla',
  estudio: 'marino',
  familia: 'arcilla',
  descanso: 'oliva',
  preparacion: 'azul',
  pendientes: 'dorado',
};

export const ICONO_DE_BLOQUE: Readonly<Record<ClaseDeBloque, NombreIcono>> = {
  oracion: 'oracion',
  estudio: 'biblia',
  familia: 'inicio',
  descanso: 'hoja',
  preparacion: 'predicacion',
  pendientes: 'tarea',
};

/**
 * De qué color es algo de la agenda: el de la parte de la vida que se dijo o el del rato que es.
 * Lo que no dice nada, el del sitio del que sale.
 */
export function tinteDelRenglon({
  de,
  ambito,
  bloque,
}: Pick<Renglon, 'de' | 'ambito' | 'bloque'>): NombreTinte {
  if (ambito !== undefined) return TINTE_DE_AMBITO[ambito];
  return bloque === undefined ? TINTE_DE[de] : TINTE_DE_BLOQUE[bloque];
}

/** «Jueves, 7 de enero · 10:00 – 11:00». */
export function useHuecoLegible(hoy: string): (hueco: Hueco) => string {
  const { t } = useTranslation();
  const titulo = useTituloDelDia(hoy);
  const horas = useDeQueHoraAQueHora();
  return useCallback(
    (hueco) => t('agenda.organizar.hueco', { dia: titulo(hueco.dia), horas: horas(hueco) ?? '' }),
    [t, titulo, horas],
  );
}

const UNA_HORA = 60;

/** «45 min», «1 h», «1 h 30 min». */
export function useDuracionLegible(): (minutos: number) => string {
  const { t } = useTranslation();
  return useCallback(
    (minutos) => {
      const horas = Math.floor(minutos / UNA_HORA);
      const resto = minutos % UNA_HORA;
      if (horas === 0) return t('contenido.minutos', { count: resto });
      return resto === 0
        ? t('agenda.organizar.horas', { horas })
        : t('agenda.organizar.horasYMinutos', { horas, minutos: resto });
    },
    [t],
  );
}
