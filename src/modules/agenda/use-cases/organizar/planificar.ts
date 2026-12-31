// Poner cada cosa en su sitio de una semana.
//
// **Primero lo que se suele quedar sin sitio.** Quien vive apagando incendios llena la semana de
// urgencias, y lo demás va donde sobre: nunca sobra. Aquí se aparta antes el tiempo con Dios,
// después el de la familia, después preparar lo que se va a enseñar, después las personas, y al
// final lo pendiente. Lo que ya tiene hora no se mueve.
//
// Es una propuesta: no guarda nada, y con lo mismo sale siempre lo mismo. Lo que se quita o se
// cambia de sitio se dice en `ajustes`, y se vuelve a calcular con ello. Lo que no cabe se
// devuelve aparte, para decirlo con calma: una semana tiene las horas que tiene.
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import type { Prioridad, Repeticion } from '@shared/services/contenido/agenda';

import { SIN_ORGANIZAR, type BorradorApunte } from '../../models/apunte';
import { DIAS_DE_LA_SEMANA } from '../../models/organizacion';
import { claveDe, type Renglon } from '../../models/renglon';
import { diasEntre } from '../../models/repeticion';
import { choquesCon, type Choque } from './choques';
import {
  comoHueco,
  dondeCabe,
  libreEse,
  MOMENTOS,
  RATO_DE_CADA_MOMENTO,
  type Donde,
  type Horario,
  type Hueco,
  type Momento,
} from './huecos';
import { loOcupado, type Dias } from './ocupado';
import { aCuartos, enHora, enMinutos, FIN_DEL_DIA, loQueDura } from './ratos';

/** De qué pregunta sale, en el orden en que se le busca sitio. */
export const DE_DONDE_SALE = [
  'compromiso',
  'dios',
  'familia',
  'ensenanza',
  'persona',
  'pendiente',
] as const;
export type DeDondeSale = (typeof DE_DONDE_SALE)[number];

export interface PorPoner {
  /** La misma cada vez que se calcula: con ella se ajusta. */
  readonly clave: string;
  readonly de: DeDondeSale;
  /** Lo que se guarda, sin cuándo. Con `id`, algo que ya estaba y se cambia de día. */
  readonly borrador: Omit<BorradorApunte, 'fecha' | 'hora' | 'fechaFin' | 'horaFin' | 'repeticion'>;
  /** Lo que necesita. */
  readonly minutos: number;
  /** Los días en que puede ir, por orden de preferencia. */
  readonly dias: readonly string[];
  readonly momento?: Momento | null;
  /** Cerca de qué hora queda bien, en minutos. Si no puede ser, la que haya. */
  readonly cerca?: number;
  /** A qué hora se quiere, si se ha dicho. `null`, todo el día. */
  readonly hora?: string | null;
  /** Es de varios días a la misma hora: una cosa, y no una por día. */
  readonly aLaVez?: {
    readonly cadaSemana: boolean;
    readonly hasta: string;
    /**
     * De 1, lunes, a 7, domingo: los de cada semana. El miércoles ya no queda lunes en esta, y
     * de las que vienen sí.
     */
    readonly cuales?: readonly number[];
  };
  /** Se ha dicho entero: dura varios días, o se repite. `dias` son los que se ven aquí. */
  readonly talCual?: {
    readonly fecha: string;
    readonly fechaFin: string | null;
    /** A la que acaba. Si dura varios días, la del último, y puede no haberse dicho. */
    readonly horaFin: string | null;
    readonly repeticion: Repeticion | null;
  };
  /** Se hace ese día, a la hora que sea, o a la que ya tenía. */
  readonly sinHora?: true;
  readonly suHora?: string | null;
  /** La que tiene que ir antes. */
  readonly despuesDe?: readonly string[];
}

/** Lo que se ha cambiado a mano de la propuesta. */
export interface Ajuste {
  readonly quitada?: boolean | undefined;
  readonly dia?: string | undefined;
  readonly hora?: string | undefined;
}
export type Ajustes = Readonly<Record<string, Ajuste>>;

export interface Propuesta {
  readonly clave: string;
  readonly de: DeDondeSale;
  readonly borrador: BorradorApunte;
  /** Los días en que cae. Uno, menos lo que se repite. */
  readonly dias: readonly string[];
  /** Los que tiene con lo demás, para decirlos. Solo pasa si la hora la ha puesto alguien. */
  readonly choques: readonly Choque[];
  /** Se puede llevar a otro día. Lo que es de varios, no: no se sabría cuál. */
  readonly seMueve: boolean;
}

