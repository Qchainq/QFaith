// Lo que se propone hacer ahora, con el amanecer de la aplicación detrás. Como
// `TarjetaDestacada`, una sola por pantalla: o una o la otra.
import { useWindowDimensions, View } from 'react-native';

import {
  ALTO_DE_AMANECER,
  Amanecer,
  ANCHO_DE_AMANECER,
  HASTA_EL_SOL,
} from '@shared/components/dibujos/Amanecer';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { letraMaximaDe, Texto } from '@shared/components/Texto';
import { letraQueCabe } from '@shared/theme/anchoDeLetra';
import { esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { tipografia } from '@shared/theme/tokens';

export interface PropsTarjetaConPaisaje {
  /** Qué se hace al tocarla: «Seguir leyendo». Ya traducidos por quien llama. */
  readonly accion: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly alPulsar: () => void;
  /** Lo que mide, si no es todo el ancho de la pantalla: tumbado, con otra cosa al lado. */
  readonly anchoDeTarjeta?: number;
}

const NIVEL = 'tituloSecundario';
const FLECHA = 18;
/** `minima`: a todo lo ancho y con la letra del teléfono grande, sigue siendo la más grande. */
const LETRA = { mayor: 28, menor: 18, minima: 15 };
/** Al partirse, un número no se queda solo: ni el del capítulo debajo, ni el del libro arriba. */
const conSuNumero = (titulo: string): string =>
  titulo.replace(/^(\d+) /, '$1\u00a0').replace(/ (\d+)$/, '\u00a0$1');

export function TarjetaConPaisaje({
  accion,
  titulo,
  detalle,
  alPulsar,
  anchoDeTarjeta,
}: PropsTarjetaConPaisaje) {
  const { colores, escena, esOscuro, espaciado, radios } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const ancho = anchoDeTarjeta ?? medidaDe(width, height).anchoDeContenido;
  const escala = Math.min(1, ancho / ANCHO_DE_AMANECER);
  // Un libro de nombre largo se queda en su renglón: se encoge antes que tapar el sol, o que
  // dejar su número solo debajo.
  const crece = Math.min(letraMaximaDe(NIVEL), Math.max(1, fontScale));
  const letraEn = (sitio: number): number => letraQueCabe(titulo, sitio, 'titular') / crece;
  const junto = ancho - (ANCHO_DE_AMANECER - HASTA_EL_SOL) * escala - espaciado.ml;
  // Con la letra grande, o si ni así cabe, se escribe a todo lo ancho y el sol se quita.
  const cubierto = esLetraGrande(fontScale) || letraEn(junto) < LETRA.menor;
  const libre = cubierto ? ancho - espaciado.ml * 2 : junto;
  // El que ni así quepa, como «Cantar de los Cantares» en el más estrecho, va en dos.
  const enUno = letraEn(libre) >= LETRA.minima;
  // «Seguir leyendo» tampoco se parte, que su flecha se quedaría sola en medio.
  const letraDeLaAccion = Math.min(
    tipografia.escala.texto.tamano,
    Math.max(LETRA.minima - 2, letraQueCabe(accion, libre - FLECHA - 2) / Math.max(1, fontScale)),
  );
  const letra = enUno ? Math.min(LETRA.mayor, letraEn(libre)) : LETRA.menor;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={`${accion}: ${titulo}`}
      accessibilityHint={detalle}
      estiloInterior={{
        minHeight: ALTO_DE_AMANECER,
        justifyContent: 'center',
        paddingVertical: espaciado.lg - 1,
        // Las lomas se quedan debajo de lo escrito, y no detrás.
        ...(cubierto ? { paddingBottom: espaciado.xxl } : {}),
        paddingHorizontal: espaciado.ml,
        borderRadius: radios.lg,
        overflow: 'hidden',
        backgroundColor: escena.tarjeta[esOscuro ? 'noche' : 'dia'].colores[0],
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <Amanecer deNoche={esOscuro} cubierto={cubierto} escala={escala} />
      <View style={{ width: libre }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Texto style={{ flexShrink: 1, color: escena.sobre, fontSize: letraDeLaAccion }}>
            {accion}
          </Texto>
          <Icono nombre="seguir" color={escena.sobre} tamano={FLECHA} />
        </View>
        <Texto
          nivel={NIVEL}
          serif
          {...(enUno
            ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.8 }
            : {})}
          style={{ color: escena.sobre, fontSize: letra, lineHeight: letra * 1.25 }}
        >
          {enUno ? titulo : conSuNumero(titulo)}
        </Texto>
        <Texto nivel="nota" style={{ marginTop: 3, color: escena.sobre }}>
          {detalle}
        </Texto>
      </View>
    </Pulsable>
  );
}
