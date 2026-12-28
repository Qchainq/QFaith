// Puente entre las pantallas de Biblia y los casos de uso.
//
// Las dos naturalezas del módulo se notan aquí: el texto bíblico se cachea
// mucho tiempo porque es público e inmutable; las notas se releen en cuanto
// cambian, como en cualquier otro módulo.
import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { crearClienteRest } from '@shared/services/supabase/rest';

import {
  claveDeLugar,
  versiculosMarcados,
  type BorradorNota,
  type BorradorSubrayado,
  type Lugar,
  type Subrayado,
  type Versiculo,
} from '../models/biblia';
import { crearRepositorioBiblia, type RepositorioBiblia } from '../repositories/repositorioBiblia';
import {
  crearRepositorioBibliaGuardada,
  type RepositorioBibliaGuardada,
} from '../repositories/repositorioBibliaGuardada';
import {
  crearRepositorioMarcasBiblicas,
  type RepositorioMarcasBiblicas,
} from '../repositories/repositorioMarcasBiblicas';
import {
  crearRepositorioNotasBiblicas,
  type RepositorioNotasBiblicas,
} from '../repositories/repositorioNotasBiblicas';
import {
  eliminarNota,
  guardarNota,
  leerCapitulo,
  listarLibros,
  listarTraducciones,
  notasDelCapitulo,
  type FuentesDelTexto,
} from '../use-cases/lecturaBiblia';

/**
 * El texto bíblico no cambia. Se cachea durante toda la sesión en lugar de
 * volver a pedirlo cada vez: es contenido público, y el Documento 9 lo
 * permite expresamente solo para este caso.
 */
const TEXTO_PUBLICO = {
  staleTime: 24 * 60 * 60 * 1000,
  // Sin esto, lo leído se olvida a los cinco minutos de pasar de capítulo, y
  // volver atrás sin red diría que no está.
  gcTime: Infinity,
};

/** Los versículos que se pueden repasar juntos. */
export type Senalado = 'favoritos' | 'subrayados';

export interface CapituloSenalado extends Lugar {
  readonly versiculos: readonly number[];
  readonly subrayados: readonly Subrayado[];
}

export const clavesConsulta = {
  traducciones: () => ['biblia', 'traducciones'] as const,
  libros: (traduccionId: string) => ['biblia', 'libros', traduccionId] as const,
  capitulo: (traduccionId: string, libro: string, capitulo: number) =>
    ['biblia', 'capitulo', traduccionId, libro, capitulo] as const,
  guardadas: (usuarioId: string) => ['biblia', usuarioId, 'guardadas'] as const,
  /** Sin `ids`, la de cualquiera. */
  traer: (usuarioId: string, ids?: readonly string[]) =>
    ['biblia', usuarioId, 'traer', ...(ids === undefined ? [] : [ids])] as const,
  notas: (usuarioId: string, libro: string, capitulo: number) =>
    ['biblia', usuarioId, 'notas', libro, capitulo] as const,
  subrayados: (usuarioId: string, traduccionId: string, libro: string, capitulo: number) =>
    ['biblia', usuarioId, 'subrayados', traduccionId, libro, capitulo] as const,
  hayNotas: (usuarioId: string) => ['biblia', usuarioId, 'notas', 'hay'] as const,
  todasLasNotas: (usuarioId: string) => ['biblia', usuarioId, 'notas', 'todas'] as const,
  haySubrayados: (usuarioId: string) => ['biblia', usuarioId, 'subrayados', 'hay'] as const,
  /** Cuelga de lo que se invalida al subrayar, o al poner un marcador. */
  senalados: (usuarioId: string, cuales: Senalado) =>
    ['biblia', usuarioId, cuales === 'favoritos' ? 'marcadores' : cuales, 'todos'] as const,
  marcadores: (usuarioId: string) => ['biblia', usuarioId, 'marcadores'] as const,
  /** El texto de una descargada, listo para buscar en él. */
  preparada: (usuarioId: string, traduccionId: string) =>
    ['biblia', usuarioId, 'preparada', traduccionId] as const,
  busqueda: (traduccionId: string, palabras: string) =>
    ['biblia', 'busqueda', traduccionId, palabras] as const,
};

