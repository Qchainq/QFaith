// Lo que enseñan las pantallas de un acompañamiento entre dos: cómo está, qué hay de nuevo y qué
// le toca a cada quien. Solo calcula: lo que se guarda y lo que sale está en `entreDos` y `hojas`.
import { palabrasDe } from '@shared/services/contenido/palabras';

import type {
  Acompanamiento,
  ALaQueAcompano,
  EncargoVisto,
  HojaDeQuienAcompana,
  HojaDeQuienEsAcompanado,
  ObjetivoVisto,
  QuienMeAcompana,
} from '../models/hojas';
import type {
  AvancePropio,
  ContenidoMio,
  ContenidoProceso,
  ContenidoVinculo,
  EstadoDeObjetivo,
  Mio,
  Propuesto,
  RespuestaAObjetivo,
} from '../models/registros';
import { LARGO_DEL_CODIGO, vinculoDe } from './entreDos';
import { contestaA, resumenDeHoja } from './hojas';

// ── El código ────────────────────────────────────────────────────────────

/** Las que usa el servidor: sin I, L, O, 0 ni 1. */
const LETRA = '[A-HJKMNP-Z2-9]';
const SOLO = new RegExp(`^${LETRA}{${LARGO_DEL_CODIGO}}$`);
/** Suelto dentro de un mensaje, en mayúsculas y de una pieza: «…este código: ABCD-2345». */
const DENTRO = new RegExp(
  `(?:^|[^A-Za-z0-9])(${LETRA}{${LARGO_DEL_CODIGO / 2}}-?${LETRA}{${LARGO_DEL_CODIGO / 2}})(?![A-Za-z0-9])`,
  'g',
);

/** El código que hay en lo escrito, o en el mensaje entero que se ha pegado. */
export function codigoEscrito(escrito: string): string | null {
  const seguido = escrito.replace(/[\s-]/g, '').toUpperCase();
  if (SOLO.test(seguido)) return seguido;
  const encontrado = [...escrito.matchAll(DENTRO)].at(-1)?.[1];
  return encontrado === undefined ? null : encontrado.replace('-', '');
}

// ── Quien acompaña ───────────────────────────────────────────────────────

export type ComoParticipa =
  | { readonly que: 'sinInvitar' }
  | { readonly que: 'invitada'; readonly codigo: string; readonly vence: string }
  /** El código no ha llegado al servidor: todavía no sirve. */
  | { readonly que: 'sinTerminar' }
  | { readonly que: 'caducada' }
  | {
      readonly que: 'participa';
      /** `null` si solo se sabe por lo de aquí: sin red, y sin nada visto antes. */
      readonly el: ALaQueAcompano | null;
      /** No enseña nada, sin que sea que no se puede abrir. */
      readonly nada: boolean;
    };

/** Cómo está la participación de alguien, para decirlo igual en su ficha y en su pantalla. */
export function comoParticipa(
  vinculo: ContenidoVinculo,
  acompanamientos: readonly Acompanamiento[],
  ahora: Date,
): ComoParticipa {
  const el =
    acompanamientos.find(
      (uno): uno is ALaQueAcompano => uno.soyMentor && vinculoDe([vinculo], uno) !== null,
    ) ?? null;
  if (el !== null || vinculo.acompanamientoId !== '') {
    return { que: 'participa', el, nada: el !== null && el.hoja === null && !el.ilegible };
  }
  const { invitacion } = vinculo;
  if (invitacion === null) return { que: 'sinInvitar' };
  if (invitacion.vence === null) return { que: 'sinTerminar' };
  return new Date(invitacion.vence) > ahora
    ? { que: 'invitada', codigo: invitacion.codigo, vence: invitacion.vence }
    : { que: 'caducada' };
}

export interface LoQueCuenta {
  readonly id: string;
  readonly que: 'acepto' | 'hablarlo' | 'ahoraNo' | 'propone' | 'avance' | 'hecho';
  /** De lo que marca como hecho no se sabe el día. */
  readonly dia: string | null;
  /** Con sus palabras. Vacío si contestó sin decir nada más. */
  readonly texto: string;
  /** De qué objetivo habla, si de alguno que siga. */
  readonly objetivo: string | null;
  readonly nuevo: boolean;
  /** Lo que propone y ya es un objetivo de los dos. */
  readonly acogido: boolean;
}

