// El identificador de lo que se está escribiendo, sin esperar a que se guarde.
//
// De una entrada sin guardar ya puede colgar una foto. El identificador tiene que ser
// el mismo al retomar el borrador, o la foto se quedaría sin dueño.
import { useMemo, useState } from 'react';

import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { AMedias } from '../models/borrador';

export function useConIdentificador<V extends { readonly id: string }>(parametros: {
  /** `undefined` si todavía no existe. */
  readonly registroId: string | undefined;
  /** Con qué se abrió el formulario. */
  readonly clave: string;
  readonly aMedias: AMedias<V>;
}): { readonly id: string; readonly aMedias: AMedias<V> } {
  const { registroId, clave, aMedias } = parametros;
  const [id] = useState(() => {
    if (registroId !== undefined) return registroId;
    const deAntes = aMedias.contenido?.valores.id ?? '';
    // El de algo que se borró mientras tanto no vale: guardarlo otra vez lo sacaría de
    // la papelera, con lo que tuviera entonces.
    return deAntes === '' || deAntes === clave ? generarUuid() : deAntes;
  });

  return useMemo(() => {
    const { contenido } = aMedias;
    if (contenido === null) return { id, aMedias };
    return {
      id,
      aMedias: {
        ...aMedias,
        contenido: {
          partida: { ...contenido.partida, id },
          valores: { ...contenido.valores, id },
        },
      },
    };
  }, [id, aMedias]);
}
