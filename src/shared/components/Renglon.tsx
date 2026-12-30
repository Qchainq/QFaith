// Cómo se coloca una línea de una lista: emblema, texto y lo que vaya al final.
// Una sola disposición para `Fila` e `Interruptor`, que conviven en la misma
// tarjeta: un punto de diferencia entre las dos se nota.
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Emblema, MEDIDAS } from '@shared/components/Emblema';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto, type NivelTexto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, tipografia, type NombreTinte } from '@shared/theme/tokens';

/**
 * Lo que tiene que medir la pantalla, con la letra de siempre, para que quepa todo en una línea.
 * Con menos, por estrecha o por la letra, partiría el título por la mitad de una palabra.
 */
const ANCHO_CON_VALOR = 300;
const ANCHO_CON_EMBLEMA = 220;
const ICONO = 20;

export interface PropsRenglon {
  readonly titulo: string;
  readonly detalle?: string;
  readonly icono?: NombreIcono;
  readonly tinte?: NombreTinte;
  /** El icono solo, sin su mancha: no es un módulo, es una señal. */
  readonly iconoSuelto?: boolean;
  readonly tono?: 'principal' | 'error';
  /** Lo que tiene, o lo que vale, al final de la línea. */
  readonly valor?: string;
  /** Más baja: solo lleva un renglón, y hay poco sitio. Se sigue acertando con el dedo. */
  readonly ajustada?: boolean;
  readonly fin?: ReactNode;
}

export function Renglon({
  titulo,
  detalle,
  icono,
  tinte = 'acento',
  iconoSuelto = false,
  tono = 'principal',
  valor,
  ajustada = false,
  fin,
}: PropsRenglon) {
  const { colores, espaciado } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const sitio = width / fontScale;
  const hueco = espaciado.sm + espaciado.xs;
  const conIcono = icono !== undefined && sitio >= ANCHO_CON_EMBLEMA;
  const mide = (texto: string, nivel: NivelTexto): number =>
    anchoEscrito(texto) * tipografia.escala[nivel].tamano * fontScale;
  // Lo que queda dentro de su tarjeta, quitado el icono y lo que vaya al final.
  const libre =
    medidaDe(width, height).anchoDeContenido -
    espaciado.md * 2 -
    (conIcono ? (iconoSuelto ? ICONO : MEDIDAS.normal.lado) + hueco : 0) -
    (fin === undefined ? 0 : ICONO + hueco);
  const delTitulo = mide(titulo, 'boton');
  // Al título que cabe solo no se le parte por tener su valor al lado: baja el valor. Al que
  // no cabe de ninguna manera no le arregla nada, y a la derecha se encuentra antes.
  const valorAlLado =
    sitio >= ANCHO_CON_VALOR &&
    valor !== undefined &&
    (delTitulo > libre || delTitulo + hueco + mide(valor, 'nota') <= libre);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: hueco,
        minHeight: AREA_TACTIL_MINIMA + espaciado[ajustada ? 'xs' : 'sm'],
        paddingVertical: espaciado.sm,
      }}
    >
      {!conIcono ? null : iconoSuelto ? (
        <Icono
          nombre={icono}
          color={tinte === 'dorado' ? colores.doradoContorno : colores.tintes[tinte].color}
          tamano={ICONO}
        />
      ) : (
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
