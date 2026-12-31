// Adaptador de plataforma sobre `expo-notifications`. Es el que corre en el
// dispositivo.
//
// Aquí no hay política: solo la traducción entre el puerto y la API de la
// biblioteca. Cuándo suena, qué se ve y si se puede enviar lo deciden
// `servicioNotificaciones`, `contenidoVisible` y `politica`, que sí se
// prueban. Es la misma división que entre `ejecutorExpo` y `almacenSqlite`, y
// por el mismo motivo: esto no se puede ejecutar fuera de un teléfono.
//
// ── Lo que sí es una decisión, y por eso está escrita ─────────────────────
//
// El cuerpo del aviso viaja **ya traducido** porque el sistema operativo lo
// muestra tal cual, y llega aquí desde el catálogo cerrado: este archivo no
// lo compone ni lo modifica.
//
// En `data` va lo mínimo para poder abrir lo que el aviso señala —la ruta y
// el identificador opaco— y nada más. Ese objeto lo guarda el sistema
// operativo junto con la notificación programada, así que vale la misma regla
// que para un push: lo que se meta ahí queda fuera del alcance de QFaith.
import * as Notificaciones from 'expo-notifications';
import * as AlmacenSeguro from 'expo-secure-store';
import { Image, Platform } from 'react-native';

import { escena } from '@shared/theme/tokens';

import { leerAvisoTocado } from './aperturaDeNotificacion';
import { imagenDeAviso } from './imagenesDeAviso';
import type { Categoria } from './politica';
import { instanteDe } from './programacion';
import type {
  AvisoDePrueba,
  AvisoProgramable,
  Permiso,
  PuertoNotificaciones,
} from './puertoNotificaciones';

/**
 * El sonido propio, el mismo en todos: así se sabe de quién es sin mirar el teléfono.
 *
 * Va dentro de la aplicación (`app.config.ts`), y lo hace `scripts/sonido-de-aviso.mjs`.
 */
const SONIDO = 'amanecer.wav';

/** Dos toques, el segundo más largo. En milisegundos: espera, vibra, espera, vibra. */
const VIBRACION = [0, 80, 120, 180];

/** Cuánto tarda el de muestra: lo justo para bloquear el teléfono y verlo como se verá. */
const SEGUNDOS_HASTA_LA_MUESTRA = 5;
const ID_DE_LA_MUESTRA = 'qfaith/aviso/muestra';
const MUESTRA = { muestra: true };
const esLaMuestra = (datos: unknown): boolean =>
  typeof datos === 'object' && datos !== null && 'muestra' in datos;

/**
 * El estado del sistema, en los términos de QFaith.
 *
 * No basta con `status`: Android 13 contesta «denegado» en un teléfono recién
 * estrenado, antes de haber preguntado nada. Lo que de verdad importa es si
 * todavía se puede preguntar.
 */
const comoPermiso = (
  { status, canAskAgain }: Notificaciones.NotificationPermissionsStatus,
  yaSePregunto: boolean,
): Permiso => {
  if (status === 'granted') return 'concedido';
  if (!canAskAgain) return 'denegado';
  return yaSePregunto ? 'aplazado' : 'sinDecidir';
};

/**
 * Si ya se preguntó alguna vez, que Android no lo cuenta: tras el primer no contesta lo mismo
 * que recién estrenado. iOS sí lo distingue, y ahí no se apunta: lo guardado sobrevive a
 * desinstalar, y al volver a instalarla hay que preguntar otra vez.
 */
const PREGUNTADO = 'qfaith.avisos.preguntado';
const seRecuerda = (): boolean => Platform.OS === 'android';

async function yaSePregunto(): Promise<boolean> {
  if (!seRecuerda()) return false;
  return (await AlmacenSeguro.getItemAsync(PREGUNTADO).catch(() => null)) !== null;
}

/**
 * Los canales de Android, con nombre propio.
 *
 * Sin él los avisos irían a uno llamado «Miscellaneous», que es lo que vería
 * quien entra en los ajustes del teléfono a decidir qué le molesta. iOS no
 * tiene canales.
 *
 * Las citas van en el suyo: asoman en lo alto de la pantalla, porque un aviso de «10
 * minutos antes» que se descubre una hora después no ha avisado. Y quien quiera callar
 * lo demás puede hacerlo sin quedarse sin ellas.
 *
 * El sonido es del canal, y Android no deja cambiárselo a uno que ya existe: para poner
 * otro hay que estrenar identificador y retirar el anterior.
 */
