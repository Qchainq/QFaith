// En cuál se lee, y cómo se elige.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { useSinConexion } from '@shared/services/red/conexion';

import type { Traduccion } from '../models/biblia';
import { estaEntera, juntarTraducciones, type BibliaGuardada } from '../models/bibliaGuardada';
import {
  enCualSeLee,
  type EnCualSeLee,
  type TraduccionPreferida,
} from '../use-cases/traduccionPreferida';
import {
  clavesConsulta,
  useLibros,
  useMarcadores,
  useRepositorioGuardada,
  useTraducciones,
  useTraduccionesVistas,
} from './useBiblia';
import { useGuardadas } from './useBibliaGuardada';
import { useLecturas } from './useLecturas';

const NINGUNA: readonly BibliaGuardada[] = [];

/**
 * La que se eligió en este teléfono, y cómo elegir otra. `undefined` mientras no se sepa;
 * `null` si nunca se ha elegido.
 */
export function useTraduccionElegida(): readonly [
  Traduccion | null | undefined,
  (traduccion: Traduccion) => void,
] {
  const guardada = useRepositorioGuardada();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const clave = clavesConsulta.elegida(usuarioId);
  const consulta = useQuery({
    queryKey: clave,
    queryFn: () => guardada.elegida(),
    // Solo cambia aquí. Y si no se ha podido guardar, vale mientras la aplicación siga
    // abierta: volver a leerla traería la de antes.
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const { mutate } = useMutation({
    mutationFn: (traduccion: Traduccion) => guardada.elegir(traduccion),
  });
  return [
    consulta.isPending ? undefined : (consulta.data ?? null),
    (traduccion) => {
      cliente.setQueryData(clave, traduccion);
      mutate(traduccion);
    },
  ];
}

export interface EnQueSeLee {
  /** Las que se pueden abrir, por su nombre. */
  readonly traducciones: readonly Traduccion[];
  /** `null` mientras no se sepa: decidir antes podría pedir fuera lo que ya está aquí. */
  readonly enCual: EnCualSeLee | null;
  readonly elegida: Traduccion | null;
  readonly alElegir: (traduccion: Traduccion) => void;
  /** Consta que no hay conexión. */
  readonly sinConexion: boolean;
}

export function useEnQueSeLee(): EnQueSeLee {
  const { i18n } = useTranslation();
  const deFuera = useTraducciones();
  const guardadas = useGuardadas();
  const lecturas = useLecturas();
  const marcadores = useMarcadores();
  const sinConexion = useSinConexion();
  const [elegida, alElegir] = useTraduccionElegida();

  const enElTelefono = guardadas.data ?? NINGUNA;
  const vistas = useTraduccionesVistas(deFuera.data === undefined) ?? [];
  // Mientras no conteste nadie valen las de la última vez, y la elegida se da por publicada:
  // sus libros dirán.
  const deMomento =
    elegida && !vistas.some(({ id }) => id === elegida.id) ? [...vistas, elegida] : vistas;
  const traducciones = juntarTraducciones(deFuera.data ?? deMomento, enElTelefono);
  const estaAqui = enElTelefono.some(
    (una) => una.traduccion.id === elegida?.id && !una.retirada && estaEntera(una),
  );
  const susLibros = useLibros(sinConexion || estaAqui ? null : (elegida?.id ?? null));
  // Mientras se vuelve a pedir sigue sin contestar: si no, se cambiaría a ella cada vez.
  const noContesta = susLibros.data === undefined && susLibros.errorUpdateCount > 0;

  const pendiente =
    elegida === undefined || guardadas.isPending || lecturas.isPending || marcadores.isPending;
  return {
    traducciones,
    enCual: pendiente
      ? null
      : enCualSeLee({
          traducciones,
          guardadas: enElTelefono,
          elegida,
          sinLlegar: sinConexion || noContesta,
          ultima: (lecturas.data?.[0] ?? marcadores.data?.[0])?.traduccionId,
          idioma: i18n.language,
        }),
    elegida: elegida ?? null,
    alElegir,
    sinConexion,
  };
}

/** `null` si todavía no se sabe, y si no hay ninguna donde leer. */
export const useTraduccionPreferida = (): TraduccionPreferida | null =>
  useEnQueSeLee().enCual?.enOrden[0] ?? null;
