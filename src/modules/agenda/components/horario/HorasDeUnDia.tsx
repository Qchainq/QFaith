// De qué hora a qué hora se cuenta con alguien, o que ese día no. Se guarda solo: las horas, al
// dejar de escribirlas y si valen, porque «1» ya es una hora y no es la que se quiere.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoHora } from '@shared/components/CampoHora';
import { Interruptor } from '@shared/components/Interruptor';
import { Pareja } from '@shared/components/Pareja';
import { Texto } from '@shared/components/Texto';
import type { Jornada } from '@shared/services/contenido/agenda';
import { leerHora } from '@shared/services/notificaciones/programacion';

export interface PropsHorasDeUnDia {
  /** Ya traducido por quien llama: si se cuenta con ese día, o con esos cinco. */
  readonly cuento: string;
  /** `null` si ese día no. */
  readonly jornada: Jornada | null;
  /** La que se pone al decir que sí, si nunca se ha dicho otra. */
  readonly deEntrada: Jornada;
  readonly alCambiar: (jornada: Jornada | null) => void;
}

const AL_DEJAR_DE_ESCRIBIR = 800;
const MEDIANOCHE = '00:00';
const ANTES_DE_MEDIANOCHE = '23:59';

/** Lo escrito, si es de fiar. «Hasta las doce de la noche» es hasta que acaba el día. */
function leer(escrita: Jornada): Jornada | null {
  const desde = leerHora(escrita.desde);
  const leida = leerHora(escrita.hasta);
  const hasta = leida === MEDIANOCHE ? ANTES_DE_MEDIANOCHE : leida;
  return desde === null || hasta === null || desde >= hasta ? null : { desde, hasta };
}

export function HorasDeUnDia({ cuento, jornada, deEntrada, alCambiar }: PropsHorasDeUnDia) {
  const { t } = useTranslation();
  const [escrita, setEscrita] = useState(jornada ?? deEntrada);
  const leida = leer(escrita);
  const cambia = leida?.desde !== jornada?.desde || leida?.hasta !== jornada?.hasta;
  // Si se ha dicho que ese día no, lo que se estuviera escribiendo no lo vuelve a poner.
  const porGuardar = jornada === null || !cambia ? null : leida;

  const alIrse = useRef({ porGuardar, alCambiar });
  useEffect(() => {
    alIrse.current = { porGuardar, alCambiar };
  });
  const guardar = (): void => {
    const { porGuardar: suya, alCambiar: ponerla } = alIrse.current;
    if (suya !== null) ponerla(suya);
  };
  const alGuardar = useRef(guardar);
  const cual = porGuardar === null ? null : `${porGuardar.desde}-${porGuardar.hasta}`;
  useEffect(() => {
    if (cual === null) return undefined;
    const reloj = setTimeout(alGuardar.current, AL_DEJAR_DE_ESCRIBIR);
    return () => clearTimeout(reloj);
  }, [cual]);
  // Se pliega la fila, o se sale de la pantalla, con la hora recién escrita.
  useEffect(() => alGuardar.current, []);

  return (
    <>
      <Interruptor
        etiqueta={cuento}
        valor={jornada !== null}
        alCambiar={(cuenta) => alCambiar(cuenta ? (leida ?? deEntrada) : null)}
      />
      {jornada === null ? null : (
        <>
          <Pareja>
            <CampoHora
              etiqueta={t('agenda.organizar.horario.desde')}
              valor={escrita.desde}
              alCambiar={(desde) => setEscrita({ ...escrita, desde })}
            />
            <CampoHora
              etiqueta={t('agenda.organizar.horario.hasta')}
              valor={escrita.hasta}
              alCambiar={(hasta) => setEscrita({ ...escrita, hasta })}
            />
          </Pareja>
          {leida !== null ? null : (
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {t('agenda.organizar.horario.alReves')}
            </Texto>
          )}
        </>
      )}
    </>
  );
}
