// Proponerse algo a partir de un sermón, o corregir lo que uno se propuso.
//
// Sin lenguaje de deuda: se llama «lo que te propusiste», no «pendientes», y
// una acción se puede desmarcar. Convertir un propósito en una lista que
// reprocha es exactamente lo que el invariante 12 prohíbe.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { SeccionAviso } from '@modules/notificaciones/components/SeccionAviso';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { avisoParaGuardar } from '@modules/notificaciones/models/aviso';
import { pedidoDeAccion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { CampoFecha } from '@shared/components/CampoFecha';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import {
  conFechaLimite,
  formularioDeAccion,
  type AccionSermon,
  type BorradorAccion,
  type FormularioAccion,
} from '../models/sermon';

export interface PropsPantallaAccion {
  /** Sin ella, es nueva. */
  readonly accion?: AccionSermon;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioAccion>;
  readonly avisos: AvisosDelFormulario;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorAccion) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

export function PantallaAccion({
  accion,
  aMedias,
  avisos,
  guardando = false,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaAccion) {
  const { t } = useTranslation();

  const formulario = useFormulario<FormularioAccion>({
    partida: formularioDeAccion(accion),
    esNuevo: accion === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { texto, fecha, aviso } = valores;
  const { error, intentar } = useIntento();
  // De lo que ya está hecho no se avisa.
  const conAviso = accion === undefined || accion.completadaEn === null;

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(accion === undefined ? {} : { id: accion.id }),
        texto,
        fechaLimite: fecha.length === 0 ? null : fecha,
        ...(conAviso ? { aviso: avisoParaGuardar(aviso) } : {}),
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(accion === undefined ? 'sermones.acciones.nueva' : 'sermones.acciones.titulo')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('sermones.acciones.campoTexto')}
          value={texto}
          onChangeText={(escrito) => cambiar({ texto: escrito })}
        />
        <CampoFecha
          etiqueta={t('sermones.acciones.campoFecha')}
          valor={fecha}
          alCambiar={(elegida) => cambiar(conFechaLimite(valores, elegida))}
          cuando="porVenir"
        />
        {conAviso ? (
          <SeccionAviso
            escrito={aviso}
            pedidoDe={(leido) => pedidoDeAccion(accion?.id ?? '', leido)}
            avisos={avisos}
            alCambiar={(escrito) => cambiar({ aviso: escrito })}
          />
        ) : null}

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: guardando ? t('sermones.guardando') : t('sermones.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('sermones.cancelar'), alPulsar: alCancelar }}
          eliminar={
            accion === undefined || alEliminar === undefined
              ? undefined
              : {
                  etiqueta: t('sermones.eliminar'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar(accion.id);
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}
