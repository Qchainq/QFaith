// De lo que se quiere recordar, a lo que se le pide al teléfono.
//
// Son dos preguntas distintas y por eso van en dos pasos:
//
//   1. **Qué días suena cada cosa** (`decidirAvisos`). Se cuenta por días de verdad: el 15 de
//      marzo es uno, y no «todos los lunes». Así un aviso diario suena los días que tienen
//      sitio, en vez de callarse para siempre porque los lunes ya están llenos.
//   2. **Cómo se le pide al teléfono** (`avisosParaProgramar`), que solo sabe repetir «cada
//      día», «cada lunes» y «cada día 15», o sonar una vez.
//
// ── Repetir siempre que se pueda ──────────────────────────────────────────
//
// Lo que se repite sigue sonando aunque no se abra la aplicación en meses, y por eso es lo
// normal. Pero el teléfono no sabe saltarse un día: si un lunes concreto no toca —ya tiene el
// máximo, o el hábito ya está hecho hoy—, **solo los lunes** pasan a avisos sueltos, los de
// los próximos `DIAS_POR_DELANTE`. Los otros seis días se siguen repitiendo solos, y los
// lunes vuelven a hacerlo la próxima vez que se abra la aplicación. Nada se queda mudo por no
// abrirla unos días.
//
// ── Lo de la misma hora es un solo aviso ──────────────────────────────────
//
// Tres cosas a las ocho son un aviso que dice que hay varias, y no tres sonidos seguidos. Y
// como lo que se promete es no pasar de tantos avisos al día, cuenta como uno.
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { momentoDelMinuto } from '@shared/i18n/momentoDelDia';

import { contenidoVisible, type Detalle } from './contenidoVisible';
import { esEspiritual, puedeEnviarse } from './politica';
import {
  DIAS_POR_DELANTE,
  instanteDe,
  MINUTOS_POR_DIA,
  tocaEse,
  type DiaSemana,
  type MinutoDelDia,
  type Recordatorio,
} from './programacion';
import type { AvisoProgramable, Cadencia, LoSenalado } from './puertoNotificaciones';
import type { Preferencias, RecordatorioPedido } from './servicioNotificaciones';

/**
 * Los que se dejan puestos a la vez.
 *
 * Un iPhone guarda 64 de cada aplicación y descarta los demás sin decirlo. Se deja sitio
 * para el de muestra y algo de aire.
 */
export const MAXIMO_EN_EL_TELEFONO = 60;

/** Qué pasa con un recordatorio pedido. */
export interface Decision {
  readonly pedido: RecordatorioPedido;
  /**
   * Los días en que suena, de aquí a `DIAS_POR_DELANTE`. El que es de un solo día lo lleva
   * aunque caiga más lejos, y el que empieza más allá, su primero.
   */
  readonly dias: readonly string[];
  /** Los que le tocaban y ya tienen el máximo. */
  readonly sinSitio: readonly string[];
  /** Clave de i18n de por qué no suena ninguno. */
  readonly motivo?: string;
}

/** Los días que se miran, empezando por hoy. */
const porDelante = (ahora: Date): readonly string[] => {
  const hoy = diaDe(ahora.toISOString());
  return Array.from({ length: DIAS_POR_DELANTE }, (_, i) => moverDia(hoy, i));
};

/** Los espirituales que ya suenan cada día. Cuentan avisos: dos a la misma hora son uno. */
function crearCuenta(maximo: number) {
  const minutosDe = new Map<string, Set<MinutoDelDia>>();
  const queSeRepiten: Recordatorio[] = [];

  return {
    cabe(fecha: string, minuto: MinutoDelDia, lejos: boolean): boolean {
      const ocupados = new Set(minutosDe.get(fecha));
      // Más allá de lo que se mira no hay cuenta hecha: se saca de lo que se repite.
      if (lejos) {
        for (const uno of queSeRepiten) {
          if (tocaEse(uno.repeticion, fecha)) ocupados.add(uno.minutoDelDia);
        }
      }
      return ocupados.has(minuto) || ocupados.size < maximo;
    },
    /** `sigue`: si se seguirá repitiendo más allá de lo que se mira. */
    anotar(recordatorio: Recordatorio, dias: readonly string[], sigue: boolean): void {
      const { minutoDelDia, repeticion } = recordatorio;
      if (repeticion.tipo !== 'unica' && sigue) queSeRepiten.push(recordatorio);
      for (const fecha of dias) {
        const suyos = minutosDe.get(fecha) ?? new Set();
        minutosDe.set(fecha, suyos.add(minutoDelDia));
      }
    },
  };
}

