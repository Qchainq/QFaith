// Lo hecho en los últimos siete días, en la ladera: hasta tres cifras, y cada una lleva a
// su sitio. No hay ceros, ni nada con qué compararlas.
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { CosaDeLaSemana, Indicador } from '@modules/progreso/models/semana';
import { fraseDelIndicador } from '@modules/progreso/use-cases/frasesDeLaSemana';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCifrasDeLaSemana {
  readonly cifras: readonly Indicador[];
  readonly alAbrir: (que: CosaDeLaSemana) => void;
}

export function CifrasDeLaSemana({ cifras, alAbrir }: PropsCifrasDeLaSemana) {
  const { t } = useTranslation();
  const { escena, espaciado, tipografia } = useTema();
  const { fontScale, width, height } = useWindowDimensions();
  const nombres = cifras.map(({ que, cuantos }) =>
    t(`inicio.semana.que.${que}`, { count: cuantos }),
  );
  // Cada una se queda por lo menos con lo que ocupa su palabra más larga: la de al lado, que
  // tiene dos, puede ponerlas en dos renglones.
  const anchos = nombres.map(
    (nombre, cual) =>
      Math.ceil(
        Math.max(...nombre.split(' ').map((palabra) => anchoEscrito(palabra))) *
          tipografia.escala.nota.tamano *
          fontScale,
      ) + (cual === 0 ? 0 : espaciado.md),
  );
  const enRenglones =
    esLetraGrande(fontScale) ||
    anchos.reduce((suma, ancho) => suma + ancho, 0) > medidaDe(width, height).anchoDeContenido;
  return (
    <View
      style={{
        flexDirection: 'row',
        ...(enRenglones ? { flexWrap: 'wrap', columnGap: espaciado.lg } : {}),
      }}
    >
      {cifras.map(({ que, cuantos }, cual) => (
        <Pulsable
          key={que}
          onPress={() => alAbrir(que)}
          accessibilityLabel={t('progreso.semana.cifra', {
            cuanto: fraseDelIndicador(t, { que, cuantos }),
          })}
          estilo={
            enRenglones
              ? undefined
              : {
                  flexGrow: 1,
                  flexShrink: 1,
                  flexBasis: 'auto',
                  minWidth: anchos[cual],
                  ...(cual === 0
                    ? {}
                    : {
                        borderLeftWidth: StyleSheet.hairlineWidth,
                        borderLeftColor: escena.cristalBorde,
                        paddingLeft: espaciado.md,
                      }),
                }
          }
          estiloInterior={{
            minHeight: AREA_TACTIL_MINIMA,
            ...(enRenglones
              ? { flexDirection: 'row', alignItems: 'baseline', gap: espaciado.sm }
              : { justifyContent: 'center' }),
          }}
        >
          <Texto nivel="tituloSecundario" serif style={{ color: escena.sobre, lineHeight: 28 }}>
            {cuantos}
          </Texto>
          <Texto nivel="nota" style={{ color: escena.sobreSecundario }}>
            {nombres[cual]}
          </Texto>
        </Pulsable>
      ))}
    </View>
  );
}
