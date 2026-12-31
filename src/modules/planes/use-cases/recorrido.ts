// Por dónde va un plan, y lo que se lleva leído.
//
// Todo sale de lo que hay en el teléfono, y nada se guarda. Se cuenta lo leído, que solo
// crece. De lo que no se ha leído solo se dice cuándo tocaría, contando desde hoy, y nunca
// que se dejó (invariante 12).
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import {
  calendarioDelPlan,
  cuandoTermina,
  tocaLeer,
  type DiasDeLectura,
  type LecturaConDia,
} from '../models/calendarioDelPlan';
import { capituloDeClave, capitulosDe, capitulosDelLibro } from '../models/lectura';
import {
  porLeer,
  type DiaCompletado,
  type DiaPlan,
  type Inscripcion,
  type Plan,
} from '../models/plan';
import type { Descanso } from '../models/planPropio';
import { librosDeCadaCamino, type LibrosDeUnaLectura } from '../models/reparto';
import type { PlanConDias } from './planDesdeLecturas';

/** Una lectura en su día: la que se leyó, o la que tocaría. */
export interface LecturaDelDia extends LecturaConDia {
  readonly leida: boolean;
}

export interface Recorrido {
  readonly total: number;
  /** La que toca. `null` si el plan ya está terminado. */
  readonly actual: number | null;
  /** Las leídas enteras. */
  readonly leidas: ReadonlySet<number>;
  /** Con algo a medias: algún capítulo marcado, sin acabar. */
  readonly aMedias: ReadonlySet<number>;
  /** Hoy ya se ha leído una. La que toca cae otro día, y se puede adelantar. */
  readonly leidoHoy: boolean;
  /**
   * Qué día cae cada una de las que quedan, empezando por la que toca. En pausa, como si se
   * siguiera hoy: es lo que se quiere saber al retomarlo.
   */
  readonly calendario: readonly LecturaConDia[];
  /** Hacia cuándo se terminaría. Se mueve sola si se deja unos días. */
  readonly termina: string | null;
  /** Lo leído, cada cosa el día que se leyó, y lo que queda, el que tocaría. Por días. */
  readonly enSuDia: readonly LecturaDelDia[];
}

/** Lo único que hace falta de cada día. */
type Leido = Pick<DiaCompletado, 'numero' | 'completadoEn'> &
  Partial<Pick<DiaCompletado, 'hechos'>>;

/** Qué días lee la persona. En una lectura en grupo, tampoco los que para el grupo. */
export const diasDeLecturaDe = ({
  dias,
  propio,
}: Pick<Inscripcion, 'dias' | 'propio'>): DiasDeLectura => ({
  dias,
  descansos: propio?.grupo?.descansos,
});

export function recorridoDe(parametros: {
  readonly inscripcion: Inscripcion;
  /** Cuántos días tiene el plan. */
  readonly total: number;
  /** De `diasDe`, todos los que haya. */
  readonly dias: readonly Leido[];
  readonly hoy: string;
}): Recorrido {
  const { inscripcion, total, dias, hoy } = parametros;
  const leidas = new Set<number>();
  const aMedias = new Set<number>();
  const lasLeidas: LecturaDelDia[] = [];
  for (const { numero, completadoEn, hechos = [] } of dias) {
    if (completadoEn !== null) {
      leidas.add(numero);
      lasLeidas.push({ numero, dia: diaDe(completadoEn), leida: true });
    } else if (hechos.length > 0) aMedias.add(numero);
  }

  const terminado = inscripcion.estado === 'completed';
  const leidoHoy = lasLeidas.some(({ dia }) => dia === hoy);
  const calendario = terminado
    ? []
    : calendarioDelPlan({
        ...diasDeLecturaDe(inscripcion),
        pendientes: porLeer({ diaActual: inscripcion.diaActual, totalDias: total, leidos: leidas }),
        hoy,
        leidoHoy,
        empieza: inscripcion.propio?.empieza,
      });

  return {
    total,
    actual: terminado ? null : inscripcion.diaActual,
    leidas,
    aMedias,
    leidoHoy,
    calendario,
    termina: cuandoTermina(calendario),
    enSuDia: [...lasLeidas, ...calendario.map((una) => ({ ...una, leida: false }))].sort(
      (a, b) => a.dia.localeCompare(b.dia) || a.numero - b.numero,
    ),
  };
}

/** Lo que cae en un día: para la semana, y para la agenda. De los pasados, solo lo leído. */
export const lecturasDelDia = (recorrido: Recorrido, dia: string): readonly LecturaDelDia[] =>
  recorrido.enSuDia.filter((una) => una.dia === dia);

export interface DiaDeLaSemana {
  readonly dia: string;
  readonly lecturas: readonly LecturaDelDia[];
}

