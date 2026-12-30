// Escuchar un audio adjunto.
//
// Se descifra al pulsar «Escuchar», y no al abrirlo: mientras no se pide, no hay copia en
// claro. Se suelta al terminar, al cerrarlo, al bloquearse la aplicación y al salir de ella.
// Dónde se iba se recuerda, y volver a pulsar sigue desde ahí.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { mensajeDeFallo } from '@shared/errores/fallos';
import { useEstaDelante } from '@shared/navigation/delante';
import { audioExpo } from '@shared/services/audio/audioExpo';
import type { Reproduccion } from '@shared/services/audio/puertoAudio';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import type { Archivo } from '../models/archivo';
import { EXTENSION } from '../models/copia';
import { SALTO_SEGUNDOS } from '../models/notaDeVoz';
import { dejarPintar } from './dejarPintar';

export interface Escuchar {
  readonly sonando: boolean;
  /** Descifrándolo. */
  readonly abriendo: boolean;
  readonly segundos: number;
  /** Cero mientras no se sepa: de uno que no se grabó aquí, hasta que se abre. */
  readonly duracion: number;
  /** Clave de i18n. */
  readonly error: string | null;
  readonly alAlternar: () => void;
  readonly alAtrasar: () => void;
  readonly alAdelantar: () => void;
}

export function useEscuchar(
  { id, tipo, segundos: loQueDura }: Pick<Archivo, 'id' | 'tipo' | 'segundos'>,
  leer: (id: string) => Promise<Uint8Array>,
): Escuchar {
  const delante = useEstaDelante();
  const [sonando, setSonando] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [duracion, setDuracion] = useState(loQueDura);
  const [error, setError] = useState<string | null>(null);
  const abierta = useRef<Reproduccion | null>(null);
  /** Cambia al soltarlo: lo que se estuviera abriendo ya no hace falta. */
  const turno = useRef(0);

  const soltar = useCallback((): void => {
    turno.current += 1;
    abierta.current?.cerrar();
    abierta.current = null;
    setSonando(false);
    setAbriendo(false);
  }, []);

  useEffect(() => {
    // `inactive` no cuenta: es bajar el centro de control, a menudo para subir el volumen.
    const aplicacion = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') soltar();
    });
    const dejarDeMirar = useEstadoSesion.subscribe(({ fase }) => {
      if (fase === 'bloqueada') soltar();
    });
    return () => {
      aplicacion.remove();
      dejarDeMirar();
      soltar();
    };
  }, [soltar]);
  useEffect(() => {
    if (!delante) soltar();
  }, [delante, soltar]);

  const abrir = async (): Promise<void> => {
    const mio = (turno.current += 1);
    const esElMio = (): boolean => mio === turno.current;
    setAbriendo(true);
    await dejarPintar();
    try {
      const contenido = await leer(id);
      if (!esElMio()) return;
      const nueva = await audioExpo.abrir({ contenido, extension: EXTENSION[tipo] }, (avance) => {
        if (!esElMio()) return;
        if (avance.cerrada) abierta.current = null;
        // Escuchar es usar la aplicación: que no se bloquee a mitad por no tocarla.
        if (avance.sonando) registrarActividad();
        setSonando(avance.sonando);
        setSegundos(avance.segundos);
        if (avance.duracion > 0) setDuracion(avance.duracion);
      });
      if (!esElMio()) {
        nueva.cerrar();
        return;
      }
      abierta.current = nueva;
      if (segundos > 0) nueva.irA(segundos);
      nueva.reproducir();
    } catch (causa) {
      if (esElMio()) setError(mensajeDeFallo(causa, 'errores.archivos.ilegible'));
    } finally {
      if (esElMio()) setAbriendo(false);
    }
  };

  const alAlternar = (): void => {
    if (abriendo) return;
    setError(null);
    if (sonando) {
      abierta.current?.pausar();
    } else if (abierta.current === null) {
      void abrir();
    } else {
      try {
        abierta.current.reproducir();
      } catch (causa) {
        setError(mensajeDeFallo(causa, 'errores.archivos.ilegible'));
      }
    }
  };
  const saltar = (cuanto: number): void => {
    const destino = Math.min(Math.max(0, segundos + cuanto), duracion);
    if (abierta.current === null) setSegundos(destino);
    else abierta.current.irA(destino);
  };

  return {
    sonando,
    abriendo,
    segundos,
    duracion,
    error,
    alAlternar,
    alAtrasar: () => saltar(-SALTO_SEGUNDOS),
    alAdelantar: () => saltar(SALTO_SEGUNDOS),
  };
}
