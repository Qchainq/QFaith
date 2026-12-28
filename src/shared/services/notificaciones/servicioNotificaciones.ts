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
import type { AvisoTocado } from './aperturaDeNotificacion';
import { contenidoVisible, DETALLE_POR_DEFECTO, type Detalle } from './contenidoVisible';
import {
  esEspiritual,
  LIMITES_MAXIMOS,
  puedeEnviarse,
  SILENCIO_POR_DEFECTO,
  type Categoria,
  type HorarioSilencio,
  type Limites,
} from './politica';
import { MINUTOS_POR_DIA, type DiaSemana, type Recordatorio } from './programacion';
import type {
  AvisoProgramable,
  Cadencia,
  Permiso,
  PuertoNotificaciones,
} from './puertoNotificaciones';
import type { Ruta } from './cargaRemota';

/** Lo que una pantalla pide que se recuerde. Nunca trae texto. */
export interface RecordatorioPedido {
  readonly entidadId: string;
  readonly categoria: Categoria;
  readonly recordatorio: Recordatorio;
  readonly ruta: Ruta;
}

export interface Preferencias {
  readonly activas: boolean;
  readonly detalle: Detalle;
  readonly silencio: HorarioSilencio;
  readonly limites: Limites;
  readonly aceptaPromocionales: boolean;
}

/** Preferencias de partida: discretas y con el interruptor apagado. */
export const PREFERENCIAS_POR_DEFECTO: Preferencias = {
  activas: false,
  detalle: DETALLE_POR_DEFECTO,
  silencio: SILENCIO_POR_DEFECTO,
  limites: LIMITES_MAXIMOS,
  aceptaPromocionales: false,
};

/** Qué pasa con un recordatorio pedido. */
export interface Decision {
  readonly pedido: RecordatorioPedido;
  /** Vacío si no va a sonar. */
  readonly avisos: readonly AvisoProgramable[];
  /** Clave de i18n de por qué no suena. */
  readonly motivo?: string;
}

const TODA_LA_SEMANA: readonly DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];

function cadenciasDe({ repeticion }: Recordatorio): readonly Cadencia[] {
  return repeticion.tipo === 'semanal'
    ? repeticion.dias.map((dia) => ({ tipo: 'semanal', dia }))
    : [repeticion];
}

/**
 * Días de la semana en que puede sonar.
 *
 * Uno mensual cuenta en todos: el día 15 cae cada mes en uno distinto, y el
 * máximo diario es una promesa que se hace a la persona, no una media.
 */
const diasDe = ({ repeticion }: Recordatorio): readonly DiaSemana[] =>
  repeticion.tipo === 'semanal' ? repeticion.dias : TODA_LA_SEMANA;

/**
 * Identificador estable de un aviso.
 *
 * No lleva la hora a propósito: programarlo dos veces sustituye en lugar de
 * sumar, también cuando lo que cambia es la hora. Las tareas de fondo tienen
 * que ser idempotentes (Documento 13).
 */
const identificadorDe = (entidadId: string, cadencia: Cadencia): string =>
  ['qfaith/aviso', entidadId, cadencia.tipo, ...('dia' in cadencia ? [cadencia.dia] : [])].join(
    '/',
  );

/**
 * Decide qué recordatorios suenan y por qué no los demás.
 *
 * Es una función pura para que una pantalla pueda preguntar **antes de
 * guardar**. Un recordatorio que alguien pone y nunca suena, sin que nadie se
 * lo diga, es peor que no poder ponerlo.
 *
 * El máximo diario se cuenta aquí, sobre lo que quedaría programado cada día
 * de la semana. Tienen preferencia los que van antes en la lista.
 */
export function decidirAvisos(
  pedidos: readonly RecordatorioPedido[],
  preferencias: Preferencias,
): readonly Decision[] {
  const espiritualesPorDia = new Map<DiaSemana, number>();

  return pedidos.map((pedido) => {
    const { categoria, entidadId, recordatorio, ruta } = pedido;
    const { minutoDelDia } = recordatorio;
    if (!Number.isInteger(minutoDelDia) || minutoDelDia < 0 || minutoDelDia >= MINUTOS_POR_DIA) {
      return { pedido, avisos: [], motivo: 'notificaciones.errores.horaInvalida' };
    }

    const dias = diasDe(recordatorio);
    const visible = contenidoVisible(categoria, preferencias.detalle);
    const veredicto = puedeEnviarse({
      categoria,
      // Se valida la clave, que es lo que hay: el texto traducido no está
      // disponible aquí y meter i18n en este servicio lo ataría a la capa de
      // presentación. La revisión del lenguaje de los textos del catálogo se
      // hace sobre el catálogo, en sus propias pruebas.
      texto: visible.claveCuerpo,
      minutoLocal: minutoDelDia,
      silencio: preferencias.silencio,
      limites: preferencias.limites,
      consumo: {
        espiritualesHoy: Math.max(0, ...dias.map((dia) => espiritualesPorDia.get(dia) ?? 0)),
        // Nadie programa todavía resúmenes ni promocionales.
        resumenesHoy: 0,
        promocionalesEstaSemana: 0,
      },
      aceptaPromocionales: preferencias.aceptaPromocionales,
      notificacionesActivas: preferencias.activas,
    });
    if (!veredicto.aceptado) {
      return {
        pedido,
        avisos: [],
        ...(veredicto.motivo === undefined ? {} : { motivo: veredicto.motivo }),
      };
    }

    if (esEspiritual(categoria)) {
      for (const dia of dias) espiritualesPorDia.set(dia, (espiritualesPorDia.get(dia) ?? 0) + 1);
    }

    return {
      pedido,
      avisos: cadenciasDe(recordatorio).map((cadencia) => ({
        id: identificadorDe(entidadId, cadencia),
        categoria,
        claveTitulo: visible.claveTitulo,
        claveCuerpo: visible.claveCuerpo,
        minutoDelDia,
        cadencia,
        ruta,
        entidadId,
      })),
    };
  });
}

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
      const avisos = decidirAvisos(pedidos, preferencias).flatMap((decision) => decision.avisos);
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

  /** Al cerrar sesión no debe quedar ni uno: son avisos sobre contenido. */
  const olvidarTodo = (): Promise<void> => enTurno(() => puerto.cancelarTodos());

  /** Avisa de cada aviso que alguien toca. Devuelve cómo dejar de escuchar. */
  const alTocar = (oyente: (tocado: AvisoTocado) => void): (() => void) => puerto.alTocar(oyente);

  return { permiso, pedirPermiso, reprogramar, olvidarTodo, alTocar };
}

export type ServicioNotificaciones = ReturnType<typeof crearServicioNotificaciones>;
