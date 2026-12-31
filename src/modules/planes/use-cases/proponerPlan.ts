// De lo que se elige al plan que sale: cuántas lecturas, de cuánto y hasta cuándo.
//
// Lo usan la pantalla de crear y la de ajustar, cada vez que se toca algo: todo se calcula en
// el teléfono y al momento. Nada de aquí guarda nada.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';
import { nombreDeLibro } from '@shared/services/contenido/referencia';

import {
  calendarioDelPlan,
  contarDiasDeLectura,
  cuandoTermina,
  desdeCuandoSeLee,
  finDelPlazo,
  type DiasDeLectura,
  type Plazo,
} from '../models/calendarioDelPlan';
import { capitulosDe, minutosDe, minutosDeMedia } from '../models/lectura';
import { nombreQueCabe, type Eleccion, type Orden } from '../models/planPropio';
import {
  contarCapitulos,
  maximoDeLecturas,
  ponerEnOrden,
  repartir,
  repartirDeNuevo,
} from '../models/reparto';

/** Un plan que todavía no existe, contado para decidirse: «unos 3 capítulos, 15 min cada día». */
export interface Propuesta {
  readonly lecturas: readonly string[];
  /** De media, redondeados. Al menos uno. */
  readonly capitulosAlDia: number;
  /** De media sale uno, pero unos días tocan dos: «un capítulo» no sería verdad. */
  readonly unoODos: boolean;
  readonly minutosAlDia: number;
  /** Una hora o más cada vez. Se dice, por si se quiere más tiempo. */
  readonly esMucho: boolean;
  /** Hacia cuándo se termina. */
  readonly termina: string;
  /** Se ha pedido más tiempo del que da de sí: acaba antes, con un capítulo cada día. */
  readonly sobraTiempo: boolean;
  /**
   * Con qué días de la semana sí duraría lo que se ha pedido, si sobra tiempo y los hay: el
   * Nuevo Testamento son 260 capítulos, y leyendo de lunes a viernes llena el año.
   */
  readonly conEstosDias: readonly number[] | null;
}

const deMedia = (lecturas: readonly string[]): number => {
  const capitulos = lecturas.reduce((suma, lectura) => suma + capitulosDe(lectura).length, 0);
  return Math.max(1, Math.round(capitulos / Math.max(1, lecturas.length)));
};

const DEMASIADO_MIN = 60;

/** Cuánto pide cada vez, dicho como se va a decir. */
export function cuantoPide(
  lecturas: readonly string[],
): Pick<Propuesta, 'capitulosAlDia' | 'unoODos' | 'minutosAlDia' | 'esMucho'> {
  const capitulosAlDia = deMedia(lecturas);
  const minutosAlDia = minutosDeMedia(lecturas);
  return {
    capitulosAlDia,
    unoODos: capitulosAlDia === 1 && lecturas.some((una) => capitulosDe(una).length > 1),
    minutosAlDia,
    esMucho: minutosAlDia >= DEMASIADO_MIN,
  };
}

/** Lo que se perdona al llenar un plazo: por un día de menos no se cambia de idea. */
const HOLGURA = 0.03;

/** Los cuatro Evangelios son 89 capítulos: en 90 días, a nadie le sobra tiempo. */
const sobranDias = (pedidas: number, tope: number): boolean => pedidas > tope * (1 + HOLGURA);

/** De lunes en adelante, los más que dejen que lo elegido dure todo el plazo. */
function diasQueLoLlenan(
  {
    desde,
    hasta,
    tope,
    descansos,
  }: {
    readonly desde: string;
    readonly hasta: string;
    readonly tope: number;
    readonly descansos: DiasDeLectura['descansos'];
  },
  ahora: readonly number[],
): readonly number[] | null {
  for (let cuantos = ahora.length - 1; cuantos >= 1; cuantos -= 1) {
    const dias = ahora.slice(0, cuantos);
    const caben = contarDiasDeLectura(desde, hasta, { dias, descansos });
    if (caben <= tope * (1 + HOLGURA)) return caben >= tope * (1 - HOLGURA) ? dias : null;
  }
  return null;
}

