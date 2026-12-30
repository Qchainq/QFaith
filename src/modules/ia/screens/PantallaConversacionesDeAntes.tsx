// Lo que se habló con el Acompañante cuando ya no se ofrece: se lee y se borra. Pantalla pura.
//
// Es otra pantalla, y no la de siempre con cosas escondidas: aquí no hay con qué escribir ni a
// quién enviárselo, así que nada de lo que se le añada a aquella aparece en esta sin querer.
import { useTranslation } from 'react-i18next';

import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';

import { Anteriores } from '../components/Anteriores';
import { Dichos } from '../components/Dichos';
import { HojaDeBorrarMemoria } from '../components/HojaDeBorrarMemoria';
import type { Conversacion, Mensaje } from '../models/conversacion';

export interface PropsPantallaConversacionesDeAntes {
  readonly conversaciones: readonly Conversacion[];
  /** La que se está leyendo. */
  readonly conversacionId: string | null;
  readonly mensajes: readonly Mensaje[];
  readonly cargando?: boolean;
  readonly falloAlCargar?: boolean;
  readonly confirmandoBorrado?: boolean;
  readonly borrando?: boolean;
  readonly falloAlBorrar?: boolean;
  readonly alAbrirConversacion: (id: string | null) => void;
  readonly alReintentarCarga: () => void;
  readonly alPedirBorrado: () => void;
  readonly alConfirmarBorrado: () => void;
  readonly alCancelarBorrado: () => void;
}

export function PantallaConversacionesDeAntes({
  conversaciones,
  conversacionId,
  mensajes,
  cargando = false,
  falloAlCargar = false,
  confirmandoBorrado = false,
  borrando = false,
  falloAlBorrar = false,
  alAbrirConversacion,
  alReintentarCarga,
  alPedirBorrado,
  alConfirmarBorrado,
  alCancelarBorrado,
}: PropsPantallaConversacionesDeAntes) {
  const { t } = useTranslation();

  if (cargando) {
    return (
      <PantallaBase forma="clara" titulo={t('ia.titulo')} mensajeCargando={t('ia.cargando')} />
    );
  }

  const sinCargar = falloAlCargar ? (
    <ErrorDePantalla mensaje={t('ia.errores.carga')} alReintentar={alReintentarCarga} />
  ) : null;

  return (
    <PantallaBase
      forma="clara"
      titulo={t('ia.titulo')}
      descripcion={t('ia.deAntes.descripcion')}
      {...(conversacionId === null ? {} : { alVolver: () => alAbrirConversacion(null) })}
      sinPestanas={confirmandoBorrado}
      menu={[
        {
          icono: 'papelera',
          etiqueta: t('ia.borrarMemoria'),
          destructivo: true,
          alPulsar: alPedirBorrado,
        },
      ]}
      pie={
        confirmandoBorrado ? (
          <HojaDeBorrarMemoria
            borrando={borrando}
            fallo={falloAlBorrar}
            alConfirmar={alConfirmarBorrado}
            alCancelar={alCancelarBorrado}
          />
        ) : undefined
      }
    >
      {conversacionId === null ? (
        <Anteriores
          conversaciones={conversaciones}
          alAbrir={alAbrirConversacion}
          siNoHay={sinCargar}
        />
      ) : (
        <Dichos
          dichos={mensajes}
          notaDe={({ cortada }) => (cortada ? t('ia.deAntes.cortada') : undefined)}
          siNoHay={sinCargar}
        />
      )}
    </PantallaBase>
  );
}
