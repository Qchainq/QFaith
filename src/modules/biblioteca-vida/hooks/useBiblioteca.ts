// Puente entre la Biblioteca y los casos de uso.
//
// Se ordena sola: al entrar, y cada vez que se escribe algo en cualquier parte de la
// aplicación. No hay nada que pulsar ni una lista vieja que enseñar.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useReducer, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useMisPlanes, usePlanesGuardados } from '@modules/planes/hooks/usePlanes';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { diaDe } from '@shared/i18n/fechas';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { TIPO_DEL_ORIGINAL, type Pieza, type Tema } from '../models/biblioteca';
import {
  crearRepositorioBiblioteca,
  type RepositorioBiblioteca,
} from '../repositories/repositorioBiblioteca';
import { crearRepositorioIndice } from '../repositories/repositorioIndice';
import { abrirPieza, loQueDice } from '../use-cases/abrirPieza';
import { VERSION_DEL_CLASIFICADOR } from '../use-cases/clasificador';
import { organizar, type Biblioteca } from '../use-cases/organizarBiblioteca';
import { crearCitasDe } from '../use-cases/pasajes';
import { comoHoy, paraVolver } from '../use-cases/vistas';

export const clavesConsulta = {
  biblioteca: (usuarioId: string) => ['biblioteca', usuarioId] as const,
};

/** Abrir menos que esto otra vez cuesta menos que volver a guardar el índice entero. */
const MERECE_GUARDARSE = 25;

export interface LaBiblioteca extends Biblioteca {
  /** Lo que se escribió este mismo día en otros años. */
  readonly deHoy: readonly Pieza[];
  /** Y si no hay nada, algo de hace tiempo. */
  readonly paraVolver: Pieza | null;
  /** Fichas de las versiones de antes, que se retiran solas. */
  readonly deAntes: readonly string[];
}

function useRepositorios() {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(() => {
    const comunes = {
      almacen,
      usuarioId,
      claveBiblioteca: () => claveDeDominio('bibliotecaVida'),
      claveHash: () => clavesDerivadas().claveHash,
    };
    return {
      fichas: crearRepositorioBiblioteca({ ...comunes, motor }),
      indice: crearRepositorioIndice({ ...comunes, hechoCon: VERSION_DEL_CLASIFICADOR }),
    };
  }, [motor, almacen, usuarioId]);
}

export const useRepositorioBiblioteca = (): RepositorioBiblioteca => useRepositorios().fichas;

const sin = (piezas: readonly Pieza[], id: string): readonly Pieza[] =>
  piezas.filter((pieza) => pieza.id !== id);

const SE_MIRA: ReadonlySet<string> = new Set([
  ...Object.values(TIPO_DEL_ORIGINAL),
  'prayer_updates',
]);

