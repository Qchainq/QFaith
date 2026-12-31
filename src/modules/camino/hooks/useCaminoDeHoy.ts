// El camino de hoy, con lo que haya en cada sitio.
//
// Quien lo pide le da lo que ya ha leído. Lo demás se mira aquí, y nada de ello lo deja sin salir:
// lo que no se pueda leer es como si no lo hubiera.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { useOrganizado } from '@modules/agenda/hooks/useOrganizar';
import type { ContenidoMiInicio, Experiencia } from '@modules/agenda/models/organizacion';
import type { Renglon } from '@modules/agenda/models/renglon';
import { pasosDe } from '@modules/inicio/use-cases/experienciaDe';
import type { LecturaDeMetas } from '@modules/metas/hooks/useMetas';
import { useMetasGuardadas } from '@modules/metas/hooks/useMetasGuardadas';
import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { useSalenEnInicio } from '@modules/personas/hooks/useSalenEnInicio';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import type { LecturaDeHoyPorAbrir } from '@modules/planes/hooks/useLecturaDeHoy';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { usePulsoDeHoy } from '@modules/pulso/hooks/usePulso';
import type { EstadoPulso } from '@modules/pulso/models/pulso';
import { useReflexionesRecientes } from '@modules/reflexion/hooks/useReflexiones';
import { horaDe } from '@shared/i18n/horas';

import type { CaminoDeHoy } from '../models/camino';
import { conQuienYaSeEstuvo, prepararCamino } from '../use-cases/prepararCamino';
import { quienesHoy } from '../use-cases/quienesHoy';
import { useAndado } from './useAndar';

export interface ParaElCamino {
  readonly hoy: string;
  readonly ahora: Date;
  /** La agenda de hoy. `null` si no se sabe: el camino sale igual, con lo demás. */
  readonly deHoy: readonly Renglon[] | null;
  /** Lo que eligió como lo más importante de hoy. */
  readonly importantes: readonly Renglon[];
  /** Lo de `useLecturaDeHoy`. */
  readonly lectura: LecturaDeHoyPorAbrir;
  /** Lo que ha respondido hoy al corazón. */
  readonly estado: EstadoPulso | null;
  readonly experiencia: Experiencia;
  /** Lo de `useMetas`: por la que esta semana ya llegó no se propone nada. */
  readonly deMetas: LecturaDeMetas;
  /** Lo de `useQuienesEnInicio`: si a alguien le toca, el camino puede empezar por acercarse. */
  readonly enInicio: readonly EnInicio[] | undefined;
  readonly inicio: Pick<ContenidoMiInicio, 'pasos' | 'ritmo'>;
}

/** Los mismos que mira Inicio, y por eso ya leídos. */
const DIAS_DE_REFLEXIONES = 7;
const NADA: readonly never[] = [];

/** `undefined` mientras no se sepa: empezar por un paso y que se cambie solo desconcierta. */
export function useCaminoDeHoy({
  hoy,
  ahora,
  deHoy,
  importantes,
  lectura: { porSaber, porDondeVan },
  estado,
  experiencia,
  deMetas,
  enInicio,
  inicio: { pasos, ritmo },
}: ParaElCamino): CaminoDeHoy | undefined {
  const { i18n } = useTranslation();
  const idioma = i18n.language;
  const apuntes = useApuntes();
  const personas = usePersonas();
  const predicaciones = usePredicaciones();
  const pulso = usePulsoDeHoy(hoy);
  const guardadas = useMetasGuardadas();
  const organizado = useOrganizado();
  const { salen } = useSalenEnInicio();
  const andado = useAndado(hoy);
  const reflexionado =
    useReflexionesRecientes(hoy, DIAS_DE_REFLEXIONES)?.some(({ fecha }) => fecha === hoy) === true;

  const porLlegar =
    porSaber ||
    enInicio === undefined ||
    (deMetas.metas === null && deMetas.sinCargar === null) ||
    organizado.cargando ||
    // De cuántas personas y predicaciones haya depende lo que se le propone.
    [apuntes, personas, predicaciones, pulso, guardadas].some(({ isPending }) => isPending);
  /** Lo dice al acabar lo que se le preparó. */
  const despues = pulso.data?.despues ?? null;
  const hora = horaDe(ahora.toISOString());
  const todos = apuntes.data?.apuntes ?? NADA;
  const suyas = personas.data?.todos ?? NADA;
  const metas = guardadas.data?.todos ?? NADA;
  const enMarcha = deMetas.metas?.enMarcha ?? NADA;
  const llevan = useMemo(
    () =>
      new Map(
        enMarcha
          .filter(({ pasoSuDia }) => !pasoSuDia)
          .map(({ meta, avance }) => [meta.id, avance] as const),
      ),
    [enMarcha],
  );
  const quienes = useMemo(
    () => quienesHoy(deHoy ?? NADA, todos, suyas, idioma),
    [deHoy, todos, suyas, idioma],
  );

  const leToca = useMemo(() => {
    const ya = andado === undefined ? null : conQuienYaSeEstuvo(andado);
    const suya =
      suyas.find(({ id }) => id === ya) ??
      enInicio?.find(({ dice }) => dice.que === 'escribirle')?.persona;
    return suya === undefined ? null : { id: suya.id, nombre: suya.nombre };
  }, [andado, suyas, enInicio]);

  return useMemo(
    () =>
      porLlegar || andado === undefined
        ? undefined
        : prepararCamino({
            hoy,
            hora,
            pasos: pasosDe(pasos),
            ritmo,
            experiencia,
            deHoy: deHoy ?? NADA,
            importantes,
            porDondeVan,
            estado,
            acompanado: estado !== null && despues !== null,
            quienes,
            leToca,
            metas,
            llevan,
            // Mientras no se sepa, no se dice de quién se trata.
            seNombran: salen === true,
            reflexionado,
            andado,
          }),
    [
      porLlegar,
      andado,
      hoy,
      hora,
      experiencia,
      pasos,
      ritmo,
      deHoy,
      importantes,
      porDondeVan,
      estado,
      despues,
      quienes,
      leToca,
      metas,
      llevan,
      salen,
      reflexionado,
    ],
  );
}
