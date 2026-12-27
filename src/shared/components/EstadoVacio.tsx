// Lo que se ve cuando no hay nada, o cuando no se ha podido traer.
//
// Invita, no reprocha: el texto lo pone quien llama y la ilustración hace que
// una pantalla sin contenido no parezca una pantalla rota.
import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { NombreIcono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsEstadoVacio {
  readonly icono: NombreIcono;
  readonly tinte?: NombreTinte;
  /** Ya traducido por quien llama. */
  readonly mensaje: string;
  readonly children?: ReactNode;
}

export function EstadoVacio({ icono, tinte, mensaje, children }: PropsEstadoVacio) {
  const tema = useTema();
  return (
    <View
      style={{
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: tema.espaciado.lg,
        paddingVertical: tema.espaciado.xl,
      }}
    >
      <Ilustracion icono={icono} {...(tinte === undefined ? {} : { tinte })} />
      <Texto nivel="texto" tono="secundario" style={{ textAlign: 'center', maxWidth: 300 }}>
        {mensaje}
      </Texto>
      {children}
    </View>
  );
}
