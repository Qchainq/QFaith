// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, type PorSeguir } from '@modules/borradores/hooks/useBorradores';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { nombreDeLibro } from '@shared/services/contenido/referencia';

import {
  useCapitulo,
  useEliminarNota,
  useGuardarNota,
  useLibros,
  useMarcadores,
  useMarcar,
  useNotasDelCapitulo,
  useQuitarMarcador,
  useQuitarSubrayado,
  useSubrayar,
  useSubrayadosDelCapitulo,
  useTraducciones,
} from '../hooks/useBiblia';
import {
  claveDeLugar,
  esquemaContenidoNota,
  lugarDeClave,
  vecinosDe,
  type ContenidoNota,
  type Lugar,
} from '../models/biblia';
import { PantallaCapitulo } from './PantallaCapitulo';
import { PantallaLibros } from './PantallaLibros';

export interface PropsBibliaContenedor {
  /** Lo que se dejó a medias y se quiere terminar. */
  readonly porSeguir?: PorSeguir | undefined;
}

export function BibliaContenedor({ porSeguir }: PropsBibliaContenedor = {}) {
  const { t } = useTranslation();
  const [traduccionId, setTraduccionId] = useState<string | null>(null);
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [sinGuardar, setSinGuardar] = useState(false);

  usePorSeguir(porSeguir, (clave) => {
    // La pestaña sigue montada, y puede haber otro capítulo abierto. Si solo se
    // estaba leyendo, se cambia por el que se pide; si tiene algo escrito, no.
    if (lugar !== null && sinGuardar) return;
    const pedido = lugarDeClave(clave);
    setTraduccionId(pedido.traduccionId);
    setLugar(pedido);
  });

  const libro = lugar?.libro ?? null;
  const capitulo = lugar?.capitulo ?? 1;
  const traducciones = useTraducciones();
  const libros = useLibros(traduccionId);
  const versiculos = useCapitulo({ traduccionId, libro, capitulo });
  const notas = useNotasDelCapitulo(libro, capitulo);
  const subrayados = useSubrayadosDelCapitulo(traduccionId, libro, capitulo);

  const marcadores = useMarcadores();

  const guardar = useGuardarNota();
  const eliminar = useEliminarNota();
  const subrayar = useSubrayar();
  const quitarSubrayado = useQuitarSubrayado();
  const marcar = useMarcar();
  const quitarMarcador = useQuitarMarcador();

  /** A otro capítulo, o a los libros. Lo que falló en este se queda en este. */
  const irA = (otro: Lugar | null): void => {
    for (const accion of [subrayar, quitarSubrayado, marcar, quitarMarcador, eliminar]) {
      accion.reset();
    }
    setLugar(otro);
  };

  if (lugar === null) {
    return (
      <PantallaLibros
        traducciones={traducciones.data ?? []}
        traduccionActiva={traducciones.data?.find(({ id }) => id === traduccionId) ?? null}
        libros={libros.data ?? []}
        cargando={traducciones.isPending || (traduccionId !== null && libros.isPending)}
        error={traducciones.isError || libros.isError}
        alReintentar={() => {
          void traducciones.refetch();
          void libros.refetch();
        }}
        alElegirTraduccion={({ id }) => setTraduccionId(id)}
        alAbrirLibro={(elegido) => {
          if (traduccionId !== null) setLugar({ traduccionId, libro: elegido.codigo, capitulo: 1 });
        }}
      />
    );
  }

  const nombreDe = ({ libro: buscado, capitulo: numero }: Lugar): string => {
    const nombre =
      libros.data?.find(({ codigo }) => codigo === buscado)?.nombre ?? nombreDeLibro(t, buscado);
    return `${nombre} ${numero}`;
  };
  const volver = (): void => irA(null);
  const { anterior, siguiente } = vecinosDe(libros.data ?? [], lugar);
  const paso = (otro: Lugar | null) =>
    otro === null ? null : { nombre: nombreDe(otro), alIr: () => irA(otro) };

  return (
    <FormularioAbierto<ContenidoNota, never>
      tipo="bible_notes"
      clave={claveDeLugar(lugar)}
      esquema={esquemaContenidoNota}
      titulo={nombreDe(lugar)}
      alVolver={volver}
      alTocar={setSinGuardar}
    >
      {({ aMedias }) => (
        <PantallaCapitulo
          titulo={nombreDe(lugar)}
          versiculos={versiculos.data ?? []}
          notas={notas.data ?? []}
          subrayados={subrayados.data ?? []}
          sinLoMio={cargaFallida(notas, subrayados, marcadores)}
          fallo={falloDeLoUltimo(
            [subrayar, 'errores.cambio'],
            [quitarSubrayado, 'errores.cambio'],
            [marcar, 'errores.cambio'],
            [quitarMarcador, 'errores.cambio'],
            [eliminar, 'errores.eliminar'],
          )}
          cargando={versiculos.isPending}
          error={versiculos.isLoadingError}
          guardando={guardar.isPending}
          aMedias={aMedias}
          alSubrayar={(versiculo, estilo) =>
            subrayar.mutate({
              ...lugar,
              // Se subraya el versículo entero: seleccionar palabras sueltas en un
              // móvil es un gesto difícil y el resultado se lee peor.
              versiculoInicio: versiculo,
              versiculoFin: versiculo,
              estilo,
            })
          }
          alQuitarSubrayado={(id) => quitarSubrayado.mutate(id)}
          marcadorId={
            (marcadores.data ?? []).find(
              (marcador) =>
                marcador.traduccionId === lugar.traduccionId &&
                marcador.libro === lugar.libro &&
                marcador.capitulo === lugar.capitulo &&
                marcador.versiculo === null,
            )?.id ?? null
          }
          alMarcar={() => marcar.mutate(lugar)}
          alQuitarMarcador={(id) => quitarMarcador.mutate(id)}
          alReintentar={() => void versiculos.refetch()}
          alGuardarNota={async (texto: string) => {
            await guardar.mutateAsync({
              ...lugar,
              texto,
              versiculoInicio: null,
              versiculoFin: null,
            });
          }}
          alEliminarNota={(id) => eliminar.mutate(id)}
          anterior={paso(anterior)}
          siguiente={paso(siguiente)}
          alVolver={volver}
        />
      )}
    </FormularioAbierto>
  );
}
