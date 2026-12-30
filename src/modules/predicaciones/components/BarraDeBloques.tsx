// De qué está hecho un bosquejo, de un vistazo: una raya por bloque, tan larga como lo que
// dura y del color de lo que es.
import { View } from 'react-native';

import type { ClaseDeBloque } from '@shared/services/contenido/predicacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { ASPECTO_DEL_BLOQUE } from './aspectoDelBloque';

export interface TrozoDeBarra {
  readonly id: string;
  readonly clase: ClaseDeBloque;
  readonly dura: number;
}

export interface PropsBarraDeBloques {
  readonly trozos: readonly TrozoDeBarra[];
  /**
   * Lo que se quiere que dure, en lo mismo que `dura`. Lo que falte hasta ahí queda en
   * blanco, y si se pasa, una marca dice dónde estaba. Sin decir si está bien o mal.
   */
  readonly hasta?: number | null;
}

const ALTO = 8;
const HUECO = 2;

/** Es un adorno: lo que dice está escrito al lado. */
export function BarraDeBloques({ trozos, hasta = null }: PropsBarraDeBloques) {
  const { colores, radios } = useTema();
  const suman = trozos.reduce((suma, { dura }) => suma + dura, 0);
  const falta = hasta === null ? 0 : Math.max(0, hasta - suman);
  const sePasa = hasta !== null && hasta > 0 && suman > hasta;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: ALTO }}
    >
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          gap: HUECO,
          borderRadius: radios.completo,
          overflow: 'hidden',
          backgroundColor: suman === 0 ? colores.separador : undefined,
        }}
      >
        {trozos.map(({ id, clase, dura }) =>
          dura === 0 ? null : (
            <View
              key={id}
              style={{
                flexGrow: dura,
                flexBasis: 0,
                backgroundColor: colores.tintes[ASPECTO_DEL_BLOQUE[clase].tinte].vivo,
              }}
            />
          ),
        )}
        {suman === 0 || falta === 0 ? null : (
          <View style={{ flexGrow: falta, flexBasis: 0, backgroundColor: colores.separador }} />
        )}
      </View>
      {sePasa ? (
        <View
          style={{
            position: 'absolute',
            left: `${(hasta / suman) * 100}%`,
            top: -3,
            bottom: -3,
            width: 2,
            borderRadius: radios.completo,
            backgroundColor: colores.textoPrincipal,
          }}
        />
      ) : null}
    </View>
  );
}
