// Con qué nombre se entra en una lectura que no es de una iglesia. Mientras no se escriba otro, vale
// el del perfil.
import { useState } from 'react';

import { usePerfil } from '@modules/perfil/hooks/usePerfil';

export function useMiNombre(): readonly [nombre: string, escribir: (nombre: string) => void] {
  const [escrito, setEscrito] = useState<string | null>(null);
  const perfil = usePerfil().data;
  return [escrito ?? perfil?.nombre ?? '', setEscrito];
}