/** Lo que no se ha puesto, con lo que hace falta para decirlo y para ponerlo a mano. */
export type SinPoner = Pick<PorPoner, 'clave' | 'de' | 'borrador' | 'minutos'> &
  Pick<Propuesta, 'seMueve'>;

export interface Plan {
  readonly propuestas: readonly Propuesta[];
  readonly sinSitio: readonly SinPoner[];
  /** Lo que se ha dicho que esta semana no. */
  readonly quitadas: readonly SinPoner[];
  /** Lo que ya había, con lo propuesto en su sitio. */
  readonly dias: Dias;
}

/** Dos visitas el mismo día ya es un día lleno. */
const PERSONAS_AL_DIA = 2;
/** Con esto se llena de cosas lo que queda libre: el resto es para lo que surja. */
const LO_QUE_SE_LLENA = 0.6;

/** Para menos no hace falta apartar nada, y más de dos horas seguidas no se aguantan. */
const RATO_MINIMO = 30;
const RATO_MAXIMO = 120;
const RATO_EN_BLANCO = {
  ...SIN_ORGANIZAR,
  clase: 'cita',
  bloque: 'pendientes',
  lugar: '',
  notas: '',
  aviso: 10,
  acuerdoDe: '',
  encargadaA: '',
} as const;

const PESO: Readonly<Record<Prioridad, number>> = { urgente: 0, importante: 1, normal: 2, baja: 3 };
const pesoDe = ({ borrador }: PorPoner): number => PESO[borrador.prioridad ?? 'normal'];

/** El que dura varios días: cuál es ese, y de cuántos. */
function tramoDe({ talCual }: PorPoner, dia: string): Renglon['tramo'] {
  if (talCual === undefined || talCual.fechaFin === null) return null;
  const { fecha, fechaFin, repeticion } = talCual;
  // Un retiro de tres días todos los meses casi no existe: aquí se ve solo en su primer día.
  if (repeticion !== null) return null;
  return { cual: diasEntre(fecha, dia) + 1, de: diasEntre(fecha, fechaFin) + 1 };
}

/** Lo que dura varios días acaba el último a la hora que se dijo, empiece a la que empiece. */
const suFin = ({ talCual }: PorPoner, hueco: Hueco | null): string | null =>
  talCual === undefined || talCual.fechaFin === null ? (hueco?.horaFin ?? null) : talCual.horaFin;

/** Como lo enseña la agenda. Con la clave de identificador: todavía no tiene otro. */
function comoRenglon(una: PorPoner, dia: string, hueco: Hueco | null): Renglon {
  const { clave, borrador } = una;
  const { clase, titulo, lugar, ambito, bloque, traslado, lleva, prioridad } = borrador;
  const tramo = tramoDe(una, dia);
  // Un retiro empieza el primer día y acaba el último: los de en medio son enteros.
  const empieza = tramo === null || tramo.cual === 1;
  const acabaA = clase === 'cita' ? (tramo === null ? hueco?.horaFin : suFin(una, hueco)) : null;
  return {
    de: clase,
    id: borrador.id ?? clave,
    dia: tramo === null ? dia : (una.talCual?.fecha ?? dia),
    titulo,
    hora: empieza ? (hueco?.hora ?? null) : null,
    horaFin: tramo === null || tramo.cual === tramo.de ? (acabaA ?? null) : null,
    lugar,
    encargadaA: borrador.encargadaA,
    hecho: clase === 'tarea' ? false : null,
    tramo,
    deCadaDia: false,
    ...(ambito ? { ambito } : {}),
    ...(bloque ? { bloque } : {}),
    ...(traslado ? { traslado } : {}),
    ...(lleva ? { lleva } : {}),
    ...(prioridad ? { prioridad } : {}),
  };
}

export interface ComoSePlanifica {
  readonly ajustes?: Ajustes;
  /** Para apartar un rato los días en que quedan cosas por hacer, cómo se llama. */
  readonly ratoDePendientes?: string | null;
}

