// Buscar en la Biblia: un pasaje por su nombre, o palabras en el texto.
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { nombreDeLibro } from '@shared/services/contenido/referencia';

import type { Libro, Traduccion, Versiculo } from '../models/biblia';
import {
  MAXIMO_DE_VERSICULOS,
  prepararVersiculos,
  versiculosCon,
  type VersiculoPreparado,
} from '../use-cases/buscarVersiculos';
import { librosEscritos, pasajesEscritos, type PasajeEscrito } from '../use-cases/pasajeEscrito';
import {
  clavesConsulta,
  useLibros,
  useLibrosVistos,
  useRepositorioBiblia,
  useRepositorioGuardada,
} from './useBiblia';
import { useGuardadas } from './useBibliaGuardada';
import { useTraduccionPreferida } from './useTraduccionPreferida';

export interface BusquedaEnLaBiblia {
  /** Donde se busca. */
  readonly traduccion: Traduccion;
  /** Si no, para buscar palabras hay que enviarlas. */
  readonly enElTelefono: boolean;
  readonly pasajes: readonly PasajeEscrito[];
  /** Los que empiezan como lo escrito, si todavía no se ha dicho el capítulo. */
  readonly libros: readonly Libro[];
  /** `null` mientras no se haya pedido. */
  readonly versiculos: readonly Versiculo[] | null;
  readonly buscando: boolean;
  readonly fallida: boolean;
  readonly alBuscar: () => void;
}

/** `null` si no hay ninguna traducción donde buscar. */
export function useBuscarEnLaBiblia(
  escrito: string,
  palabras: readonly string[],
): BusquedaEnLaBiblia | null {
  const { t } = useTranslation();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const repositorio = useRepositorioBiblia();
  const guardada = useRepositorioGuardada();

  const guardadas = useGuardadas().data;
  const elegida = useTraduccionPreferida();
  const traduccionId = elegida?.traduccion.id ?? null;
  const libros = useLibros(traduccionId);
  const enElTelefono = elegida?.enElTelefono === true;
  const biblia = guardadas?.find(({ traduccion }) => traduccion.id === traduccionId);

  // En el teléfono basta con pedirlo una vez: no sale nada de él. Fuera, cada cosa que se
  // envía la envía la persona.
  const loPedido = palabras.join(' ');
  const [pedido, setPedido] = useState<string | null>(null);
  const seBusca = pedido !== null && palabras.length > 0;

  const clavePreparada = clavesConsulta.preparada(usuarioId, traduccionId ?? '');
  const preparada = useQuery({
    queryKey: clavePreparada,
    // Lleva varios segundos en un teléfono. El texto no cambia, y volver a la pantalla o
    // sincronizar no puede empezar de nuevo.
    queryFn:
      biblia === undefined
        ? skipToken
        : () =>
            cliente.getQueryData<readonly VersiculoPreparado[]>(clavePreparada) ??
            prepararVersiculos(guardada, biblia),
    enabled: seBusca && enElTelefono,
    staleTime: Infinity,
    structuralSharing: false,
  });

  const enviada = useQuery({
    queryKey: clavesConsulta.busqueda(traduccionId ?? '', loPedido),
    queryFn: () =>
      repositorio.buscar({
        traduccionId: traduccionId ?? '',
        palabras,
        limite: MAXIMO_DE_VERSICULOS,
      }),
    enabled: seBusca && !enElTelefono && traduccionId !== null && pedido === loPedido,
    staleTime: Infinity,
    gcTime: 0,
    // Se dice enseguida, y quien lo pidió decide si insiste.
    retry: false,
  });

  const hallados = useMemo(
    () => (preparada.data === undefined ? null : versiculosCon(preparada.data, palabras)),
    [preparada.data, palabras],
  );

  // Con los de la última vez basta para reconocer lo que se escribe, si los de hoy tardan.
  const vistos = useLibrosVistos(libros.data === undefined ? traduccionId : null);
  const losLibros = libros.data ?? vistos;
  const reconocido = useMemo(() => {
    const nombreDe = (codigo: string): string => nombreDeLibro(t, codigo);
    return {
      pasajes: pasajesEscritos(escrito, losLibros ?? [], nombreDe),
      libros: librosEscritos(escrito, losLibros ?? [], nombreDe),
    };
  }, [escrito, losLibros, t]);

  if (elegida === null) return null;
  const consulta = enElTelefono ? preparada : enviada;
  return {
    ...elegida,
    ...reconocido,
    versiculos: seBusca ? (enElTelefono ? hallados : (enviada.data ?? null)) : null,
    buscando: consulta.isFetching && consulta.data === undefined,
    fallida: consulta.isLoadingError && !consulta.isFetching,
    alBuscar: () => {
      setPedido(loPedido);
      if (consulta.isLoadingError) void consulta.refetch();
    },
  };
}
