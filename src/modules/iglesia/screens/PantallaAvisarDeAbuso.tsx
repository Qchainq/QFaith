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
import type { MotivoDeAcompanamiento } from '@shared/services/supabase/repositorioComparticion';

export interface PropsPantallaAvisarDeAbuso<M extends MotivoDeAcompanamiento> {
  /** Entre cuáles se elige: lo que puede pasar no es lo mismo en todas partes. */
  readonly motivos: readonly M[];
  /** Qué nos llega con el aviso, y a quién no se le dice. Ya traducido por quien llama. */
  readonly nota: string;
  /** Lo ha enviado una persona, y de ella se puede dejar de recibir. */
  readonly deAlguien?: boolean;
  /** Qué más pasa si además se deja de recibir de ella, ya traducido. */
  readonly siDejaDeRecibir?: string;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alEnviar: (motivo: M, dejarDeRecibir: boolean) => void;
  readonly alCerrar: () => void;
}

export function PantallaAvisarDeAbuso<M extends MotivoDeAcompanamiento>({
  motivos,
  nota,
  deAlguien = false,
  siDejaDeRecibir,
  trabajando,
  fallo = null,
  alEnviar,
  alCerrar,
}: PropsPantallaAvisarDeAbuso<M>) {
  const { t } = useTranslation();
  const [motivo, setMotivo] = useState<M | null>(null);
  const [dejarDeRecibir, setDejarDeRecibir] = useState(deAlguien);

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
        <Opciones<M | null>
          titulo={t('compartir.recibidas.motivo')}
          opciones={motivos.map((valor) => ({
            valor,
            etiqueta: t(`compartir.recibidas.motivos.${valor}`),
          }))}
          valor={motivo}
          alElegir={setMotivo}
          deshabilitado={trabajando}
        />
        {deAlguien ? (
          <GrupoFilas>
            <Interruptor
              etiqueta={t('compartir.recibidas.avisarDejar')}
              detalle={siDejaDeRecibir ?? t('compartir.recibidas.avisarDejarNota')}
              valor={dejarDeRecibir}
              alCambiar={setDejarDeRecibir}
            />
          </GrupoFilas>
        ) : null}
        <Texto nivel="nota" tono="secundario">
          {nota}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
