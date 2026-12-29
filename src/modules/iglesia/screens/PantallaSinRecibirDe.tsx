// De quién se ha dejado de recibir, para poder cambiarlo. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { PersonaDeIglesia } from '../components/PersonaDeIglesia';
import type { SinRecibir } from '../models/compartir';

export interface PropsPantallaSinRecibirDe {
  readonly personas: readonly SinRecibir[];
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alVolverARecibir: (personaId: string) => void;
  readonly alCerrar: () => void;
}

export function PantallaSinRecibirDe({
  personas,
  trabajando,
  fallo = null,
  alVolverARecibir,
  alCerrar,
}: PropsPantallaSinRecibirDe) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      forma="centrada"
      titulo={t('compartir.sinRecibir.titulo')}
      alVolver={alCerrar}
      fallo={fallo}
    >
      <Desplazable>
        <Texto nivel="nota" tono="secundario">
          {t(personas.length === 0 ? 'compartir.sinRecibir.nadie' : 'compartir.sinRecibir.nota')}
        </Texto>
        {personas.map(({ personaId, nombre }) => {
          const quien = nombre ?? t('compartir.sinRecibir.sinNombre');
          return (
            <Superficie key={personaId} relleno="md" separacion="sm">
              <PersonaDeIglesia nombre={nombre} titulo={quien} />
              <Boton
                variante="secundario"
                etiqueta={t('compartir.sinRecibir.volver')}
                accessibilityHint={quien}
                onPress={() => alVolverARecibir(personaId)}
                deshabilitado={trabajando}
              />
            </Superficie>
          );
        })}
      </Desplazable>
    </PantallaBase>
  );
}