/** Lo que ha contado, lo más reciente delante. */
export function loQueCuenta(
  hoja: HojaDeQuienEsAcompanado,
  {
    objetivos,
    encargos,
    leido,
  }: {
    readonly objetivos: readonly Pick<ContenidoProceso['objetivos'][number], 'id' | 'texto'>[];
    readonly encargos: readonly EncargoVisto[];
    readonly leido: readonly string[];
  },
): readonly LoQueCuenta[] {
  const vistos = new Set(leido);
  const textoDe = (id: string): string | null =>
    objetivos.find((objetivo) => objetivo.id === id)?.texto ?? null;
  const una = (
    lo: Pick<LoQueCuenta, 'id' | 'que' | 'dia' | 'texto'> & Partial<LoQueCuenta>,
  ): LoQueCuenta => ({ objetivo: null, acogido: false, nuevo: !vistos.has(lo.id), ...lo });

  const contado = [
    ...hoja.respuestas
      .map(({ id, respuesta, dia, nota, objetivoId }) =>
        una({ id, que: respuesta, dia, texto: nota, objetivo: textoDe(objetivoId) }),
      )
      // De un objetivo que se quitó, sin nada escrito, no queda nada que leer.
      .filter(({ objetivo, texto }) => objetivo !== null || texto !== ''),
    ...hoja.propuestos.map(({ id, dia, texto }) =>
      una({ id, que: 'propone', dia, texto, acogido: textoDe(id) !== null }),
    ),
    ...hoja.avances.map(({ id, dia, texto, objetivoId }) =>
      una({ id, que: 'avance', dia, texto, objetivo: textoDe(objetivoId) }),
    ),
    // Lo que ya está marcado en la agenda no hace falta decirlo.
    ...encargos
      .filter(({ id, hecho }) => !hecho && hoja.hechos.includes(id))
      .map(({ id, texto }) => una({ id: `hecho:${id}`, que: 'hecho', dia: null, texto })),
  ];
  return contado.sort((uno, otro) => (otro.dia ?? '9').localeCompare(uno.dia ?? '9'));
}

// ── Si ya le ha llegado ──────────────────────────────────────────────────

export type ComoLlega =
  | 'alDia'
  /** Todavía ve lo de antes. */
  | 'porLlegar'
  /** Ya no se le enseña nada, y lo que veía sigue en el servidor. */
  | 'porRetirar'
  /** No ha abierto una versión con la que se le pueda sellar nada. */
  | 'sinClave';

/** Lo que se le enseña ahora, comparado con lo que hay puesto en el servidor. */
export function comoLlega(
  { id, publicaBase64, miResumen }: Pick<Acompanamiento, 'id' | 'publicaBase64' | 'miResumen'>,
  hoja: HojaDeQuienAcompana | HojaDeQuienEsAcompanado | null,
  claveHash: Uint8Array,
): ComoLlega {
  if (hoja === null) return miResumen === null ? 'alDia' : 'porRetirar';
  if (publicaBase64 === null) return 'sinClave';
  return miResumen === resumenDeHoja(claveHash, hoja, { acompanamientoId: id, publicaBase64 })
    ? 'alDia'
    : 'porLlegar';
}

// ── Quien es acompañado ──────────────────────────────────────────────────

/**
 * En pausa, pero lo que veía aún está puesto. Si no se puede saber también: creer que ya no lo
 * ve, y que lo vea, es peor que lo contrario.
 */
export const pausaPorHacer = (
  mio: Pick<ContenidoMio, 'enPausa'>,
  el: Pick<Acompanamiento, 'miResumen'> | null,
): boolean => mio.enPausa && (el === null || el.miResumen !== null);

export interface MiAcompanamiento {
  readonly id: string;
  /** Vacío si no se sabe. */
  readonly quien: string;
  readonly mio: Mio | null;
  /** `null` si ya no está en marcha, o si no se ha podido saber. */
  readonly el: QuienMeAcompana | null;
  /** `porEmpezar`: lo pidió por la iglesia, y todavía no ha dicho si quiere participar. */
  readonly como: 'enMarcha' | 'porEmpezar' | 'terminado';
}

/** El primero que diga algo, o vacío. */
export const elPrimerNombre = (...nombres: readonly (string | null | undefined)[]): string =>
  nombres.find((nombre) => (nombre ?? '') !== '') ?? '';

/** Con quién se camina, y con quién se caminó. */
export function losMios(
  mios: readonly Mio[],
  acompanamientos: readonly Acompanamiento[],
  nombreDe: (acompanamientoId: string) => string | null,
): readonly MiAcompanamiento[] {
  const conmigo = acompanamientos.filter((uno): uno is QuienMeAcompana => !uno.soyMentor);
  const de = (id: string): QuienMeAcompana | null => conmigo.find((uno) => uno.id === id) ?? null;
  const quien = (el: QuienMeAcompana | null, id: string, apuntado = ''): string =>
    elPrimerNombre(el?.hoja?.nombre, apuntado, nombreDe(id));
  return [
    ...mios.map((mio): MiAcompanamiento => {
      const id = mio.acompanamientoId;
      const el = de(id);
      return {
        id,
        quien: quien(el, id, mio.quien),
        mio,
        el,
        como: mio.fin === null ? 'enMarcha' : 'terminado',
      };
    }),
    ...conmigo
      .filter(({ id }) => !mios.some(({ acompanamientoId }) => acompanamientoId === id))
      .map((el): MiAcompanamiento => ({
        id: el.id,
        quien: quien(el, el.id),
        mio: null,
        el,
        como: 'porEmpezar',
      })),
  ];
}

