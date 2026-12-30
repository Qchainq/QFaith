// Cómo se ve un grupo, y cómo se dice cuándo se reúne.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { NombreIcono } from '@shared/components/Icono';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { HorarioDeReunion } from '@shared/services/supabase/repositorioOrganizarIglesia';
import type { NombreTinte } from '@shared/theme/tokens';

import type { TipoGrupo } from '../models/iglesia';

export const ASPECTO_DE_GRUPO: Readonly<
  Record<TipoGrupo, { icono: NombreIcono; tinte: NombreTinte }>
> = {
  grupo: { icono: 'iglesia', tinte: 'arcilla' },
  ministerio: { icono: 'servicio', tinte: 'dorado' },
  mentoria: { icono: 'perfil', tinte: 'azul' },
  discipulado: { icono: 'planes', tinte: 'oliva' },
  escuela: { icono: 'biblia', tinte: 'azul' },
};

/** «Martes y jueves, 19:30 · Salón de abajo». `null` si no se ha dicho nada. */
export function useCuandoSeReune(): (horario: HorarioDeReunion | null) => string | null {
  const { i18n } = useTranslation();
  const legible = useHoraLegible();
  const { diaDeLaSemana, diaEnFrase } = useMemo(
    () => escrituraDelCalendario(i18n.language),
    [i18n.language],
  );
  return (horario) => {
    if (horario === null) return null;
    const dias = [...horario.dias]
      .sort()
      .map((dia, orden) => (orden === 0 ? diaDeLaSemana : diaEnFrase)(dia));
    const cuando = [
      enumerar(dias, i18n.language),
      horario.hora === null ? '' : legible(horario.hora),
    ]
      .filter((parte) => parte !== '')
      .join(', ');
    const entero = [cuando, horario.lugar ?? ''].filter((parte) => parte !== '').join(' · ');
    return entero === '' ? null : entero;
  };
}
