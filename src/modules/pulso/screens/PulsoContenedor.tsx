// Contenedor del Pulso Espiritual.
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto, type Abierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir } from '@modules/borradores/hooks/useBorradores';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';

import { Entrando } from '../components/recorrido/Entrando';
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
import type { HaciaFuera } from './PantallaRecorrido';
import { RecorridoContenedor } from './RecorridoContenedor';

export interface PropsPulsoContenedor extends HaciaFuera {
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly hoy?: string;
  /** Lo que se dejó a medias y se quiere terminar. Su clave es el día. */
  readonly porSeguir?: PorSeguir | undefined;
  /** La respuesta que se tocó en Inicio. */
  readonly elegido?: string | undefined;
  /**
   * Se ha acabado lo que se preparó, se haya dicho o no cómo se está después: con qué respuesta
   * se ha estado, o `null` si no es la de hoy. Sin darlo, se vuelve a la pantalla de antes. A
   * quien lo deja a medias no se le llama: eso es cerrar.
   */
  readonly alTerminar?: ((acompanado: EstadoPulso | null) => void) | undefined;
}

export function PulsoContenedor({
  hoy = fechaDeHoy(),
  porSeguir,
  elegido,
  alTerminar,
  ...haciaFuera
}: PropsPulsoContenedor) {
  const { t } = useTranslation();
  // También al empezar a responder: si entonces llega lo que se respondió en otro
  // teléfono, no se cambia la pantalla por debajo de quien está escribiendo.
  const [editando, setEditando] = useState(false);
  // Se ha venido a contar algo, y no a cambiar de respuesta: se empieza en el campo.
  const [aContar, setAContar] = useState(false);
  // Lo que se tocó en Inicio, hasta que se guarda. Una sola vez: ni cambiar de idea después ni
  // que pase la medianoche pueden volver a responder en su lugar.
  const [tocado, setTocado] = useState<EstadoPulso | null>(
    () => ESTADOS_PULSO.find((estado) => estado === elegido) ?? null,
  );
  // El día de lo que se está escribiendo. Sin fijarlo, a medianoche se abriría el
  // siguiente en blanco y la nota desaparecería de la pantalla.
  const [fijado, setFijado] = useState<string | null>(null);
  // El día de lo que ya se respondió, mientras se lee y se ora con ello. A medianoche no se
  // corta para volver a preguntar, y sigue siendo «hoy» para quien está en ello.
  const [andando, setAndando] = useState<string | null>(null);
  const dia = fijado ?? andando ?? hoy;
  const otroDia = dia === hoy || dia === andando ? null : dia;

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
  if (respondido !== null && !editando && tocado === null) {
    return (
      <RecorridoContenedor
        key={`${respondido.id}/${respondido.estado}`}
        {...haciaFuera}
        pulso={respondido}
        otroDia={otroDia}
        alCambiar={() => {
          setAContar(false);
          setEditando(true);
        }}
        alContar={() => {
          setAContar(true);
          setEditando(true);
        }}
        alAndar={() => {
          if (otroDia === null) setAndando(dia);
        }}
        alTerminar={
          alTerminar === undefined
            ? undefined
            : () => alTerminar(dia === hoy ? respondido.estado : null)
        }
      />
    );
  }

  const dejarDeEditar = (): void => {
    setTocado(null);
    setEditando(false);
  };
  // Lo que se corrige es lo que había al abrirlo, y no lo que llegue mientras tanto.
  const pantalla = (abierto?: Abierto<FormularioPulso, Pulso>) => (
    <PantallaPulso
      pulso={abierto?.registro ?? null}
      otroDia={otroDia}
      cargando={pulso.isPending}
      elegido={tocado}
      aContar={aContar}
      {...(abierto === undefined ? {} : { aMedias: abierto.aMedias })}
      alEmpezar={() => setEditando(true)}
      alDejarDeEditar={dejarDeEditar}
      alResponder={async (estado: EstadoPulso, nota: string) => {
        if (abierto === undefined) return;
        const { registro, marca } = abierto;
        // Tocar en Inicio lo mismo que ya se había respondido no es un cambio que llevar a
        // ningún sitio.
        const esLoMismo = tocado !== null && registro?.estado === estado && registro.nota === nota;
        if (!esLoMismo) await guardar.mutateAsync({ fecha: dia, estado, nota, marca });
        // Se sale del editor solo cuando quedó guardado. Si algo falla, lo elegido
        // sigue en pantalla.
        dejarDeEditar();
        if (dia === hoy) setFijado(null);
      }}
    />
  );
  if (pulso.isPending) return pantalla();

  return (
    <FormularioAbierto<FormularioPulso, Pulso>
      tipo="spiritual_pulses"
      clave={dia}
      esquema={esquemaFormularioPulso}
      buscar={buscar}
      idDe={idDe}
      titulo={t('pulso.titulo')}
      alTocar={alTocar}
      {...(respondido === null ? {} : { alVolver: dejarDeEditar })}
      {...(tocado === null ? {} : { mientras: <Entrando estado={tocado} /> })}
    >
      {pantalla}
    </FormularioAbierto>
  );
}
