// Contenedor del Pulso Espiritual.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';

import { fechaDeHoy } from '../models/pulso';
import { useGuardarPulso, usePulsoDeHoy } from '../hooks/usePulso';
import { PantallaPulso } from './PantallaPulso';

export interface PropsPulsoContenedor {
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly hoy?: string;
}

export function PulsoContenedor({ hoy = fechaDeHoy() }: PropsPulsoContenedor = {}) {
  const { t } = useTranslation();
  const [editando, setEditando] = useState(false);

  const pulso = usePulsoDeHoy(hoy);
  const guardar = useGuardarPulso();

  // Enseñar el editor vacío sería peor que no abrirlo: lo que se guardara ahí
  // taparía lo que ya se respondió hoy.
  const sinCargar = cargaFallida(pulso);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('pulso.titulo')} carga={sinCargar} />;
  }

  return (
    <PantallaPulso
      pulsoDeHoy={pulso.data ?? null}
      cargando={pulso.isPending}
      guardando={guardar.isPending}
      editando={editando}
      fallo={falloDeLoUltimo([guardar, 'errores.guardar'])}
      alCambiar={() => setEditando(true)}
      alDejarDeEditar={() => {
        guardar.reset();
        setEditando(false);
      }}
      alResponder={(estado, nota) => {
        guardar.mutate(
          { fecha: hoy, estado, nota },
          // Se sale del editor solo cuando quedó guardado. Si algo falla, lo
          // elegido sigue en pantalla.
          { onSuccess: () => setEditando(false) },
        );
      }}
    />
  );
}
