// Las puertas a lo que no tiene pestaña, cada una con el color de su módulo.
//
// Tres por línea y con la letra de siempre. Seis en una línea cabían, pero con la letra
// encogida y sin aire entre ellas.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { EmblemaLleno } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTono } from '@shared/theme/tokens';

export type Acceso =
  | 'personas'
  | 'predicaciones'
  | 'ia'
  | 'diario'
  | 'habitos'
  | 'memorial'
  | 'biblioteca'
  | 'planes'
  | 'sermones'
  | 'iglesia';

/** Los hábitos no están: ya tienen su sitio en Inicio, con «Ver todos». */
const ACCESOS: readonly {
  readonly acceso: Exclude<Acceso, 'habitos'>;
  readonly icono: NombreIcono;
  readonly tono: NombreTono;
}[] = [
  // Primero lo de quien lleva a otros, que es para quien está hecha la aplicación.
  { acceso: 'personas', icono: 'persona', tono: 'arcilla' },
  { acceso: 'predicaciones', icono: 'predicacion', tono: 'azul' },
  { acceso: 'ia', icono: 'ia', tono: 'marino' },
  { acceso: 'diario', icono: 'diario', tono: 'azul' },
  { acceso: 'planes', icono: 'planes', tono: 'oliva' },
  { acceso: 'memorial', icono: 'memorial', tono: 'dorado' },
  { acceso: 'sermones', icono: 'sermones', tono: 'azul' },
  { acceso: 'iglesia', icono: 'iglesia', tono: 'arcilla' },
  { acceso: 'biblioteca', icono: 'biblioteca', tono: 'dorado' },
];

/** Por debajo de esto «Predicaciones» no cabe ni encogiéndose un poco. */
const COLUMNA_MINIMA = 88;
const LO_QUE_ENCOGE = 0.85;

export function columnasDeAccesos(ancho: number, fontScale: number): 2 | 3 {
  return ancho / 3 / Math.max(1, fontScale) < COLUMNA_MINIMA ? 2 : 3;
}

export function Accesos({ alAbrir }: { readonly alAbrir: (acceso: Acceso) => void }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const porLinea = columnasDeAccesos(medidaDe(width, height).anchoDeContenido, fontScale);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: espaciado.ml }}>
      {ACCESOS.map(({ acceso, icono, tono }) => (
        <Pulsable
          key={acceso}
          onPress={() => alAbrir(acceso)}
          accessibilityLabel={t(`${acceso}.titulo`)}
          estilo={{ width: `${100 / porLinea}%` }}
          estiloInterior={{ alignItems: 'center', gap: espaciado.sm }}
        >
          <EmblemaLleno icono={icono} tono={tono} tamano="grande" />
          <Texto
            nivel="etiqueta"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={LO_QUE_ENCOGE}
          >
            {t(`inicio.accesos.${acceso}`)}
          </Texto>
        </Pulsable>
      ))}
    </View>
  );
}