export function planificar(
  donde: Donde,
  porPoner: readonly PorPoner[],
  { ajustes = {}, ratoDePendientes = null }: ComoSePlanifica = {},
): Plan {
  const dias = new Map(donde.dias);
  const suDonde: Donde = { ...donde, dias };
  const propuestas: Propuesta[] = [];
  const sinSitio: SinPoner[] = [];
  const quitadas: SinPoner[] = [];
  const diaDeCada = new Map<string, string>();
  const personasDe = new Map<string, number>();
  const loQueLlevan = new Map<string, number>();

  const pedidas = porPoner.map((una) => ({ ...una, seMueve: sePuedeMover(una) }));
  const seQuita = ({ clave }: Pick<PorPoner, 'clave'>): boolean => ajustes[clave]?.quitada === true;
  quitadas.push(...pedidas.filter(seQuita).map(sinDonde));

  // Lo que ya estaba y va a cambiar de día no estorba en el de antes. Si esta semana no, ahí sigue.
  const queSeMueven = new Set(
    pedidas.flatMap((una) =>
      una.borrador.id === undefined || seQuita(una) ? [] : [una.borrador.id],
    ),
  );
  if (queSeMueven.size > 0) {
    for (const [dia, suyos] of dias) {
      dias.set(
        dia,
        suyos.filter(({ de, id }) => de !== 'tarea' || !queSeMueven.has(id)),
      );
    }
  }

  const poner = (una: EnTurno, enDias: readonly string[], hueco: Hueco | null): void => {
    const [primero] = enDias;
    if (primero === undefined) return;
    const choques: Choque[] = [];
    for (const dia of enDias) {
      const renglon = comoRenglon(una, dia, hueco);
      const antes = loOcupado(dias, dia);
      dias.set(dia, [...(dias.get(dia) ?? []), renglon]);
      const nuevo = loOcupado(dias, dia).find((uno) => claveDe(uno.renglon) === claveDe(renglon));
      if (nuevo !== undefined) choques.push(...choquesCon(nuevo, antes));
    }
    diaDeCada.set(una.clave, primero);
    const { aLaVez, talCual, borrador, clave, de, seMueve } = una;
    propuestas.push({
      clave,
      de,
      dias: enDias,
      choques,
      seMueve,
      borrador: {
        ...borrador,
        fecha: primero,
        fechaFin: null,
        hora: hueco?.hora ?? null,
        horaFin: borrador.clase === 'cita' ? suFin(una, hueco) : null,
        repeticion:
          aLaVez === undefined || (enDias.length === 1 && !aLaVez.cadaSemana)
            ? null
            : {
                cada: 'semana',
                intervalo: 1,
                dias: [
                  ...((aLaVez.cadaSemana ? aLaVez.cuales : undefined) ??
                    enDias.map(diaDeLaSemanaDe)),
                ].sort(),
                orden: null,
                hasta: aLaVez.cadaSemana ? null : aLaVez.hasta,
              },
        ...(talCual === undefined
          ? {}
          : {
              fecha: talCual.fecha,
              fechaFin: talCual.fechaFin,
              repeticion: talCual.repeticion,
            }),
      },
    });
  };

  const suyo = (una: EnTurno): Donde => ({ ...suDonde, horario: conQueHoras(una, donde.horario) });

  const enTurno = pedidas
    .filter((una) => !seQuita(una))
    .map((una) => conSuAjuste(una, ajustes[una.clave]))
    .sort(
      (uno, otro) =>
        // Lo que tiene ya su hora va antes que nada: lo demás se pone alrededor.
        Number(uno.hora === undefined) - Number(otro.hora === undefined) ||
        DE_DONDE_SALE.indexOf(uno.de) - DE_DONDE_SALE.indexOf(otro.de) ||
        pesoDe(uno) - pesoDe(otro),
    );

  for (const una of conSusEsperas(enTurno)) {
    const posibles = una.dias.filter((dia) =>
      (una.despuesDe ?? []).every((otra) => dia >= (diaDeCada.get(otra) ?? '')),
    );
    // Lo que se ha dicho entero está en todos los suyos; lo demás, en el primero que pueda.
    const enCuales = una.talCual === undefined ? posibles.slice(0, 1) : posibles;
    if (una.hora === null) {
      poner(una, enCuales, null);
      continue;
    }
    if (una.sinHora === true && una.hora === undefined) {
      const dia = una.aMano
        ? (posibles[0] ?? null)
        : // El domingo es el último: si no, por tener el día libre se quedaría con todo.
          (elMasLibre(una, posibles.filter(noEsDomingo), suDonde, loQueLlevan) ??
          elMasLibre(una, posibles, suDonde, loQueLlevan));
      if (dia === null) sinSitio.push(sinDonde(una));
      else {
        loQueLlevan.set(dia, (loQueLlevan.get(dia) ?? 0) + una.minutos);
        poner(una, [dia], una.suHora ? comoHueco('', enMinutos(una.suHora), una.minutos) : null);
      }
      continue;
    }
    if (una.aLaVez !== undefined) {
      const sitio = suSitio(una, [...posibles].sort(), suyo(una));
      if (sitio === null) sinSitio.push(sinDonde(una));
      else poner(una, sitio.dias, comoHueco('', sitio.desde, una.minutos));
      continue;
    }
    // Con la hora dicha, ahí va: si coincide con algo, se dice.
    if (una.hora !== undefined) {
      poner(una, enCuales, aEsaHora(enMinutos(una.hora), una.minutos));
      continue;
    }
    const lleno = (dia: string): boolean =>
      una.de === 'persona' && !una.aMano && (personasDe.get(dia) ?? 0) >= PERSONAS_AL_DIA;
    const traslado = una.borrador.traslado ?? 0;
    const conSitio = posibles.filter((dia) => !lleno(dia));
    // Mejor una persona cada día que dos el mismo.
    if (una.de === 'persona') {
      conSitio.sort((uno, otro) => (personasDe.get(uno) ?? 0) - (personasDe.get(otro) ?? 0));
    }
    const hallado = conSitio.flatMap((dia) => {
      const desde = dondeCabe(libreEse(dia, suyo(una)), una.minutos + 2 * traslado, {
        momento: una.momento ?? null,
        cerca: una.cerca === undefined ? null : una.cerca - traslado,
      });
      return desde === null ? [] : [{ dia, desde: desde + traslado }];
    });
    // Si se quería por la tarde, antes otro día por la tarde que ese por la mañana.
    const [sitio] = [
      ...hallado.filter(({ desde }) => esDeEse(una.momento ?? null, desde)),
      ...hallado,
    ];
    if (sitio === undefined) sinSitio.push(sinDonde(una));
    else {
      if (una.de === 'persona') personasDe.set(sitio.dia, (personasDe.get(sitio.dia) ?? 0) + 1);
      poner(una, [sitio.dia], comoHueco(sitio.dia, sitio.desde, una.minutos));
    }
  }

  // Una lista de cosas por hacer no se hace sola: se le aparta un rato.
  if (ratoDePendientes !== null) {
    for (const [dia, cuanto] of [...loQueLlevan].sort(([uno], [otro]) => uno.localeCompare(otro))) {
      if (cuanto < RATO_MINIMO) continue;
      const suyoDeEse: Omit<EnTurno, 'aMano'> = {
        clave: `rato:${dia}`,
        de: 'pendiente',
        borrador: { ...RATO_EN_BLANCO, personas: [], titulo: ratoDePendientes },
        minutos: Math.min(RATO_MAXIMO, aCuartos(cuanto)),
        dias: [dia],
        seMueve: true,
      };
      if (seQuita(suyoDeEse)) {
        quitadas.push(sinDonde(suyoDeEse));
        continue;
      }
      const rato = conSuAjuste(suyoDeEse, ajustes[suyoDeEse.clave]);
      const [suDia = dia] = rato.dias;
      const desde = rato.hora
        ? enMinutos(rato.hora)
        : dondeCabe(libreEse(suDia, suDonde), rato.minutos);
      if (desde !== null) poner(rato, [suDia], comoHueco(suDia, desde, rato.minutos));
    }
  }

  return {
    propuestas: propuestas.sort(
      (uno, otro) =>
        (uno.borrador.fecha ?? '').localeCompare(otro.borrador.fecha ?? '') ||
        (uno.borrador.hora ?? '99').localeCompare(otro.borrador.hora ?? '99') ||
        uno.clave.localeCompare(otro.clave),
    ),
    sinSitio,
    quitadas,
    dias,
  };
}

