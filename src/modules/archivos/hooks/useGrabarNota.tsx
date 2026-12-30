// Grabar una nota de voz sin salir de lo que se está escribiendo.
//
// Tres cosas que no dependen de quien la usa:
//
//   1. **Nunca se graba sin que se vea.** Empieza con un toque, y se para en cuanto la
//      pantalla deja de verse: otra aplicación, una llamada, el bloqueo.
//   2. **Lo grabado no se pierde por eso.** Se guarda lo que se llevara, y se dice.
//   3. **Si no se puede guardar, tampoco.** Se queda en memoria, y nunca en un archivo sin
//      cifrar, hasta que se consigue o se descarta.
//
// Lo que haya que decir va en la misma hoja: entre los adjuntos, al final de una entrada
// larga, no lo vería nadie.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState, Keyboard, Linking } from 'react-native';

import type { Encima } from '@shared/components/CapaEncima';
import { ErrorApp } from '@shared/errores/erroresApp';
import { mensajeDeFallo } from '@shared/errores/fallos';
import { useEstaDelante } from '@shared/navigation/delante';
import { audioExpo } from '@shared/services/audio/audioExpo';
import type { Grabacion, Grabado } from '@shared/services/audio/puertoAudio';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { HojaDeGrabar, type FaseDeGrabar } from '../components/HojaDeGrabar';
import { MAXIMO_SEGUNDOS } from '../models/notaDeVoz';
import { dejarPintar } from './dejarPintar';

/** El teléfono no avisa cuando la para una llamada: hay que ir mirando. */
const CADA_CUANTO_SE_MIRA_MS = 250;
/** Se mira cada poco: la última vez pudo faltar un instante para el máximo. */
const HOLGURA_SEGUNDOS = 1;

type Fase = 'quieta' | 'abriendo' | FaseDeGrabar;
type PorQuePara = 'persona' | 'completa' | 'cortada';

export interface GrabarNota {
  readonly alGrabar: () => void;
  /** Se está pidiendo permiso, o empezando. */
  readonly abriendo: boolean;
  /** Hay algo grabado que todavía no está con los demás adjuntos. */
  readonly pendiente: boolean;
  readonly hoja: Encima | null;
}

const PENDIENTES: readonly Fase[] = ['grabando', 'guardando', 'sinGuardar'];

const SIN_PERMISO = 'errores.archivos.sinMicrofono';

const sesionBloqueada = (): boolean => useEstadoSesion.getState().fase === 'bloqueada';
const seVeLaAplicacion = (): boolean => AppState.currentState === 'active' && !sesionBloqueada();

/** La pregunta del permiso tapa la aplicación, y se contesta antes de volver a ella. */
function hastaVolver(): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve();
  return new Promise((seguir) => {
    const oyente = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      oyente.remove();
      seguir();
    });
  });
}

