// Todo lo que hay en las finanzas, a un toque.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Atajo, ATAJO_ESTRECHO } from '@shared/components/Atajo';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { cabenEnColumna, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Vista } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

type SinDatos =
  | 'movimientos'
  | 'cuentas'
  | 'presupuesto'
  | 'pagos'
  | 'deudas'
  | 'ahorros'
  | 'generosidad'
  | 'informes'
  | 'mayordomia'
  | 'ajustes';

const PARTES: readonly {
  readonly cual: SinDatos;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}[] = [
  { cual: 'movimientos', icono: 'indice', tinte: 'oliva' },
  { cual: 'cuentas', icono: 'banco', tinte: 'marino' },
  { cual: 'presupuesto', icono: 'presupuesto', tinte: 'dorado' },
  { cual: 'pagos', icono: 'calendario', tinte: 'azul' },
  { cual: 'deudas', icono: 'tarjeta', tinte: 'marino' },
  { cual: 'ahorros', icono: 'brote', tinte: 'oliva' },
  { cual: 'generosidad', icono: 'servicio', tinte: 'arcilla' },
  { cual: 'informes', icono: 'tendencia', tinte: 'azul' },
  { cual: 'mayordomia', icono: 'biblioteca', tinte: 'dorado' },
  { cual: 'ajustes', icono: 'configuracion', tinte: 'neutro' },
];

export function TodasLasPartes() {
  const { t } = useTranslation();
  const { espaciado, tipografia } = useTema();
  const { ir } = useEnFinanzas();
  const { width, height, fontScale } = useWindowDimensions();
  const hueco = espaciado.sm + 2;
  // Se le quita un punto y crece: con un redondeo a la contra, la segunda bajaría de renglón.
  const deDosEnDos = (medidaDe(width, height).anchoDeContenido - hueco) / 2;
  const partes = PARTES.map((una) => ({
    ...una,
    texto: t(`finanzas.resumen.partes.${una.cual}`),
  }));
  // De dos en dos si se lee entero el nombre más largo; si no, uno por renglón.
  const enDos = cabenEnColumna(
    partes.map(({ texto }) => texto),
    deDosEnDos - ATAJO_ESTRECHO.sinRotulo,
    tipografia.escala.etiqueta.tamano * fontScale * ATAJO_ESTRECHO.escalaMinima,
  );
  return (
    <Seccion titulo={t('finanzas.resumen.todo')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: hueco }}>
        {partes.map(({ cual, icono, tinte, texto }) => (
          <View key={cual} style={{ flexGrow: 1, flexBasis: enDos ? deDosEnDos - 1 : '100%' }}>
            <Atajo
              icono={icono}
              tinte={tinte}
              texto={texto}
              estrecho={enDos}
              alPulsar={() => ir({ nombre: cual } satisfies Vista)}
            />
          </View>
        ))}
      </View>
    </Seccion>
  );
}