/** Si le toca ese día: por lo que se repite, y porque ya ha empezado, no ha acabado ni descansa. */
const leTocaEl = (
  { recordatorio, desdeEl = '', hastaEl, descansos = [] }: RecordatorioPedido,
  dia: string,
): boolean =>
  tocaEse(recordatorio.repeticion, dia) &&
  dia >= desdeEl &&
  (hastaEl === undefined || dia <= hastaEl) &&
  !descansos.some(({ desde, hasta }) => dia >= desde && dia <= hasta);

/**
 * El primero de lo que empieza más allá de lo que se mira. Basta con ese: al tocarlo se abre la
 * aplicación, y para entonces ya se ven los demás.
 */
const suPrimerDia = (pedido: RecordatorioPedido, desdeEl: string): readonly string[] =>
  Array.from({ length: DIAS_POR_DELANTE }, (_, i) => moverDia(desdeEl, i))
    .filter((dia) => leTocaEl(pedido, dia))
    .slice(0, 1);

const seOye = (fecha: string, minutoDelDia: MinutoDelDia, ahora: Date): boolean =>
  instanteDe(fecha, minutoDelDia) > ahora;

/**
 * Decide qué días suena cada recordatorio, y por qué no los demás.
 *
 * Es una función pura para que una pantalla pueda preguntar **antes de guardar**. Un
 * recordatorio que alguien pone y nunca suena, sin que nadie se lo diga, es peor que no poder
 * ponerlo. Tienen preferencia los que van antes en la lista.
 */
export function decidirAvisos(
  pedidos: readonly RecordatorioPedido[],
  preferencias: Preferencias,
  ahora: Date = new Date(),
): readonly Decision[] {
  const proximos = porDelante(ahora);
  const [hoy = ''] = proximos;
  const ultimo = proximos.at(-1) ?? '';
  const cuenta = crearCuenta(preferencias.limites.espiritualesAlDia);

  return pedidos.map((pedido): Decision => {
    const { categoria, desdeEl = '', hastaEl, hechoEl, recordatorio } = pedido;
    const { minutoDelDia, repeticion } = recordatorio;
    const callado = (motivo: string, sinSitio: readonly string[] = []): Decision => ({
      pedido,
      dias: [],
      sinSitio,
      motivo,
    });
    if (!Number.isInteger(minutoDelDia) || minutoDelDia < 0 || minutoDelDia >= MINUTOS_POR_DIA) {
      return callado('notificaciones.errores.horaInvalida');
    }

    const { aceptado, motivo = '' } = puedeEnviarse({
      categoria,
      // Se valida la clave, que es lo que hay: el texto traducido no está disponible aquí y
      // meter i18n en este servicio lo ataría a la capa de presentación. El lenguaje de los
      // textos del catálogo se revisa sobre el catálogo, en sus propias pruebas.
      texto: contenidoVisible(categoria, preferencias.detalle, momentoDelMinuto(minutoDelDia))
        .claveCuerpo,
      minutoLocal: minutoDelDia,
      silencio: preferencias.silencio,
      limites: preferencias.limites,
      // Aquí se pregunta si puede sonar alguna vez. Los de cada día se cuentan después, y
      // nadie programa todavía resúmenes ni promocionales.
      consumo: { espiritualesHoy: 0, resumenesHoy: 0, promocionalesEstaSemana: 0 },
      aceptaPromocionales: preferencias.aceptaPromocionales,
      notificacionesActivas: preferencias.activas,
      apagadas: preferencias.apagadas,
    });

    if (repeticion.tipo === 'unica' && !seOye(repeticion.fecha, minutoDelDia, ahora)) {
      // El de esta mañana ya ha sonado: hoy queda uno menos.
      if (aceptado && esEspiritual(categoria) && repeticion.fecha === hoy) {
        cuenta.anotar(recordatorio, [hoy], false);
      }
      return callado('notificaciones.errores.yaPaso');
    }
    if (!aceptado) return callado(motivo);

    const leTocan = (
      repeticion.tipo === 'unica'
        ? [repeticion.fecha]
        : desdeEl > ultimo
          ? suPrimerDia(pedido, desdeEl)
          : proximos.filter((dia) => leTocaEl(pedido, dia))
    )
      // Lo que ya está hecho no hace falta recordarlo. Si había sonado antes, sonó.
      .filter((dia) => dia !== hechoEl || !seOye(dia, minutoDelDia, ahora));
    if (!esEspiritual(categoria)) return { pedido, dias: leTocan, sinSitio: [] };

    // Del de esta mañana ya no hay nada que decidir: vuelve a tocar mañana.
    const conSitio = (dia: string): boolean =>
      !seOye(dia, minutoDelDia, ahora) || cuenta.cabe(dia, minutoDelDia, dia > ultimo);
    const dias = leTocan.filter(conSitio);
    const sinSitio = leTocan.filter((dia) => !conSitio(dia));
    if (dias.length === 0 && sinSitio.length > 0) {
      return callado('notificaciones.errores.limiteAlcanzado', sinSitio);
    }
    const sigue = (hastaEl === undefined || hastaEl > ultimo) && desdeEl <= ultimo;
    cuenta.anotar(recordatorio, dias, sigue);
    return { pedido, dias, sinSitio };
  });
}

