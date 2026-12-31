// Algo que se elige tocándolo, y que al elegirlo se abre para decir cómo se quiere.
import type { ReactNode } from 'react';

import { Casilla } from '@shared/components/Casilla';
import { Tramo } from '@shared/components/Desplazable';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsFilaParaElegir {
  readonly titulo: string;
  readonly detalle?: string | undefined;
  readonly elegida: boolean;
  readonly alCambiar: () => void;
  /** Lo que se puede decir de ella, una vez elegida. */
  readonly children?: ReactNode;
}

export function FilaParaElegir({
  titulo,
  detalle,
  elegida,
  alCambiar,
  children,
}: PropsFilaParaElegir) {
  const { espaciado } = useTema();
  return (
    <Tramo>
      <Casilla
        etiqueta={titulo}
        {...(detalle === undefined ? {} : { detalle })}
        marcada={elegida}
        alCambiar={alCambiar}
      />
      {elegida && children !== undefined ? (
        <Tramo style={{ gap: espaciado.md, paddingBottom: espaciado.md }}>{children}</Tramo>
      ) : null}
    </Tramo>
  );
}
