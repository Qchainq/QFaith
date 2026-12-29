// Elegir una entre pocas, con todas a la vista.
//
// Antes esto era un botón que iba rotando: para llegar a la octava había que
// pulsar ocho veces, y sin saber cuáles eran las otras siete.
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface Opcion<T> {
  readonly valor: T;
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Cómo se lee en voz alta, si va abreviada: «5 min». */
  readonly nombre?: string;
}

export interface PropsOpciones<T> {
  /**
   * De qué se elige. Se ve encima y va delante del nombre de cada una: con el
   * lector de pantalla, «General» a secas no dice de qué.
   */
  readonly titulo?: string;
  readonly opcional?: boolean;
  /** Qué significa elegir, debajo del título. */
  readonly nota?: string;
  readonly opciones: readonly Opcion<T>[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  /** Una sola línea que se desliza, para filtros encima de una lista. */
  readonly enLinea?: boolean;
  readonly deshabilitado?: boolean;
}

export function Opciones<T extends string | number | null>({
  titulo,
  opcional = false,
  nota,
  opciones,
  valor,
  alElegir,
  enLinea = false,
  deshabilitado = false,
}: PropsOpciones<T>) {
  const tema = useTema();

  return (
    <View style={{ gap: tema.espaciado.sm }}>
      {titulo === undefined ? null : <Rotulo texto={titulo} opcional={opcional} />}
      {nota === undefined ? null : (
        <Texto nivel="nota" tono="secundario">
          {nota}
        </Texto>
      )}
      <Fichas enLinea={enLinea}>
        {opciones.map((opcion) => (
          <Ficha
            key={String(opcion.valor)}
            etiqueta={opcion.etiqueta}
            nombre={titulo === undefined ? opcion.etiqueta : `${titulo}: ${opcion.etiqueta}`}
            elegida={opcion.valor === valor}
            deshabilitada={deshabilitado}
            alPulsar={() => alElegir(opcion.valor)}
          />
        ))}
      </Fichas>
    </View>
  );
}