// ── Lo que se le pide al teléfono ────────────────────────────────────────

interface Puesto {
  readonly cadencia: Cadencia;
  /** De qué avisa. Más de uno, si son a la misma hora. */
  readonly pedidos: readonly RecordatorioPedido[];
}

const LA_SEMANA: readonly DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];

const cadaSemana = ({ recordatorio: { repeticion } }: RecordatorioPedido): boolean =>
  repeticion.tipo === 'diaria' || repeticion.tipo === 'semanal';

/** Lo de una misma hora, con lo que se repite tan junto como se pueda. */
function cadenciasDe(
  suyas: readonly Decision[],
  proximos: readonly string[],
  sePuedeOir: (fecha: string) => boolean,
): readonly Puesto[] {
  const quienesEl = new Map<string, RecordatorioPedido[]>();
  for (const { pedido, dias } of suyas) {
    for (const dia of dias) quienesEl.set(dia, [...(quienesEl.get(dia) ?? []), pedido]);
  }
  const el = (fecha: string): readonly RecordatorioPedido[] => quienesEl.get(fecha) ?? [];
  const iguales = (
    unos: readonly RecordatorioPedido[],
    otros: readonly RecordatorioPedido[],
  ): boolean => unos.length === otros.length && unos.every((uno, i) => uno === otros[i]);
  /** Los de esos días, si son siempre los mismos y todos se repiten así. */
  const losDeSiempre = (
    fechas: readonly string[],
    seRepiteAsi: (pedido: RecordatorioPedido) => boolean,
  ): readonly RecordatorioPedido[] => {
    const [primera = '', ...demas] = fechas;
    const pedidos = el(primera);
    return pedidos.every(seRepiteAsi) && demas.every((fecha) => iguales(el(fecha), pedidos))
      ? pedidos
      : [];
  };

  const puestos: Puesto[] = [];
  /** Los que ya cubre algo que se repite solo. */
  const cubiertos = new Set<string>();

  const diasDelMes = new Set(
    suyas.flatMap(({ pedido: { recordatorio } }) =>
      recordatorio.repeticion.tipo === 'mensual' ? [recordatorio.repeticion.dia] : [],
    ),
  );
  for (const dia of diasDelMes) {
    const fechas = proximos.filter((fecha) => tocaEse({ tipo: 'mensual', dia }, fecha));
    const pedidos = losDeSiempre(fechas, (uno) => uno.recordatorio.repeticion.tipo === 'mensual');
    if (pedidos.length === 0) continue;
    puestos.push({ cadencia: { tipo: 'mensual', dia }, pedidos });
    for (const fecha of fechas) cubiertos.add(fecha);
  }

  const semanales = LA_SEMANA.flatMap((dia): readonly (Puesto & { readonly dia: DiaSemana })[] => {
    const fechas = proximos.filter(
      (fecha) => diaDeLaSemanaDe(fecha) === dia && !cubiertos.has(fecha),
    );
    const pedidos = losDeSiempre(fechas, cadaSemana);
    if (pedidos.length === 0) return [];
    for (const fecha of fechas) cubiertos.add(fecha);
    return [{ dia, cadencia: { tipo: 'semanal', dia }, pedidos }];
  });
  const [lunes] = semanales;
  // Los siete iguales son cada día: uno solo, que son menos que guardar.
  const cadaDia =
    lunes !== undefined &&
    semanales.length === LA_SEMANA.length &&
    semanales.every(({ pedidos }) => iguales(pedidos, lunes.pedidos));
  if (cadaDia) puestos.push({ cadencia: { tipo: 'diaria' }, pedidos: lunes.pedidos });
  else puestos.push(...semanales.map(({ cadencia, pedidos }) => ({ cadencia, pedidos })));

  for (const [fecha, pedidos] of quienesEl) {
    if (cubiertos.has(fecha) || !sePuedeOir(fecha)) continue;
    puestos.push({ cadencia: { tipo: 'unica', fecha }, pedidos });
  }
  return puestos;
}

