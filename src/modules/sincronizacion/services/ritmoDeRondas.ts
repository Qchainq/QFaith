// Cuándo se sincroniza.
//
// - Al empezar y cada cierto tiempo, para enterarse de lo de los otros teléfonos.
// - Poco después de escribir. Se espera un momento para juntar: quien marca sus hábitos
//   marca varios seguidos.
// - Mientras quede algo por subir, o si se cortó, otra vez, y cada vez más tarde. La red
//   vuelve cuando vuelve, y hasta entonces lo escrito está en un solo teléfono, y lo de los
//   otros no está en este.
// - Al volver a la aplicación, o al volver la red, si hace un rato de la última.
//
// Lo segundo y lo tercero, solo con la aplicación delante. Detrás, el sistema la congela a
// mitad de lo que esté haciendo.
import { configuracion } from '@shared/constants/configuracion';

export interface Ritmo {
  /** Se acaba de guardar algo aquí. */
  readonly alEscribir: () => void;
  /** Vuelve la aplicación a estar delante, o vuelve la red. */
  readonly alVolver: () => void;
  readonly parar: () => void;
}

export function empezarRitmo({
  ronda,
  estaDelante,
}: {
  /** Devuelve si hay que volver a probar: queda algo por subir, o se cortó. No puede fallar. */
  readonly ronda: () => Promise<boolean>;
  readonly estaDelante: () => boolean;
}): Ritmo {
  const { intervaloMs, trasEscribirMs, reintentoMs } = configuracion.sincronizacion;
  let parado = false;
  let enMarcha = false;
  let quedaAlgo = false;
  let espera = reintentoMs;
  let acabada = 0;
  let reloj: ReturnType<typeof setTimeout> | undefined;

  function dentroDe(ms: number): void {
    clearTimeout(reloj);
    reloj = parado
      ? undefined
      : setTimeout(() => {
          reloj = undefined;
          if (estaDelante()) void intentar();
        }, ms);
  }

  async function intentar(): Promise<void> {
    if (parado) return;
    if (enMarcha) {
      // Subir una foto puede durar más que el intervalo. Otra a la vez la subiría dos veces.
      dentroDe(trasEscribirMs);
      return;
    }
    clearTimeout(reloj);
    reloj = undefined;
    enMarcha = true;
    quedaAlgo = await ronda();
    enMarcha = false;
    acabada = Date.now();
    if (!quedaAlgo) {
      espera = reintentoMs;
      return;
    }
    // Si se ha escrito mientras tanto ya hay otra en camino, y antes.
    if (reloj !== undefined) return;
    dentroDe(espera);
    espera = Math.min(espera * 2, intervaloMs);
  }

  void intentar();
  const cadaTanto = setInterval(() => void intentar(), intervaloMs);

  return {
    alEscribir: () => {
      quedaAlgo = true;
      dentroDe(trasEscribirMs);
    },
    alVolver: () => {
      // Asomarse a otra aplicación y volver no trae nada nuevo. Hacia atrás, el reloj ha
      // cambiado: no se sabe cuánto hace.
      const hace = Date.now() - acabada;
      if (!quedaAlgo && hace >= 0 && hace < trasEscribirMs) return;
      espera = reintentoMs;
      void intentar();
    },
    parar: () => {
      parado = true;
      clearInterval(cadaTanto);
      clearTimeout(reloj);
    },
  };
}