const CANALES = {
  recordatorios: {
    id: 'recordatorios-amanecer',
    clave: 'notificaciones.canal',
    importancia: 'DEFAULT',
  },
  agenda: { id: 'agenda-amanecer', clave: 'notificaciones.canalDeAgenda', importancia: 'HIGH' },
} as const;
type Canal = keyof typeof CANALES;

/** Los que sonaban como cualquier otro. Sin quitarlos saldrían repetidos en los ajustes. */
const CANALES_RETIRADOS = ['recordatorios', 'agenda'];

/** De estas se depende: una reunión a la que no se llega, un recibo que se corta. */
const conHora = (categoria: Categoria | undefined): boolean =>
  categoria === 'agenda' || categoria === 'finanzas';
const canalDe = (categoria: Categoria): Canal => (conHora(categoria) ? 'agenda' : 'recordatorios');

/** La repetición, en los términos del sistema. */
function disparadorDe({
  minutoDelDia,
  cadencia,
  categoria,
}: AvisoProgramable): Notificaciones.SchedulableNotificationTriggerInput {
  const { SchedulableTriggerInputTypes: tipos } = Notificaciones;
  const channelId = CANALES[canalDe(categoria)].id;
  const comun = {
    channelId,
    hour: Math.floor(minutoDelDia / 60),
    minute: minutoDelDia % 60,
  };
  switch (cadencia.tipo) {
    case 'diaria':
      return { type: tipos.DAILY, ...comun };
    case 'semanal':
      // Aquí el domingo es 1; en ISO 8601 es 7.
      return { type: tipos.WEEKLY, weekday: (cadencia.dia % 7) + 1, ...comun };
    case 'mensual':
      return { type: tipos.MONTHLY, day: cadencia.dia, ...comun };
    case 'unica':
      return {
        type: tipos.DATE,
        date: instanteDe(cadencia.fecha, minutoDelDia),
        channelId,
      };
  }
}

/**
 * El paisaje de esa hora, que en un iPhone sale a la derecha del aviso.
 *
 * Solo si está dentro de la aplicación: con el servidor de desarrollo es una dirección web, y
 * el sistema no va a buscarla. En Android va puesta de antemano (`app.config.ts`).
 */
function conPaisaje(minutoDelDia: number) {
  if (Platform.OS !== 'ios') return {};
  const url = Image.resolveAssetSource(imagenDeAviso(minutoDelDia))?.uri;
  if (url === undefined || !url.startsWith('file://')) return {};
  return { attachments: [{ identifier: 'paisaje', url, type: null }] };
}

/**
 * Traduce cada aviso al formato del sistema.
 *
 * `traducir` la inyecta quien construye el adaptador: la traducción vive en
 * la capa de presentación y este servicio no debe conocerla, pero el texto
 * tiene que llegar traducido porque lo pinta el sistema operativo.
 */
