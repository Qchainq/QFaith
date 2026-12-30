// Un ajuste con pocas respuestas, todas a la vista: su nombre, las opciones y qué significa.
import { View } from 'react-native';

import { Rotulo } from '@shared/components/Rotulo';
import { Segmentos } from '@shared/components/Segmentos';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsEleccionDeAjuste {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly nota?: string;
  readonly ofrecidos: readonly number[];
  readonly valor: number;
  readonly etiquetaDe: (valor: number) => string;
  /** Cómo se lee en voz alta, si la etiqueta va abreviada. */
  readonly nombreDe?: (valor: number) => string;
  readonly alElegir: (valor: number) => void;
}

export function EleccionDeAjuste({
  titulo,
  nota,
  ofrecidos,
  valor,
  etiquetaDe,
  nombreDe = etiquetaDe,
  alElegir,
}: PropsEleccionDeAjuste) {
  const { espaciado } = useTema();
  // Uno puesto desde otra versión puede no estar entre los que se ofrecen, y
  // esconderlo parecería que no hay ninguno.
  const todos = ofrecidos.includes(valor) ? ofrecidos : [...ofrecidos, valor];
  return (
    <View style={{ gap: espaciado.sm + 2 }}>
      <Rotulo texto={titulo} />
      <Segmentos
        esAjuste
        nombre={titulo}
        opciones={todos.map((cual) => ({
          valor: String(cual),
          etiqueta: etiquetaDe(cual),
          nombre: nombreDe(cual),
        }))}
        valor={String(valor)}
        alElegir={(cual) => alElegir(Number(cual))}
      />
      {nota === undefined ? null : (
        <Texto nivel="nota" tono="secundario">
          {nota}
        </Texto>
      )}
    </View>
  );
}
