// Interruptor con su etiqueta. La etiqueta también la lee el lector de
// pantalla: un interruptor sin nombre no dice qué enciende.
import { Switch } from 'react-native';

import type { NombreIcono } from '@shared/components/Icono';
import { Renglon } from '@shared/components/Renglon';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsInterruptor {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Qué hace o qué no hace, debajo del nombre. */
  readonly detalle?: string;
  readonly icono?: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly valor: boolean;
  readonly alCambiar: (valor: boolean) => void;
}

export function Interruptor({ etiqueta, valor, alCambiar, ...resto }: PropsInterruptor) {
  const { interruptor, botonDelInterruptor } = useTema().colores;
  return (
    <Renglon
      titulo={etiqueta}
      {...resto}
      fin={
        <Switch
          accessibilityLabel={etiqueta}
          value={valor}
          onValueChange={alCambiar}
          trackColor={{ false: interruptor.quitado, true: interruptor.puesto }}
          // Android lo pinta del color del sistema si no se le dice nada.
          thumbColor={botonDelInterruptor}
          ios_backgroundColor={interruptor.quitado}
        />
      }
    />
  );
}
