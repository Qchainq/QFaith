// Contenedor del Pulso Espiritual.
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto, type Abierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir } from '@modules/borradores/hooks/useBorradores';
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
  type Pulso,
} from '../models/pulso';
import { useBuscarPulso, useGuardarPulso, useIdDelPulso, usePulsoDeHoy } from '../hooks/usePulso';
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
  // También al empezar a responder: si entonces llega lo que se respondió en otro
  // teléfono, no se cambia la pantalla por debajo de quien está escribiendo.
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
  const buscar = useBuscarPulso();
  const idDe = useIdDelPulso();

  // Enseñar el editor vacío sería peor que no abrirlo: lo que se guardara ahí
  // taparía lo que ya se respondió.
  const sinCargar = cargaFallida(pulso);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('pulso.titulo')} carga={sinCargar} />;
  }

  const respondido = pulso.data ?? null;
  // Lo que se corrige es lo que había al abrirlo, y no lo que llegue mientras tanto.
  const pantalla = (abierto?: Abierto<FormularioPulso, Pulso>) => (
    <PantallaPulso
      pulso={abierto === undefined ? respondido : (abierto.registro ?? null)}
      otroDia={dia === hoy ? null : dia}
      cargando={pulso.isPending}
      editando={editando}
      elegido={ESTADOS_PULSO.find((estado) => estado === elegido) ?? null}
      {...(abierto === undefined ? {} : { aMedias: abierto.aMedias })}
      alLeer={alLeer}
      alCambiar={() => setEditando(true)}
      alDejarDeEditar={() => setEditando(false)}
      alResponder={async (estado: EstadoPulso, nota: string) => {
        // Sin formulario abierto solo se enseña lo que se respondió.
        if (abierto === undefined) return;
        await guardar.mutateAsync({ fecha: dia, estado, nota, marca: abierto.marca });
        // Se sale del editor solo cuando quedó guardado. Si algo falla, lo elegido
        // sigue en pantalla.
        setEditando(false);
        if (dia === hoy) setFijado(null);
      }}
    />
  );
  if (pulso.isPending || (respondido !== null && !editando)) return pantalla();

  return (
    <FormularioAbierto<FormularioPulso, Pulso>
      tipo="spiritual_pulses"
      clave={dia}
      esquema={esquemaFormularioPulso}
      buscar={buscar}
      idDe={idDe}
      titulo={t('pulso.titulo')}
      alTocar={alTocar}
      {...(respondido === null ? {} : { alVolver: () => setEditando(false) })}
    >
      {pantalla}
    </FormularioAbierto>
  );
}