/**
 * Identificador estable de un aviso.
 *
 * No lleva la hora a propósito: programarlo dos veces sustituye en lugar de sumar, también
 * cuando lo que cambia es la hora. Las tareas de fondo tienen que ser idempotentes
 * (Documento 13).
 *
 * El día sí, también el de lo que suena una sola vez: una cita que se repite pide uno suelto
 * para cada vez, y sin el día solo quedaría el último. El de varias cosas juntas no es de
 * ninguna: se le conoce por su hora, y a una hora solo hay uno.
 */
const identificadorDe = (quien: string, cadencia: Cadencia): string => {
  const cuando = 'dia' in cadencia ? [cadencia.dia] : 'fecha' in cadencia ? [cadencia.fecha] : [];
  return ['qfaith/aviso', quien, cadencia.tipo, ...cuando].join('/');
};

const loSenalado = ({ ruta, entidadId, categoria, dia }: RecordatorioPedido): LoSenalado => ({
  ruta,
  entidadId,
  categoria,
  ...(dia === undefined ? {} : { dia }),
});

function comoAviso(
  { cadencia, pedidos }: Puesto,
  minutoDelDia: MinutoDelDia,
  detalle: Detalle,
): AvisoProgramable | undefined {
  const [primero, ...demas] = pedidos;
  if (primero === undefined) return undefined;
  const momento = momentoDelMinuto(minutoDelDia);
  const comun = { minutoDelDia, cadencia };
  if (demas.length === 0) {
    return {
      id: identificadorDe(primero.entidadId, cadencia),
      ...loSenalado(primero),
      ...contenidoVisible(primero.categoria, detalle, momento, primero.asunto),
      ...comun,
    };
  }
  const { categoria } = primero;
  const todosIguales = demas.every((otro) => otro.categoria === categoria);
  const algunaCita = pedidos.some((uno) => uno.categoria === 'agenda');
  const algunPago = pedidos.some((uno) => uno.categoria === 'finanzas');
  return {
    id: identificadorDe(`juntos/${minutoDelDia}`, cadencia),
    ...loSenalado(primero),
    // Si una es de la agenda suena como las de la agenda: callarla porque a esa hora también
    // toca orar sería perder la cita.
    categoria: algunaCita
      ? 'agenda'
      : algunPago
        ? 'finanzas'
        : todosIguales
          ? categoria
          : 'resumen',
    ...contenidoVisible(
      todosIguales && detalle === 'area' ? categoria : 'resumen',
      detalle,
      momento,
    ),
    ...comun,
    junto: pedidos.map(loSenalado),
  };
}

/**
 * Lo que tiene que haber puesto en el teléfono para que suene lo decidido.
 *
 * Si no cupiera todo se quedan fuera los sueltos que más lejos caen: se vuelven a poner al
 * abrir la aplicación, mucho antes de que les toque.
 */
export function avisosParaProgramar(
  decisiones: readonly Decision[],
  { detalle }: Pick<Preferencias, 'detalle'>,
  ahora: Date = new Date(),
): readonly AvisoProgramable[] {
  const proximos = porDelante(ahora);
  const aCadaHora = new Map<MinutoDelDia, Decision[]>();
  for (const decision of decisiones) {
    if (decision.dias.length === 0) continue;
    const { minutoDelDia } = decision.pedido.recordatorio;
    aCadaHora.set(minutoDelDia, [...(aCadaHora.get(minutoDelDia) ?? []), decision]);
  }

  const todos = [...aCadaHora].flatMap(([minuto, suyas]) =>
    cadenciasDe(suyas, proximos, (fecha) => seOye(fecha, minuto, ahora)).flatMap(
      (puesto) => comoAviso(puesto, minuto, detalle) ?? [],
    ),
  );
  /** Lo que se repite, delante; y lo suelto, por orden. */
  const turno = ({ cadencia, minutoDelDia }: AvisoProgramable): number =>
    cadencia.tipo === 'unica' ? instanteDe(cadencia.fecha, minutoDelDia).getTime() : 0;
  return todos.sort((uno, otro) => turno(uno) - turno(otro)).slice(0, MAXIMO_EN_EL_TELEFONO);
}
