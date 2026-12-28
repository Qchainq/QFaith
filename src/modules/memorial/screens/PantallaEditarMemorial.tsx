// Anotar o editar un memorial.
//
// El campo del relato es el importante y por eso va sin límite de longitud:
// alguien puede necesitar tres líneas o tres páginas para contar lo que le
// pasó, y cortarlo sería decidir por él cuánto merece la pena recordar.
import { useTranslation } from 'react-i18next';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Aviso } from '@shared/components/Aviso';
import { CampoFecha } from '@shared/components/CampoFecha';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import type { BorradorMemorial, FormularioMemorial, Memorial } from '../models/memorial';

export interface PropsPantallaEditarMemorial {
  /** Memorial existente, o el borrador que trae una oración respondida. */
  readonly memorial?: Memorial | BorradorMemorial;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioMemorial>;
  /** Sus fotos y archivos, que se guardan aparte. */
  readonly adjuntos?: AdjuntosDelFormulario;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorMemorial) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

const idDe = (memorial: Memorial | BorradorMemorial | undefined): string | undefined =>
  memorial === undefined ? undefined : memorial.id;

export function PantallaEditarMemorial({
  memorial,
  aMedias,
  adjuntos,
  guardando = false,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaEditarMemorial) {
  const { t } = useTranslation();

  const esNuevo = idDe(memorial) === undefined;
  const id = idDe(memorial) ?? adjuntos?.origenId ?? '';

  const formulario = useFormulario<FormularioMemorial>({
    partida: {
      id,
      conAdjuntos: false,
      titulo: memorial?.titulo ?? '',
      relato: memorial?.relato ?? '',
      personas: (memorial?.personas ?? []).join(', '),
      ocurrioEl: memorial?.ocurrioEl ?? '',
      peticionId: memorial?.peticionId ?? null,
    },
    esNuevo,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, relato, personas, ocurrioEl, peticionId } = valores;
  const { error, intentar } = useIntento();
  useAnotarQueHayAdjuntos(esNuevo, adjuntos, cambiar);

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(id === '' ? {} : { id }),
        ...(peticionId === null ? {} : { peticionId }),
        titulo,
        relato,
        personas: personas.split(',').map((persona) => persona.trim()),
        ocurrioEl: ocurrioEl.length === 0 ? null : ocurrioEl,
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={esNuevo ? t('memorial.nuevo') : t('memorial.titulo')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        void descartar();
        if (esNuevo) void adjuntos?.retirarTodos();
      }}
      encima={adjuntos?.encima ?? null}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {peticionId === null ? null : <Aviso icono="oracion" texto={t('memorial.desdeOracion')} />}

        <CampoTexto
          etiqueta={t('memorial.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
        />
        <CampoTexto
          etiqueta={t('memorial.campoRelato')}
          value={relato}
          onChangeText={(escrito) => cambiar({ relato: escrito })}
          multiline
          numberOfLines={6}
        />
        <CampoTexto
          etiqueta={t('memorial.campoPersonas')}
          value={personas}
          onChangeText={(escrito) => cambiar({ personas: escrito })}
        />
        <CampoFecha
          etiqueta={t('memorial.campoFecha')}
          valor={ocurrioEl}
          alCambiar={(dia) => cambiar({ ocurrioEl: dia })}
          cuando="pasado"
        />

        {adjuntos?.seccion}

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: guardando ? t('memorial.guardando') : t('memorial.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('memorial.cancelar'), alPulsar: alCancelar }}
          eliminar={
            alEliminar === undefined || esNuevo
              ? undefined
              : {
                  etiqueta: t('memorial.eliminar'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar(id);
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