export function useBiblioteca() {
  const { t } = useTranslation();
  const { motor, almacen, usuarioId } = useSincronizacion();
  const { fichas, indice } = useRepositorios();
  const cliente = useQueryClient();
  const queryKey = useMemo(() => clavesConsulta.biblioteca(usuarioId), [usuarioId]);
  const citasDe = useMemo(() => crearCitasDe(t), [t]);
  const [, repintar] = useReducer((veces: number) => veces + 1, 0);

  const consulta = useQuery({
    queryKey,
    queryFn: async (): Promise<LaBiblioteca> => {
      const { correcciones, deAntes } = await fichas.listar();
      const yaLeido = cliente.getQueryData<LaBiblioteca>(queryKey)?.leido ?? (await indice.leer());
      const biblioteca = await organizar(
        {
          almacen,
          usuarioId,
          claveDeDominio,
          citasDe,
          correcciones: new Map(correcciones.map((una) => [una.origenId, una])),
        },
        yaLeido,
      );
      // De lo que se ha borrado o está en el Arca no se conserva ni de qué trataba.
      const sobra = [...yaLeido.keys()].some((id) => !biblioteca.leido.has(id));
      if (sobra || biblioteca.nuevos >= MERECE_GUARDARSE) {
        // Es para ir más deprisa la próxima vez. Sin sitio donde guardarlo, se vuelve a hacer.
        void indice.guardar(biblioteca.leido).catch(() => undefined);
      }
      const abrir = (pieza: Pieza): string =>
        loQueDice(abrirPieza({ usuarioId, claveDeDominio }, pieza));
      const hoy = diaDe(new Date().toISOString());
      const deHoy = comoHoy(biblioteca.piezas, hoy, abrir);
      return {
        ...biblioteca,
        deAntes,
        deHoy,
        paraVolver: deHoy.length > 0 ? null : paraVolver(biblioteca.piezas, hoy, abrir),
      };
    },
    // Se mira cada vez que se entra, y al salir no queda en memoria.
    staleTime: 0,
    gcTime: 0,
    // Comparar miles de piezas una a una cuesta más que cambiarlas.
    structuralSharing: false,
  });

  // La pantalla sigue montada debajo de lo que se abre desde ella, y al volver —o al empezar
  // a deslizar para volver— se ve antes de que nada se relea. Lo que se toca desaparece al
  // guardarlo, y vuelve cuando se ha mirado cómo ha quedado: así lo que se acaba de guardar
  // en el Arca o de borrar no se ve ni un instante.
  //
  // React Query avisa un turno después, y para entonces ya se ha cerrado lo de encima: se
  // vería el texto uno o dos fotogramas. Por eso se repinta aquí, antes de que nadie cierre.
  useEffect(
    () =>
      motor.alEscribir(({ de }) => {
        if (de === null) {
          // Se ha decidido entre dos versiones, y no se sabe de cuál de ellas.
          void cliente.resetQueries({ queryKey });
          repintar();
          return;
        }
        if (!SE_MIRA.has(de.tipoEntidad)) return;
        cliente.setQueryData<LaBiblioteca>(queryKey, (antes) =>
          antes === undefined
            ? undefined
            : {
                ...antes,
                piezas: sin(antes.piezas, de.id),
                deHoy: sin(antes.deHoy, de.id),
                paraVolver: antes.paraVolver?.id === de.id ? null : antes.paraVolver,
              },
        );
        repintar();
        void cliente.invalidateQueries({ queryKey });
      }),
    [motor, cliente, queryKey],
  );

  // Una vez, y sin decirlo: nadie las hizo. Si se corta, la próxima vez siguen ahí.
  const retirando = useRef(false);
  const deAntes = consulta.data?.deAntes;
  useEffect(() => {
    if (deAntes === undefined || deAntes.length === 0 || retirando.current) return;
    retirando.current = true;
    void (async () => {
      for (const id of deAntes) await fichas.retirar(id);
    })().catch(() => undefined);
  }, [deAntes, fichas]);

  return consulta;
}

/** Pone los temas a mano o, con `null`, vuelve a los que se reconozcan en el texto. */
export function useCorregirTemas() {
  const fichas = useRepositorioBiblioteca();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({
      pieza,
      temas,
    }: {
      readonly pieza: Pick<Pieza, 'id' | 'origen'>;
      readonly temas: readonly Tema[] | null;
    }) => (temas === null ? fichas.volverALosSuyos(pieza) : fichas.corregir(pieza, temas)),
    onSuccess: () => cliente.invalidateQueries({ queryKey: clavesConsulta.biblioteca(usuarioId) }),
  });
}

/** Cómo se llama el plan de un día de lectura, si este teléfono lo tiene. */
export function useNombreDelPlan(): (inscripcionId: unknown) => string | null {
  const mios = useMisPlanes().data;
  const guardados = usePlanesGuardados().data;
  return useMemo(
    () => (inscripcionId) => {
      const planId = mios?.find(({ id }) => id === inscripcionId)?.planId;
      return planId === undefined ? null : (guardados?.get(planId)?.plan.titulo ?? null);
    },
    [mios, guardados],
  );
}