/** Sin los días en que podía ir: quien la recibe no puede tomarla por una que ya está puesta. */
const sinDonde = ({ clave, de, borrador, minutos, seMueve }: SinPoner): SinPoner => ({
  clave,
  de,
  borrador,
  minutos,
  seMueve,
});

/** Como se pide, con lo que se haya dicho a mano de ella. */
interface EnTurno extends PorPoner {
  readonly seMueve: boolean;
  /** Ese día lo ha elegido alguien: aunque ya esté lleno, o sea el de descanso. */
  readonly aMano: boolean;
}

/** Lo que es de varios días no tiene uno que cambiar. Si se le pasaron todos, se le da otro. */
const sePuedeMover = ({ aLaVez, talCual, dias }: PorPoner): boolean =>
  talCual === undefined && (aLaVez === undefined || dias.length === 0);

/** Las horas de quien no ha dicho que cuente con ese día, pero lo pide para los suyos. */
const DE_UN_DIA_SUYO = { desde: '09:00', hasta: '21:00' } as const;
/** La cena con los hijos no acaba con la jornada. */
const HASTA_QUE_SE_ACUESTAN = '22:30';
/** Y a orar se levanta uno antes. */
const ANTES_DE_EMPEZAR = 60;

/**
 * El horario es para lo de fuera. Lo que se pide para Dios y para la familia cabe también en el
 * día de descanso, antes de empezar la jornada y después de acabarla.
 */
