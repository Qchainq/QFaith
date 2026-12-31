// El servicio de notificaciones: donde la política se convierte en avisos.
//
// Es **el único sitio** que habla con el sistema operativo. Ninguna pantalla
// programa un aviso por su cuenta: si lo hiciera se saltaría el catálogo de
// textos, los límites y el horario de silencio, que es exactamente lo que el
// Documento 13 quiere impedir.
//
// ── Reprogramar es la operación normal ────────────────────────────────────
//
// El Documento 13 lo pide al cambiar horario, preferencias, estado de un
// hábito, pausa de un plan o cierre de sesión. Por eso la operación principal
// no es «añade un aviso» sino «que lo programado sea exactamente esto»: se
// calcula el conjunto que debería existir y se cancela lo que sobra. Una API
// de añadir y quitar deja restos en cuanto alguien se olvida de una llamada, y
// los restos aquí son avisos que suenan cuando ya no tocaba.
import { momentoDelDia } from '@shared/i18n/momentoDelDia';

import type { AvisoTocado } from './aperturaDeNotificacion';
import {
  contenidoVisible,
  DETALLE_POR_DEFECTO,
  type Asunto,
  type Detalle,
} from './contenidoVisible';
import { avisosParaProgramar, decidirAvisos } from './planDeAvisos';
import {
  LIMITES_MAXIMOS,
  SILENCIO_POR_DEFECTO,
  type Categoria,
  type HorarioSilencio,
  type Limites,
} from './politica';
import type { Recordatorio } from './programacion';
import type { LoSenalado, Permiso, PuertoNotificaciones } from './puertoNotificaciones';

/**
 * Lo que una pantalla pide que se recuerde. Nunca trae texto.
 *
 * Si lleva `dia` es porque se puede tocar a la mañana siguiente, y para entonces la próxima
 * vez ya es otra.
 */
export interface RecordatorioPedido extends LoSenalado {
  readonly recordatorio: Recordatorio;
  /** Un día en que ya está hecho: ese no hace falta. */
  readonly hechoEl?: string;
  /** El primer día en que toca, si lo que se repite todavía no ha empezado. */
  readonly desdeEl?: string;
  /** El último día en que toca, si lo que se repite tiene fin. */
  readonly hastaEl?: string;
  /** Tramos en que no toca, con los dos días incluidos. */
  readonly descansos?: readonly { readonly desde: string; readonly hasta: string }[];
  /** Si lo que se dice en su categoría no le vale. */
  readonly asunto?: Asunto;
  /** De cuándo es lo que se recuerda. Entre los de su tipo, los de antes tienen sitio antes. */
  readonly creadoEn?: string;
}

export interface Preferencias {
  readonly activas: boolean;
  /** Los tipos que no se quieren, aunque el interruptor general esté encendido. */
  readonly apagadas: ReadonlySet<Categoria>;
  readonly detalle: Detalle;
  readonly silencio: HorarioSilencio;
  readonly limites: Limites;
  readonly aceptaPromocionales: boolean;
}

/** Preferencias de partida: discretas y con el interruptor apagado. */
export const PREFERENCIAS_POR_DEFECTO: Preferencias = {
  activas: false,
  apagadas: new Set(),
  detalle: DETALLE_POR_DEFECTO,
  silencio: SILENCIO_POR_DEFECTO,
  limites: LIMITES_MAXIMOS,
  aceptaPromocionales: false,
};

export function crearServicioNotificaciones(puerto: PuertoNotificaciones) {
  /**
   * Las operaciones van de una en una.
   *
   * Guardar un hábito y encender los avisos llegan casi a la vez, y dos
   * reprogramaciones mezcladas dejan sonando lo que la primera puso y la
   * segunda acababa de quitar. Lo mismo al cerrar sesión con una a medias.
   */
  let turno: Promise<unknown> = Promise.resolve();
  function enTurno<T>(tarea: () => Promise<T>): Promise<T> {
    const resultado = turno.then(tarea);
    turno = resultado.catch(() => undefined);
    return resultado;
  }

  /**
   * El permiso actual, sin pedirlo.
   *
   * Pedirlo es una acción aparte y deliberada: el Documento 13 exige explicar
   * para qué **antes** de que salga el diálogo del sistema, porque quien lo
   * ve sin contexto dice que no y ya no hay segunda oportunidad.
   */
  const permiso = (): Promise<Permiso> => puerto.permisoActual();

  /** Pide el permiso. Quien llame ya ha explicado para qué sirve. */
  const pedirPermiso = (): Promise<Permiso> => puerto.pedirPermiso();

  /** Deja programado **exactamente** lo que corresponde a estos recordatorios. */
  function reprogramar(
    pedidos: readonly RecordatorioPedido[],
    preferencias: Preferencias,
  ): Promise<void> {
    return enTurno(async () => {
      const ahora = new Date();
      const avisos = avisosParaProgramar(
        decidirAvisos(pedidos, preferencias, ahora),
        preferencias,
        ahora,
      );
      const deberian = new Set(avisos.map((aviso) => aviso.id));

      for (const id of await puerto.programados()) {
        if (!deberian.has(id)) await puerto.cancelar(id);
      }
      for (const aviso of avisos) {
        // También los que ya estaban: el texto pudo cambiar de idioma o de
        // detalle, y programar el mismo identificador sustituye.
        await puerto.programar(aviso);
      }
    });
  }

  /**
   * Hace llegar un aviso de la agenda de muestra, para verlo y oírlo sin esperar a una cita.
   *
   * No mira el horario de silencio ni los límites: lo acaba de pedir quien tiene el
   * teléfono en la mano, y uno que no llegara le diría que los avisos no funcionan.
   */
  function probar(detalle: Detalle, ahora: Date = new Date()): Promise<void> {
    return enTurno(() =>
      puerto.probar({
        ...contenidoVisible('agenda', detalle, momentoDelDia(ahora)),
        minutoDelDia: ahora.getHours() * 60 + ahora.getMinutes(),
      }),
    );
  }

  /** Al cerrar sesión no debe quedar ni uno: son avisos sobre contenido. */
  const olvidarTodo = (): Promise<void> => enTurno(() => puerto.cancelarTodos());

  /** Avisa de cada aviso que alguien toca. Devuelve cómo dejar de escuchar. */
  const alTocar = (oyente: (tocado: AvisoTocado) => void): (() => void) => puerto.alTocar(oyente);

  return { permiso, pedirPermiso, reprogramar, probar, olvidarTodo, alTocar };
}

export type ServicioNotificaciones = ReturnType<typeof crearServicioNotificaciones>;
