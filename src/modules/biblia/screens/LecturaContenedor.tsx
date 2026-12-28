// Leer un capítulo: su texto, que es público, y lo que la persona tiene en él, que es
// suyo y está en el teléfono.
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';

import {
  useCapitulo,
  useEliminarNota,
  useGuardarNota,
  useMarcadores,
  useMarcar,
  useNotasDelCapitulo,
  useQuitarMarcador,
  useQuitarSubrayado,
  useSubrayadosDelCapitulo,
  useSubrayar,
} from '../hooks/useBiblia';
import {
  claveDeLugar,
  esquemaContenidoNota,
  type ContenidoNota,
  type Lugar,
} from '../models/biblia';
import { PantallaCapitulo, type OtroCapitulo } from './PantallaCapitulo';

export interface PropsLecturaContenedor {
  readonly lugar: Lugar;
  /** «Salmo 3». */
  readonly titulo: string;
  /** Por dónde se abre, si no es por el principio. */
  readonly versiculo: number | undefined;
  readonly anterior: OtroCapitulo | null;
  readonly siguiente: OtroCapitulo | null;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
  readonly alVerLibros: () => void;
}

export function LecturaContenedor({
  lugar,
  titulo,
  versiculo,
  anterior,
  siguiente,
  alTocar,
  alVolver,
  alVerLibros,
}: PropsLecturaContenedor) {
  const { traduccionId, libro, capitulo } = lugar;
  const versiculos = useCapitulo(lugar);
  const notas = useNotasDelCapitulo(libro, capitulo);
  const subrayados = useSubrayadosDelCapitulo(traduccionId, libro, capitulo);
  const marcadores = useMarcadores();

  const guardar = useGuardarNota();
  const eliminar = useEliminarNota();
  const subrayar = useSubrayar();
  const quitarSubrayado = useQuitarSubrayado();
  const marcar = useMarcar();
  const quitarMarcador = useQuitarMarcador();

  return (
    <FormularioAbierto<ContenidoNota, never>
      tipo="bible_notes"
      clave={claveDeLugar(lugar)}
      esquema={esquemaContenidoNota}
      titulo={titulo}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ aMedias }) => (
        <PantallaCapitulo
          titulo={titulo}
          versiculos={versiculos.data ?? []}
          empezarEn={versiculo}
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
          alSubrayar={(numero, estilo) =>
            subrayar.mutate({
              ...lugar,
              // Se subraya el versículo entero: seleccionar palabras sueltas en un
              // móvil es un gesto difícil y el resultado se lee peor.
              versiculoInicio: numero,
              versiculoFin: numero,
              estilo,
            })
          }
          alQuitarSubrayado={(id) => quitarSubrayado.mutate(id)}
          marcadorId={
            (marcadores.data ?? []).find(
              (marcador) =>
                marcador.traduccionId === traduccionId &&
                marcador.libro === libro &&
                marcador.capitulo === capitulo &&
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
          anterior={anterior}
          siguiente={siguiente}
          alVolver={alVolver}
          alVerLibros={alVerLibros}
        />
      )}
    </FormularioAbierto>
  );
}