export function conQueHoras(
  { de, aMano = false }: Pick<PorPoner, 'de'> & Partial<Pick<EnTurno, 'aMano'>>,
  horario: Horario,
): Horario {
  if (de !== 'dios' && de !== 'familia') {
    if (!aMano) return horario;
    const jornadas = horario.jornadas.map((jornada) => jornada ?? DE_UN_DIA_SUYO);
    return { ...horario, descanso: null, jornadas };
  }
  return {
    ...horario,
    descanso: null,
    jornadas: horario.jornadas.map((jornada) => {
      const { desde, hasta } = jornada ?? DE_UN_DIA_SUYO;
      return de === 'dios'
        ? { desde: enHora(enMinutos(desde) - ANTES_DE_EMPEZAR), hasta }
        : { desde, hasta: hasta > HASTA_QUE_SE_ACUESTAN ? hasta : HASTA_QUE_SE_ACUESTAN };
    }),
  };
}

/** Una vigilia de diez a dos acaba al otro día, y no a las doce. */
const aEsaHora = (desde: number, minutos: number): Hueco =>
  desde + minutos > FIN_DEL_DIA
    ? { ...comoHueco('', desde, minutos), horaFin: enHora(desde + minutos - FIN_DEL_DIA) }
    : comoHueco('', desde, minutos);

const esDeEse = (momento: Momento | null, desde: number): boolean => {
  if (momento === null) return true;
  const rato = RATO_DE_CADA_MOMENTO[momento];
  return desde >= rato.desde && desde < rato.hasta;
};

/** A dónde se ha llevado a mano manda sobre lo demás. */
function conSuAjuste(una: Omit<EnTurno, 'aMano'>, ajuste: Ajuste | undefined): EnTurno {
  const suDia = una.seMueve ? ajuste?.dia : undefined;
  return {
    ...una,
    aMano: suDia !== undefined,
    ...(suDia === undefined ? {} : { dias: [suDia] }),
    ...(ajuste?.hora === undefined ? {} : { hora: ajuste.hora }),
  };
}

/**
 * A qué horas cabría ese día, contando con todo lo demás: una de cada momento, y en el de la que
 * se quiere, la más cercana a ella.
 */
export function otrasHoras(
  donde: Donde,
  { dias }: Pick<Plan, 'dias'>,
  { clave, de, borrador, minutos }: Omit<SinPoner, 'seMueve'>,
  dia: string,
  cerca: string | null = null,
): readonly string[] {
  const laQueSeQuiere = cerca === null ? null : enMinutos(cerca);
  const suya = borrador.id ?? clave;
  const sinElla = new Map(dias).set(
    dia,
    (dias.get(dia) ?? []).filter(({ id }) => id !== suya),
  );
  const horario = conQueHoras({ de, aMano: true }, donde.horario);
  const libres = libreEse(dia, { ...donde, dias: sinElla, horario });
  return MOMENTOS.flatMap((momento) => {
    const estaCerca = laQueSeQuiere !== null && esDeEse(momento, laQueSeQuiere);
    const desde = [
      estaCerca ? dondeCabe(libres, minutos, { cerca: laQueSeQuiere }) : null,
      dondeCabe(libres, minutos, { momento }),
    ].find((una) => una !== null && esDeEse(momento, una));
    return desde === undefined || desde === null ? [] : [enHora(desde)];
  });
}

