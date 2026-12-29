// Contenedor del Pulso Espiritual.
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir } from '@modules/borradores/hooks/useBorradores';
import type { AMedias } from '@modules/borradores/models/borrador';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  ESTADOS_PULSO,
  esquemaFormularioPulso,
  fechaDeHoy,
  type EstadoPulso,
  type FormularioPulso,
} from '../models/pulso';
import { useGuardarPulso, usePulsoDeHoy } from '../hooks/usePulso';
import { PantallaPulso } from './PantallaPulso';

export interface PropsPulsoContenedor {
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly hoy?: string;
  /** Lo que se dejó a medias y se quiere terminar. Su clave es el día. */
  readonly porSeguir?: PorSeguir | undefined;
  /** La respuesta que se tocó en Inicio. */
  readonly elegido?: string | undefined;
  readonly alLeer: (pasaje: Referencia) => void;
}

export function PulsoContenedor({
  hoy = fechaDeHoy(),
  porSeguir,
  elegido,
  alLeer,
}: PropsPulsoContenedor) {
  const { t } = useTranslation();
  const [editando, setEditando] = useState(false);
  // El día de lo que se está escribiendo. Sin fijarlo, a medianoche se abriría el
  // siguiente en blanco y la nota desaparecería de la pantalla.
  const [fijado, setFijado] = useState<string | null>(null);
  const dia = fijado ?? hoy;

  usePorSeguir(porSeguir, (clave) => {
    setFijado(clave);
    setEditando(true);
  });
  const alTocar = useCallback(
    (sinGuardar: boolean): void => {
      if (sinGuardar) setFijado(dia);
    },
    [dia],
  );

  const pulso = usePulsoDeHoy(dia);
  const guardar = useGuardarPulso();

  // Enseñar el editor vacío sería peor que no abrirlo: lo que se guardara ahí
  // taparía lo que ya se respondió.
  const sinCargar = cargaFallida(pulso);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('pulso.titulo')} carga={sinCargar} />;
  }

  const respondido = pulso.data ?? null;
  const pantalla = (aMedias?: AMedias<FormularioPulso>) => (
    <PantallaPulso
      pulso={respondido}
      otroDia={dia === hoy ? null : dia}
      cargando={pulso.isPending}
      guardando={guardar.isPending}
      editando={editando}
      elegido={ESTADOS_PULSO.find((estado) => estado === elegido) ?? null}
      {...(aMedias === undefined ? {} : { aMedias })}
      alLeer={alLeer}
      alCambiar={() => setEditando(true)}
      alDejarDeEditar={() => setEditando(false)}
      alResponder={async (estado: EstadoPulso, nota: string) => {
        await guardar.mutateAsync({ fecha: dia, estado, nota });
        // Se sale del editor solo cuando quedó guardado. Si algo falla, lo elegido
        // sigue en pantalla.
        setEditando(false);
        if (dia === hoy) setFijado(null);
      }}
    />
  );
  if (pulso.isPending || (respondido !== null && !editando)) return pantalla();

  return (
    <FormularioAbierto<FormularioPulso, never>
      tipo="spiritual_pulses"
      clave={dia}
      esquema={esquemaFormularioPulso}
      titulo={t('pulso.titulo')}
      alTocar={alTocar}
      {...(respondido === null ? {} : { alVolver: () => setEditando(false) })}
    >
      {({ aMedias }) => pantalla(aMedias)}
    </FormularioAbierto>
  );
}
