// Lo que comparten las preguntas de «Preparar mi semana»: qué reciben, y cómo se dicen los días.
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDeLaSemanaDe, escrituraDelCalendario, moverDia } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDesdeHoy, fechaBreve } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import { DIAS_DE_LA_SEMANA } from '../../models/organizacion';
import type { FormularioSemana, Titulos } from '../../use-cases/organizar/formularioSemana';
import type { RatoPuesto } from '../../use-cases/organizar/paraLaSemana';

export interface PropsPregunta {
  readonly valores: FormularioSemana;
  readonly cambiar: (cambio: Partial<FormularioSemana>) => void;
  /** Los que quedan de esa semana, contando hoy. */
  readonly dias: readonly string[];
  readonly hoy: string;
}

/** «Del 28 de diciembre al 3 de enero», y si es el mismo mes, «Del 4 al 10 de enero». */
export function useRangoDeLaSemana(): (lunes: string) => string {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return useCallback(
    (lunes) => {
      const domingo = moverDia(lunes, DIAS_DE_LA_SEMANA - 1);
      const [desde, hasta] = [
        fechaBreve(lunes, idioma, lunes),
        fechaBreve(domingo, idioma, domingo),
      ];
      const numero = (dia: string): string => String(Number(dia.slice(8)));
      // El mes se dice una vez: donde va detrás del día, en el segundo; donde va delante, en el
      // primero («January 4 to 10»).
      const unMes = lunes.slice(0, 7) === domingo.slice(0, 7);
      const mesDetras = desde.startsWith(numero(lunes));
      return t('agenda.organizar.semana.rango', {
        desde: unMes && mesDetras ? numero(lunes) : desde,
        hasta: unMes && !mesDetras ? numero(domingo) : hasta,
      });
    },
    [t, idioma],
  );
}

/** Dentro de una frase: «hoy», «mañana», «el jueves», «el 20 de enero». */
export function useElDia(hoy: string, dias: readonly string[]): (dia: string) => string {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return useCallback(
    (dia) => {
      const visto = diaDesdeHoy(dia, idioma, hoy);
      if (visto.cual === 'hoy' || visto.cual === 'manana') {
        return t(`agenda.organizar.semana.dia.${visto.cual}`);
      }
      const escrito = dias.includes(dia)
        ? escrituraDelCalendario(idioma).diaEnFrase(diaDeLaSemanaDe(dia))
        : fechaBreve(dia, idioma, dia);
      return t('agenda.organizar.semana.dia.otro', { dia: escrito });
    },
    [t, idioma, hoy, dias],
  );
}

/** «Jue 7», donde hace falta que quepa al lado de lo que hay ese día. */
export function useDiaCorto(): (dia: string) => string {
  const { language: idioma } = useTranslation().i18n;
  return useMemo(() => {
    const semana = new Intl.DateTimeFormat(idioma, { weekday: 'short', timeZone: 'UTC' });
    return (dia: string) => {
      const escrito = semana.format(new Date(`${dia}T00:00:00.000Z`)).replace('.', '');
      const suyo = escrito.charAt(0).toLocaleUpperCase(idioma) + escrito.slice(1);
      return `${suyo} ${Number(dia.slice(8))}`;
    };
  }, [idioma]);
}

/** «lunes, miércoles y viernes», por su número: de 1, lunes, a 7, domingo. */
export function useEstosDias(): (cuales: readonly number[]) => string {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return useCallback(
    (cuales) => {
      if (cuales.length === DIAS_DE_LA_SEMANA) return t('agenda.organizar.semana.todosLosDias');
      const { diaEnFrase } = escrituraDelCalendario(idioma);
      return enumerar([...cuales].sort().map(diaEnFrase), idioma);
    },
    [t, idioma],
  );
}

/** «lunes, miércoles y viernes · 7:00», de lo que ya está apartado. */
export function useYaPuesto(): (ratos: readonly RatoPuesto[]) => string | null {
  const { t } = useTranslation();
  const estosDias = useEstosDias();
  const legible = useHoraLegible();
  return (ratos) =>
    ratos.length === 0
      ? null
      : t('agenda.organizar.semana.yaPuesto', {
          cuando: ratos
            .map(({ dias, hora }) => {
              const suyos = estosDias(dias.map(diaDeLaSemanaDe));
              return hora === null ? suyos : `${suyos}, ${legible(hora)}`;
            })
            .join(' · '),
        });
}

/** Cómo se llama en la agenda lo que sale de aquí. */
export function useTitulosDeLaSemana(): Titulos {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      oracion: t('agenda.organizar.semana.enLaAgenda.oracion'),
      estudio: t('agenda.organizar.semana.enLaAgenda.estudio'),
      familia: t('agenda.organizar.semana.enLaAgenda.familia'),
      pendientes: t('agenda.organizar.semana.enLaAgenda.pendientes'),
      acompanar: (como, nombre) =>
        t(`agenda.organizar.semana.enLaAgenda.acompanar.${como}`, { nombre }),
      preparar: (titulo) => t('agenda.organizar.semana.enLaAgenda.preparar', { titulo }),
    }),
    [t],
  );
}
