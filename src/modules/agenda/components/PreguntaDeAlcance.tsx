// De algo que se repite: ¿solo esta vez, o también las que vienen?
//
// Sube desde abajo, encima de lo que se está mirando: al final de lo escrito quedaría donde
// no se ve.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

import { ALCANCES, type Alcance } from '../use-cases/gestionAgenda';

export interface PropsPreguntaDeAlcance {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly destructiva?: boolean;
  /** Mientras se hace lo que se acaba de elegir. */
  readonly trabajando?: boolean;
  readonly alElegir: (alcance: Alcance) => void;
  readonly alCerrar: () => void;
}

/** Va en el `pie` de la pantalla. */
export function PreguntaDeAlcance({
  titulo,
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
        {t('agenda.alcance.ayuda')}
      </Texto>
      {ALCANCES.map((alcance) => (
        <Boton
          key={alcance}
          variante="secundario"
          destructivo={destructiva}
          etiqueta={t(`agenda.alcance.${alcance}`)}
          deshabilitado={trabajando}
          onPress={() => alElegir(alcance)}
        />
      ))}
    </HojaInferior>
  );
}
