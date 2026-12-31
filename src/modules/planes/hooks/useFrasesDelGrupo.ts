// Cómo se dicen las cosas del grupo: quiénes, cuándo y qué lee. Igual en Planes y en Iglesia.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDesdeHoy } from '@shared/i18n/fechas';

import type { DondeVaElGrupo } from '../models/grupo';
import { minutosDeLectura, textoDeLectura } from '../models/lectura';
import type { AlguienDelGrupo, LecturaDelGrupo } from '../models/loDelGrupo';

/** Los que se dicen por su nombre. Los demás se juntan: «y 4 personas más». */
const POR_SU_NOMBRE = 3;

export interface FrasesDelGrupo {
  /** «Los jueves en casa», «Toda la iglesia». */
  readonly conQuien: (lectura: Pick<LecturaDelGrupo, 'alcance' | 'grupo'>) => string;
  /** «Ana, Luis y 4 personas más». Nunca de cuántas en total. */
  readonly nombres: (personas: readonly AlguienDelGrupo[]) => string;
  /** «Empezaron el 28 de diciembre», «Empiezan mañana». */
  readonly cuandoEmpieza: (dia: string) => string;
  /** «lunes», «14 de enero»: detrás de un «el». */
  readonly dia: (dia: string) => string;
  /** Qué lee el grupo, en una línea de una lista. */
  readonly enCorto: (lecturas: readonly string[], donde: DondeVaElGrupo) => string | null;
  /** Lo mismo en grande: qué se dice encima, cuál es y cuánto se tarda. `null` si ya acabó. */
  readonly enGrande: (
    lecturas: readonly string[],
    donde: DondeVaElGrupo,
  ) => {
    readonly numero: number;
    readonly cuando: string;
    readonly lectura: string;
    readonly dura: string;
    readonly descanso: string | null;
  } | null;
}

export function useFrasesDelGrupo(hoy: string): FrasesDelGrupo {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return useMemo(() => {
    const { diaEnFrase } = escrituraDelCalendario(idioma);
    /** El día en medio de una frase que ya dice «el»: también mañana es «el jueves». */
    const escrito = (dia: string): string => {
      const visto = diaDesdeHoy(dia, idioma, hoy);
      return visto.cual === 'otro' ? visto.escrito : diaEnFrase(diaDeLaSemanaDe(dia));
    };
    /** Con otro día que no es hoy: mañana, o el que sea. */
    const enOtroDia = (clave: 'empiezan' | 'siguiente', dia: string): string =>
      diaDesdeHoy(dia, idioma, hoy).cual === 'manana'
        ? t(`planes.grupo.hoy.${clave}.manana`)
        : t(`planes.grupo.hoy.${clave}.otro`, { dia: escrito(dia) });

    const enGrande: FrasesDelGrupo['enGrande'] = (lecturas, donde) => {
      if (donde.clase === 'terminado') return null;
      const lectura = lecturas[donde.numero - 1] ?? '';
      return {
        numero: donde.numero,
        cuando:
          donde.clase === 'hoy'
            ? t('planes.grupo.hoy.lee')
            : enOtroDia(donde.clase === 'porEmpezar' ? 'empiezan' : 'siguiente', donde.dia),
        lectura: textoDeLectura(t, lectura),
        dura: t('planes.lectura.minutos', { count: minutosDeLectura(lectura) }),
        descanso:
          donde.clase === 'otroDia' && donde.descanso !== null
            ? t('planes.grupo.hoy.descanso', { dia: escrito(donde.descanso.hasta) })
            : null,
      };
    };

    return {
      conQuien: ({ alcance, grupo }) =>
        alcance === 'group'
          ? (grupo ?? t('planes.grupo.titulo'))
          : t(`planes.grupo.conQuien.${alcance}`),
      nombres: (personas) => {
        const conNombre = personas.flatMap(({ nombre }) => (nombre === null ? [] : [nombre]));
        // Con cuatro no se dice «y 1 persona más»: ocupa lo mismo que su nombre.
        const caben = conNombre.length === POR_SU_NOMBRE + 1 ? POR_SU_NOMBRE + 1 : POR_SU_NOMBRE;
        const dichos = conNombre.slice(0, caben);
        const mas = personas.length - dichos.length;
        if (dichos.length === 0 && mas === 1) return t('planes.grupo.sinNombre');
        return enumerar(
          [
            ...dichos,
            ...(mas === 0
              ? []
              : dichos.length === 0
                ? [t('planes.grupo.personas', { count: mas })]
                : [t('planes.grupo.quienes.mas', { count: mas })]),
          ],
          idioma,
        );
      },
      cuandoEmpieza: (dia) => {
        const visto = diaDesdeHoy(dia, idioma, hoy);
        return visto.cual === 'otro'
          ? t(`planes.grupo.ficha.empieza.${dia < hoy ? 'antes' : 'despues'}`, {
              dia: visto.escrito,
            })
          : t(`planes.grupo.ficha.empieza.${visto.cual}`);
      },
      dia: escrito,
      enCorto: (lecturas, donde) => {
        const grande = enGrande(lecturas, donde);
        if (grande === null || donde.clase === 'terminado') return null;
        if (donde.clase === 'hoy') return t('planes.grupo.hoy.corta', { lectura: grande.lectura });
        if (donde.clase === 'otroDia' && donde.descanso !== null) {
          return t('planes.grupo.hoy.descansoCorta', { dia: escrito(donde.descanso.hasta) });
        }
        return `${grande.cuando} ${grande.lectura}`;
      },
      enGrande,
    };
  }, [t, idioma, hoy]);
}
