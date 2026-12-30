// Puente entre las pantallas de Biblia y los casos de uso.
//
// Las dos naturalezas del módulo se notan aquí: el texto bíblico se cachea
// mucho tiempo porque es público e inmutable; las notas se releen en cuanto
// cambian, como en cualquier otro módulo.
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { crearClienteRest } from '@shared/services/supabase/rest';

import {
  claveDeLugar,
  type BorradorNota,
  type BorradorSubrayado,
  type EstiloSubrayado,
  type Libro,
  type Lugar,
  type NotaBiblica,
  type Traduccion,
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
  apuntar,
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

export const clavesConsulta = {
  traducciones: () => ['biblia', 'traducciones'] as const,
  alDia: () => ['biblia', 'alDia'] as const,
  libros: (traduccionId: string) => ['biblia', 'libros', traduccionId] as const,
  laQueTrae: (libro: string, ids: readonly string[]) =>
    ['biblia', 'laQueTrae', libro, ids] as const,
  capitulo: (traduccionId: string, libro: string, capitulo: number) =>
    ['biblia', 'capitulo', traduccionId, libro, capitulo] as const,
  guardadas: (usuarioId: string) => ['biblia', usuarioId, 'guardadas'] as const,
  elegida: (usuarioId: string) => ['biblia', usuarioId, 'elegida'] as const,
  /** Sin `traduccionId`, la lista de las que se publican. */
  loVisto: (usuarioId: string, traduccionId: string | null) =>
    ['biblia', usuarioId, 'loVisto', traduccionId] as const,
  /** Sin `ids`, la de cualquiera. */
  traer: (usuarioId: string, ids?: readonly string[]) =>
    ['biblia', usuarioId, 'traer', ...(ids === undefined ? [] : [ids])] as const,
  notas: (usuarioId: string, libro: string, capitulo: number) =>
    ['biblia', usuarioId, 'notas', libro, capitulo] as const,
  subrayados: (usuarioId: string, libro: string, capitulo: number) =>
    ['biblia', usuarioId, 'subrayados', libro, capitulo] as const,
  /** Dónde están, sin lo que dicen. */
  todosLosSubrayados: (usuarioId: string) => ['biblia', usuarioId, 'subrayados', 'todos'] as const,
  todasLasNotas: (usuarioId: string) => ['biblia', usuarioId, 'notas', 'todas'] as const,
  notasAbiertas: (usuarioId: string, ids: readonly string[]) =>
    ['biblia', usuarioId, 'notas', 'abiertas', ids] as const,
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
  const guardada = useRepositorioGuardada();
  return useQuery({
    queryKey: clavesConsulta.traducciones(),
    queryFn: async () => {
      const publicadas = await listarTraducciones(repositorio);
      apuntar(guardada.anotarPublicadas(publicadas));
      return publicadas;
    },
    ...TEXTO_PUBLICO,
  });
}

/**
 * Lo que se vio la última vez, mientras no llega lo de hoy: con la red lenta, la portada no
 * puede ser un indicador que da vueltas. `null` si no hace falta o no lo hay.
 */
export function useTraduccionesVistas(haceFalta: boolean): readonly Traduccion[] | null {
  const guardada = useRepositorioGuardada();
  const { usuarioId } = useSincronizacion();
  const { data } = useQuery({
    queryKey: clavesConsulta.loVisto(usuarioId, null),
    queryFn: () => guardada.publicadasVistas(),
    enabled: haceFalta,
  });
  return haceFalta ? (data ?? null) : null;
}

/** Lo mismo con los libros de una. */
export function useLibrosVistos(traduccionId: string | null): readonly Libro[] | null {
  const guardada = useRepositorioGuardada();
  const { usuarioId } = useSincronizacion();
  const { data } = useQuery({
    queryKey: clavesConsulta.loVisto(usuarioId, traduccionId ?? ''),
    queryFn: () => guardada.librosVistos(traduccionId ?? ''),
    enabled: traduccionId !== null,
  });
  return traduccionId === null ? null : (data ?? null);
}

/**
 * Mientras se mira la lista, se pregunta si fuera hay traducciones nuevas. No espera nadie, y
 * si no contesta se queda la lista que había.
 */
export function useTraduccionesAlDia(mirando: boolean): void {
  const repositorio = useRepositorioBiblia();
  const cliente = useQueryClient();
  useQuery({
    queryKey: clavesConsulta.alDia(),
    queryFn: async () => {
      const cambios = await repositorio.ponerAlDia();
      if (cambios) await cliente.invalidateQueries({ queryKey: clavesConsulta.traducciones() });
      return cambios;
    },
    enabled: mirando,
    staleTime: configuracion.descargas.preguntarPorNuevasMs,
    retry: false,
  });
}

const consultaDeLibros = (fuentes: FuentesDelTexto, traduccionId: string) => ({
  queryKey: clavesConsulta.libros(traduccionId),
  queryFn: () => listarLibros(fuentes, traduccionId),
  ...TEXTO_PUBLICO,
});

export function useLibros(traduccionId: string | null) {
  const fuentes = useFuentesDelTexto();
  return useQuery({
    ...consultaDeLibros(fuentes, traduccionId ?? ''),
    enabled: traduccionId !== null,
    // Nadie avisa de que el servidor vuelve a contestar.
    refetchInterval: ({ state }) =>
      state.status === 'error' ? configuracion.descargas.insistirMs : false,
  });
}

/** Los de una que no es la que se lee: para bajarla hay que saber qué trae. */
export function useTraerLibros(): (traduccionId: string) => Promise<readonly Libro[]> {
  const fuentes = useFuentesDelTexto();
  const cliente = useQueryClient();
  return (traduccionId) => cliente.fetchQuery(consultaDeLibros(fuentes, traduccionId));
}

/**
 * La primera de estas que trae ese libro: hay traducciones que son solo el Nuevo Testamento.
 * Se mira en orden y se para en cuanto aparece, que casi siempre es en la primera.
 */
export function useLaQueTrae(libro: string, ids: readonly string[]) {
  const traerLibros = useTraerLibros();
  return useQuery({
    queryKey: clavesConsulta.laQueTrae(libro, ids),
    queryFn: async () => {
      for (const id of ids) {
        const libros = await traerLibros(id);
        // Sin la lista no se sabe qué trae: se intenta.
        if (libros.length === 0 || libros.some(({ codigo }) => codigo === libro)) return id;
      }
      return null;
    },
    enabled: ids.length > 0,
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

/** Dónde hay notas en toda la Biblia, sin abrir ninguna. */
export function useNotasSituadas() {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesConsulta.todasLasNotas(usuarioId),
    queryFn: () => repositorio.situadas(),
  });
}

/** Lo que dicen unas notas. La que este teléfono no puede abrir está, y vale `null`. */
export function useNotasAbiertas(ids: readonly string[]): ReadonlyMap<string, NotaBiblica | null> {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();
  const { data } = useQuery({
    queryKey: clavesConsulta.notasAbiertas(usuarioId, ids),
    queryFn: async () =>
      new Map(await Promise.all(ids.map(async (id) => [id, await repositorio.nota(id)] as const))),
    // Al pedir más, las que ya se leían no se van.
    placeholderData: keepPreviousData,
  });
  return data ?? new Map<string, NotaBiblica | null>();
}

export function useGuardarNota() {
  const repositorio = useRepositorioNotas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorNota>) => guardarNota(repositorio, borrador),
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

export function useSubrayadosDelCapitulo(libro: string, capitulo: number) {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.subrayados(usuarioId, libro, capitulo),
    queryFn: () => repositorio.delCapitulo({ libro, capitulo }),
  });
}

/** Dónde hay algo subrayado en toda la Biblia. */
export function useSubrayadosSituados() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesConsulta.todosLosSubrayados(usuarioId),
    queryFn: () => repositorio.subrayados(),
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

export function useCambiarEstilo() {
  const repositorio = useRepositorioMarcas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: ({ id, estilo }: { readonly id: string; readonly estilo: EstiloSubrayado }) =>
      repositorio.cambiarEstilo(id, estilo),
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
    /** Varios si lo mismo se marcó en más de una traducción. */
    mutationFn: async (ids: readonly string[]) => {
      for (const id of ids) await repositorio.quitarSubrayado(id);
    },
    onSettled: () => {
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
    /** Varios si lo mismo se marcó en más de una traducción. */
    mutationFn: async (ids: readonly string[]) => {
      for (const id of ids) await repositorio.quitarMarcador(id);
    },
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.marcadores(usuarioId) });
    },
  });
}
