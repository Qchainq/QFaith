// De algo que se repite: ¿solo esta vez, o también las que vienen?
//
// Sube desde abajo, encima de lo que se está mirando: al final de lo escrito quedaría donde
// no se ve.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

import { ALCANCES, type Alcance } from '../use-cases/gestionAgenda';

/**
 * Lo que se dice de los días que ya pasaron, que no se tocan. Desde uno de ellos, «este y los
 * siguientes» es ese y los de hoy en adelante.
 */
export const ayudaDeAlcance = (yaPaso: boolean) =>
  yaPaso ? 'agenda.alcance.ayudaPasado' : 'agenda.alcance.ayuda';

export interface PropsPreguntaDeAlcance {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  /** El día desde el que se cambia es anterior a hoy. */
  readonly yaPaso: boolean;
  /** Qué más hay que saber antes de elegir. Ya traducido por quien llama. */
  readonly nota?: string;
  readonly destructiva?: boolean;
  /** Mientras se hace lo que se acaba de elegir. */
  readonly trabajando?: boolean;
  readonly alElegir: (alcance: Alcance) => void;
  readonly alCerrar: () => void;
}

/** Va en el `pie` de la pantalla. */
export function PreguntaDeAlcance({
  titulo,
  yaPaso,
  nota,
  destructiva = false,
  trabajando = false,
  alElegir,
  alCerrar,
}: PropsPreguntaDeAlcance) {
  const { t } = useTranslation();
  return (
    <HojaInferior
      titulo={titulo}
      alCerrar={() => {
        // Ya se ha elegido: cerrar no lo pararía.
        if (!trabajando) alCerrar();
      }}
    >
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {[t(ayudaDeAlcance(yaPaso)), nota].filter(Boolean).join(' ')}
      </Texto>
      {ALCANCES.map((alcance) => (
        <Boton
          key={alcance}
          variante="secundario"
          destructivo={destructiva}
          etiqueta={t(
            yaPaso && alcance === 'siguientes'
              ? 'agenda.alcance.siguientesPasado'
              : `agenda.alcance.${alcance}`,
          )}
          deshabilitado={trabajando}
          onPress={() => alElegir(alcance)}
        />
      ))}
    </HojaInferior>
  );
}
