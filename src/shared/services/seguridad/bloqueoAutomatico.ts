// Bloqueo automático por inactividad.
//
// Lo que protege esto es concreto: un teléfono desbloqueado encima de una
// mesa. Las claves de contenido viven en memoria mientras la sesión está
// abierta, así que cualquiera que coja el móvil lee el diario. Bloquear las
// descarta de memoria y obliga a volver a identificarse.
//
// Tres decisiones:
//
//   1. **La cuenta corre desde la última actividad, no desde que se abrió la
//      aplicación.** Alguien que lleva veinte minutos escribiendo no debería
//      encontrarse la pantalla bloqueada a media frase.
//
//   2. **El rato en segundo plano cuenta igual que en primer plano.** El caso
//      que importa —dejar el móvil y que otro lo coja— pasa justamente cuando
//      la aplicación no está en pantalla. Y se aplica el plazo elegido, no uno
//      más corto: quien pide cinco minutos y se encuentra la pantalla
//      bloqueada por mirar un mensaje acaba apagando el bloqueo.
//
//   3. **`0` significa «no bloquear por inactividad»**, y es una elección
//      legítima: en un dispositivo personal que ya tiene PIN, un segundo
//      bloqueo puede ser suficiente motivo para que alguien deje de escribir.
//      La seguridad que molesta demasiado se acaba desactivando entera.
//
// Este archivo no toca el reloj ni el ciclo de vida de la aplicación: recibe
// los dos como datos. Así se puede probar sin simular el sistema operativo,
// que es donde estas cosas suelen fallar sin que nadie se entere.

/** Segundos permitidos por el esquema (`user_settings.auto_lock_seconds`). */
export const MINIMO_SEGUNDOS = 0;
export const MAXIMO_SEGUNDOS = 3600;
/** El mismo valor por defecto que la columna. */
export const SEGUNDOS_POR_DEFECTO = 60;

export interface EstadoBloqueo {
  /** Instante de la última actividad, en milisegundos. */
  readonly ultimaActividadMs: number;
  /** Plazo configurado. `0` desactiva el bloqueo por inactividad. */
  readonly segundosDeEspera: number;
}

/**
 * ¿Toca bloquear?
 *
 * Se compara con `>=` a propósito: con un plazo de 60 segundos, a los 60
 * segundos exactos ya se bloquea. Redondear a favor de dejar abierto sería
 * regalar un margen que nadie pidió.
 */
export function debeBloquear(estado: EstadoBloqueo, ahoraMs: number): boolean {
  if (estado.segundosDeEspera <= 0) return false;

  // Un reloj que va hacia atrás —cambio de hora, ajuste del sistema— no puede
  // servir para mantener la sesión abierta indefinidamente. Ante una lectura
  // incoherente se bloquea, que es el lado seguro.
  if (ahoraMs < estado.ultimaActividadMs) return true;

  return ahoraMs - estado.ultimaActividadMs >= estado.segundosDeEspera * 1000;
}

/** Milisegundos que faltan, o `null` si el bloqueo por inactividad está apagado. */
export function tiempoRestanteMs(estado: EstadoBloqueo, ahoraMs: number): number | null {
  if (estado.segundosDeEspera <= 0) return null;
  const restante = estado.ultimaActividadMs + estado.segundosDeEspera * 1000 - ahoraMs;
  return restante > 0 ? restante : 0;
}

/**
 * ¿Pedir identificación al abrir la aplicación desde cero?
 *
 * También cuando solo hay plazo de inactividad. Si no, cerrar la aplicación y
 * volver a abrirla sería la forma de saltarse un bloqueo que ya había saltado.
 */
export function pideIdentificarseAlAbrir(ajustes: {
  readonly pedirAlAbrir: boolean;
  readonly segundosDeEspera: number;
}): boolean {
  return ajustes.pedirAlAbrir || ajustes.segundosDeEspera > 0;
}

/** Normaliza el valor recibido del servidor al rango que acepta el esquema. */
export function segundosValidos(valor: number): number {
  if (!Number.isFinite(valor)) return MINIMO_SEGUNDOS;
  return Math.min(MAXIMO_SEGUNDOS, Math.max(MINIMO_SEGUNDOS, Math.trunc(valor)));
}
