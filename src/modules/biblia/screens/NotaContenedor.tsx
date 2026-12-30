// Abre una nota: la que se acaba de tocar, la que se quedó a medias o una nueva.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import type { AMedias } from '@modules/borradores/models/borrador';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { MarcaDeVersion } from '@shared/database/tipos';

import {
  useCapitulo,
  useEliminarNota,
  useGuardarNota,
  useRepositorioNotas,
  useSubrayadosDelCapitulo,
} from '../hooks/useBiblia';
import {
  claveDeNotaNueva,
  cubreVersiculo,
  esquemaContenidoNota,
  esquemaNotaAbierta,
  type Lugar,
  type NotaAbierta,
  type NotaBiblica,
} from '../models/biblia';
import { PantallaNota } from './PantallaNota';

export type CualNota =
  | {
      readonly id: string;
      /** Si ya se tiene. Si no, se busca. */
      readonly nota?: NotaBiblica;
    }
  /** Una nueva, de un versículo o del capítulo entero. */
  | { readonly lugar: Lugar; readonly versiculo: number | null };

export interface PropsNotaContenedor {
  readonly cual: CualNota;
  /** En cuál se lee un pasaje: la suya, si todavía se puede. `null` si no hay ninguna. */
  readonly enCual: (traduccionId: string | null) => string | null;
  /** Va a su capítulo. `null` si se viene de él. */
  readonly alLeer: ((lugar: Lugar, versiculo: number | null) => void) | null;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

export function NotaContenedor({ cual, enCual, alLeer, alTocar, alVolver }: PropsNotaContenedor) {
  const { t } = useTranslation();
  const repositorio = useRepositorioNotas();
  const esNueva = 'lugar' in cual;
  const yaNoEsta = <EstadoVacio icono="diario" mensaje={t('biblia.nota.yaNoEsta')} />;
  const nueva = useMemo<NotaAbierta | null>(
    () =>
      'lugar' in cual
        ? {
            texto: '',
            ...cual.lugar,
            versiculoInicio: cual.versiculo,
            versiculoFin: cual.versiculo,
          }
        : null,
    [cual],
  );
  // De una nueva, su clave ya dice de qué pasaje es: a medias solo se queda lo escrito.
  const esquema = useMemo<z.ZodType<NotaAbierta>>(
    () =>
      nueva === null
        ? esquemaNotaAbierta
        : esquemaContenidoNota.transform(({ texto }) => ({ ...nueva, texto })),
    [nueva],
  );

  return (
    <FormularioAbierto<NotaAbierta, NotaBiblica>
      tipo="bible_notes"
      clave={esNueva ? claveDeNotaNueva(cual.lugar, cual.versiculo) : cual.id}
      esquema={esquema}
      {...(esNueva
        ? {}
        : {
            registro: cual.nota,
            buscar: (clave: string) => repositorio.nota(clave),
            siNoEsta: yaNoEsta,
          })}
      titulo={t('biblia.nota.titulo')}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro, aMedias, marca }) => {
        const guardada =
          registro === undefined
            ? (nueva ?? aMedias.contenido?.valores)
            : {
                texto: registro.texto,
                traduccionId: registro.traduccionId,
                libro: registro.libro,
                capitulo: registro.capitulo,
                versiculoInicio: registro.versiculoInicio,
                versiculoFin: registro.versiculoFin,
              };
        // Lo que había a medias no se puede abrir, y de lo guardado ya no queda nada.
        if (guardada === undefined) {
          return (
            <PantallaBase titulo={t('biblia.nota.titulo')} forma="formulario" alVolver={alVolver}>
              {yaNoEsta}
            </PantallaBase>
          );
        }
        return (
          <ConSuPasaje
            nota={guardada}
            id={registro?.id}
            aMedias={aMedias}
            marca={marca}
            enCual={enCual}
            alLeer={alLeer}
            alVolver={alVolver}
          />
        );
      }}
    </FormularioAbierto>
  );
}

function ConSuPasaje({
  nota,
  id,
  aMedias,
  marca,
  enCual,
  alLeer,
  alVolver,
}: {
  readonly nota: NotaAbierta;
  /** `undefined` si todavía no está guardada. */
  readonly id: string | undefined;
  readonly aMedias: AMedias<NotaAbierta>;
  readonly marca: MarcaDeVersion;
} & Pick<PropsNotaContenedor, 'enCual' | 'alLeer' | 'alVolver'>) {
  const { libro, capitulo, versiculoInicio, versiculoFin } = nota;
  const guardar = useGuardarNota();
  const eliminar = useEliminarNota();
  const subrayados = useSubrayadosDelCapitulo(libro, capitulo);
  const traduccionId = enCual(nota.traduccionId);
  const elCapitulo = useCapitulo({
    // De una de todo el capítulo no se enseña el texto: se sabe cuál es.
    traduccionId: versiculoInicio === null ? null : traduccionId,
    libro,
    capitulo,
  });

  return (
    <PantallaNota
      nota={nota}
      esNueva={id === undefined}
      aMedias={aMedias}
      pasaje={{
        versiculos:
          versiculoInicio === null
            ? []
            : (elCapitulo.data ?? []).filter(({ numero }) =>
                cubreVersiculo(
                  { versiculoInicio, versiculoFin: versiculoFin ?? versiculoInicio },
                  numero,
                ),
              ),
        subrayados: subrayados.data ?? [],
      }}
      alGuardar={async (escrita) => {
        await guardar.mutateAsync({ ...escrita, ...(id === undefined ? {} : { id }), marca });
        alVolver();
      }}
      alEliminar={async () => {
        if (id !== undefined) await eliminar.mutateAsync(id);
        alVolver();
      }}
      alLeer={
        alLeer === null || traduccionId === null
          ? null
          : () => alLeer({ traduccionId, libro, capitulo }, versiculoInicio)
      }
      alVolver={alVolver}
    />
  );
}
