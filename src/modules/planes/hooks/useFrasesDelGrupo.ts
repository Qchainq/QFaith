// Cómo se dicen las cosas del grupo: quiénes, cuándo y qué lee. Igual en Planes y en Iglesia.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDeLaSemanaLegible, diaEnFrase } from '@shared/i18n/fechas';

import { comoAcabo, diaDeMirarla, dondeVaElGrupo, type DondeVaElGrupo } from '../models/grupo';
import type { AlguienDelGrupo, LecturaDelGrupo } from '../models/loDelGrupo';
import {
  duraEnElGrupo,
  nombreEnElGrupo,
  nombreEnFrase,
  type LoQueSeLee,
} from '../use-cases/guiaDelGrupo';

/** Los que se dicen por su nombre. Los demás se juntan: «y 4 personas más». */
const POR_SU_NOMBRE = 3;

export interface FrasesDelGrupo {
  /** «Los jueves en casa», «Toda la iglesia», «Entre ustedes». */
  readonly conQuien: (lectura: Pick<LecturaDelGrupo, 'alcance' | 'grupo' | 'iglesiaId'>) => string;
  /** «Ana, Luis y 4 personas más». Nunca de cuántas en total. */
  readonly nombres: (personas: readonly AlguienDelGrupo[]) => string;
  /** «Empezaron el 28 de diciembre», «Empiezan mañana». */
  readonly cuandoEmpieza: (dia: string) => string;
  /** «lunes», «14 de enero»: detrás de un «el». */
  readonly dia: (dia: string) => string;
  /** En una lista, donde los días van seguidos: «Hoy», «Mañana», «Martes, 5 de enero». */
  readonly enLista: (dia: string) => string;
  /** Una de sus lecturas: «Rut 3» o, en un plan guiado, el título de ese día. */
  readonly lectura: (leen: LoQueSeLee, numero: number) => string;
  /** La misma dentro de una frase, donde un título va entre comillas. */
  readonly enFrase: (leen: LoQueSeLee, numero: number) => string;
  /** Qué lee el grupo, en una línea de una lista. De una que ya acabó, cómo. */
  readonly enCorto: (lectura: LecturaDelGrupo) => string;
  /** Lo mismo en grande: qué se dice encima, cuál es y cuánto se tarda. `null` si ya acabó. */
  readonly enGrande: (
    leen: LoQueSeLee,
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
    const { diaEnFrase: diaDeLaSemana } = escrituraDelCalendario(idioma);
    /** El día en medio de una frase que ya dice «el»: también mañana es «el jueves». */
    const escrito = (dia: string): string => {
      const visto = diaEnFrase(dia, idioma, hoy);
      return visto.cual === 'otro' ? visto.escrito : diaDeLaSemana(diaDeLaSemanaDe(dia));
    };
    /** Con otro día que no es hoy: mañana, o el que sea. */
    const enOtroDia = (clave: 'empiezan' | 'siguiente', dia: string): string =>
      diaEnFrase(dia, idioma, hoy).cual === 'manana'
        ? t(`planes.grupo.hoy.${clave}.manana`)
        : t(`planes.grupo.hoy.${clave}.otro`, { dia: escrito(dia) });

    const enGrande: FrasesDelGrupo['enGrande'] = (leen, donde) => {
      if (donde.clase === 'terminado') return null;
      return {
        numero: donde.numero,
        cuando:
          donde.clase === 'hoy'
            ? t('planes.grupo.hoy.lee')
            : enOtroDia(donde.clase === 'porEmpezar' ? 'empiezan' : 'siguiente', donde.dia),
        lectura: nombreEnElGrupo(t, idioma, leen, donde.numero),
        dura: duraEnElGrupo(t, idioma, leen, donde.numero),
        descanso:
          donde.clase === 'otroDia' && donde.descanso !== null
            ? t('planes.grupo.hoy.descanso', { dia: escrito(donde.descanso.hasta) })
            : null,
      };
    };

    return {
      conQuien: ({ alcance, grupo, iglesiaId }) =>
        alcance === 'group'
          ? (grupo ?? t('planes.grupo.titulo'))
          : t(`planes.grupo.conQuien.${iglesiaId === null ? 'juntos' : alcance}`),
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
        const visto = diaEnFrase(dia, idioma, hoy);
        return visto.cual === 'otro'
          ? t(`planes.grupo.ficha.empieza.${dia < hoy ? 'antes' : 'despues'}`, {
              dia: visto.escrito,
            })
          : t(`planes.grupo.ficha.empieza.${visto.cual}`);
      },
      dia: escrito,
      enLista: (dia) => {
        const visto = diaEnFrase(dia, idioma, hoy);
        return visto.cual === 'otro'
          ? diaDeLaSemanaLegible(dia, idioma)
          : t(`calendario.desdeHoy.${visto.cual}`);
      },
      lectura: (leen, numero) => nombreEnElGrupo(t, idioma, leen, numero),
      enFrase: (leen, numero) => nombreEnFrase(t, idioma, leen, numero),
      enCorto: (lectura) => {
        const { lecturas, cerrada } = lectura;
        const donde = dondeVaElGrupo(lectura, diaDeMirarla(lectura, hoy));
        const grande = cerrada ? null : enGrande(lectura, donde);
        if (grande === null || donde.clase === 'terminado') {
          return t(`planes.grupo.final.${comoAcabo(lecturas, donde)}.titulo`);
        }
        if (donde.clase === 'hoy') return t('planes.grupo.hoy.corta', { lectura: grande.lectura });
        if (donde.clase === 'otroDia' && donde.descanso !== null) {
          return t('planes.grupo.hoy.descansoCorta', { dia: escrito(donde.descanso.hasta) });
        }
        return `${grande.cuando} ${nombreEnFrase(t, idioma, lectura, grande.numero)}`;
      },
      enGrande,
    };
  }, [t, idioma, hoy]);
}
