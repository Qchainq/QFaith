// Todo lo que cuenta «Mi semana», de los módulos donde vive.
//
// Nada de esto puede dejar la pantalla en blanco: lo que no se haya podido leer no sale.
import { useMemo } from 'react';

import { useMetas } from '@modules/metas/hooks/useMetas';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import { useQuienesEnInicio } from '@modules/personas/hooks/useQuienesEnInicio';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import { usePlanesConRecorrido } from '@modules/planes/hooks/usePlanes';
import { usePorDondeVan } from '@modules/planes/hooks/usePorDondeVan';
import { diaDeClave } from '@modules/planes/models/plan';
import {
  useReflexionDeLaSemana,
  useReflexionesRecientes,
} from '@modules/reflexion/hooks/useReflexiones';
import {
  DIAS_DE_LA_SEMANA,
  type ReflexionDeLaSemana,
  type ReflexionDePasaje,
} from '@modules/reflexion/models/reflexion';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';

import { desdeCuando, entreDias } from '../models/progreso';
import { loVivido, type Vivido } from '../use-cases/historiaDeLaSemana';
import { loQueCrece, type LoQueCrece } from '../use-cases/loQueCrece';
import { siguientePaso, type SiguientePaso } from '../use-cases/siguientePaso';
import { useHechosRecientes } from './useHechosRecientes';

export interface LoDeMiSemana {
  /** Las que están en marcha y las que se cumplieron estos días. `null` si no se han leído. */
  readonly cultivas: readonly MetaContada[] | null;
  readonly vivido: readonly Vivido[];
  /** `null` si aún no está, y `undefined` si no se sabe. */
  readonly deLaSemana: ReflexionDeLaSemana | null | undefined;
  readonly dePasajes: readonly ReflexionDePasaje[];
  readonly crece: readonly LoQueCrece[];
  readonly paso: SiguientePaso;
}

const NADIE: readonly EnInicio[] = [];

/** `null` mientras no se sabe lo bastante: si no, la pantalla iría dando saltos al llenarse. */
export function useMiSemana(ahora: Date): LoDeMiSemana | null {
  const instante = ahora.toISOString();
  const hoy = diaDe(instante);
  const recientes = useHechosRecientes(ahora);
  const { metas, sinCargar } = useMetas(recientes, ahora);
  const deLaSemana = useReflexionDeLaSemana(hoy);
  const dePasajes = useReflexionesRecientes(hoy, DIAS_DE_LA_SEMANA);
  const personas = useQuienesEnInicio({ hoy, hora: horaDe(instante) }) ?? NADIE;
  const planes = usePlanesConRecorrido(hoy);
  const { porDondeVan, guiados } = usePorDondeVan(planes.datos);

  const { hechos } = recientes;
  const deEstosDias = useMemo(() => {
    const todos = hechos ?? [];
    const leidosHoy = new Set(
      todos.flatMap(({ que, dia, parteDe }) =>
        que === 'lecturas' && dia === hoy && parteDe !== undefined ? [parteDe] : [],
      ),
    );
    return {
      vivido: loVivido(entreDias(todos, desdeCuando('semana', hoy), hoy)),
      crece: loQueCrece(todos, hoy),
      // De un plan que hoy ya se ha leído no se propone la de mañana.
      lectura:
        [
          ...[...guiados].map(([clave, dia]) => ({ clave, dia })),
          ...[...porDondeVan].map(([clave, va]) => ({ clave, va })),
        ].find(({ clave }) => !leidosHoy.has(diaDeClave(clave).inscripcionId)) ?? null,
    };
  }, [hechos, hoy, porDondeVan, guiados]);

  const { enMarcha = null, cumplidas = [] } = metas ?? {};
  const cultivas = useMemo(() => {
    if (enMarcha === null) return null;
    const desde = desdeCuando('semana', hoy) ?? '';
    return [
      ...enMarcha.filter(({ pasoSuDia, sinOrigen }) => !pasoSuDia && !sinOrigen),
      ...cumplidas.filter(({ cumplidaEl }) => cumplidaEl !== null && cumplidaEl >= desde),
    ];
  }, [enMarcha, cumplidas, hoy]);

  const { lectura, ...contado } = deEstosDias;
  const faltanMetas = metas === null && sinCargar === null;
  if (faltanMetas || (planes.cargando && planes.sinCargar === null)) return null;
  return {
    ...contado,
    cultivas,
    deLaSemana,
    dePasajes: dePasajes ?? [],
    paso: siguientePaso({ metas: enMarcha, lectura, personas }),
  };
}