/**
 * Lo que saldría con lo que se ha elegido hasta ahora. `null` si no hay ningún libro, ningún
 * día en que leer, o se quiere acabar antes de empezar.
 */
export function proponer(pedido: {
  readonly libros: readonly string[];
  readonly orden: Orden;
  readonly plazo: Plazo;
  readonly dias: readonly number[];
  readonly empieza: string;
}): Propuesta | null {
  const { orden, plazo, dias, empieza } = pedido;
  const libros = ponerEnOrden(pedido.libros);
  const tope = maximoDeLecturas(libros, orden);
  const hasta = finDelPlazo(empieza, plazo);
  if (tope === 0 || dias.length === 0 || (hasta !== null && hasta < empieza)) return null;

  const desde = desdeCuandoSeLee({ hoy: empieza, leidoHoy: false, dias });
  const pedidas = cuantasCaben({
    desde,
    // El plazo corre desde que se empieza, aunque el primer día de lectura sea el lunes.
    hasta,
    alDia: plazo.clase === 'alDia' ? plazo.capitulos : null,
    capitulos: contarCapitulos(libros),
    dias,
  });
  const lecturas = repartir({ libros, orden, cuantas: pedidas });
  return contada({ lecturas, pedidas, tope, desde, hasta, dias });
}

function cuantasCaben(parametros: {
  readonly desde: string;
  readonly hasta: string | null;
  readonly alDia: number | null;
  readonly capitulos: number;
  readonly dias: readonly number[];
}): number {
  const { desde, hasta, alDia, capitulos, dias } = parametros;
  if (hasta === null) return Math.ceil(capitulos / Math.max(1, alDia ?? 1));
  // Un plazo que no da ni para un día se lee en uno.
  return Math.max(1, contarDiasDeLectura(desde, hasta, { dias }));
}

function contada(parametros: {
  readonly lecturas: readonly string[];
  readonly pedidas: number;
  readonly tope: number;
  readonly desde: string;
  readonly hasta: string | null;
  readonly dias: readonly number[];
}): Propuesta {
  const { lecturas, pedidas, tope, desde, hasta, dias } = parametros;
  const sobraTiempo = sobranDias(pedidas, tope);
  const calendario = calendarioDelPlan({
    pendientes: lecturas.map((_, i) => i + 1),
    hoy: desde,
    leidoHoy: false,
    dias,
  });
  return {
    lecturas,
    ...cuantoPide(lecturas),
    termina: cuandoTermina(calendario) ?? desde,
    sobraTiempo,
    conEstosDias:
      sobraTiempo && hasta !== null
        ? diasQueLoLlenan({ desde, hasta, tope, descansos: undefined }, dias)
        : null,
  };
}

// ── Las fichas de «¿En cuánto tiempo?» ───────────────────────────────────

const dias = (cuantos: number): Plazo => ({ clase: 'dias', cuantos });
const semanas = (cuantos: number): Plazo => ({ clase: 'semanas', cuantos });
const meses = (cuantos: number): Plazo => ({ clase: 'meses', cuantos });
const anos = (cuantos: number): Plazo => ({ clase: 'anos', cuantos });

const PLAZOS_DE: Readonly<Partial<Record<Eleccion['tipo'], readonly Plazo[]>>> = {
  biblia: [anos(1), anos(2), anos(3)],
  nuevo: [dias(90), meses(6), anos(1)],
  antiguo: [meses(6), anos(1), anos(2)],
  evangelios: [dias(30), dias(60), dias(90)],
  salmosYProverbios: [dias(60), dias(90), meses(6)],
};

