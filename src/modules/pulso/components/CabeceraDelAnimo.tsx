// Lo que se respondió, en grande y de su color.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { useHuecos } from '@shared/components/huecos';
import { Texto } from '@shared/components/Texto';
import { SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';

import type { EstadoPulso } from '../models/pulso';
import { DibujoDelAnimo } from './DibujoDelAnimo';

const CIRCULO = 156;

export interface PropsCabeceraDelAnimo {
  readonly estado: EstadoPulso;
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly fecha?: string;
  /** Debajo, de lado a lado: por qué parte se va. */
  readonly bajo?: ReactNode;
}

export function CabeceraDelAnimo(props: PropsCabeceraDelAnimo) {
  return (
    <SobreLaCabecera>
      <Dentro {...props} />
    </SobreLaCabecera>
  );
}

function Dentro({ estado, titulo, fecha, bajo }: PropsCabeceraDelAnimo) {
  const { colores, escena, espaciado, radios, tono } = useTema();
  const { lateral } = useHuecos();
  const { top } = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colores.tonos[tono].cabecera,
        paddingTop: top + AIRE_ARRIBA,
        paddingBottom: espaciado.ml,
        paddingHorizontal: lateral,
        alignItems: 'center',
        gap: espaciado.ml,
      }}
    >
      <View
        style={{
          width: CIRCULO,
          height: CIRCULO,
          borderRadius: radios.completo,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: tono === 'dorado' ? 'rgba(255, 255, 255, 0.42)' : escena.cristalClaro,
        }}
      >
        <DibujoDelAnimo estado={estado} color={escena.sobre} luz={escena.sol} lado={128} />
      </View>
      <View style={{ gap: 2 }}>
        <Texto
          nivel="tituloPrincipal"
          serif
          accessibilityRole="header"
          style={{ textAlign: 'center' }}
        >
          {titulo}
        </Texto>
        {fecha === undefined ? null : (
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
            {fecha}
          </Texto>
        )}
      </View>
      {bajo === undefined ? null : <View style={{ alignSelf: 'stretch' }}>{bajo}</View>}
    </View>
  );
}
