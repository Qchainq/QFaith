// Las puertas a lo que no tiene pestaña, cada una con el color de su módulo.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { EmblemaLleno } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTono } from '@shared/theme/tokens';

export type Acceso =
  'diario' | 'habitos' | 'memorial' | 'biblioteca' | 'planes' | 'sermones' | 'iglesia';

/** Los hábitos no están: ya tienen su sitio en Inicio, con «Ver todos». */
const ACCESOS: readonly {
  readonly acceso: Exclude<Acceso, 'habitos'>;
  readonly icono: NombreIcono;
  readonly tono: NombreTono;
}[] = [
  { acceso: 'diario', icono: 'diario', tono: 'azul' },
  { acceso: 'memorial', icono: 'memorial', tono: 'dorado' },
  { acceso: 'planes', icono: 'planes', tono: 'oliva' },
  { acceso: 'iglesia', icono: 'iglesia', tono: 'arcilla' },
  { acceso: 'sermones', icono: 'sermones', tono: 'azul' },
  { acceso: 'biblioteca', icono: 'biblioteca', tono: 'dorado' },
];

/** Seis en línea caben con la letra normal; con la grande, tres y tres. */
const LETRA_NORMAL = 1.1;
const ANCHO_JUSTO = 360;

export function Accesos({ alAbrir }: { readonly alAbrir: (acceso: Acceso) => void }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { fontScale, width } = useWindowDimensions();
  const porLinea = fontScale <= LETRA_NORMAL && width >= ANCHO_JUSTO ? ACCESOS.length : 3;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: espaciado.md }}>
      {ACCESOS.map(({ acceso, icono, tono }) => (
        <Pulsable
          key={acceso}
          onPress={() => alAbrir(acceso)}
          accessibilityLabel={t(`${acceso}.titulo`)}
          estilo={{ width: `${100 / porLinea}%` }}
          estiloInterior={{ alignItems: 'center', gap: espaciado.xs + 2 }}
        >
          <EmblemaLleno icono={icono} tono={tono} tamano="grande" />
          <Texto
            nivel="etiqueta"
            numberOfLines={1}
            style={porLinea === 3 ? undefined : { fontSize: 11, lineHeight: 15 }}
          >
            {t(`inicio.accesos.${acceso}`)}
          </Texto>
        </Pulsable>
      ))}
    </View>
  );
}
