// Proponerse algo a partir de un sermón.
//
// Sin lenguaje de deuda: se llama «lo que te propusiste», no «pendientes», y
// una acción se puede desmarcar. Convertir un propósito en una lista que
// reprocha es exactamente lo que el invariante 12 prohíbe.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { esErrorApp } from '@shared/errores/erroresApp';
import { useHayCambios } from '@shared/navigation/salida';

import type { BorradorAccion } from '../models/sermon';

export interface PropsPantallaNuevaAccion {
  readonly notaId?: string | null;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorAccion) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaNuevaAccion({
  notaId,
  guardando = false,
  alGuardar,
  alCancelar,
}: PropsPantallaNuevaAccion) {
  const { t } = useTranslation();

  const [texto, setTexto] = useState('');
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | null>(null);
  const sinGuardar = useHayCambios({ texto, fecha });

  async function guardar(): Promise<void> {
    setError(null);
    try {
      await alGuardar({
        ...(notaId === undefined || notaId === null ? {} : { notaId }),
        texto,
        fechaLimite: fecha.trim().length === 0 ? null : fecha.trim(),
      });
    } catch (causa) {
      setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    }
  }

  return (
    <PantallaBase
      titulo={t('sermones.acciones.nueva')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
    >
      <Desplazable separacion="ml">
        <CampoTexto
          etiqueta={t('sermones.acciones.campoTexto')}
          value={texto}
          onChangeText={setTexto}
          {...(error === null ? {} : { error: t(error) })}
        />
        <CampoTexto
          etiqueta={t('sermones.acciones.campoFecha')}
          value={fecha}
          onChangeText={setFecha}
          autoCapitalize="none"
        />

        <AccionesFormulario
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