export function useRepositorioBiblia(): RepositorioBiblia {
  return useMemo(
    () => crearRepositorioBiblia({ rest: crearClienteRest({ proveerToken: tokenAcceso }) }),
    [],
  );
}

export function useRepositorioGuardada(): RepositorioBibliaGuardada {
  const { almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioBibliaGuardada({
        almacen,
        usuarioId,
        claveNotas: () => claveDeDominio('notaBiblica'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

/** De dónde sale el texto: de fuera, o de lo que ya está en el teléfono. */
function useFuentesDelTexto(): FuentesDelTexto {
  const repositorio = useRepositorioBiblia();
  const guardada = useRepositorioGuardada();
  return useMemo(() => ({ repositorio, guardada }), [repositorio, guardada]);
}

export function useRepositorioNotas(): RepositorioNotasBiblicas {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioNotasBiblicas({
        motor,
        almacen,
        usuarioId,
        claveNotas: () => claveDeDominio('notaBiblica'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function useTraducciones() {
  const repositorio = useRepositorioBiblia();
  return useQuery({
    queryKey: clavesConsulta.traducciones(),
    queryFn: () => listarTraducciones(repositorio),
    ...TEXTO_PUBLICO,
  });
}

export function useLibros(traduccionId: string | null) {
  const fuentes = useFuentesDelTexto();
  return useQuery({
    queryKey: clavesConsulta.libros(traduccionId ?? ''),
    queryFn: () => listarLibros(fuentes, traduccionId ?? ''),
    enabled: traduccionId !== null,
    ...TEXTO_PUBLICO,
  });
}

const consultaDeCapitulo = (fuentes: FuentesDelTexto, lugar: Lugar) => ({
  queryKey: clavesConsulta.capitulo(lugar.traduccionId, lugar.libro, lugar.capitulo),
  queryFn: () => leerCapitulo(fuentes, lugar),
  ...TEXTO_PUBLICO,
});

export function useCapitulo(parametros: {
  readonly traduccionId: string | null;
  readonly libro: string | null;
  readonly capitulo: number;
}) {
  const fuentes = useFuentesDelTexto();
  const habilitada = parametros.traduccionId !== null && parametros.libro !== null;

  return useQuery({
    ...consultaDeCapitulo(fuentes, {
      traduccionId: parametros.traduccionId ?? '',
      libro: parametros.libro ?? '',
      capitulo: parametros.capitulo,
    }),
    enabled: habilitada,
  });
}

/**
 * El texto de varios capítulos. Es el mismo que se lee al abrirlos: lo que ya se ha
 * leído no se vuelve a pedir, y lo que se pide aquí ya está al entrar.
 */
export function useTextosDe(lugares: readonly Lugar[]): {
  readonly textoDe: (lugar: Lugar) => readonly Versiculo[];
  readonly estadoDe: (lugar: Lugar) => 'llegando' | 'aqui' | 'fallido';
  readonly sinTexto: CargaFallida | null;
} {
  const fuentes = useFuentesDelTexto();
  const consultas = useQueries({
    queries: lugares.map((lugar) => consultaDeCapitulo(fuentes, lugar)),
  });
  const porLugar = new Map(
    lugares.map((lugar, indice) => [claveDeLugar(lugar), consultas[indice]]),
  );
  return {
    textoDe: (lugar) => porLugar.get(claveDeLugar(lugar))?.data ?? [],
    estadoDe: (lugar) => {
      const consulta = porLugar.get(claveDeLugar(lugar));
      if (consulta?.isLoadingError === true) return 'fallido';
      return consulta?.data === undefined ? 'llegando' : 'aqui';
    },
    sinTexto: cargaFallida(...consultas),
  };
}

export function useNotasDelCapitulo(libro: string | null, capitulo: number) {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.notas(usuarioId, libro ?? '', capitulo),
    queryFn: () => notasDelCapitulo(repositorio, { libro: libro ?? '', capitulo }),
    enabled: libro !== null,
  });
}

export function useHayNotas() {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.hayNotas(usuarioId),
    queryFn: () => repositorio.hay(),
  });
}

/** Las notas de toda la Biblia, de la última que se tocó a la primera. */
export function useNotas() {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();

  return useInfiniteQuery({
    queryKey: clavesConsulta.todasLasNotas(usuarioId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => repositorio.listar({ desde: pageParam }),
    getNextPageParam: (ultima) => ultima.siguiente,
  });
}

export function useGuardarNota() {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (borrador: BorradorNota) => guardarNota(repositorio, borrador),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['biblia', usuarioId, 'notas'] });
    },
  });
}

export function useEliminarNota() {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => eliminarNota(repositorio, id),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['biblia', usuarioId, 'notas'] });
    },
  });
}