/** De menos a más, con los días que duran más o menos. */
const POR_TAMANO: readonly (readonly [plazo: Plazo, enDias: number])[] = [
  [semanas(1), 7],
  [semanas(2), 14],
  [semanas(4), 28],
  [dias(60), 60],
  [dias(90), 90],
  [meses(6), 182],
  [anos(1), 365],
  [anos(2), 730],
  [anos(3), 1095],
];

/** Más de esto al día no se propone solo. Quien lo quiera lo pone en «Otro». */
const COMODO = 25;

/**
 * Tres tiempos que van bien con lo elegido, de menos a más. En uno muy corto pueden ser menos.
 */
export function plazosPara({ tipo, libros }: Eleccion): readonly Plazo[] {
  const suyos = PLAZOS_DE[tipo];
  if (suyos !== undefined) return suyos;

  const capitulos = contarCapitulos(libros);
  if (capitulos === 0) return [];
  const caben = POR_TAMANO.filter(([, enDias]) => enDias <= capitulos);
  const total = repartir({ libros, orden: 'seguido', cuantas: 1 }).flatMap(capitulosDe);
  const comodos = caben.filter(([, enDias]) => minutosDe(total) / enDias <= COMODO);
  const propuestos = comodos.slice(0, 3).map(([plazo]) => plazo);
  // Un capítulo al día siempre es una buena idea, y en un libro corto quizá la única.
  return propuestos.length < 3 && !caben.some(([, enDias]) => enDias === capitulos)
    ? [...propuestos, dias(capitulos)]
    : propuestos;
}

/** El que sale marcado: el de en medio de las fichas de más de dos, que no agobia ni se eterniza. */
export function plazoDeEntrada(eleccion: Eleccion): Plazo | null {
  const plazos = plazosPara(eleccion);
  // De la Biblia entera, el año: es lo que casi todo el mundo viene a buscar.
  return (eleccion.tipo === 'biblia' ? plazos[0] : plazos[Math.floor(plazos.length / 2)]) ?? null;
}

/**
 * El menor de esos tiempos en el que se lee con calma, para quien ha pedido demasiado en poco.
 * `null` si no lo hay.
 */
export const plazoConCalma = (
  eleccion: Eleccion,
  pedido: Pick<Parameters<typeof proponer>[0], 'orden' | 'dias' | 'empieza'>,
): Plazo | null =>
  plazosPara(eleccion).find(
    (plazo) => proponer({ ...pedido, libros: eleccion.libros, plazo })?.esMucho === false,
  ) ?? null;

// ── Cambiar de ritmo ─────────────────────────────────────────────────────

/** Cómo está un plan en el momento de cambiarlo. */
export interface ParaReajustar extends DiasDeLectura {
  readonly lecturas: readonly string[];
  readonly orden: Orden;
  readonly diaActual: number;
  /** Las que tienen algo apuntado: leídas, a medias o con algo escrito. */
  readonly conAlgo: readonly number[];
  readonly leidas: ReadonlySet<number>;
  readonly hoy: string;
  readonly leidoHoy: boolean;
  readonly empieza?: string | null | undefined;
}

/**
 * Vuelve a repartir lo que queda, para acabar en un plazo o a otro ritmo.
 *
 * **Lo que ya tiene algo apuntado no se mueve**, ni lo de antes: lo que se escribió va con el
 * número de su lectura, y moverlo lo pondría debajo de otro pasaje. Solo cambia de ahí en
 * adelante. `null` si ya no queda nada que mover.
 */
