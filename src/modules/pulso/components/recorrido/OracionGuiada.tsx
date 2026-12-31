// La oración, de noche y sin nada más en la pantalla, como «Momento de orar»: parar un poco,
// unas palabras para quien hoy no las encuentra, y las propias.
//
// Las dice la persona, y se dirigen a Dios: aquí nunca habla él. No se anota que se haya orado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@shared/components/Boton';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { ALTO_HASTA_LA_LUNA, Noche } from '@shared/components/dibujos/Noche';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useMarco } from '@shared/state/estadoMarco';
import { esCompacta, esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { Aparece } from './Aparece';
import { PorDondeSeVa, type PorCualSeVa } from './MarcoDelPaso';

const MOMENTOS = ['quietud', 'palabras', 'propias'] as const;

export interface PropsOracionGuiada {
  /** Ya traducida por quien llama. */
  readonly oracion: string;
  readonly porCual: PorCualSeVa | null;
  readonly alAcabar: () => void;
  readonly alAtras: () => void;
  readonly alCerrar: (() => void) | null;
  /** Lo que contó pide que haya una persona a mano, también aquí. */
  readonly alHablar?: (() => void) | undefined;
}

export function OracionGuiada(props: PropsOracionGuiada) {
  return (
    <ProveedorTono tono="marino">
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

function Dentro({ oracion, porCual, alAcabar, alAtras, alCerrar, alHablar }: PropsOracionGuiada) {
  const { t } = useTranslation();
  const { escena, espaciado } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const medida = medidaDe(width, height);
  const { lateral } = medida;
  // Con la letra grande o el teléfono tumbado, los botones quietos taparían lo que se lee.
  const todoSeMueve = esLetraGrande(fontScale) || esCompacta(medida);
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: true });

  const [cual, setCual] = useState(0);
  const momento = MOMENTOS[cual] ?? 'propias';
  const ultimo = cual === MOMENTOS.length - 1;
  const atras = (): void => (cual === 0 ? alAtras() : setCual(cual - 1));
  useAtras(() => {
    atras();
    return true;
  });

  const [altoDelTexto, setAltoDelTexto] = useState(0);
  const arriba = margenes.top + AIRE_ARRIBA + AREA_TACTIL_MINIMA;
  const libre = height - ALTO_HASTA_LA_LUNA - arriba;

  const seguir = (
    <>
      <Boton
        color="dorado"
        etiqueta={t(ultimo ? 'pulso.orar.amen' : 'pulso.recorrido.seguir')}
        onPress={() => (ultimo ? alAcabar() : setCual(cual + 1))}
      />
      {cual === 0 ? (
        <Boton variante="cristal" etiqueta={t('pulso.orar.ahoraNo')} onPress={alAcabar} />
      ) : null}
    </>
  );

  return (
    <View
      onAccessibilityEscape={atras}
      style={{ flex: 1, backgroundColor: escena.lomasDeNoche[1] }}
    >
      <Noche lunaCubierta={altoDelTexto > libre} />
      <View
        style={{
          paddingTop: margenes.top + AIRE_ARRIBA,
          paddingHorizontal: lateral,
          gap: espaciado.sm,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <BotonesDeCabecera
            botones={[{ icono: 'volver', etiqueta: t('comun.volver'), alPulsar: atras }]}
          />
          {alCerrar === null ? null : (
            <BotonesDeCabecera
              botones={[{ icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar }]}
            />
          )}
        </View>
        {porCual === null ? null : <PorDondeSeVa {...porCual} />}
      </View>

      <ScrollView
        key={momento}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: lateral + espaciado.sm,
          paddingBottom: espaciado.lg,
        }}
      >
        <Aparece
          alMedir={({ nativeEvent }) => setAltoDelTexto(nativeEvent.layout.height)}
          estilo={{
            paddingTop: Math.max(espaciado.xl, libre * 0.2),
            alignItems: 'center',
            gap: espaciado.md,
          }}
        >
          {momento === 'palabras' ? (
            <Texto
              nivel="tituloSecundario"
              serif
              accessibilityLiveRegion="polite"
              style={{ textAlign: 'center', maxWidth: 420 }}
            >
              {oracion}
            </Texto>
          ) : (
            <>
              <Texto
                nivel="portada"
                serif
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                style={{ textAlign: 'center' }}
              >
                {t(`pulso.orar.${momento}.titulo`)}
              </Texto>
              <Texto
                nivel="lectura"
                serif
                style={{ textAlign: 'center', maxWidth: 320, color: escena.sobreSecundario }}
              >
                {t(`pulso.orar.${momento}.texto`)}
              </Texto>
            </>
          )}
        </Aparece>
        {todoSeMueve ? (
          <View style={{ gap: espaciado.sm + 2, paddingTop: espaciado.lg }}>{seguir}</View>
        ) : null}
      </ScrollView>

      <View
        style={{
          gap: espaciado.sm + 2,
          paddingHorizontal: lateral,
          paddingBottom: Math.max(margenes.bottom, espaciado.ml),
        }}
      >
        {/* Este se queda siempre a la vista: es el que no se puede tener que buscar. */}
        {alHablar === undefined ? null : (
          <Boton variante="cristal" etiqueta={t('ayuda.ahora.titulo')} onPress={alHablar} />
        )}
        {todoSeMueve ? null : seguir}
      </View>
    </View>
  );
}
