// El cronómetro que se tiene en marcha, que sigue aunque se cierre la aplicación.
//
// Cada vez que se toca se recuerda en este teléfono, cifrado y sin subirlo: dice qué
// predicación es y por qué bloque se va. Mientras corre no hace falta guardar nada, que lo
// que se lleva sale de la hora que es.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useRepositorioBorradores } from '@modules/borradores/hooks/useBorradores';
import type { Ensayo } from '@shared/services/contenido/predicacion';

import { CLAVE_DEL_CRONOMETRO } from '../models/clave';
import {
  comoEnsayo,
  empezar,
  esquemaCronometro,
  irABloque,
  pausar,
  seguir,
  sigueEnMarcha,
  type Cronometro,
} from '../models/cronometro';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';

const LUGAR = { tipo: TIPO_PREDICACION, clave: CLAVE_DEL_CRONOMETRO } as const;

export interface ConCronometro {
  /** Todavía se está mirando si había uno en marcha. */
  readonly mirando: boolean;
  /** El que hay, sea de la predicación que sea, o `null`. */
  readonly cronometro: Cronometro | null;
  /** La hora con la que se calcula lo que se lleva. Cambia cada segundo mientras corre. */
  readonly ahora: number;
  readonly empezar: (que: Pick<Cronometro, 'predicacionId' | 'para' | 'bloqueId'>) => void;
  readonly pausar: () => void;
  readonly seguir: () => void;
  readonly irA: (bloqueId: string) => void;
  /** Lo para y lo olvida. Devuelve lo que duró, para guardarlo con `useApuntarEnsayo`. */
  readonly terminar: () => Ensayo | null;
}

export function useCronometro(): ConCronometro {
  const borradores = useRepositorioBorradores();
  const [cronometro, setCronometro] = useState<Cronometro | null>(null);
  const [mirando, setMirando] = useState(true);
  const [ahora, setAhora] = useState(() => Date.now());
  const ultimo = useRef<Cronometro | null>(null);

  const poner = useCallback(
    (otro: Cronometro | null): void => {
      ultimo.current = otro;
      setCronometro(otro);
      setAhora(Date.now());
      // Si no se puede recordar, vale mientras no se cierre la aplicación.
      const recordar =
        otro === null
          ? borradores.quitar(LUGAR)
          : borradores.guardar(LUGAR, { partida: otro, valores: otro });
      void recordar.catch(() => undefined);
    },
    [borradores],
  );

  useEffect(() => {
    let sigue = true;
    void borradores
      .leer(LUGAR, esquemaCronometro)
      .then(({ contenido }) => contenido?.valores ?? null)
      .catch(() => null)
      .then((deAntes) => {
        if (!sigue) return;
        setMirando(false);
        if (deAntes === null || ultimo.current !== null) return;
        if (sigueEnMarcha(deAntes, Date.now())) {
          ultimo.current = deAntes;
          setCronometro(deAntes);
          setAhora(Date.now());
        } else {
          void borradores.quitar(LUGAR).catch(() => undefined);
        }
      });
    return () => {
      sigue = false;
    };
  }, [borradores]);

  const corre = cronometro !== null && cronometro.desde !== null;
  useEffect(() => {
    if (!corre) return undefined;
    const mirar = (): void => setAhora(Date.now());
    const latido = setInterval(mirar, 1000);
    // Al volver se ve la hora que es, sin esperar al segundo siguiente.
    const suscripcion = AppState.addEventListener('change', mirar);
    return () => {
      clearInterval(latido);
      suscripcion.remove();
    };
  }, [corre]);

  const cambiar = useCallback(
    (como: (uno: Cronometro, cuando: number) => Cronometro): void => {
      const uno = ultimo.current;
      if (uno === null) return;
      const otro = como(uno, Date.now());
      if (otro !== uno) poner(otro);
    },
    [poner],
  );

  return {
    mirando,
    cronometro,
    ahora,
    empezar: useCallback((que) => poner(empezar(que, Date.now())), [poner]),
    pausar: useCallback(() => cambiar(pausar), [cambiar]),
    seguir: useCallback(() => cambiar(seguir), [cambiar]),
    irA: useCallback(
      (bloqueId) => cambiar((uno, cuando) => irABloque(uno, bloqueId, cuando)),
      [cambiar],
    ),
    terminar: useCallback(() => {
      const uno = ultimo.current;
      if (uno === null) return null;
      poner(null);
      return comoEnsayo(uno, Date.now());
    }, [poner]),
  };
}
