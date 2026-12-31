// Cuánto se lleva de lo que se pensaba gastar.
//
// Si se pasa, la barra entera es lo gastado y se parte donde acababa lo previsto: se ve cuánto de
// más es, sin pintarlo de rojo. Lo que dice con palabras va siempre al lado: aquí solo se dibuja.
import { View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsMedidorDeGasto {
  /** 1 es todo lo previsto. Puede ser más. */
  readonly parte: number;
  readonly alta?: boolean;
}

export function MedidorDeGasto({ parte, alta = false }: PropsMedidorDeGasto) {
  const { colores, radios } = useTema();
  const previsto = parte > 1 ? 1 / parte : Math.max(0, parte);
  return (
    <View
      {...CALLADO}
      style={{
        height: alta ? 10 : 6,
        flexDirection: 'row',
        gap: 2,
        borderRadius: radios.completo,
        overflow: 'hidden',
        backgroundColor: parte > 1 ? 'transparent' : colores.separador,
      }}
    >
      <View
        style={{
          width: `${Math.round(previsto * 100)}%`,
          borderTopRightRadius: parte > 1 ? 0 : radios.completo,
          borderBottomRightRadius: parte > 1 ? 0 : radios.completo,
          backgroundColor: colores.relleno,
        }}
      />
      {parte > 1 ? <View style={{ flex: 1, backgroundColor: colores.tintes.dorado.vivo }} /> : null}
    </View>
  );
}
