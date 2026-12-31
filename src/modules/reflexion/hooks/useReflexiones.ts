// Puente entre las pantallas y las reflexiones, que están en el diario.
//
// Cuelga de la clave de las entradas: lo que se escriba, se corrija o se borre en el diario se
// ve aquí sin decirlo.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  clavesConsulta as clavesDeBorradores,
  useRepositorioBorradores,
} from '@modules/borradores/hooks/useBorradores';
import {
  clavesConsulta as clavesDelDiario,
  useRepositorioDiario,
} from '@modules/diario/hooks/useDiario';
import { TIPO_ENTIDAD } from '@modules/diario/repositories/repositorioDiario';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { leerMarca } from '@shared/database/lecturaVigente';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import { claveDeReflexion, type QueReflexion } from '../models/clave';
import {
  DIAS_DE_LA_SEMANA,
  esquemaDe,
  type ReflexionDeLaSemana,
  type ReflexionDePasaje,
} from '../models/reflexion';
import { comoSeAbre, esDelPasaje, leerReflexiones } from '../use-cases/reflexiones';

const clavesConsulta = {
  recientes: (usuarioId: string, hoy: string, dias: number) =>
    [...clavesDelDiario.entradas(usuarioId), 'reflexiones', hoy, dias] as const,
  abrir: (usuarioId: string, hoy: string, clave: string) =>
    [...clavesDelDiario.entradas(usuarioId), 'abrirReflexion', hoy, clave] as const,
};

function useLeidas(hoy: string, dias: number) {
  const diario = useRepositorioDiario();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesConsulta.recientes(usuarioId, hoy, dias),
    queryFn: () => leerReflexiones(diario, hoy, dias),
  }).data;
}

/**
 * La de los últimos siete días. `null` si no hay, y `undefined` mientras se mira. Si está en el
 * Arca no se dice nada de ella: es como si no la hubiera.
 */
export function useReflexionDeLaSemana(hoy: string): ReflexionDeLaSemana | null | undefined {
  const leidas = useLeidas(hoy, DIAS_DE_LA_SEMANA);
  return useMemo(() => {
    if (leidas === undefined) return undefined;
    const suya = leidas.find(({ reflexion }) => reflexion.de === 'semana');
    return suya === undefined ? null : { id: suya.id, texto: suya.cuerpo, fecha: suya.fecha };
  }, [leidas]);
}

/** Las de un pasaje en los últimos `dias`, contando hoy. La de la semana va aparte. */
export function useReflexionesRecientes(
  hoy: string,
  dias: number,
): readonly ReflexionDePasaje[] | undefined {
  const { t } = useTranslation();
  const leidas = useLeidas(hoy, dias);
  return useMemo(
    () =>
      leidas?.flatMap(({ id, fecha, cuerpo, reflexion }) =>
        reflexion.de === 'pasaje'
          ? [
              {
                id,
                fecha,
                pasaje: reflexion.pasaje,
                cita: referenciaLegible(t, reflexion.pasaje),
                texto: cuerpo,
              },
            ]
          : [],
      ),
    [leidas, t],
  );
}

/** Si hoy ya se ha escrito sobre ese pasaje. Mientras no se sabe, que no. */
export function useSeHaReflexionadoHoy(hoy: string, pasaje: Referencia | null): boolean {
  // Los mismos siete días que las otras: se lee una sola vez para todas.
  const leidas = useLeidas(hoy, DIAS_DE_LA_SEMANA);
  return (
    pasaje !== null && leidas?.some((una) => una.fecha === hoy && esDelPasaje(una, pasaje)) === true
  );
}

/** Con qué se abre la pantalla. Se deja de mirar en cuanto se empieza a escribir. */
export function useComoSeAbre(que: QueReflexion, hoy: string, seMira: boolean) {
  const diario = useRepositorioDiario();
  const borradores = useRepositorioBorradores();
  const { almacen, usuarioId } = useSincronizacion();
  const consultas = useQueryClient();
  const clave = claveDeReflexion(que);
  const lugar = { tipo: TIPO_ENTIDAD, clave } as const;
  return useQuery({
    queryKey: clavesConsulta.abrir(usuarioId, hoy, clave),
    queryFn: () =>
      comoSeAbre({
        que,
        hoy,
        diario,
        leerLoAMedias: () => borradores.leer(lugar, esquemaDe(que)),
        quitarLoAMedias: async () => {
          await borradores.quitar(lugar);
          void consultas.invalidateQueries({ queryKey: clavesDeBorradores.pendientes(usuarioId) });
        },
        marcaDe: (id) => leerMarca(almacen, TIPO_ENTIDAD, id),
      }),
    enabled: seMira,
    // Se mira cada vez que se abre, y al cerrarla no queda descifrado.
    staleTime: 0,
    gcTime: 0,
  });
}
