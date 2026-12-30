// Lo que se propone hacer ahora: una sola por pantalla, y de otro color que lo demás.
// Lleva el arco del sol y la loma de las cabeceras, y una flecha dorada.
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { CALLADO, Ola } from '@shared/components/dibujos/adornos';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';

export interface PropsTarjetaDestacada {
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly detalle: string;
  readonly alPulsar: () => void;
}

const FLECHA = 46;

export function TarjetaDestacada(props: PropsTarjetaDestacada) {
  return (
    <ProveedorTono tono="marino">
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

function Dentro({ titulo, detalle, alPulsar }: PropsTarjetaDestacada) {
  const { colores, espaciado, radios } = useTema();
  const { cabecera, linea, punto } = colores.tonos.marino;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={titulo}
      accessibilityHint={detalle}
      estiloInterior={{
        minHeight: 84,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        paddingVertical: espaciado.md,
        paddingLeft: espaciado.ml,
        paddingRight: espaciado.md + 2,
        borderRadius: radios.lg,
        overflow: 'hidden',
        backgroundColor: cabecera,
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <View {...CALLADO} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 132 }}>
        <Svg width={132} height={120}>
          <Circle cx={74} cy={86} r={73} stroke={linea} strokeWidth={1} fill="none" />
          {/* En lo alto del arco y no en su lado: ahí el texto largo le pasaba por encima. */}
          <Circle cx={60} cy={14.4} r={6} fill={punto} />
        </Svg>
      </View>
      <Ola />
      <View style={{ flex: 1, gap: 1 }}>
        <Texto nivel="subtitulo" serif style={{ fontSize: 20, lineHeight: 26 }}>
          {titulo}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {detalle}
        </Texto>
      </View>
      <View
        style={{
          width: FLECHA,
          height: FLECHA,
          borderRadius: radios.completo,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Relleno color="dorado" />
        <Icono nombre="seguir" color={colores.botones.dorado.texto} tamano={22} />
      </View>
    </Pulsable>
  );
}
