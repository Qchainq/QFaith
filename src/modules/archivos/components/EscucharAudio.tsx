// El reproductor de un audio adjunto: por dónde va, escuchar y pausar, y saltar un poco.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useEscuchar } from '../hooks/useEscuchar';
import type { Archivo } from '../models/archivo';
import { enPalabras, enReloj } from '../models/notaDeVoz';

export interface PropsEscucharAudio {
  readonly archivo: Archivo;
  readonly leer: (id: string) => Promise<Uint8Array>;
}

export function EscucharAudio({ archivo, leer }: PropsEscucharAudio) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { sonando, abriendo, segundos, duracion, error, ...hacer } = useEscuchar(archivo, leer);
  const seSabe = duracion > 0;

  return (
    <View style={{ alignSelf: 'stretch', gap: espaciado.md }}>
      <View style={{ gap: espaciado.sm }}>
        <BarraDeProgreso
          etiqueta={t('archivos.voz.avance')}
          parte={seSabe ? Math.min(1, segundos / duracion) : 0}
        />
        <Texto
          nivel="nota"
          tono="secundario"
          accessibilityLabel={
            seSabe
              ? t('archivos.voz.vaPor', {
                  va: enPalabras(t, segundos),
                  dura: enPalabras(t, duracion),
                })
              : enPalabras(t, segundos)
          }
          style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}
        >
          {seSabe
            ? t('archivos.voz.vaPor', { va: enReloj(segundos), dura: enReloj(duracion) })
            : enReloj(segundos)}
        </Texto>
      </View>
      <Boton
        icono={sonando ? 'pausar' : 'reproducir'}
        etiqueta={t(sonando ? 'archivos.voz.pausar' : 'archivos.voz.escuchar')}
        onPress={hacer.alAlternar}
        cargando={abriendo}
      />
      <Pareja>
        <Boton
          variante="secundario"
          icono="atrasar"
          etiqueta={t('archivos.voz.salto')}
          accessibilityLabel={t('archivos.voz.atrasar')}
          onPress={hacer.alAtrasar}
          deshabilitado={!seSabe || abriendo}
        />
        <Boton
          variante="secundario"
          icono="adelantar"
          etiqueta={t('archivos.voz.salto')}
          accessibilityLabel={t('archivos.voz.adelantar')}
          onPress={hacer.alAdelantar}
          deshabilitado={!seSabe || abriendo}
        />
      </Pareja>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </View>
  );
}
