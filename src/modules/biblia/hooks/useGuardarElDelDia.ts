// Guardar el versículo del día entre los favoritos. Si son varios seguidos, van todos: en la
// Biblia se señalan de uno en uno.
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { clavesConsulta, useMarcadores, useRepositorioMarcas } from './useBiblia';
import type { VersiculoDelDia } from './useVersiculoDelDia';

export interface GuardarElDelDia {
  /** `null` si todavía no se sabe. */
  readonly guardado: boolean | null;
  readonly alternar: () => void;
  /** Clave de i18n del último intento, si no salió. */
  readonly fallo: string | null;
  readonly olvidarFallo: () => void;
}

export function useGuardarElDelDia(versiculo: VersiculoDelDia | null): GuardarElDelDia {
  const { usuarioId } = useSincronizacion();
  const repositorio = useRepositorioMarcas();
  const cliente = useQueryClient();
  const marcadores = useMarcadores().data;

  const numeros =
    versiculo === null
      ? []
      : Array.from(
          { length: versiculo.hasta - versiculo.versiculo + 1 },
          (_, i) => versiculo.versiculo + i,
        );
  const suyos = (marcadores ?? []).filter(
    (marcador) =>
      versiculo !== null &&
      marcador.libro === versiculo.lugar.libro &&
      marcador.capitulo === versiculo.lugar.capitulo &&
      marcador.versiculo !== null &&
      numeros.includes(marcador.versiculo),
  );
  // En cualquier traducción: es el versículo lo que se guarda.
  const yaEstan = new Set(suyos.map((marcador) => marcador.versiculo));
  const guardado =
    marcadores === undefined || versiculo === null ? null : yaEstan.size === numeros.length;

  const cambio = useMutation({
    mutationFn: async (poner: boolean) => {
      if (versiculo === null) return;
      if (!poner) {
        for (const { id } of suyos) await repositorio.quitarMarcador(id);
        return;
      }
      for (const numero of numeros) {
        if (yaEstan.has(numero)) continue;
        await repositorio.marcar({ ...versiculo.lugar, versiculo: numero });
      }
    },
    // También si se queda a medias: se enseña lo que hay.
    onSettled: () => cliente.invalidateQueries({ queryKey: clavesConsulta.marcadores(usuarioId) }),
  });

  return {
    guardado,
    alternar: () => {
      if (guardado !== null && !cambio.isPending) cambio.mutate(!guardado);
    },
    fallo: falloDeLoUltimo([cambio, 'errores.cambio']),
    olvidarFallo: cambio.reset,
  };
}
