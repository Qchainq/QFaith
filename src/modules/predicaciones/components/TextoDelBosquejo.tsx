// El bosquejo para leerlo, con la letra de la Biblia.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { enTrozos } from '../use-cases/bosquejo';

export interface PropsTextoDelBosquejo {
  readonly bosquejo: string;
  /** Cuánto se agranda la letra. */
  readonly letra?: number;
}

export function TextoDelBosquejo({ bosquejo, letra = 1 }: PropsTextoDelBosquejo) {
  const { espaciado, tipografia } = useTema();
  const { tamano, alturaLinea } = tipografia.escala.lectura;
  return (
    <View style={{ gap: espaciado.md }}>
      {enTrozos(bosquejo).map((trozo, posicion) => (
        <Texto
          key={posicion}
          nivel="lectura"
          serif
          selectable
          style={{ fontSize: tamano * letra, lineHeight: alturaLinea * letra }}
        >
          {trozo}
        </Texto>
      ))}
    </View>
  );
}