export function crearNotificacionesExpo(traducir: (clave: string) => string): PuertoNotificaciones {
  // Con la aplicación abierta el sistema se calla los avisos si nadie dice lo
  // contrario. Se enseñan: quien pidió que le avisaran a las ocho no tiene por qué estar
  // mirando justo esa pantalla.
  //
  // Suenan solo los de la agenda y los de los pagos. Quien está escribiendo en el diario media hora antes de
  // una reunión es precisamente quien no mira el reloj, y en Android lo que se pide sin
  // sonido tampoco asoma: se queda en un icono arriba del todo. Lo demás no es de una hora
  // de la que se dependa, y no interrumpe a quien ya está dentro.
  Notificaciones.setNotificationHandler({
    handleNotification: async ({ request }) => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound:
        esLaMuestra(request.content.data) ||
        conHora(leerAvisoTocado(request.content.data)?.categoria),
      shouldSetBadge: false,
    }),
  });

  let retirados = false;
  async function prepararCanal(canal: Canal): Promise<void> {
    if (Platform.OS !== 'android') return;
    if (!retirados) {
      retirados = true;
      await Promise.all(
        CANALES_RETIRADOS.map((id) => Notificaciones.deleteNotificationChannelAsync(id)),
      );
    }
    const { id, clave, importancia } = CANALES[canal];
    await Notificaciones.setNotificationChannelAsync(id, {
      name: traducir(clave),
      importance: Notificaciones.AndroidImportance[importancia],
      sound: SONIDO,
      vibrationPattern: VIBRACION,
      enableLights: true,
      lightColor: escena.sol,
      // Si no se pide, el canal nace sin vibrar, y con el teléfono en vibración el aviso
      // no se notaría de ninguna manera.
      enableVibrate: true,
    });
  }

  /** Cómo se ve y cómo suena cualquiera de ellos. */
  const aspectoDe = ({ claveTitulo, claveCuerpo, minutoDelDia }: AvisoDePrueba) => ({
    title: traducir(claveTitulo),
    body: traducir(claveCuerpo),
    sound: SONIDO,
    ...conPaisaje(minutoDelDia),
  });

  return {
    async permisoActual() {
      return comoPermiso(await Notificaciones.getPermissionsAsync(), await yaSePregunto());
    },

    async pedirPermiso() {
      // Android puede no enseñar el diálogo si no existe ningún canal.
      await prepararCanal('recordatorios');
      const contestado = await Notificaciones.requestPermissionsAsync();
      // Si no se puede apuntar, se volverá a ofrecer en Inicio. No es para dejar de avisar.
      if (seRecuerda()) await AlmacenSeguro.setItemAsync(PREGUNTADO, '1').catch(() => undefined);
      return comoPermiso(contestado, seRecuerda());
    },

    async programar(aviso: AvisoProgramable) {
      await prepararCanal(canalDe(aviso.categoria));
      await Notificaciones.scheduleNotificationAsync({
        // El identificador estable es lo que hace que reprogramar sustituya
        // en lugar de sumar (Documento 13: las tareas de fondo son idempotentes).
        identifier: aviso.id,
        content: {
          ...aspectoDe(aviso),
          // Solo lo necesario para abrir. Ver la cabecera.
          data: {
            ruta: aviso.ruta,
            entidadId: aviso.entidadId,
            categoria: aviso.categoria,
            ...(aviso.dia === undefined ? {} : { dia: aviso.dia }),
            ...(aviso.junto === undefined ? {} : { junto: aviso.junto }),
          },
        },
        trigger: disparadorDe(aviso),
      });
    },

    async probar(aviso) {
      await prepararCanal('agenda');
      await Notificaciones.scheduleNotificationAsync({
        identifier: ID_DE_LA_MUESTRA,
        content: { ...aspectoDe(aviso), data: MUESTRA },
        trigger: {
          type: Notificaciones.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: SEGUNDOS_HASTA_LA_MUESTRA,
          channelId: CANALES.agenda.id,
        },
      });
    },

    async cancelar(id: string) {
      await Notificaciones.cancelScheduledNotificationAsync(id);
    },

    async programados() {
      const programadas = await Notificaciones.getAllScheduledNotificationsAsync();
      return programadas
        .map((programada) => programada.identifier)
        .filter((id) => id !== ID_DE_LA_MUESTRA);
    },

    async cancelarTodos() {
      await Promise.all([
        Notificaciones.cancelAllScheduledNotificationsAsync(),
        // Los que ya han salido se quedan en la pantalla bloqueada hasta que alguien los
        // quite, y son de quien acaba de irse.
        Notificaciones.dismissAllNotificationsAsync(),
      ]);
    },

    alTocar(oyente) {
      const dar = ({ notification }: Notificaciones.NotificationResponse): void => {
        // Se olvida al darlo: si no, el sistema lo volvería a contar la próxima vez
        // que se abriera la aplicación.
        Notificaciones.clearLastNotificationResponse();
        const tocado = leerAvisoTocado(notification.request.content.data);
        if (tocado !== null) oyente(tocado);
      };
      try {
        // El que abrió la aplicación se tocó antes de que hubiera quien escuchara.
        const elQueAbrio = Notificaciones.getLastNotificationResponse();
        if (elQueAbrio !== null) dar(elQueAbrio);
      } catch {
        // Donde no se pueda saber, se abre por la portada. Esto corre al arrancar, y
        // un aviso no puede dejar a nadie fuera de su diario.
      }
      const suscripcion = Notificaciones.addNotificationResponseReceivedListener(dar);
      return () => suscripcion.remove();
    },

    async tokenPush() {
      try {
        const { data } = await Notificaciones.getDevicePushTokenAsync();
        return data;
      } catch {
        // Sin servicios de push —un emulador, un teléfono sin Google— no hay
        // token y no es un error: los avisos locales siguen funcionando, que
        // son la mayoría.
        return null;
      }
    },
  };
}