export function useRepositorioMarcas(): RepositorioMarcasBiblicas {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioMarcasBiblicas({
        motor,
        almacen,
        usuarioId,
        // Comparten dominio con las notas: es lo mismo, la persona escribiendo
        // sobre un pasaje. Un dominio por gesto multiplicaría las claves sin
        // separar nada de verdad.
        claveNotas: () => claveDeDominio('notaBiblica'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function useSubrayadosDelCapitulo(
  traduccionId: string | null,
  libro: string | null,
  capitulo: number,
) {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.subrayados(usuarioId, traduccionId ?? '', libro ?? '', capitulo),
    queryFn: () =>
      repositorio.delCapitulo({
        traduccionId: traduccionId ?? '',
        libro: libro ?? '',
        capitulo,
      }),
    enabled: traduccionId !== null && libro !== null,
  });
}

export function useHaySubrayados() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.haySubrayados(usuarioId),
    queryFn: () => repositorio.haySubrayados(),
  });
}

/** Cada capítulo pide su texto: con menos por página, se piden menos a la vez. */
const CAPITULOS_POR_PAGINA = 12;

export function useCapitulosSenalados(cuales: Senalado) {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();

  return useInfiniteQuery({
    queryKey: clavesConsulta.senalados(usuarioId, cuales),
    initialPageParam: 0,
    queryFn: async ({
      pageParam,
    }): Promise<{ elementos: readonly CapituloSenalado[]; siguiente: number | null }> => {
      const opciones = { desde: pageParam, limite: CAPITULOS_POR_PAGINA };
      if (cuales === 'favoritos') {
        const { elementos, siguiente } = await repositorio.favoritos(opciones);
        return { elementos: elementos.map((uno) => ({ ...uno, subrayados: [] })), siguiente };
      }
      const { elementos, siguiente } = await repositorio.porCapitulos(opciones);
      return {
        elementos: elementos.map((uno) => ({
          ...uno,
          versiculos: versiculosMarcados(uno.subrayados),
        })),
        siguiente,
      };
    },
    getNextPageParam: (ultima) => ultima.siguiente,
  });
}

export function useSubrayar() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (borrador: BorradorSubrayado) => repositorio.subrayar(borrador),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['biblia', usuarioId, 'subrayados'] });
    },
  });
}

export function useQuitarSubrayado() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => repositorio.quitarSubrayado(id),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['biblia', usuarioId, 'subrayados'] });
    },
  });
}

export function useMarcadores() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.marcadores(usuarioId),
    queryFn: () => repositorio.marcadores(),
  });
}

export function useMarcar() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (parametros: {
      readonly traduccionId: string;
      readonly libro: string;
      readonly capitulo: number;
      readonly versiculo?: number | null;
    }) => repositorio.marcar(parametros),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.marcadores(usuarioId) });
    },
  });
}

export function useQuitarMarcador() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => repositorio.quitarMarcador(id),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.marcadores(usuarioId) });
    },
  });
}
