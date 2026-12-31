// Elegir qué es: con su dibujo, que se encuentra antes que leyendo.
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import type { NombreIcono } from '@shared/components/Icono';
import { Rotulo } from '@shared/components/Rotulo';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsFichasDe<T extends string> {
  /** Ya traducido. */
  readonly titulo: string;
  readonly opciones: readonly T[];
  readonly etiquetaDe: (una: T) => string;
  readonly iconoDe: (una: T) => NombreIcono;
  readonly valor: T | null;
  readonly alElegir: (una: T) => void;
}

export function FichasDe<T extends string>({
  titulo,
  opciones,
  etiquetaDe,
  iconoDe,
  valor,
  alElegir,
}: PropsFichasDe<T>) {
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo} />
      <Fichas>
        {opciones.map((una) => (
          <Ficha
            key={una}
            icono={iconoDe(una)}
            etiqueta={etiquetaDe(una)}
            nombre={`${titulo}: ${etiquetaDe(una)}`}
            elegida={una === valor}
            alPulsar={() => alElegir(una)}
          />
        ))}
      </Fichas>
    </View>
  );
}
