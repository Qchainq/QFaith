// Una categoría del presupuesto: lo previsto, lo gastado, lo que queda y el tanto por ciento.
//
// Pasarse se dice con palabras y con su cifra, y justo ahí se ofrece arreglarlo. No es una falta:
// es un mes que ha salido distinto.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import type { LineaDelMes } from '../../use-cases/presupuesto';
import { aspectoDeCategoria } from '../aspecto';
import { MedidorDeGasto } from './MedidorDeGasto';

export interface PropsLineaDePresupuesto {
  readonly linea: LineaDelMes;
  readonly moneda: Moneda;
  /** A los movimientos de los que sale. */
  readonly alAbrir: () => void;
  /** Tomar de otra. Sin él, no se ofrece: el mes ya pasó. */
  readonly alReorganizar?: () => void;
}

export function LineaDePresupuesto({
  linea,
  moneda,
  alAbrir,
  alReorganizar,
}: PropsLineaDePresupuesto) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { dinero } = useDinero();
  const { deCategoria } = useNombres();
  const { categoria, presupuestado, gastado, queda, parte, va, elMesPasado } = linea;
  const { icono, tinte } = aspectoDeCategoria(categoria);
  const nombre = deCategoria(categoria);

  const comoVa =
    presupuestado === null
      ? t('finanzas.presupuesto.linea.sinLinea')
      : va === 'pasado'
        ? t('finanzas.presupuesto.linea.pasada', { valor: dinero(-queda, moneda) })
        : va === 'cerca' && queda > 0
          ? t('finanzas.presupuesto.linea.cerca', { valor: dinero(queda, moneda) })
          : t('finanzas.presupuesto.linea.queda', { valor: dinero(queda, moneda) });
  const deCuanto =
    presupuestado === null
      ? t('finanzas.presupuesto.linea.gastado', { gastado: dinero(gastado, moneda) })
      : t('finanzas.presupuesto.linea.deCuanto', {
          gastado: dinero(gastado, moneda),
          total: dinero(presupuestado, moneda),
        });
  const porCiento =
    parte === null
      ? null
      : t('finanzas.presupuesto.linea.porCiento', { parte: Math.round(parte * 100) });
  const antes =
    elMesPasado === 0
      ? null
      : t('finanzas.presupuesto.linea.antes', { valor: dinero(elMesPasado, moneda) });

  return (
    <View style={{ paddingVertical: espaciado.sm }}>
      <Pulsable
        onPress={alAbrir}
        accessibilityLabel={[nombre, comoVa, deCuanto, porCiento, antes]
          .filter((algo) => algo !== null)
          .join('. ')}
        accessibilityHint={t('finanzas.presupuesto.linea.pista')}
        estiloInterior={{
          flexDirection: 'row',
          gap: espaciado.sm + espaciado.xs,
          paddingVertical: espaciado.xs,
        }}
      >
        <Emblema icono={icono} tinte={tinte} tamano="mediano" />
        <View style={{ flex: 1, gap: espaciado.xs + 2 }}>
          <View>
            <Texto nivel="boton">{nombre}</Texto>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}>
              {va === 'pasado' && presupuestado !== null ? (
                <Icono nombre="tendencia" color={colores.advertencia} tamano={16} />
              ) : null}
              <Texto nivel="nota" style={{ flexShrink: 1 }}>
                {comoVa}
              </Texto>
            </View>
          </View>
          {parte === null ? null : <MedidorDeGasto parte={parte} />}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              columnGap: espaciado.sm,
            }}
          >
            <Texto nivel="pie" tono="secundario">
              {deCuanto}
            </Texto>
            {porCiento === null ? null : (
              <Texto nivel="pie" tono="secundario">
                {porCiento}
              </Texto>
            )}
          </View>
          {antes === null ? null : (
            <Texto nivel="pie" tono="secundario">
              {antes}
            </Texto>
          )}
        </View>
      </Pulsable>
      {va === 'pasado' && alReorganizar !== undefined ? (
        <Boton
          variante="secundario"
          compacto
          icono="traspaso"
          etiqueta={t('finanzas.presupuesto.reorganizar.ofrecer')}
          accessibilityLabel={t('finanzas.presupuesto.reorganizar.ofrecerPara', {
            categoria: nombre,
          })}
          onPress={alReorganizar}
          estilo={{ alignSelf: 'flex-start', marginTop: espaciado.sm, marginLeft: 52 }}
        />
      ) : null}
    </View>
  );
}
