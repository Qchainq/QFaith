// Cuánto lleva algo, de unas cuantas medidas que se entienden de un vistazo. Si lo guardado no es
// ninguna de ellas, también sale: elegir otra cosa no puede ser la única manera de seguir.
import { Opciones, type PropsOpciones } from '@shared/components/Opciones';

import { useDuracionLegible } from './aspecto';

export interface PropsCampoDeMinutos extends Omit<
  PropsOpciones<number | null>,
  'opciones' | 'alElegir'
> {
  readonly medidas: readonly number[];
  /** Cómo se llama no decirlo. Sin esto, hay que elegir una. */
  readonly sinDecir?: string;
  readonly alElegir: (minutos: number | null) => void;
}

export function CampoDeMinutos({ medidas, sinDecir, valor, ...resto }: PropsCampoDeMinutos) {
  const legible = useDuracionLegible();
  const todas = valor === null || medidas.includes(valor) ? medidas : [...medidas, valor];
  return (
    <Opciones<number | null>
      {...resto}
      valor={valor}
      opciones={[
        ...(sinDecir === undefined ? [] : [{ valor: null, etiqueta: sinDecir }]),
        ...[...todas]
          .sort((a, b) => a - b)
          .map((minutos) => ({ valor: minutos, etiqueta: legible(minutos) })),
      ]}
    />
  );
}