/** Cada una detrás de las que espera, sin cambiar lo demás. Si dos se esperan, como vengan. */
function conSusEsperas(enTurno: readonly EnTurno[]): readonly EnTurno[] {
  const claves = new Set(enTurno.map(({ clave }) => clave));
  const puestas = new Set<string>();
  const orden: EnTurno[] = [];
  const visitando = new Set<string>();
  const visitar = (una: EnTurno): void => {
    if (puestas.has(una.clave) || visitando.has(una.clave)) return;
    visitando.add(una.clave);
    for (const antes of una.despuesDe ?? []) {
      const otra = claves.has(antes) ? enTurno.find(({ clave }) => clave === antes) : undefined;
      if (otra !== undefined) visitar(otra);
    }
    puestas.add(una.clave);
    orden.push(una);
  };
  enTurno.forEach(visitar);
  return orden;
}

/** Los minutos que quedan para cosas por hacer, dejando sitio a lo que surja. */
const loQueCabe = (dia: string, donde: Donde): number =>
  LO_QUE_SE_LLENA * libreEse(dia, donde).reduce((suma, rato) => suma + loQueDura(rato), 0);

const noEsDomingo = (dia: string): boolean => diaDeLaSemanaDe(dia) !== DIAS_DE_LA_SEMANA;

/** Lo urgente, cuanto antes; lo demás, el día que menos lleve. */
function elMasLibre(
  una: PorPoner,
  posibles: readonly string[],
  donde: Donde,
  loQueLlevan: ReadonlyMap<string, number>,
): string | null {
  const conSitio = posibles
    .map((dia) => ({ dia, queda: loQueCabe(dia, donde) - (loQueLlevan.get(dia) ?? 0) }))
    .filter(({ queda }) => queda >= una.minutos);
  if (pesoDe(una) > PESO.urgente) conSitio.sort((a, b) => b.queda - a.queda);
  return conSitio[0]?.dia ?? null;
}

/**
 * La hora y los días de lo que va varios días a la vez.
 *
 * El de hoy no cuenta si a esa hora ya ha pasado: a las nueve nadie empieza a orar a las siete. Lo
 * de todas las semanas, si en esta ya no puede, empieza la que viene.
 */
function suSitio(
  una: EnTurno,
  dias: readonly string[],
  donde: Donde,
): { readonly dias: readonly string[]; readonly desde: number } | null {
  if (dias.length === 0) return null;
  const { hoy, ahora } = donde.cuando;
  const alaVez = (estos: readonly string[]) => {
    const desde = una.hora ? enMinutos(una.hora) : laMejorHora(una, estos, donde);
    return desde === null
      ? null
      : { desde, dias: estos.filter((dia) => dia !== hoy || desde >= ahora) };
  };
  const enEsta = alaVez(dias);
  if (enEsta !== null && enEsta.dias.length > 0) return enEsta;
  if (una.aLaVez?.cadaSemana === true) {
    return alaVez(dias.map((dia) => moverDia(dia, DIAS_DE_LA_SEMANA)));
  }
  // Solo hoy, y a una hora que se ha dicho: se sabrá por qué.
  return enEsta === null ? null : { ...enEsta, dias };
}

/** La hora que está libre más días de los que se piden. Si empatan, la primera. */
function laMejorHora(una: PorPoner, posibles: readonly string[], donde: Donde): number | null {
  const { desde, hasta } =
    una.momento === undefined || una.momento === null
      ? { desde: 0, hasta: 24 * 60 }
      : RATO_DE_CADA_MOMENTO[una.momento];
  const libres = posibles.map((dia) => libreEse(dia, donde));
  let mejor: { readonly hora: number; readonly dias: number } | null = null;
  for (let hora = desde; hora < hasta; hora += 30) {
    const cuantos = libres.filter((ratos) =>
      ratos.some((rato) => rato.desde <= hora && rato.hasta >= hora + una.minutos),
    ).length;
    if (cuantos > (mejor?.dias ?? 0)) mejor = { hora, dias: cuantos };
  }
  return mejor?.hora ?? null;
}

/** Lo que se propone para cada día, con su hora: para enseñarlo por días. */
export const enSuDia = (
  { propuestas }: Pick<Plan, 'propuestas'>,
  dia: string,
): readonly Propuesta[] => propuestas.filter(({ dias }) => dias.includes(dia));
