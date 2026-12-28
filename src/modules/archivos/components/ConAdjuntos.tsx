// Pone las fotos y los archivos en el formulario de aquello de lo que cuelgan.
import type { ReactNode } from 'react';

import { useConIdentificador } from '@modules/borradores/hooks/useConIdentificador';
import type { AMedias } from '@modules/borradores/models/borrador';

import {
  useAdjuntosDelFormulario,
  type AdjuntosDelFormulario,
} from '../hooks/useAdjuntosDelFormulario';
import type { OrigenArchivo } from '../models/archivo';

export interface PropsConAdjuntos<V> {
  readonly origen: OrigenArchivo;
  /** `undefined` si todavía no se ha guardado nunca. */
  readonly registroId: string | undefined;
  /** Con qué se abrió el formulario. */
  readonly clave: string;
  readonly aMedias: AMedias<V>;
  readonly children: (conEllos: {
    readonly aMedias: AMedias<V>;
    readonly adjuntos: AdjuntosDelFormulario;
  }) => ReactNode;
}

export function ConAdjuntos<V extends { readonly id: string }>({
  origen,
  registroId,
  clave,
  aMedias: leido,
  children,
}: PropsConAdjuntos<V>) {
  const { id, aMedias } = useConIdentificador({ registroId, clave, aMedias: leido });
  const adjuntos = useAdjuntosDelFormulario(origen, id);
  return <>{children({ aMedias, adjuntos })}</>;
}
