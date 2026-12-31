// El camino de un plan: un día en cada parada, y el de ahora en dorado.
//
// Los leídos se pueden tocar para releerlos. Los que faltan, no: el plan se abre leyéndolo,
// y no se dice cuántos son (invariante 12).
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { PARADAS, Sendero } from '@shared/components/dibujos/Sendero';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { diasDelCamino } from '../models/plan';

export interface PropsCaminoDelPlan {
  /** Sin ninguno, solo el paisaje. */
  readonly plan: {
    readonly total: number;
    /** El día por el que se va. Terminado, el siguiente al último: están todos leídos. */
    readonly vaPor: number;
    /** Las leídas, si se ha podido saltar alguna. Sin decirlas, todas las de antes. */
    readonly leidas?: ReadonlySet<number> | undefined;
    readonly alAbrir?: ((numero: number) => void) | undefined;
  } | null;
}

const ANCHO = 390;
const LADO_DE_AHORA = 46;

export function CaminoDelPlan({ plan }: PropsCaminoDelPlan) {
  const { width } = useWindowDimensions();
  return (
    <>
      <Sendero ancho={width} />
      {plan === null
        ? null
        : diasDelCamino(plan.total, plan.vaPor).map(({ numero, sitio }) => {
            const parada = PARADAS[sitio];
            if (parada === undefined) return null;
            const deAhora = numero === plan.vaPor;
            const lado = deAhora ? Math.max(LADO_DE_AHORA, AREA_TACTIL_MINIMA) : parada.lado;
            const { alAbrir } = plan;
            return (
              <View
                key={numero}
                style={{
                  position: 'absolute',
                  left: (parada.x * width) / ANCHO - lado / 2,
                  bottom: parada.y - lado / 2,
                }}
              >
                <Parada
                  numero={numero}
                  lado={lado}
                  estado={
                    deAhora
                      ? 'ahora'
                      : (plan.leidas?.has(numero) ?? numero < plan.vaPor)
                        ? 'leido'
                        : 'porVenir'
                  }
                  {...(alAbrir === undefined || numero > plan.vaPor
                    ? {}
                    : { alPulsar: () => alAbrir(numero) })}
                />
              </View>
            );
          })}
    </>
  );
}

function Parada({
  numero,
  lado,
  estado,
  alPulsar,
}: {
  readonly numero: number;
  readonly lado: number;
  readonly estado: 'leido' | 'ahora' | 'porVenir';
  readonly alPulsar?: () => void;
}) {
  const { t } = useTranslation();
  const { escena, colores, radios, tipografia } = useTema();
  const { ahora, hecho, borde, numero: deNumero } = escena.sendero;
  const deAhora = estado === 'ahora';
  const letra = deAhora ? 20 : lado * 0.48;
  const dibujo = (
    <View
      style={{
        width: lado,
        height: lado,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radios.completo,
        borderWidth: deAhora ? 3 : estado === 'leido' ? 0 : 1.5,
        borderColor: deAhora ? escena.sobre : borde,
        backgroundColor: estado === 'leido' ? hecho : deAhora ? ahora : escena.sobre,
        boxShadow: colores.botones.oliva.sombra,
      }}
    >
      {estado === 'leido' ? (
        <Icono nombre="hecho" color={escena.sobre} tamano={lado * 0.6} />
      ) : (
        <Texto
          serif={deAhora}
          // Va dentro de un círculo que no crece.
          allowFontScaling={false}
          style={{
            fontSize: letra,
            lineHeight: letra * 1.25,
            fontWeight: tipografia.escala.boton.peso,
            color: deNumero,
          }}
        >
          {numero}
        </Texto>
      )}
    </View>
  );
  // De uno que no se puede abrir no hay nada que decir en voz alta: es parte del dibujo.
  if (alPulsar === undefined) return <View {...CALLADO}>{dibujo}</View>;
  return (
    <Pulsable
      onPress={alPulsar}
      hitSlop={Math.max(0, (AREA_TACTIL_MINIMA - lado) / 2)}
      accessibilityLabel={
        estado === 'porVenir'
          ? // Una que se saltó: se puede volver a ella, y no se dice que falte.
            t('planes.posicion.sinTotal', { dia: numero })
          : t(deAhora ? 'planes.camino.ahora' : 'planes.camino.leido', { dia: numero })
      }
    >
      {dibujo}
    </Pulsable>
  );
}
