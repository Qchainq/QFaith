// Cómo se coloca una línea de una lista: emblema, texto y lo que vaya al final.
// Una sola disposición para `Fila` e `Interruptor`, que conviven en la misma
// tarjeta: un punto de diferencia entre las dos se nota.
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

export interface PropsRenglon {
  readonly titulo: string;
  readonly detalle?: string;
  readonly icono?: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly tono?: 'principal' | 'error';
  readonly fin?: ReactNode;
}

export function Renglon({
  titulo,
  detalle,
  icono,
  tinte = 'acento',
  tono = 'principal',
  fin,
}: PropsRenglon) {
  const { espaciado } = useTema();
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
      {icono === undefined ? null : <Emblema icono={icono} tinte={tinte} />}
      <View style={{ flex: 1 }}>
        <Texto nivel="boton" tono={tono}>
          {titulo}
        </Texto>
        {detalle === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
      </View>
      {fin}
    </View>
  );
}
