// Cómo iría bajando lo que se debe con el plan elegido.
//
// Una sola línea: dice de un vistazo que baja, y cada vez más deprisa. Las cifras están arriba, en
// la tarjeta de cada forma, y aquí solo se escriben la de hoy y la del final.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useMesDelFin } from '../../hooks/useMesDelFin';

const ALTO = 120;
/** Lo que se deja alrededor para que no se corten los puntos de los extremos. */
const MARGEN = 6;

export function CurvaDelPlan({
  curva,
  moneda,
}: {
  /** Lo que queda al acabar cada mes. Lo primero, lo de hoy. */
  readonly curva: readonly number[];
  readonly moneda: Moneda;
}) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const elMes = useMesDelFin();
  const { dinero } = useDinero();
  const [ancho, setAncho] = useState(0);
  const [alEmpezar = 0] = curva;
  const meses = curva.length - 1;
  if (meses < 2 || alEmpezar === 0) return null;

  const mayor = Math.max(...curva);
  const x = (mes: number): number => MARGEN + (mes / meses) * (ancho - MARGEN * 2);
  const y = (queda: number): number => MARGEN + (1 - queda / mayor) * (ALTO - MARGEN * 2);
  const linea = curva.map((queda, mes) => `${mes === 0 ? 'M' : 'L'}${x(mes)} ${y(queda)}`).join('');
  const { vivo, fondo } = colores.tintes.oliva;
  const final = elMes(meses);
  const deHoy = dinero(alEmpezar, moneda);

  return (
    <Superficie separacion="sm">
      <Texto nivel="boton" accessibilityRole="header">
        {t('finanzas.deudas.plan.curva.titulo')}
      </Texto>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('finanzas.deudas.plan.curva.nombre', { valor: deHoy, mes: final })}
        onLayout={({ nativeEvent }) => setAncho(nativeEvent.layout.width)}
        style={{ height: ALTO }}
      >
        {ancho === 0 ? null : (
          <Svg width={ancho} height={ALTO}>
            <Path d={`${linea}L${x(meses)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={fondo} />
            <Line
              x1={x(0)}
              x2={x(meses)}
              y1={y(0)}
              y2={y(0)}
              stroke={colores.separador}
              strokeWidth={1}
            />
            <Path d={linea} stroke={vivo} strokeWidth={2} strokeLinejoin="round" fill="none" />
            <Circle cx={x(0)} cy={y(alEmpezar)} r={4} fill={vivo} />
            <Circle cx={x(meses)} cy={y(curva[meses] ?? 0)} r={4} fill={vivo} />
          </Svg>
        )}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
      >
        <Texto nivel="pie" tono="secundario">
          {t('finanzas.deudas.plan.curva.hoy', { valor: deHoy })}
        </Texto>
        <Texto nivel="pie" tono="secundario">
          {final}
        </Texto>
      </View>
    </Superficie>
  );
}
