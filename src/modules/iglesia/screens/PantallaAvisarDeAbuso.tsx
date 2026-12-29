// Avisar de que algo que ha llegado hace daño. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { MOTIVOS, type Motivo } from '@shared/services/supabase/repositorioComparticion';

export interface PropsPantallaAvisarDeAbuso {
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alEnviar: (motivo: Motivo, dejarDeRecibir: boolean) => void;
  readonly alCerrar: () => void;
}

export function PantallaAvisarDeAbuso({
  trabajando,
  fallo = null,
  alEnviar,
  alCerrar,
}: PropsPantallaAvisarDeAbuso) {
  const { t } = useTranslation();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [dejarDeRecibir, setDejarDeRecibir] = useState(true);

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('compartir.recibidas.avisar')}
      alVolver={alCerrar}
      volverInactivo={trabajando}
      fallo={fallo}
      guardar={{
        etiqueta: t('compartir.recibidas.avisarSi'),
        alPulsar: () => {
          if (motivo !== null) alEnviar(motivo, dejarDeRecibir);
        },
        cargando: trabajando,
        deshabilitado: motivo === null,
      }}
    >
      <Desplazable separacion="lg">
        {/* Lo primero: quien avisa por miedo a que pase algo tiene que saber que nadie
            va a acudir por esto. */}
        <Aviso texto={t('compartir.recibidas.avisarUrgencia')} />
        <Opciones<Motivo | null>
          titulo={t('compartir.recibidas.motivo')}
          opciones={MOTIVOS.map((valor) => ({
            valor,
            etiqueta: t(`compartir.recibidas.motivos.${valor}`),
          }))}
          valor={motivo}
          alElegir={setMotivo}
          deshabilitado={trabajando}
        />
        <GrupoFilas>
          <Interruptor
            etiqueta={t('compartir.recibidas.avisarDejar')}
            detalle={t('compartir.recibidas.avisarDejarNota')}
            valor={dejarDeRecibir}
            alCambiar={setDejarDeRecibir}
          />
        </GrupoFilas>
        <Texto nivel="nota" tono="secundario">
          {t('compartir.recibidas.avisarNota')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
