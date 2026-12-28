// Abre una nota, la que se acaba de tocar o la que se quedó a medio cambiar.
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';

import { useEliminarNota, useGuardarNota, useRepositorioNotas } from '../hooks/useBiblia';
import {
  esquemaNotaAbierta,
  type NotaAbierta,
  type NotaBiblica,
  type Referencia,
} from '../models/biblia';
import { PantallaNota } from './PantallaNota';

export interface PropsNotaContenedor {
  readonly id: string;
  /** Si ya se tiene. Si no, se busca. */
  readonly nota: NotaBiblica | undefined;
  /** Cómo ir a su capítulo. `null` si no se puede, o si se viene de él. */
  readonly comoLeer: (
    pasaje: Referencia & Pick<NotaBiblica, 'traduccionId'>,
  ) => (() => void) | null;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

export function NotaContenedor({ id, nota, comoLeer, alTocar, alVolver }: PropsNotaContenedor) {
  const { t } = useTranslation();
  const repositorio = useRepositorioNotas();
  const guardar = useGuardarNota();
  const eliminar = useEliminarNota();
  const titulo = t('biblia.misNotas');

  return (
    <FormularioAbierto<NotaAbierta, NotaBiblica>
      tipo="bible_notes"
      clave={id}
      esquema={esquemaNotaAbierta}
      registro={nota}
      buscar={(cual) => repositorio.nota(cual)}
      titulo={titulo}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro, aMedias }) => {
        const guardada =
          registro === undefined
            ? aMedias.contenido?.valores
            : {
                texto: registro.texto,
                traduccionId: registro.traduccionId,
                libro: registro.libro,
                capitulo: registro.capitulo,
                versiculoInicio: registro.versiculoInicio,
                versiculoFin: registro.versiculoFin,
              };
        if (guardada === undefined) {
          return (
            <PantallaBase titulo={titulo} alVolver={alVolver}>
              <EstadoVacio icono="diario" mensaje={t('biblia.notas.yaNoEsta')} />
            </PantallaBase>
          );
        }
        return (
          <PantallaNota
            nota={guardada}
            esNueva={registro === undefined}
            guardando={guardar.isPending}
            aMedias={aMedias}
            alGuardar={async (escrita) => {
              await guardar.mutateAsync({
                ...escrita,
                ...(registro === undefined ? {} : { id: registro.id }),
              });
              alVolver();
            }}
            alEliminar={async () => {
              if (registro !== undefined) await eliminar.mutateAsync(registro.id);
              alVolver();
            }}
            alLeer={comoLeer(guardada)}
            alVolver={alVolver}
          />
        );
      }}
    </FormularioAbierto>
  );
}
