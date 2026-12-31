// Qué se habló la última vez, y lo que se quedó sin tratar.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTituloDeEncuentro } from '@modules/agenda/components/aspecto';
import { claveDeEncuentro } from '@modules/agenda/models/clave';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuando } from '../aspecto';
import { principio } from '../principio';

export interface PropsLaUltimaVez {
  readonly ultima: Encuentro;
  readonly hoy: string;
  readonly alAbrir: (clave: string) => void;
  /** Lo que se quedó sin tratar, para volver a proponerlo. */
  readonly children: readonly ReactNode[];
}

export function LaUltimaVez({ ultima, hoy, alAbrir, children }: PropsLaUltimaVez) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const cuando = useCuando(hoy);
  const tituloDe = useTituloDeEncuentro();
  const notas = principio(ultima.notas);
  return (
    <Seccion titulo={t('personas.preparar.ultima')}>
      <GrupoFilas>
        {[
          <Pulsable
            key="ultima"
            onPress={() => alAbrir(claveDeEncuentro(ultima.id))}
            accessibilityLabel={t('personas.preparar.loQueHablaron')}
            accessibilityHint={[cuando(ultima.dia), notas]
              .filter((parte) => parte !== '')
              .join('. ')}
            estiloInterior={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.md,
              paddingVertical: espaciado.sm,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Texto nivel="nota" tono="secundario">
                {cuando(ultima.dia)}
              </Texto>
              <Texto>{notas === '' ? tituloDe(ultima) : notas}</Texto>
            </View>
            <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
          </Pulsable>,
          ...children,
        ]}
      </GrupoFilas>
    </Seccion>
  );
}
