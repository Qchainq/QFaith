// Los pasos, unidos por el camino. Cada uno se puede tocar: nadie tiene que empezar por el primero.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Paso } from '../models/camino';
import { dichoDelPaso } from './dichoDelPaso';

export interface PropsPasosDelCamino {
  readonly pasos: readonly Paso[];
  readonly alAbrir: (cual: number) => void;
}

const SENAL = 40;
const SENAL_CHICA = 30;
const ANCHO_DEL_CAMINO = 2;

/** La del hecho, con su marca y del color del sol. La de los demás, con su dibujo. */
function Senal({
  icono,
  hecho,
  lado,
}: {
  readonly icono: NombreIcono;
  readonly hecho: boolean;
  readonly lado: number;
}) {
  const { colores, escena, radios } = useTema();
  return (
    <View
      style={{
        width: lado,
        height: lado,
        borderRadius: radios.completo,
        alignItems: 'center',
        justifyContent: 'center',
        ...(hecho
          ? {}
          : {
              backgroundColor: escena.cristal,
              borderWidth: 1,
              borderColor: escena.camino.dia,
            }),
      }}
    >
      {hecho ? <Relleno color="dorado" /> : null}
      <Icono
        nombre={hecho ? 'hecho' : icono}
        color={hecho ? colores.botones.dorado.texto : escena.sobre}
        tamano={Math.round(lado * 0.46)}
      />
    </View>
  );
}

/**
 * Junto al verbo, que es de una meta suya. De cuál se dice en voz alta y al recorrerlo: escrito
 * aquí, cada paso llevaría un renglón más.
 */
function TuMeta() {
  const { t } = useTranslation();
  const { escena, espaciado, radios } = useTema();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.xs,
        paddingHorizontal: espaciado.sm,
        borderRadius: radios.completo,
        backgroundColor: escena.cristal,
      }}
    >
      <Icono nombre="metas" color={escena.camino.dia} tamano={12} />
      <Texto nivel="pie" style={{ color: escena.sobre }}>
        {t('camino.tuMeta')}
      </Texto>
    </View>
  );
}

export function PasosDelCamino({ pasos, alAbrir }: PropsPasosDelCamino) {
  const { t } = useTranslation();
  const { escena, espaciado } = useTema();
  const legible = useHoraLegible();
  const aire = espaciado.xs + 1;
  return (
    <View>
      {pasos.map((paso, i) => {
        const { icono, verbo, detalle, paraQue } = dichoDelPaso(t, paso, legible);
        return (
          <View key={paso.clave}>
            {i === pasos.length - 1 ? null : (
              // De una señal a la siguiente, mida lo que mida lo escrito.
              <View
                {...CALLADO}
                style={{
                  position: 'absolute',
                  left: (SENAL - ANCHO_DEL_CAMINO) / 2,
                  top: aire + SENAL,
                  bottom: -aire,
                  width: ANCHO_DEL_CAMINO,
                  backgroundColor: escena.camino.dia,
                  opacity: 0.55,
                }}
              />
            )}
            <Pulsable
              onPress={() => alAbrir(i)}
              accessibilityLabel={[verbo, detalle, paraQue].filter(Boolean).join('. ')}
              {...(paso.hecho ? { accessibilityValue: { text: t('camino.hecho') } } : {})}
              estiloInterior={{
                minHeight: AREA_TACTIL_MINIMA,
                flexDirection: 'row',
                gap: espaciado.md - 2,
                paddingVertical: aire,
              }}
            >
              <Senal icono={icono} hecho={paso.hecho} lado={SENAL} />
              <View style={{ flex: 1, minHeight: SENAL, justifyContent: 'center' }}>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: espaciado.sm,
                  }}
                >
                  <Texto nivel="boton" style={{ color: escena.sobre }}>
                    {verbo}
                  </Texto>
                  {paraQue === null ? null : <TuMeta />}
                </View>
                <Texto nivel="nota" style={{ color: escena.sobre }}>
                  {detalle}
                </Texto>
              </View>
            </Pulsable>
          </View>
        );
      })}
    </View>
  );
}

/** Ya recorrido: en una línea, por si se quiere volver a alguno. */
export function PasosRecorridos({ pasos, alAbrir }: PropsPasosDelCamino) {
  const { t } = useTranslation();
  const { escena, espaciado } = useTema();
  const legible = useHoraLegible();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espaciado.ml }}>
      {pasos.map((paso, i) => {
        const { icono, verbo, detalle } = dichoDelPaso(t, paso, legible);
        return (
          <Pulsable
            key={paso.clave}
            onPress={() => alAbrir(i)}
            accessibilityLabel={`${verbo}. ${detalle}`}
            {...(paso.hecho ? { accessibilityValue: { text: t('camino.hecho') } } : {})}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA + espaciado.xs,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.sm,
            }}
          >
            <Senal icono={icono} hecho={paso.hecho} lado={SENAL_CHICA} />
            <Texto nivel="etiqueta" style={{ color: escena.sobre }}>
              {verbo}
            </Texto>
          </Pulsable>
        );
      })}
    </View>
  );
}

/** Mientras se prepara, el mismo sitio: al llegar no se mueve lo de debajo. */
export function SitioDeLosPasos({ cuantos }: { readonly cuantos: number }) {
  const { escena, espaciado, radios } = useTema();
  const aire = espaciado.xs + 1;
  return (
    <View {...CALLADO}>
      {Array.from({ length: cuantos }, (_, i) => (
        <View
          key={i}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaciado.md - 2,
            paddingVertical: aire,
          }}
        >
          <View
            style={{
              width: SENAL,
              height: SENAL,
              borderRadius: radios.completo,
              backgroundColor: escena.cristal,
            }}
          />
          <View
            style={{
              width: '52%',
              height: espaciado.md,
              borderRadius: radios.completo,
              backgroundColor: escena.cristal,
            }}
          />
        </View>
      ))}
    </View>
  );
}
