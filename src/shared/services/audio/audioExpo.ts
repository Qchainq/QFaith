// Grabar y escuchar con `expo-audio`.
//
// Se usa por debajo de sus hooks: los suyos sueltan la grabación al desmontarse la pantalla,
// y aquí lo grabado hasta entonces se guarda.
//
// Fuera de grabar y de escuchar, el audio del teléfono queda como estaba: la música de otra
// aplicación sigue sonando, y el interruptor de silencio del iPhone vuelve a mandar.
import {
  AudioModule,
  AudioQuality,
  createAudioPlayer,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  type AudioMode,
  type AudioPlayer,
  type AudioRecorder,
  type AudioStatus,
  type RecordingOptions,
  type RecordingOptionsAndroid,
  type RecordingOptionsIos,
} from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Platform } from 'react-native';

import { ErrorApp } from '@shared/errores/erroresApp';
import {
  borrarTemporalesDeAudio,
  dejarParaEscuchar,
  leerYBorrar,
} from '@shared/services/storage/temporales';

import type { Audio, Avance, Grabacion, Reproduccion } from './puertoAudio';

/**
 * Una voz se entiende igual en mono, y así son 240 KB por minuto. Además de lo que tarda en
 * subir, cuenta lo que tarda en cifrarse: es el teléfono quien lo hace.
 */
const VOZ = {
  extension: '.m4a',
  sampleRate: 44_100,
  numberOfChannels: 1,
  bitRate: 32_000,
};
// Al construir la grabadora a mano, lo de cada sistema va junto con lo demás.
const COMO_SE_GRABA: Partial<RecordingOptions> &
  Partial<RecordingOptionsIos | RecordingOptionsAndroid> =
  Platform.OS === 'ios'
    ? { ...VOZ, outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM }
    : { ...VOZ, outputFormat: 'mpeg4', audioEncoder: 'aac' };

const SIN_NADA: AudioMode = {
  playsInSilentMode: false,
  allowsRecording: false,
  interruptionMode: 'doNotMix',
  shouldPlayInBackground: false,
  allowsBackgroundRecording: false,
  shouldRouteThroughEarpiece: false,
};
// Un audio que se ha pedido oír suena aunque el iPhone esté en silencio.
const ESCUCHANDO: AudioMode = { ...SIN_NADA, playsInSilentMode: true };
const GRABANDO: AudioMode = { ...ESCUCHANDO, allowsRecording: true };

/** Menos de esto es haber tocado dos veces. */
const LO_MINIMO_SEGUNDOS = 1;
/** Un formato raro puede no llegar a dar ni un error. */
const ESPERA_AL_ABRIR_MS = 10_000;
/** Pasarse del final dejaría un audio en pausa sin nada que reproducir. */
const ANTES_DEL_FINAL_SEGUNDOS = 0.5;

const DESPIERTO = 'audio';
const NADA = new Uint8Array();

const rechazo = (codigo: string, clave: string): ErrorApp =>
  // Sin la causa: puede llevar dentro la ruta (invariante 2).
  new ErrorApp({
    codigo,
    categoria: 'validacion',
    claveMensaje: `errores.archivos.${clave}`,
    puedeReintentarse: true,
  });

/** Lo que no puede impedir que se siga: si falla, no hay nada que decirle a nadie. */
async function sinFallar(accion: () => unknown): Promise<void> {
  try {
    await accion();
  } catch {
    // Ver arriba.
  }
}

/** Con la pantalla apagada la aplicación se iría a segundo plano, y se cortaría. */
const mantenerDespierto = (): void => void sinFallar(() => activateKeepAwakeAsync(DESPIERTO));
const dejarDormir = (): void => void sinFallar(() => deactivateKeepAwake(DESPIERTO));

async function prepararElAudio(modo: AudioMode): Promise<void> {
  await setIsAudioActiveAsync(true);
  await setAudioModeAsync(modo);
}