export function useGrabarNota(guardar: (nota: Grabado) => Promise<void>): GrabarNota {
  const { t } = useTranslation();
  const delante = useEstaDelante();
  const [fase, setFase] = useState<Fase>('quieta');
  const [preguntando, setPreguntando] = useState(false);
  /** Clave de i18n de lo que hay que contar. */
  const [mensaje, setMensaje] = useState<string | null>(null);

  const grabacion = useRef<Grabacion | null>(null);
  const nota = useRef<Grabado | null>(null);
  const porQue = useRef<PorQuePara>('persona');
  const ocupada = useRef(false);
  /** Montada, y la de delante. */
  const enPantalla = useRef(true);
  const actual = useRef({ guardar, t });
  useEffect(() => {
    actual.current = { guardar, t };
  });

  const acabar = useCallback((en: Fase = 'quieta', conMensaje: string | null = null): void => {
    ocupada.current = false;
    nota.current = null;
    setPreguntando(false);
    setMensaje(conMensaje);
    setFase(en);
  }, []);

  const guardarla = useCallback(async (): Promise<void> => {
    const grabada = nota.current;
    if (grabada === null) return;
    setMensaje(null);
    setPreguntando(false);
    setFase('guardando');
    // Cifrar ocupa el teléfono unos segundos. Que se vea por qué.
    await dejarPintar();
    try {
      await actual.current.guardar(grabada);
    } catch (causa) {
      setMensaje(mensajeDeFallo(causa, 'errores.archivos.sinGuardar'));
      setFase('sinGuardar');
      return;
    }
    if (porQue.current === 'persona') {
      AccessibilityInfo.announceForAccessibility(actual.current.t('archivos.voz.guardada'));
      acabar();
    } else {
      acabar('guardada', `archivos.voz.${porQue.current}`);
    }
  }, [acabar]);

  const parar = useCallback(
    async (motivo: PorQuePara): Promise<void> => {
      const enMarcha = grabacion.current;
      if (enMarcha === null) return;
      grabacion.current = null;
      porQue.current = motivo;
      setPreguntando(false);
      setFase('guardando');
      try {
        nota.current = await enMarcha.parar();
      } catch (causa) {
        acabar('sinGrabar', mensajeDeFallo(causa, 'errores.archivos.grabacionRota'));
        return;
      }
      if (nota.current === null) acabar('sinGrabar', 'errores.archivos.grabacionVacia');
      else await guardarla();
    },
    [acabar, guardarla],
  );

  const descartar = useCallback((): void => {
    void grabacion.current?.descartar();
    grabacion.current = null;
    acabar();
  }, [acabar]);

  const alGrabar = async (): Promise<void> => {
    if (ocupada.current) return;
    ocupada.current = true;
    Keyboard.dismiss();
    setFase('abriendo');
    const sigueAhi = (): boolean => enPantalla.current && seVeLaAplicacion();
    try {
      if (!(await audioExpo.pedirMicrofono())) {
        throw new ErrorApp({
          codigo: 'SIN_PERMISO_DE_MICROFONO',
          categoria: 'validacion',
          claveMensaje: SIN_PERMISO,
          puedeReintentarse: false,
        });
      }
      await hastaVolver();
      if (!sigueAhi()) {
        acabar();
        return;
      }
      const nueva = await audioExpo.grabar(MAXIMO_SEGUNDOS);
      if (!sigueAhi()) {
        await nueva.descartar();
        acabar();
        return;
      }
      grabacion.current = nueva;
      setFase('grabando');
    } catch (causa) {
      acabar('sinGrabar', mensajeDeFallo(causa, 'errores.archivos.sinGrabar'));
    }
  };

  useEffect(() => {
    if (fase !== 'grabando') return;
    const mirar = (): void => {
      const enMarcha = grabacion.current;
      if (enMarcha === null) return;
      const lleva = enMarcha.segundos();
      if (!enMarcha.sigue()) {
        void parar(lleva > MAXIMO_SEGUNDOS - HOLGURA_SEGUNDOS ? 'completa' : 'cortada');
      } else if (sesionBloqueada()) {
        void parar('cortada');
      } else {
        // Hablar es usar la aplicación, aunque no se toque la pantalla: sin esto, el
        // bloqueo por inactividad cortaría toda nota de más de un minuto.
        registrarActividad();
      }
    };
    const reloj = setInterval(mirar, CADA_CUANTO_SE_MIRA_MS);
    const dejarDeMirar = useEstadoSesion.subscribe(mirar);
    const aplicacion = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') void parar('cortada');
    });
    return () => {
      clearInterval(reloj);
      dejarDeMirar();
      aplicacion.remove();
    };
  }, [fase, parar]);

  // Al cambiar de pestaña, y cuando el sistema cierra la pantalla sin que nadie lo decida.
  useEffect(() => {
    enPantalla.current = delante;
    if (!delante) void parar('cortada');
    return () => {
      enPantalla.current = false;
    };
  }, [delante, parar]);
  useEffect(() => () => void parar('cortada'), [parar]);

  const alDescartar = (): void => {
    const hayAlgo = nota.current !== null || (grabacion.current?.segundos() ?? 0) >= 1;
    if (hayAlgo && !preguntando) setPreguntando(true);
    else descartar();
  };
  const alCerrar = (): void => {
    if (preguntando) setPreguntando(false);
    else if (fase === 'sinGrabar' || fase === 'guardada') acabar();
    else if (fase !== 'guardando') alDescartar();
  };

  const hoja: Encima | null =
    fase === 'quieta' || fase === 'abriendo'
      ? null
      : {
          titulo: t(`archivos.voz.${fase}`),
          alCerrar,
          comoHoja: true,
          contenido: (
            <HojaDeGrabar
              fase={fase}
              segundos={() => grabacion.current?.segundos() ?? nota.current?.segundos ?? 0}
              mensaje={mensaje}
              preguntando={preguntando}
              alParar={() => void parar('persona')}
              alReintentar={() => void guardarla()}
              alDescartar={alDescartar}
              alCerrar={alCerrar}
              {...(mensaje === SIN_PERMISO
                ? { alAbrirAjustes: () => void Linking.openSettings() }
                : {})}
            />
          ),
        };

  return {
    alGrabar: () => void alGrabar(),
    abriendo: fase === 'abriendo',
    pendiente: PENDIENTES.includes(fase),
    hoja,
  };
}
