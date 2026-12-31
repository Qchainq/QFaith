// Lo que se ha marcado estando delante. Se queda a la vista hasta que se vuelve a entrar: así un
// toque sin querer se deshace donde se dio.
import { useCallback, useState } from 'react';

import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';

const NINGUNA: ReadonlySet<string> = new Set();

export function useMarcadasAqui(): {
  readonly marcadas: ReadonlySet<string>;
  readonly anotar: (clave: string) => void;
} {
  const [marcadas, setMarcadas] = useState(NINGUNA);
  useAlVolverAVerse(useCallback(() => setMarcadas(NINGUNA), []));
  const anotar = useCallback(
    (clave: string) => setMarcadas((antes) => new Set([...antes, clave])),
    [],
  );
  return { marcadas, anotar };
}
