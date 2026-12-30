// Lo que se ve mientras se graba: cuánto se lleva, parar y descartar. Y después, si pasó
// algo que haya que contar.
//
// Sin ondas ni nada que se mueva: se está hablando, no mirando la pantalla.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, ScrollView, useWindowDimensions, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { enPalabras, enReloj, MAXIMO_SEGUNDOS } from '../models/notaDeVoz';

/**
 * `sinGuardar`: está grabada, y falta guardarla. `sinGrabar`: no hay nada. `guardada`: se
 * paró sola, y ya está con lo demás.
 */
export type FaseDeGrabar = 'grabando' | 'guardando' | 'sinGuardar' | 'sinGrabar' | 'guardada';

export interface PropsHojaDeGrabar {
  readonly fase: FaseDeGrabar;
  /** Lo que lleva. Se pregunta, porque cambia sin que nada más cambie. */
  readonly segundos: () => number;
  /** Clave de i18n de lo que ha pasado. */
  readonly mensaje: string | null;
  readonly preguntando: boolean;
  readonly alParar: () => void;
  readonly alReintentar: () => void;
  /** La primera vez pregunta; con la pregunta delante, descarta. */
  readonly alDescartar: () => void;
  /** Dejar la pregunta sin contestar, o haber leído lo que se cuenta. */
  readonly alCerrar: () => void;
  /** Cuando lo que falta es el permiso. */
  readonly alAbrirAjustes?: () => void;
}

/** Tumbado o con la letra grande no cabe todo, y entonces se desplaza. */
const PARTE_DE_LA_PANTALLA = 0.6;
const ULTIMO_MINUTO = MAXIMO_SEGUNDOS - 60;

function useLoQueLleva(segundos: () => number, corre: boolean): number {
  const [lleva, setLleva] = useState(() => Math.floor(segundos()));
  useEffect(() => {
    if (!corre) return;
    const reloj = setInterval(() => setLleva(Math.floor(segundos())), 250);
    return () => clearInterval(reloj);
  }, [segundos, corre]);
  return lleva;
}

export function HojaDeGrabar({
  fase,
  segundos,
  mensaje,
  preguntando,
  alParar,
  alReintentar,
  alDescartar,
  alCerrar,
  alAbrirAjustes,
}: PropsHojaDeGrabar) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { height } = useWindowDimensions();
  const grabando = fase === 'grabando';
  const yaEsta = fase === 'sinGrabar' || fase === 'guardada';
  const lleva = useLoQueLleva(segundos, grabando);

  // En Android lo dicen el título de la hoja y el aviso, que son regiones vivas. iOS no las
  // conoce, y de los avisos solo dice los errores.
  const seDice = t(fase === 'guardada' && mensaje !== null ? mensaje : `archivos.voz.${fase}`);
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(seDice);
  }, [seDice]);

  return (
    <ScrollView
      bounces={false}
      style={{ flexGrow: 0, maxHeight: height * PARTE_DE_LA_PANTALLA }}
      contentContainerStyle={{ gap: espaciado.sm + espaciado.xs }}
    >
      {yaEsta ? null : (
        <View style={{ alignItems: 'center', gap: espaciado.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
            {grabando ? (
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: radios.completo,
                  backgroundColor: colores.error,
                }}
              />
            ) : null}
            <Texto
              nivel="tituloPrincipal"
              accessibilityRole="timer"
              accessibilityLabel={t('archivos.voz.tiempo', { tiempo: enPalabras(t, lleva) })}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {enReloj(lleva)}
            </Texto>
          </View>
          {grabando ? (
            <Texto
              nivel="nota"
              tono="secundario"
              accessibilityLiveRegion="polite"
              style={{ textAlign: 'center' }}
            >
              {lleva >= ULTIMO_MINUTO
                ? t('archivos.voz.acabando')
                : t('archivos.voz.hasta', { count: MAXIMO_SEGUNDOS / 60 })}
            </Texto>
          ) : null}
        </View>
      )}

      {mensaje === null ? null : (
        <Aviso clase={fase === 'guardada' ? 'informacion' : 'error'} texto={t(mensaje)} />
      )}

      {yaEsta ? (
        <>
          {alAbrirAjustes === undefined ? null : (
            <Boton etiqueta={t('archivos.voz.abrirAjustes')} onPress={alAbrirAjustes} />
          )}
          <Boton variante="texto" etiqueta={t('archivos.voz.entendido')} onPress={alCerrar} />
        </>
      ) : preguntando ? (
        <>
          <Texto nivel="texto" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
            {t('archivos.voz.pregunta')}
          </Texto>
          <Boton
            etiqueta={grabando ? t('archivos.voz.seguir') : t('comun.cancelar')}
            onPress={alCerrar}
          />
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('archivos.voz.descartar')}
            onPress={alDescartar}
          />
        </>
      ) : (
        <>
          {fase === 'sinGuardar' ? (
            <Boton etiqueta={t('comun.reintentar')} onPress={alReintentar} />
          ) : (
            <Boton
              icono="parar"
              etiqueta={t('archivos.voz.parar')}
              onPress={alParar}
              cargando={fase === 'guardando'}
            />
          )}
          {fase === 'guardando' ? null : (
            <Boton
              variante="texto"
              destructivo
              etiqueta={t('archivos.voz.descartar')}
              onPress={alDescartar}
            />
          )}
        </>
      )}
    </ScrollView>
  );
}
