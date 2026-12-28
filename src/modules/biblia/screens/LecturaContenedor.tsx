// Leer un capítulo: su texto, que es público, y lo que la persona tiene en él, que es
// suyo y está en el teléfono.
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { compartirTexto, copiarTexto } from '@shared/services/compartir/texto';

import { EnOtrasTraducciones } from '../components/EnOtrasTraducciones';
import {
  useCapitulo,
  useGuardarNota,
  useMarcadores,
  useMarcar,
  useNotasDelCapitulo,
  useQuitarMarcador,
  useQuitarSubrayado,
  useSubrayadosDelCapitulo,
  useSubrayar,
} from '../hooks/useBiblia';
import { useAnotarLectura } from '../hooks/useLecturas';
import {
  atribucionDe,
  claveDeLugar,
  esquemaContenidoNota,
  type ContenidoNota,
  type Lugar,
  type NotaBiblica,
  type Traduccion,
  type Versiculo,
} from '../models/biblia';
import { PantallaCapitulo, type OtroCapitulo } from './PantallaCapitulo';

export interface PropsLecturaContenedor {
  readonly lugar: Lugar;
  /** «Salmo 3». */
  readonly titulo: string;
  /** `null` mientras no se sepa. */
  readonly traduccion: Traduccion | null;
  /** Con las que se puede comparar. */
  readonly otras: readonly Traduccion[];
  /** Por dónde se abre, si no es por el principio. */
  readonly empezarEn: number | 'notas' | undefined;
  readonly anterior: OtroCapitulo | null;
  readonly siguiente: OtroCapitulo | null;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alAbrirNota: (nota: NotaBiblica) => void;
  readonly alVolver: () => void;
  readonly alVerLibros: () => void;
}

export function LecturaContenedor({
  lugar,
  titulo,
  traduccion,
  otras,
  empezarEn,
  anterior,
  siguiente,
  alTocar,
  alAbrirNota,
  alVolver,
  alVerLibros,
}: PropsLecturaContenedor) {
  const { t } = useTranslation();
  const { traduccionId, libro, capitulo } = lugar;
  const versiculos = useCapitulo(lugar);
  const notas = useNotasDelCapitulo(libro, capitulo);
  const subrayados = useSubrayadosDelCapitulo(traduccionId, libro, capitulo);
  const marcadores = useMarcadores();

  const guardar = useGuardarNota();
  const subrayar = useSubrayar();
  const quitarSubrayado = useQuitarSubrayado();
  const marcar = useMarcar();
  const quitarMarcador = useQuitarMarcador();

  useAnotarLectura(lugar, (versiculos.data ?? []).length > 0);

  const deAqui = (marcadores.data ?? []).filter(
    (marcador) =>
      marcador.traduccionId === traduccionId &&
      marcador.libro === libro &&
      marcador.capitulo === capitulo,
  );
  const marcadorDe = (versiculo: number | null): string | null =>
    deAqui.find((marcador) => marcador.versiculo === versiculo)?.id ?? null;

  // Va con su cita y su traducción: quien lo reciba tiene que saber qué está leyendo, y
  // las licencias piden decirlo.
  const sacar = (como: (texto: string) => Promise<void>) =>
    traduccion === null
      ? null
      : ({ numero, texto }: Versiculo) =>
          como(
            t('biblia.compartir.versiculo', {
              texto,
              cita: `${titulo}:${numero}`,
              traduccion: traduccion.nombre,
            }),
          );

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
          traduccion={traduccion === null ? null : atribucionDe(traduccion)}
          empezarEn={empezarEn}
          notas={notas.data ?? []}
          subrayados={subrayados.data ?? []}
          sinLoMio={cargaFallida(notas, subrayados, marcadores)}
          fallo={falloDeLoUltimo(
            [subrayar, 'errores.cambio'],
            [quitarSubrayado, 'errores.cambio'],
            [marcar, 'errores.cambio'],
            [quitarMarcador, 'errores.cambio'],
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
          favoritos={
            new Set(deAqui.flatMap(({ versiculo }) => (versiculo === null ? [] : [versiculo])))
          }
          alAlternarFavorito={(versiculo) => {
            const puesto = marcadorDe(versiculo);
            if (puesto === null) marcar.mutate({ ...lugar, versiculo });
            else quitarMarcador.mutate(puesto);
          }}
          alCopiar={sacar(copiarTexto)}
          alCompartir={sacar(compartirTexto)}
          enOtras={
            otras.length === 0
              ? null
              : (versiculo) => (
                  <EnOtrasTraducciones lugar={lugar} versiculo={versiculo} otras={otras} />
                )
          }
          marcadorId={marcadorDe(null)}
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
          alAbrirNota={alAbrirNota}
          anterior={anterior}
          siguiente={siguiente}
          alVolver={alVolver}
          alVerLibros={alVerLibros}
        />
      )}
    </FormularioAbierto>
  );
}
