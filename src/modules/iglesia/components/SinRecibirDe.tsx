// De quién se ha dejado de recibir, para poder cambiarlo. Si no hay nadie, no sale.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';

import type { AccionSobreLoRecibido, SinRecibir } from '../models/compartir';

export interface PropsSinRecibirDe {
  readonly personas: readonly SinRecibir[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionSobreLoRecibido) => void;
}

export function SinRecibirDe({ personas, trabajando, alHacer }: PropsSinRecibirDe) {
  const { t } = useTranslation();
  if (personas.length === 0) return null;

  return (
    <Seccion titulo={t('compartir.sinRecibir.titulo')} descripcion={t('compartir.sinRecibir.nota')}>
      {personas.map(({ personaId, nombre }) => {
        const quien = nombre ?? t('compartir.sinRecibir.sinNombre');
        return (
          <Superficie key={personaId} relleno="md" separacion="xs">
            <Renglon icono="perfil" titulo={quien} />
            <Boton
              variante="texto"
              etiqueta={t('compartir.sinRecibir.volver')}
              accessibilityHint={quien}
              onPress={() => alHacer({ hacer: 'volverARecibir', personaId })}
              deshabilitado={trabajando}
            />
          </Superficie>
        );
      })}
    </Seccion>
  );
}
