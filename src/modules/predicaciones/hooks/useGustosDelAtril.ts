// Cómo quiere cada uno el atril: el fondo, y si salen las partes sin escribir.
//
// De entrada el fondo es oscuro: no deslumbra a quien mira ni llama la atención de los demás.
// Donde da el sol, oscuro no se lee. Y salen todas las partes: quien prepara una solo con su
// nombre y su tiempo cuenta con encontrarla al hablar.
//
// Se recuerda en este teléfono: depende de dónde se deja y no de quién lo usa.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import { useRepositorioBorradores } from '@modules/borradores/hooks/useBorradores';

import { CLAVE_DEL_ATRIL } from '../models/clave';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';

const LUGAR = { tipo: TIPO_PREDICACION, clave: CLAVE_DEL_ATRIL } as const;
const esquema = z.object({ claro: z.boolean(), conVacias: z.boolean().default(true) });
type Gustos = z.infer<typeof esquema>;
const DE_ENTRADA: Gustos = { claro: false, conVacias: true };

export interface GustosDelAtril extends Readonly<Gustos> {
  readonly elegir: (cambio: Partial<Gustos>) => void;
}

export function useGustosDelAtril(): GustosDelAtril {
  const borradores = useRepositorioBorradores();
  const [gustos, setGustos] = useState(DE_ENTRADA);
  const ultimos = useRef(DE_ENTRADA);
  /** Se ha elegido algo antes de saber lo que había. */
  const elegido = useRef(false);

  useEffect(() => {
    let sigue = true;
    void borradores
      .leer(LUGAR, esquema)
      .then(({ contenido }) => {
        if (!sigue || contenido === null || elegido.current) return;
        ultimos.current = contenido.valores;
        setGustos(contenido.valores);
      })
      // Sin poder leerlo, como si no se hubiera elegido nada.
      .catch(() => undefined);
    return () => {
      sigue = false;
    };
  }, [borradores]);

  const elegir = useCallback(
    (cambio: Partial<Gustos>): void => {
      elegido.current = true;
      const valores = { ...ultimos.current, ...cambio };
      ultimos.current = valores;
      setGustos(valores);
      void borradores.guardar(LUGAR, { partida: valores, valores }).catch(() => undefined);
    },
    [borradores],
  );
  return useMemo(() => ({ ...gustos, elegir }), [elegir, gustos]);
}
