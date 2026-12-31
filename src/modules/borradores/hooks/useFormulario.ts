// Un formulario que no pierde lo que se escribe en él.
//
// Guarda una copia cada poco mientras se escribe, y otra en cuanto la aplicación
// deja de estar delante, que es cuando el sistema puede cerrarla. La quita
// cuando deja de hacer falta: al guardar, al descartar o si se deja todo como
// estaba. Que la pantalla desaparezca no cuenta como decidir: también desaparece
// cuando la sesión caduca.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { configuracion } from '@shared/constants/configuracion';

import type { AMedias } from '../models/borrador';
import { recuperar, type Recuperacion } from '../use-cases/recuperar';

/** Qué decirle a quien abre un formulario donde había algo a medias. */
export type AvisoDeFormulario = 'recuperado' | 'cambiado' | 'ilegible';

export interface Formulario<V> {
  /** Lo que hay guardado, hasta donde se sabe. */
  readonly partida: V;
  readonly valores: V;
  readonly cambiar: (cambio: Partial<V>) => void;
  readonly sinGuardar: boolean;
  readonly aviso: AvisoDeFormulario | null;
  /** Ya no hace falta la copia: se ha guardado, o no se quiere. Nunca lanza. */
  readonly descartar: () => Promise<void>;
  /** Se ha guardado esto y se sigue en el mismo formulario. Nunca lanza. */
  readonly asentar: (guardado: V) => Promise<void>;
  /**
   * Lo guardado ha podido cambiar con esto abierto: pone lo de ahora en lo que aquí no se ha
   * tocado, y da lo que queda. Si choca se ve lo escrito, y ya se parte de lo de ahora.
   */
  readonly ponerAlDia: (actual: V) => Recuperacion<V>;
  /** Vuelve a lo que hay guardado y suelta la copia. */
  readonly dejarComoEstaba: () => void;
}

export interface ParametrosFormulario<V> {
  /** Lo que hay guardado, tal como se escribe. En uno nuevo, con qué se empieza. */
  readonly partida: V;
  /** Lo que ya se ha tocado en la pantalla de antes. Manda sobre lo que hubiera a medias. */
  readonly alEntrar?: Partial<V>;
  readonly esNuevo: boolean;
  /**
   * Qué parte dolería perder. Sin decirlo, todo. Lo que no cuente se copia con lo
   * demás, pero cambiarlo no hace que haya algo sin guardar.
   */
  readonly loQueCuenta?: (valores: V) => unknown;
  /** Sin él, el formulario funciona igual pero no guarda copia. */
  readonly aMedias?: AMedias<V> | undefined;
}

interface Inicio<V> {
  readonly partida: V;
  readonly valores: V;
  readonly aviso: AvisoDeFormulario | null;
}

function comoEmpezar<V extends Readonly<Record<string, unknown>>>({
  partida,
  esNuevo,
  aMedias,
}: ParametrosFormulario<V>): Inicio<V> {
  const contenido = aMedias?.contenido ?? null;
  if (contenido === null) {
    return { partida, valores: partida, aviso: aMedias?.ilegible === true ? 'ilegible' : null };
  }
  // Lo nuevo no tiene con qué compararse: vale entero lo que se dejó, también el
  // día en que se empezó o el sermón que se escuchaba.
  if (esNuevo) return { ...contenido, aviso: 'recuperado' };

  const { choca, ...recuperado } = recuperar(contenido, partida);
  return { ...recuperado, aviso: choca ? 'cambiado' : 'recuperado' };
}

export function useFormulario<V extends Readonly<Record<string, unknown>>>(
  parametros: ParametrosFormulario<V>,
): Formulario<V> {
  const { aMedias, loQueCuenta = (todo) => todo } = parametros;
  const [inicio] = useState(() => comoEmpezar(parametros));
  const [partida, setPartida] = useState<V>(inicio.partida);
  const [valores, setValores] = useState<V>({ ...inicio.valores, ...parametros.alEntrar });
  const [aviso, setAviso] = useState(inicio.aviso);

  const ahora = JSON.stringify(valores);
  const sinGuardar = JSON.stringify(loQueCuenta(valores)) !== JSON.stringify(loQueCuenta(partida));

  // Lo que hay en la copia, hasta donde se sabe. `null` es que no hay ninguna.
  const enLaCopia = useRef<string | null>(
    aMedias === undefined || aMedias.contenido === null ? null : ahora,
  );
  const delante = useRef({ valores, ahora, sinGuardar });
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pararReloj = useCallback((): void => {
    if (reloj.current !== null) clearTimeout(reloj.current);
    reloj.current = null;
  }, []);

  const anotar = useCallback((): void => {
    pararReloj();
    const { valores: escritos, ahora: escrito, sinGuardar: haceFalta } = delante.current;
    if (aMedias === undefined || !haceFalta || enLaCopia.current === escrito) return;
    enLaCopia.current = escrito;
    void aMedias.anotar({ partida, valores: escritos }).then((aSalvo) => {
      // No se avisa: guardar de verdad fallará igual, y eso sí se dice. Pero se
      // vuelve a intentar a la próxima.
      if (!aSalvo && enLaCopia.current === escrito) enLaCopia.current = null;
    });
  }, [aMedias, partida, pararReloj]);

  const descartar = useCallback(async (): Promise<void> => {
    pararReloj();
    enLaCopia.current = null;
    setAviso(null);
    await aMedias?.quitar();
  }, [aMedias, pararReloj]);

  // Lo que se escribiera mientras se guardaba sigue sin guardar, y tendrá su copia.
  const asentar = useCallback(
    async (guardado: V): Promise<void> => {
      setPartida(guardado);
      await descartar();
    },
    [descartar],
  );

  useEffect(() => {
    delante.current = { valores, ahora, sinGuardar };
    if (sinGuardar) {
      // Cada poco y no al dejar de escribir: quien no para tampoco puede perderlo.
      reloj.current ??= setTimeout(anotar, configuracion.borradores.esperaMs);
    } else if (enLaCopia.current !== null) {
      void descartar();
    }
  }, [valores, ahora, sinGuardar, anotar, descartar]);

  const alTocar = aMedias?.alTocar;
  useEffect(() => alTocar?.(sinGuardar), [alTocar, sinGuardar]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') anotar();
    });
    return () => suscripcion.remove();
  }, [anotar]);

  // La pantalla se va sin que nadie haya decidido nada: queda lo último.
  useEffect(
    () => () => {
      if (reloj.current !== null) anotar();
    },
    [anotar],
  );

  const ponerAlDia = useCallback(
    (actual: V): Recuperacion<V> => {
      const alDia = recuperar({ partida, valores: delante.current.valores }, actual);
      setPartida(alDia.partida);
      setValores(alDia.valores);
      return alDia;
    },
    [partida],
  );

  const dejarComoEstaba = useCallback((): void => {
    setValores(partida);
    void descartar();
  }, [descartar, partida]);

  const cambiar = useCallback((cambio: Partial<V>): void => {
    // Poner lo que ya había no es cambiar nada: si lo pareciera, se borraría «Falta el título» al
    // terminar de cargar las fotos, sin que nadie haya escrito.
    setValores((antes) =>
      Object.entries(cambio).every(([campo, valor]) => Object.is(antes[campo], valor))
        ? antes
        : { ...antes, ...cambio },
    );
  }, []);

  return {
    partida,
    valores,
    cambiar,
    sinGuardar,
    aviso,
    descartar,
    asentar,
    ponerAlDia,
    dejarComoEstaba,
  };
}
