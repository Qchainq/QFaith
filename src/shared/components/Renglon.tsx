// Cómo se coloca una línea de una lista: emblema, texto y lo que vaya al final.
// Una sola disposición para `Fila` e `Interruptor`, que conviven en la misma
// tarjeta: un punto de diferencia entre las dos se nota.
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

/**
 * Lo que tiene que medir la pantalla, con la letra de siempre, para que quepa todo en una línea.
 * Con menos, por estrecha o por la letra, partiría el título por la mitad de una palabra.
 */
const ANCHO_CON_VALOR = 300;
const ANCHO_CON_EMBLEMA = 220;

export interface PropsRenglon {
  readonly titulo: string;
  readonly detalle?: string;
  readonly icono?: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly tono?: 'principal' | 'error';
  /** Lo que tiene, o lo que vale, al final de la línea. */
  readonly valor?: string;
  readonly fin?: ReactNode;
}

export function Renglon({
  titulo,
  detalle,
  icono,
  tinte = 'acento',
  tono = 'principal',
  valor,
  fin,
}: PropsRenglon) {
  const { espaciado } = useTema();
  const { width, fontScale } = useWindowDimensions();
  const sitio = width / fontScale;
  const valorAlLado = sitio >= ANCHO_CON_VALOR;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        minHeight: AREA_TACTIL_MINIMA + espaciado.sm,
        paddingVertical: espaciado.sm,
      }}
    >
      {icono === undefined || sitio < ANCHO_CON_EMBLEMA ? null : (
        <Emblema icono={icono} tinte={tinte} />
      )}
      <View style={{ flex: 1 }}>
        <Texto nivel="boton" tono={tono}>
          {titulo}
        </Texto>
        {detalle === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
        {valor === undefined || valorAlLado ? null : (
          <Texto nivel="nota" tono="secundario">
            {valor}
          </Texto>
        )}
      </View>
      {valor === undefined || !valorAlLado ? null : (
        // Encoge antes que el título: es lo que se puede leer dentro. Y nunca le quita más de
        // la mitad: un correo largo lo dejaría en una letra por renglón.
        <Texto
          nivel="nota"
          tono="secundario"
          style={{ flexShrink: 1, maxWidth: '50%', textAlign: 'right' }}
        >
          {valor}
        </Texto>
      )}
      {fin}
    </View>
  );
}