/** Siete días desde ese, con lo que cae en cada uno. */
export const semanaDesde = (recorrido: Recorrido, primero: string): readonly DiaDeLaSemana[] =>
  Array.from({ length: 7 }, (_, i) => {
    const dia = moverDia(primero, i);
    return { dia, lecturas: lecturasDelDia(recorrido, dia) };
  });

// ── Todas las lecturas ───────────────────────────────────────────────────

export interface GrupoDeLecturas<C> {
  readonly clave: C;
  readonly numeros: readonly number[];
}

function enGrupos<C>(entradas: readonly (readonly [clave: C, numero: number])[]) {
  const grupos: { readonly clave: C; readonly numeros: number[] }[] = [];
  for (const [clave, numero] of entradas) {
    const ultimo = grupos.at(-1);
    if (ultimo !== undefined && ultimo.clave === clave) ultimo.numeros.push(numero);
    else grupos.push({ clave, numeros: [numero] });
  }
  return grupos;
}

export interface LecturasDeUnLibro extends GrupoDeLecturas<string> {
  /** El suyo, y los tan cortos que se leen enteros dentro de sus lecturas. */
  readonly libros: readonly string[];
}

/**
 * Por libro: la clave es su código.
 *
 * Si se leen dos testamentos a la vez, primero los del uno y después los del otro, y cada
 * lectura sale en los dos: quien busque Mateo ha de encontrarlo, aunque ese día se empiece
 * por Génesis.
 */
export const lecturasPorLibro = ({
  lecturas,
  orden,
}: Pick<NonNullable<Inscripcion['propio']>, 'lecturas' | 'orden'>): readonly LecturasDeUnLibro[] =>
  librosDeCadaCamino(lecturas, orden).flatMap(porLibroEnUnCamino);

function porLibroEnUnCamino(camino: readonly LibrosDeUnaLectura[]): readonly LecturasDeUnLibro[] {
  const deCada = new Map(camino.map(({ numero, libros }) => [numero, libros]));
  const grupos = enGrupos(camino.map(({ numero, libros: [libro = ''] }) => [libro, numero]));
  // Quien busque Filemón ha de encontrarlo, aunque ninguna lectura empiece por él.
  const nombrados = new Set(grupos.map(({ clave }) => clave));
  return grupos.map(({ clave, numeros }) => {
    const deDentro = numeros
      .flatMap((numero) => deCada.get(numero) ?? [])
      .filter((libro) => !nombrados.has(libro));
    for (const libro of deDentro) nombrados.add(libro);
    return { clave, numeros, libros: [clave, ...new Set(deDentro)] };
  });
}

/**
 * Por mes: la clave es `AAAA-MM`, el de cuando se leyó o el de cuando tocaría.
 *
 * Las que quedaron atrás sin leer no tienen mes. Van en un grupo aparte, con `null`, al final:
 * están ahí para quien quiera volver a ellas.
 */
export function lecturasPorMes(recorrido: Recorrido): readonly GrupoDeLecturas<string | null>[] {
  const { enSuDia, total } = recorrido;
  const conDia = new Set(enSuDia.map(({ numero }) => numero));
  const sinDia = Array.from({ length: total }, (_, i) => i + 1).filter((n) => !conDia.has(n));
  return enGrupos<string | null>([
    ...enSuDia.map(({ dia, numero }) => [dia.slice(0, 7), numero] as const),
    ...sinDia.map((numero) => [null, numero] as const),
  ]);
}

// ── Lo que se lleva ──────────────────────────────────────────────────────

export interface LoQueLlevas {
  /** Las leídas enteras. */
  readonly lecturas: number;
  /** Cada capítulo una vez, también los sueltos que se han marcado. */
  readonly capitulos: number;
  /** Los que se han leído enteros, en el orden en que se terminaron de leer. */
  readonly libros: readonly string[];
}

/**
 * Los capítulos que se han leído en un día: los que se apuntaron. La lectura pudo ser otra, de
 * antes de volver a repartir en otro teléfono, y no se cuenta lo que no se ha leído.
 */
function capitulosLeidos(lecturas: readonly string[], dia: Leido): readonly string[] {
  const { numero, completadoEn, hechos = [] } = dia;
  const lectura = lecturas[numero - 1];
  if (completadoEn === null || lectura === undefined || hechos.length > 0) return hechos;
  // Lo que se apuntó no se puede abrir: haberla leído sigue siendo cierto.
  return capitulosDe(lectura);
}

export function loQueLlevas(lecturas: readonly string[], dias: readonly Leido[]): LoQueLlevas {
  const leidos = new Set<string>();
  const deCadaLibro = new Map<string, number>();
  const libros: string[] = [];
  const porFecha = [...dias].sort(
    (a, b) =>
      // Lo que está a medias es lo último.
      (a.completadoEn ?? '9').localeCompare(b.completadoEn ?? '9') || a.numero - b.numero,
  );
  for (const dia of porFecha) {
    for (const clave of capitulosLeidos(lecturas, dia)) {
      if (leidos.has(clave)) continue;
      leidos.add(clave);
      const { libro } = capituloDeClave(clave);
      const suyos = (deCadaLibro.get(libro) ?? 0) + 1;
      deCadaLibro.set(libro, suyos);
      if (suyos === capitulosDelLibro(libro)) libros.push(libro);
    }
  }
  return {
    lecturas: dias.filter(({ completadoEn }) => completadoEn !== null).length,
    capitulos: leidos.size,
    libros,
  };
}

