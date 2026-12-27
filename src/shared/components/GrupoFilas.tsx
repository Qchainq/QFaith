// Varias líneas en una sola tarjeta, con una raya fina entre ellas. Lo que va
// junto se ve junto, que es lo que una pila de botones no puede decir.
import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Superficie } from '@shared/components/Superficie';
import { useTema } from '@shared/theme/ProveedorTema';

export function GrupoFilas({ children }: { readonly children: ReactNode }) {
  const tema = useTema();
  // `toArray` quita los `null`: una fila que no toca no deja su raya puesta.
  const filas = Children.toArray(children);

  return (
    <Superficie relleno="md">
      {/* Cada línea ya trae su aire: el de la tarjeta se sumaría arriba y abajo. */}
      <View style={{ marginVertical: -tema.espaciado.sm }}>
        {filas.map((fila, posicion) => (
          <Fragment key={posicion}>
            {posicion === 0 ? null : (
              <View
                style={{
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: tema.colores.separador,
                }}
              />
            )}
            {fila}
          </Fragment>
        ))}
      </View>
    </Superficie>
  );
}