export function reajustar(plan: ParaReajustar, plazo: Plazo): Propuesta | null {
  const { lecturas, orden, diaActual, conAlgo, leidas, descansos } = plan;
  const fijas = Math.min(lecturas.length, Math.max(diaActual - 1, ...conAlgo));
  const porMover = lecturas.slice(fijas);
  if (porMover.length === 0 || plan.dias.length === 0) return null;

  // Las que se quedan como están y aún no se han leído también gastan días.
  const antes = lecturas.flatMap((_, i) => {
    const numero = i + 1;
    return numero >= diaActual && numero <= fijas && !leidas.has(numero) ? [numero] : [];
  });
  const desde = desdeCuandoSeLee(plan);
  const hasta = finDelPlazo(plan.hoy, plazo);
  const capitulos = porMover.reduce((suma, una) => suma + capitulosDe(una).length, 0);
  const pedidas =
    plazo.clase === 'alDia' || hasta === null
      ? Math.ceil(capitulos / Math.max(1, plazo.clase === 'alDia' ? plazo.capitulos : 1))
      : contarDiasDeLectura(desde, hasta, plan) - antes.length;
  const tope = maximoAlRepartir(porMover, orden);
  const nuevas = repartirDeNuevo({ lecturas: porMover, orden, cuantas: Math.max(1, pedidas) });

  const calendario = calendarioDelPlan({
    ...plan,
    pendientes: [...antes, ...nuevas.map((_, i) => fijas + i + 1)],
  });
  const sobraTiempo = sobranDias(pedidas, tope);
  return {
    lecturas: [...lecturas.slice(0, fijas), ...nuevas],
    ...cuantoPide(nuevas),
    termina: cuandoTermina(calendario) ?? desde,
    sobraTiempo,
    conEstosDias:
      sobraTiempo && hasta !== null
        ? diasQueLoLlenan({ desde, hasta, tope: tope + antes.length, descansos }, plan.dias)
        : null,
  };
}

const maximoAlRepartir = (lecturas: readonly string[], orden: Orden): number =>
  repartirDeNuevo({ lecturas, orden, cuantas: Infinity }).length;

/** Cuántos capítulos toca ahora cada vez, de media. Para ir a más o a menos desde ahí. */
export const ritmoDe = (lecturas: readonly string[]): number => deMedia(lecturas);

// ── El nombre ────────────────────────────────────────────────────────────

/** Con más, ya no se nombran uno a uno. */
const LIBROS_QUE_SE_NOMBRAN = 3;

/** «Nuevo Testamento», «Rut y Ester», «8 libros de la Biblia». */
export function nombreDeLoElegido(
  t: TFunction,
  idioma: string,
  { tipo, libros }: Eleccion,
): string {
  if (tipo !== 'libros') return t(`planes.queLeer.${tipo}`);
  return libros.length > LIBROS_QUE_SE_NOMBRAN
    ? t('planes.queLeer.variosLibros', { count: libros.length })
    : enumerar(
        libros.map((libro) => nombreDeLibro(t, libro)),
        idioma,
      );
}

/**
 * El nombre que se pone solo: «Nuevo Testamento en 6 meses». Se puede cambiar por otro.
 *
 * Con `null` se dice solo qué se lee: el tiempo que se pidió no es el que va a durar.
 */
export function nombreParaElPlan(
  t: TFunction,
  idioma: string,
  eleccion: Eleccion,
  plazo: Plazo | null,
): string {
  const que = nombreDeLoElegido(t, idioma, eleccion);
  const nombre =
    plazo === null || plazo.clase === 'hasta' || plazo.clase === 'alDia'
      ? que
      : t(`planes.nombrePuesto.${plazo.clase}`, { que, count: plazo.cuantos });
  return nombreQueCabe(nombre);
}

const CON_NUMERO = ['dias', 'semanas', 'meses', 'anos'] as const;

/** Si es uno de los que se ponen solos. Del que escribe la persona no se toca nada. */
export function esNombrePuesto(
  t: TFunction,
  idioma: string,
  eleccion: Eleccion,
  nombre: string,
): boolean {
  if (nombre === nombreParaElPlan(t, idioma, eleccion, null)) return true;
  // El número del tiempo va detrás de lo que se lee, que también puede llevar uno: «1 Juan».
  const cuantos = Number(/(\d+)\D*$/.exec(nombre)?.[1] ?? 0);
  return (
    cuantos > 0 &&
    CON_NUMERO.some((clase) => nombre === nombreParaElPlan(t, idioma, eleccion, { clase, cuantos }))
  );
}