/** Los libros que se terminan justo con esa lectura. Para celebrarlo, una línea. */
export function librosQueTermina(
  lecturas: readonly string[],
  dias: readonly Leido[],
  numero: number,
): readonly string[] {
  const antes = loQueLlevas(
    lecturas,
    dias.filter((dia) => dia.numero !== numero),
  ).libros;
  const conElla = loQueLlevas(lecturas, [
    ...dias.filter((dia) => dia.numero !== numero),
    { numero, completadoEn: '9' },
  ]).libros;
  return conElla.filter((libro) => !antes.includes(libro));
}

export interface AlTerminar {
  /** Del primer día que se leyó al último. `null` si se terminó sin leer ninguno. */
  readonly desde: string | null;
  readonly hasta: string | null;
  /** Los días en que se escribió algo, del primero al último. */
  readonly escrito: readonly DiaCompletado[];
}

/** Lo que se cuenta al acabar. No dice cuántos días se tardó de más, porque no los hay. */
export function alTerminar(dias: readonly DiaCompletado[]): AlTerminar {
  const leidos = dias
    .flatMap(({ completadoEn }) => (completadoEn === null ? [] : [diaDe(completadoEn)]))
    .sort();
  return {
    desde: leidos[0] ?? null,
    hasta: leidos.at(-1) ?? null,
    escrito: dias.filter(({ reflexion, ilegible }) => reflexion.trim() !== '' || ilegible),
  };
}

// ── Para Inicio y para la agenda ─────────────────────────────────────────

/** Un plan de los que se siguen, con sus días y por dónde va. */
export interface PlanConRecorrido extends PlanConDias {
  readonly inscripcion: Inscripcion;
  readonly recorrido: Recorrido;
}

/** Una lectura en un día concreto, con lo que hace falta para enseñarla fuera de Planes. */
export interface LecturaParaElDia {
  readonly inscripcionId: string;
  readonly numero: number;
  readonly plan: Plan;
  readonly lectura: DiaPlan;
  readonly leida: boolean;
  /** La del aviso, `HH:MM`, o `null` si no tiene. */
  readonly hora: string | null;
}

/**
 * Lo que toca leer ese día, y lo que se leyó. Con hora, antes.
 *
 * De un día pasado solo está lo que se leyó. Y de un plan en pausa no hay nada por delante:
 * está en pausa.
 */
export const lecturasParaElDia = (
  planes: readonly PlanConRecorrido[],
  dia: string,
): readonly LecturaParaElDia[] =>
  planes
    .flatMap(({ inscripcion, plan, dias, recorrido }) =>
      lecturasDelDia(recorrido, dia).flatMap(({ numero, leida }) => {
        const lectura = dias.find((uno) => uno.numero === numero);
        if (lectura === undefined || (!leida && inscripcion.estado !== 'active')) return [];
        const { id: inscripcionId, aviso: hora } = inscripcion;
        return [{ inscripcionId, numero, plan, lectura, leida, hora }];
      }),
    )
    .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99'));

// ── El recordatorio ──────────────────────────────────────────────────────

/** Lo que necesitan los avisos de un plan. Ni su nombre ni el pasaje: no salen de aquí. */
export interface AvisoDeLectura {
  readonly inscripcionId: string;
  /** `HH:MM`, en la hora del teléfono. */
  readonly hora: string;
  /** De 1, lunes, a 7, domingo. */
  readonly dias: readonly number[];
  /** Antes de este día no avisa. `null` si ya ha llegado. */
  readonly desde: string | null;
  readonly descansos: readonly Descanso[];
}

/** En pausa, terminado o aparcado no avisa. */
export function avisosDeLectura(
  inscripciones: readonly Inscripcion[],
  hoy: string,
): readonly AvisoDeLectura[] {
  return inscripciones.flatMap(({ id, estado, aviso, dias, propio }) => {
    if (aviso === null || estado !== 'active') return [];
    const desde = propio !== null && propio.empieza > hoy ? propio.empieza : null;
    return [
      { inscripcionId: id, hora: aviso, dias, desde, descansos: propio?.grupo?.descansos ?? [] },
    ];
  });
}

/** ¿Ese día suena? Para los que hay que programar de uno en uno. */
export const avisaEseDia = (aviso: AvisoDeLectura, dia: string): boolean =>
  (aviso.desde === null || dia >= aviso.desde) && tocaLeer(dia, aviso);