async function dejarElAudioComoEstaba(): Promise<void> {
  // Soltarlo es lo que deja que la música de otra aplicación siga.
  await sinFallar(() => setIsAudioActiveAsync(false));
  await sinFallar(() => setAudioModeAsync(SIN_NADA));
}

/** Suelta lo que se esté grabando o escuchando. */
let soltarLoDeAntes: () => Promise<void> = async () => undefined;

async function grabar(maximoSegundos: number): Promise<Grabacion> {
  await soltarLoDeAntes();
  borrarTemporalesDeAudio();

  let grabadora: AudioRecorder | null = null;
  let rota = false;
  let llevados = 0;
  let terminada: Promise<string | null> | null = null;

  /** Una sola vez, la pida quien la pida. Devuelve dónde ha quedado, si ha quedado. */
  const terminar = (): Promise<string | null> => {
    terminada ??= (async () => {
      const suya = grabadora;
      let uri: string | null = null;
      if (suya !== null) {
        try {
          const resultado: unknown = await suya.stop();
          // Android no lanza si no pudo cerrar el archivo: se calla dónde está.
          if (typeof resultado === 'object' && resultado !== null && !('url' in resultado)) {
            rota = true;
          }
        } catch {
          rota = true;
        }
        uri = suya.uri;
        await sinFallar(() => suya.release());
      }
      dejarDormir();
      await dejarElAudioComoEstaba();
      return uri;
    })();
    return terminada;
  };
  const descartar = async (): Promise<void> => {
    await terminar();
    borrarTemporalesDeAudio();
  };

  try {
    // El modo, antes que la grabadora: iOS mira si se puede grabar al construirla.
    await prepararElAudio(GRABANDO);
    // eslint-disable-next-line import/namespace -- es una clase del módulo nativo, y la regla busca un archivo.
    const nueva = new AudioModule.AudioRecorder(COMO_SE_GRABA);
    grabadora = nueva;
    nueva.addListener('recordingStatusUpdate', ({ hasError, mediaServicesDidReset }) => {
      if (hasError || mediaServicesDidReset === true) rota = true;
    });
    // Sin opciones: con ellas, crearía otra grabadora y otro archivo.
    await nueva.prepareToRecordAsync();
    nueva.record({ forDuration: maximoSegundos });
  } catch {
    await descartar();
    throw rechazo('SIN_GRABAR', 'sinGrabar');
  }
  soltarLoDeAntes = descartar;
  mantenerDespierto();

  const enMarcha = grabadora;
  const segundos = (): number => {
    // Al pararse sola vuelve a cero: vale lo más que haya llegado a decir.
    if (terminada === null) {
      llevados = Math.max(llevados, enMarcha.getStatus().durationMillis / 1000);
    }
    return Math.min(llevados, maximoSegundos);
  };
  return {
    segundos,
    // Con una llamada, iOS la para sin cambiar lo que dice `getStatus`.
    sigue: () =>
      terminada === null && !rota && enMarcha.isRecording && enMarcha.getStatus().isRecording,
    parar: async () => {
      const grabados = segundos();
      const uri = await terminar();
      try {
        if (grabados < LO_MINIMO_SEGUNDOS) return null;
        const contenido = rota || uri === null ? NADA : await leerYBorrar(uri);
        if (contenido.length === 0) throw new Error('vacía');
        return { tipo: 'audio/m4a', contenido, segundos: Math.round(grabados) };
      } catch {
        throw rechazo('GRABACION_ROTA', 'grabacionRota');
      } finally {
        // Por si quedó otra: iOS estrena archivo si se reinicia su servicio de audio.
        borrarTemporalesDeAudio();
      }
    },
    descartar,
  };
}

