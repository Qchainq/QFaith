// La primera vez: ni avance ni metas. Tres anillos por estrenar, que se eligen de un toque.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { cabenEnColumna, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { SUGERENCIAS, type ClaseDeMeta } from '../models/meta';
import { ASPECTO_DE_META } from './aspecto';

export interface PropsQueTeGustariaCuidar {
  /** Abre la meta ya rellena: solo falta guardarla. */
  readonly alElegir: (clase: ClaseDeMeta) => void;
  readonly alElegirOtra: () => void;
}

const LADO = 76;
const BORDE = 6;

export function QueTeGustariaCuidar({ alElegir, alElegirOtra }: PropsQueTeGustariaCuidar) {
  const { t } = useTranslation();
  const { colores, espaciado, radios, tipografia } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const clases = SUGERENCIAS.flatMap(({ clase }) => (clase === null ? [] : [clase]));
  const libre = medidaDe(width, height).anchoDeContenido - espaciado.ml * 2;
  const columna = libre / clases.length - espaciado.xs;
  const enColumnas = cabenEnColumna(
    clases.map((clase) => t(`metas.clases.${clase}`)),
    columna,
    tipografia.escala.etiqueta.tamano * fontScale,
  );

  return (
    <Superficie separacion="xs">
      <Texto
        nivel="tituloSecundario"
        serif
        accessibilityRole="header"
        style={{ fontSize: 20, lineHeight: 26 }}
      >
        {t('metas.invita.titulo')}
      </Texto>
      <Texto nivel="nota" tono="secundario">
        {t('metas.invita.detalle')}
      </Texto>
      <View
        style={{
          marginTop: espaciado.md,
          flexDirection: enColumnas ? 'row' : 'column',
          justifyContent: 'space-between',
          gap: enColumnas ? espaciado.xs : espaciado.sm + espaciado.xs,
        }}
      >
        {clases.map((clase) => {
          const { icono, tono } = ASPECTO_DE_META[clase];
          const { fondo, color } = colores.tintes[tono];
          const nombre = t(`metas.clases.${clase}`);
          return (
            <Pulsable
              key={clase}
              onPress={() => alElegir(clase)}
              // Que no se confunda con ir a hacerlo: el diario también se abre desde el «+».
              accessibilityLabel={t('metas.invita.elegir', { nombre })}
              {...(enColumnas ? { estilo: { width: columna } } : {})}
              estiloInterior={{
                flexDirection: enColumnas ? 'column' : 'row',
                alignItems: 'center',
                gap: enColumnas ? espaciado.sm + 2 : espaciado.md,
              }}
            >
              <View
                style={{
                  width: LADO,
                  height: LADO,
                  borderRadius: radios.completo,
                  borderWidth: BORDE,
                  borderColor: fondo,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icono nombre={icono} tamano={24} color={color} />
              </View>
              <Texto nivel="etiqueta" style={enColumnas ? { textAlign: 'center' } : { flex: 1 }}>
                {nombre}
              </Texto>
            </Pulsable>
          );
        })}
      </View>
      <Pulsable
        onPress={alElegirOtra}
        accessibilityLabel={t('metas.invita.otra')}
        estilo={{ alignSelf: 'center', marginTop: espaciado.sm, marginBottom: -espaciado.sm }}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          justifyContent: 'center',
          paddingHorizontal: espaciado.md,
        }}
      >
        <Texto nivel="etiqueta" tono="acento">
          {t('metas.invita.otra')}
        </Texto>
      </Pulsable>
    </Superficie>
  );
}
