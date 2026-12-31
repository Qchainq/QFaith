// Unos cuantos meses, uno al lado de otro, y el que se mira señalado.
//
// Cada columna se toca entera: las barras de un mes flojo son demasiado finas para acertar. Quien
// no la ve oye el mes con sus cifras, que es lo mismo que dice el dibujo.
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { escribirEnCorto, type Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { useDinero } from '../../hooks/useDinero';
import { mesDeClave } from '../../use-cases/periodo';

export interface SerieDeColumnas {
  /** Ya traducido. Con una sola no se escribe: ya lo dice el título. */
  readonly nombre: string;
  readonly tinte: NombreTinte;
}

export interface ColumnaDeMes {
  readonly mes: string;
  /** Uno por serie, en su orden. `null` si de ese mes no se sabe. */
  readonly valores: readonly (number | null)[];
  /** Hasta dónde se pensaba llegar. */
  readonly raya?: number | null;
  /** El mes con sus cifras, para quien lo oye. Ya traducido. */
  readonly paraOir: string;
}

export interface PropsColumnasPorMes {
  readonly meses: readonly ColumnaDeMes[];
  readonly series: readonly SerieDeColumnas[];
  /** Lo que es la raya, si la hay. Ya traducido. */
  readonly nombreDeLaRaya?: string;
  readonly moneda: Moneda;
  readonly elegido: string;
  readonly alElegir?: (mes: string) => void;
}

const ALTO = 112;
const GRUESO_SOLA = 20;
const GRUESO_CON_OTRA = 12;
/** Lo que hubo se ve, aunque al lado de los demás sea casi nada. */
const LO_MENOS = 3;
const LETRA_MAXIMA = 1.5;

export function ColumnasPorMes({
  meses,
  series,
  nombreDeLaRaya,
  moneda,
  elegido,
  alElegir,
}: PropsColumnasPorMes) {
  const { i18n } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { tapadas } = useDinero();
  const { mesCorto } = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);

  const tope = Math.max(
    0,
    ...meses.flatMap(({ valores, raya }) => [...valores, raya ?? 0].map((uno) => uno ?? 0)),
  );
  const altoDe = (valor: number): number =>
    tope === 0 || valor <= 0 ? 0 : Math.max(LO_MENOS, Math.round((valor / tope) * ALTO));
  const grueso = series.length === 1 ? GRUESO_SOLA : GRUESO_CON_OTRA;

  return (
    <View style={{ gap: espaciado.sm }}>
      {series.length < 2 && nombreDeLaRaya === undefined ? null : (
        <View
          {...CALLADO}
          style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espaciado.md, rowGap: 2 }}
        >
          {series.map(({ nombre, tinte }) => (
            <DeLaLeyenda key={nombre} nombre={nombre}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  backgroundColor: colores.tintes[tinte].vivo,
                }}
              />
            </DeLaLeyenda>
          ))}
          {nombreDeLaRaya === undefined ? null : (
            <DeLaLeyenda nombre={nombreDeLaRaya}>
              <View style={{ width: 14, height: 2, backgroundColor: colores.textoPrincipal }} />
            </DeLaLeyenda>
          )}
        </View>
      )}

      <View>
        {/* Una sola referencia: hasta dónde llega lo más alto. */}
        <View {...CALLADO}>
          <Texto nivel="pie" tono="tenue" maxFontSizeMultiplier={LETRA_MAXIMA}>
            {tapadas || tope === 0 ? ' ' : escribirEnCorto(tope, moneda, i18n.language)}
          </Texto>
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colores.separador }} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          {meses.map(({ mes, valores, raya = null, paraOir }) => {
            const esEste = mes === elegido;
            const columna = (
              <>
                <View
                  style={{
                    height: ALTO,
                    alignSelf: 'stretch',
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    gap: 2,
                    borderBottomWidth: 1,
                    borderBottomColor: colores.campoBorde,
                  }}
                >
                  {valores.map((valor, cual) => (
                    <View
                      key={series[cual]?.nombre ?? cual}
                      style={{
                        width: grueso,
                        height: altoDe(valor ?? 0),
                        borderTopLeftRadius: 4,
                        borderTopRightRadius: 4,
                        backgroundColor: colores.tintes[series[cual]?.tinte ?? 'neutro'].vivo,
                      }}
                    />
                  ))}
                  {raya === null || raya === 0 ? null : (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: altoDe(raya) - 1,
                        width: grueso + 14,
                        height: 2,
                        backgroundColor: colores.textoPrincipal,
                      }}
                    />
                  )}
                </View>
                <Texto
                  nivel="pie"
                  tono={esEste ? 'principal' : 'secundario'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  maxFontSizeMultiplier={LETRA_MAXIMA}
                  style={{
                    paddingVertical: espaciado.xs + 2,
                    ...(esEste ? { textDecorationLine: 'underline' as const } : {}),
                  }}
                >
                  {mesCorto(mesDeClave(mes).mes)}
                </Texto>
              </>
            );
            const forma = {
              alignItems: 'center',
              borderBottomLeftRadius: radios.sm,
              borderBottomRightRadius: radios.sm,
              ...(esEste ? { backgroundColor: colores.pista } : {}),
            } as const;
            return alElegir === undefined ? (
              <View key={mes} accessible accessibilityLabel={paraOir} style={{ flex: 1, ...forma }}>
                {columna}
              </View>
            ) : (
              <Pulsable
                key={mes}
                onPress={() => alElegir(mes)}
                accessibilityLabel={paraOir}
                accessibilityState={{ selected: esEste }}
                estilo={{ flex: 1 }}
                estiloInterior={forma}
              >
                {columna}
              </Pulsable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function DeLaLeyenda({
  nombre,
  children,
}: {
  readonly nombre: string;
  readonly children: ReactNode;
}) {
  const { espaciado } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs + 2 }}>
      {children}
      <Texto nivel="pie" tono="secundario">
        {nombre}
      </Texto>
    </View>
  );
}