/** Espera a saber si este teléfono puede con él. */
function hastaQueCargue(reproductor: AudioPlayer): Promise<void> {
  return new Promise((listo, noSuena) => {
    const reloj = setTimeout(() => acabar(false), ESPERA_AL_ABRIR_MS);
    const acabar = (suena: boolean): void => {
      clearTimeout(reloj);
      suscripcion.remove();
      if (suena) listo();
      else noSuena(rechazo('AUDIO_NO_SUENA', 'noSuena'));
    };
    const mirar = ({ isLoaded, error }: Pick<AudioStatus, 'isLoaded' | 'error'>): void => {
      if (error !== null && error !== undefined) acabar(false);
      else if (isLoaded) acabar(true);
    };
    const suscripcion = reproductor.addListener('playbackStatusUpdate', mirar);
    // Uno corto puede estar listo antes de apuntarse.
    mirar(reproductor.currentStatus);
  });
}

async function abrir(
  { contenido, extension }: { readonly contenido: Uint8Array; readonly extension: string },
  alCambiar: (avance: Avance) => void,
): Promise<Reproduccion> {
  await soltarLoDeAntes();
  borrarTemporalesDeAudio();

  let reproductor: AudioPlayer | null = null;
  let avance: Avance = { segundos: 0, duracion: 0, sonando: false, cerrada: false };
  const cambiar = (cambio: Partial<Avance>): void => {
    avance = { ...avance, ...cambio };
    alCambiar(avance);
  };

  let soltado: Promise<void> | null = null;
  // Aparte de la promesa: parar el reproductor avisa antes de que esté.
  let cerrada = false;
  const soltar = (): Promise<void> => {
    soltado ??= (async () => {
      cerrada = true;
      const suyo = reproductor;
      if (suyo !== null) {
        await sinFallar(() => suyo.pause());
        await sinFallar(() => suyo.remove());
        await sinFallar(() => suyo.release());
      }
      borrarTemporalesDeAudio();
      dejarDormir();
      cambiar({ sonando: false, cerrada: true });
      await dejarElAudioComoEstaba();
    })();
    return soltado;
  };

  const uri = dejarParaEscuchar(contenido, extension);
  try {
    await prepararElAudio(ESCUCHANDO);
  } catch {
    await soltar();
    throw rechazo('AUDIO_OCUPADO', 'audioOcupado');
  }
  const suyo = createAudioPlayer({ uri }, { updateInterval: 250 });
  reproductor = suyo;
  try {
    await hastaQueCargue(suyo);
  } catch (causa) {
    await soltar();
    throw causa;
  }
  soltarLoDeAntes = soltar;

  suyo.addListener('playbackStatusUpdate', ({ currentTime, duration, playing, didJustFinish }) => {
    if (cerrada) return;
    if (didJustFinish) {
      cambiar({ segundos: 0 });
      void soltar();
      return;
    }
    if (!playing) dejarDormir();
    cambiar({
      segundos: currentTime,
      duracion: Number.isFinite(duration) ? duration : avance.duracion,
      sonando: playing,
    });
  });
  cambiar({ duracion: Number.isFinite(suyo.duration) ? suyo.duration : 0 });

  return {
    reproducir: () => {
      if (cerrada) return;
      try {
        suyo.play();
      } catch {
        throw rechazo('AUDIO_OCUPADO', 'audioOcupado');
      }
      mantenerDespierto();
    },
    pausar: () => {
      if (cerrada) return;
      dejarDormir();
      suyo.pause();
    },
    irA: (segundos) => {
      if (cerrada) return;
      const final = Math.max(0, avance.duracion - ANTES_DEL_FINAL_SEGUNDOS);
      const destino = Math.min(Math.max(0, segundos), final);
      void sinFallar(() => suyo.seekTo(destino, 0, 0));
      cambiar({ segundos: destino });
    },
    cerrar: () => void soltar(),
  };
}

export const audioExpo: Audio = {
  pedirMicrofono: async () => (await requestRecordingPermissionsAsync()).granted,
  grabar,
  abrir,
};
