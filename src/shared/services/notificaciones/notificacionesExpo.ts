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
import { Platform } from 'react-native';

import { leerAvisoTocado } from './aperturaDeNotificacion';
import type { Categoria } from './politica';
import { instanteDe } from './programacion';
import type { AvisoProgramable, Permiso, PuertoNotificaciones } from './puertoNotificaciones';

/**
 * El estado del sistema, en los términos de QFaith.
 *
 * No basta con `status`: Android 13 contesta «denegado» en un teléfono recién
 * estrenado, antes de haber preguntado nada. Lo que de verdad importa es si
 * todavía se puede preguntar.
 */
const comoPermiso = ({
  status,
  canAskAgain,
}: Notificaciones.NotificationPermissionsStatus): Permiso => {
  if (status === 'granted') return 'concedido';
  return canAskAgain ? 'sinDecidir' : 'denegado';
};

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
 */
const CANALES = {
  recordatorios: { clave: 'notificaciones.canal', importancia: 'DEFAULT' },
  agenda: { clave: 'notificaciones.canalDeAgenda', importancia: 'HIGH' },
} as const;
type Canal = keyof typeof CANALES;

const canalDe = (categoria: Categoria): Canal =>
  categoria === 'agenda' ? 'agenda' : 'recordatorios';

/** La repetición, en los términos del sistema. */
function disparadorDe({
  minutoDelDia,
  cadencia,
  categoria,
}: AvisoProgramable): Notificaciones.SchedulableNotificationTriggerInput {
  const { SchedulableTriggerInputTypes: tipos } = Notificaciones;
  const channelId = canalDe(categoria);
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
  // Suenan solo los de la agenda. Quien está escribiendo en el diario media hora antes de
  // una reunión es precisamente quien no mira el reloj, y en Android lo que se pide sin
  // sonido tampoco asoma: se queda en un icono arriba del todo. Lo demás no es de una hora
  // de la que se dependa, y no interrumpe a quien ya está dentro.
  Notificaciones.setNotificationHandler({
    handleNotification: async ({ request }) => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: leerAvisoTocado(request.content.data)?.categoria === 'agenda',
      shouldSetBadge: false,
    }),
  });

  async function prepararCanal(canal: Canal): Promise<void> {
    if (Platform.OS !== 'android') return;
    const { clave, importancia } = CANALES[canal];
    await Notificaciones.setNotificationChannelAsync(canal, {
      name: traducir(clave),
      importance: Notificaciones.AndroidImportance[importancia],
      // Si no se pide, el canal nace sin vibrar, y con el teléfono en vibración el aviso
      // no se notaría de ninguna manera.
      enableVibrate: true,
    });
  }

  return {
    async permisoActual() {
      return comoPermiso(await Notificaciones.getPermissionsAsync());
    },

    async pedirPermiso() {
      // Android puede no enseñar el diálogo si no existe ningún canal.
      await prepararCanal('recordatorios');
      return comoPermiso(await Notificaciones.requestPermissionsAsync());
    },

    async programar(aviso: AvisoProgramable) {
      await prepararCanal(canalDe(aviso.categoria));
      await Notificaciones.scheduleNotificationAsync({
        // El identificador estable es lo que hace que reprogramar sustituya
        // en lugar de sumar (Documento 13: las tareas de fondo son idempotentes).
        identifier: aviso.id,
        content: {
          title: traducir(aviso.claveTitulo),
          body: traducir(aviso.claveCuerpo),
          // Solo lo necesario para abrir. Ver la cabecera.
          data: {
            ruta: aviso.ruta,
            entidadId: aviso.entidadId,
            categoria: aviso.categoria,
            ...(aviso.dia === undefined ? {} : { dia: aviso.dia }),
          },
        },
        trigger: disparadorDe(aviso),
      });
    },

    async cancelar(id: string) {
      await Notificaciones.cancelScheduledNotificationAsync(id);
    },

    async programados() {
      const programadas = await Notificaciones.getAllScheduledNotificationsAsync();
      return programadas.map((programada) => programada.identifier);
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
