// De algo que se repite: ¿solo esta vez, o también las que vienen?
//
// Se abre encima de la pantalla: al final de lo escrito quedaría donde no se ve.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import type { Encima } from '@shared/components/CapaEncima';
import { Desplazable } from '@shared/components/Desplazable';
import { Texto } from '@shared/components/Texto';

import { ALCANCES, type Alcance } from '../use-cases/gestionAgenda';

export interface PropsPreguntaDeAlcance {
  readonly destructiva?: boolean;
  /** Mientras se hace lo que se acaba de elegir. */
  readonly trabajando?: boolean;
  readonly alElegir: (alcance: Alcance) => void;
}

function PreguntaDeAlcance({
  destructiva = false,
  trabajando = false,
  alElegir,
}: PropsPreguntaDeAlcance) {
  const { t } = useTranslation();
  return (
    <Desplazable>
      <Texto tono="secundario">{t('agenda.alcance.ayuda')}</Texto>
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
    </Desplazable>
  );
}

/** Lo que se pasa a `PantallaBase` mientras se pregunta. El título, ya traducido. */
export const preguntaDeAlcance = (
  titulo: string,
  alCerrar: () => void,
  props: PropsPreguntaDeAlcance,
): Encima => ({
  titulo,
  alCerrar: () => {
    // Ya se ha elegido: cerrar no lo pararía.
    if (props.trabajando !== true) alCerrar();
  },
  contenido: <PreguntaDeAlcance {...props} />,
});
