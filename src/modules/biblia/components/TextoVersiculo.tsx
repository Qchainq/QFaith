// Un versículo con lo que se le ha marcado encima. Igual al leer que al repasar.
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { subrayadosDe, type Subrayado, type Versiculo } from '../models/biblia';

export interface PropsTextoVersiculo {
  readonly versiculo: Pick<Versiculo, 'numero' | 'texto'>;
  /** Los del capítulo: aquí se escogen los que lo tocan. */
  readonly subrayados: readonly Subrayado[];
  readonly alPulsar?: (() => void) | undefined;
}

export function TextoVersiculo({ versiculo, subrayados, alPulsar }: PropsTextoVersiculo) {
  const tema = useTema();
  const encima = subrayadosDe(subrayados, versiculo.numero);
  // El último que marcó queda arriba, como con dos rotuladores sobre papel.
  const estilo = encima[encima.length - 1]?.estilo;

  return (
    <Texto
      nivel="lectura"
      espiritual
      onPress={alPulsar}
      style={{
        ...(estilo === undefined || estilo === 'subrayado'
          ? {}
          : {
              backgroundColor: tema.colores.subrayados[estilo],
              // El color sobresale un poco de la letra, como un rotulador, sin
              // mover el texto respecto a los versículos de al lado.
              borderRadius: tema.radios.sm,
              overflow: 'hidden' as const,
              paddingHorizontal: tema.espaciado.xs,
              marginHorizontal: -tema.espaciado.xs,
            }),
        ...(estilo === 'subrayado' ? { textDecorationLine: 'underline' as const } : {}),
      }}
    >
      <Texto nivel="pie" tono="acento">{`${versiculo.numero}  `}</Texto>
      {versiculo.texto}
    </Texto>
  );
}
