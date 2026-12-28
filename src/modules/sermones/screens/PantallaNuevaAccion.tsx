// Proponerse algo a partir de un sermón.
//
// Sin lenguaje de deuda: se llama «lo que te propusiste», no «pendientes», y
// una acción se puede desmarcar. Convertir un propósito en una lista que
// reprocha es exactamente lo que el invariante 12 prohíbe.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { CampoFecha } from '@shared/components/CampoFecha';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import type { BorradorAccion, FormularioAccion } from '../models/sermon';

export interface PropsPantallaNuevaAccion {
  readonly notaId?: string | null;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioAccion>;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorAccion) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaNuevaAccion({
  notaId,
  aMedias,
  guardando = false,
  alGuardar,
  alCancelar,
}: PropsPantallaNuevaAccion) {
  const { t } = useTranslation();

  const formulario = useFormulario<FormularioAccion>({
    partida: { texto: '', fecha: '' },
    esNuevo: true,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { texto, fecha } = valores;
  const { error, intentar } = useIntento();

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(notaId === undefined || notaId === null ? {} : { notaId }),
        texto,
        fechaLimite: fecha.length === 0 ? null : fecha,
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('sermones.acciones.nueva')}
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
          alCambiar={(elegida) => cambiar({ fecha: elegida })}
          cuando="porVenir"
        />

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: guardando ? t('sermones.guardando') : t('sermones.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('sermones.cancelar'), alPulsar: alCancelar }}
        />
      </Desplazable>
    </PantallaBase>
  );
}