export interface ObjetivoMio extends ObjetivoVisto {
  /** Lo que contestó a lo que dice ahora. */
  readonly respuesta: RespuestaAObjetivo | null;
  /** En qué está visto desde aquí: manda lo que ha dicho ella. */
  readonly estado: EstadoDeObjetivo;
  readonly loPropuseYo: boolean;
  /** Dijo otra cosa, y la otra persona todavía lo tiene como acordado. */
  readonly todaviaAcordado: boolean;
}

export interface MisObjetivos {
  /** Esperan a que conteste. */
  readonly porContestar: readonly ObjetivoMio[];
  readonly enPie: readonly ObjetivoMio[];
  /** Los que no, los que se dejaron y los logrados. */
  readonly aparte: readonly ObjetivoMio[];
  /** Los que ha propuesto y todavía no están entre los de los dos. */
  readonly propuestos: readonly Propuesto[];
}

const DICE: Readonly<Record<RespuestaAObjetivo['respuesta'], EstadoDeObjetivo>> = {
  acepto: 'acordado',
  hablarlo: 'porHablar',
  ahoraNo: 'ahoraNo',
};

/**
 * Los objetivos como los ve quien es acompañado. **La última palabra es suya**: lo que contestó
 * cuenta desde ese momento, aunque a la otra persona todavía no le haya llegado.
 */
export function misObjetivos(
  { respuestas, propuestos }: Pick<ContenidoMio, 'respuestas' | 'propuestos'>,
  objetivos: readonly ObjetivoVisto[],
): MisObjetivos {
  const mios = objetivos.map((objetivo): ObjetivoMio => {
    const respuesta = respuestas.filter((una) => contestaA(una, objetivo)).at(-1) ?? null;
    const cerrado = objetivo.estado === 'logrado' || objetivo.estado === 'dejado';
    const estado = respuesta === null || cerrado ? objetivo.estado : DICE[respuesta.respuesta];
    return {
      ...objetivo,
      respuesta,
      estado,
      loPropuseYo: propuestos.some(({ id }) => id === objetivo.id),
      todaviaAcordado: objetivo.estado === 'acordado' && estado !== 'acordado',
    };
  });
  const espera = ({ respuesta, estado }: ObjetivoMio): boolean =>
    respuesta === null && (estado === 'propuesto' || estado === 'porHablar');
  const sigue = ({ estado }: ObjetivoMio): boolean =>
    estado === 'acordado' || estado === 'porHablar';
  return {
    porContestar: mios.filter(espera),
    enPie: mios.filter((uno) => !espera(uno) && sigue(uno)),
    aparte: mios.filter((uno) => !espera(uno) && !sigue(uno)),
    propuestos: propuestos.filter(({ id }) => !objetivos.some((objetivo) => objetivo.id === id)),
  };
}

/** Los suyos, el más reciente delante. Los del mismo día, el último que se escribió. */
export const misAvances = (avances: readonly AvancePropio[]): readonly AvancePropio[] =>
  [...avances].reverse().sort((uno, otro) => otro.dia.localeCompare(uno.dia));

/** Un encargo está hecho si lo dice cualquiera de los dos. */
export const estaHecho = (
  { id, hecho }: Pick<EncargoVisto, 'id' | 'hecho'>,
  { hechos }: Pick<ContenidoMio, 'hechos'>,
): boolean => hecho || hechos.includes(id);

// ── Quién es de la lista ─────────────────────────────────────────────────

/**
 * Quienes pueden ser esa persona: delante, los que se llaman igual o empiezan igual. Es solo un
 * orden: dos personas pueden llamarse igual, y lo decide quien las conoce.
 */
export function quienPuedeSer<P extends { readonly nombre: string }>(
  personas: readonly P[],
  comoSeLlama: string,
): readonly P[] {
  const buscadas = palabrasDe(comoSeLlama);
  const parecido = ({ nombre }: P): number => {
    const suyas = palabrasDe(nombre);
    return buscadas.length === 0 || suyas[0] !== buscadas[0]
      ? 0
      : 1 + buscadas.filter((palabra) => suyas.includes(palabra)).length;
  };
  return [...personas].sort(
    (uno, otro) => parecido(otro) - parecido(uno) || uno.nombre.localeCompare(otro.nombre),
  );
}
