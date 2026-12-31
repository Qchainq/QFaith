// Por dónde va una lectura en grupo: cuál es la de hoy, qué día cae cada una y cuándo acaba.
//
// Sale solo de cuándo empezó, qué días se lee y qué descansos hay, así que se sabe sin red y
// sale lo mismo en todos los teléfonos. Al contrario que en el plan de cada persona
// (`calendarioDelPlan.ts`), aquí el tiempo sí pasa: el grupo va por donde toque, lo lea quien lo
// lea. Por eso no dice nada de nadie. Que alguien vaya por otra lectura es solo eso.
//
// Un día es `AAAA-MM-DD`, el del teléfono de quien mira.
import { diasEntre } from '@modules/agenda/models/repeticion';
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import { tocaLeer, type LecturaConDia } from './calendarioDelPlan';
import { capituloDeClave, capitulosDe, capitulosDelLibro } from './lectura';
import type { DelGrupo, Descanso } from './planPropio';

/**
 * Lo que hace falta para saber por dónde va el grupo. Vale tal cual una ficha del servidor
 * (`FichaDeLectura`), y del plan guardado, `{ ...propio.grupo, lecturas: propio.lecturas }`.
 */
export interface CalendarioDelGrupo extends Pick<DelGrupo, 'empieza' | 'dias' | 'descansos'> {
  readonly lecturas: readonly string[];
}

// ── Los descansos ────────────────────────────────────────────────────────

/**
 * Con ese descanso puesto, para enseñar cómo quedaría antes de decidirlo.
 *
 * Los que se pisan se juntan, igual que hace el servidor: así un día de descanso está en uno
 * solo, y abajo se pueden restar sin contar ninguno dos veces.
 */
export function conDescanso(descansos: readonly Descanso[], nuevo: Descanso): readonly Descanso[] {
  const sePisan = ({ desde, hasta }: Descanso): boolean =>
    desde <= nuevo.hasta && nuevo.desde <= hasta;
  const juntos = [nuevo, ...descansos.filter(sePisan)];
  const junto: Descanso = {
    desde: juntos.map(({ desde }) => desde).reduce((a, b) => (a < b ? a : b)),
    hasta: juntos.map(({ hasta }) => hasta).reduce((a, b) => (a > b ? a : b)),
  };
  return [...descansos.filter((uno) => !sePisan(uno)), junto].sort((a, b) =>
    a.desde.localeCompare(b.desde),
  );
}

// ── Qué día cae cada una ─────────────────────────────────────────────────

/** Cuántos días de esos de la semana hay entre dos, los dos incluidos. */
function cuantosCaen(desde: string, hasta: string, dias: readonly number[]): number {
  const seguidos = diasEntre(desde, hasta) + 1;
  if (seguidos <= 0) return 0;
  const primero = diaDeLaSemanaDe(desde);
  const sueltos = Array.from({ length: seguidos % 7 }, (_, i) => ((primero - 1 + i) % 7) + 1);
  return (
    Math.floor(seguidos / 7) * dias.length + sueltos.filter((dia) => dias.includes(dia)).length
  );
}

/**
 * Por cuántas va el grupo al acabar ese día. Sigue contando después de la última.
 *
 * Se cuenta por semanas y no día a día: un plan de toda la Biblia, los sábados, dura
 * veintitrés años, y esto se pregunta para cada ficha de la lista.
 */
function vanHasta(dia: string, { empieza, dias, descansos }: CalendarioDelGrupo): number {
  const descansados = descansos.reduce(
    (suma, { desde, hasta }) =>
      suma + cuantosCaen(desde > empieza ? desde : empieza, hasta < dia ? hasta : dia, dias),
    0,
  );
  return cuantosCaen(empieza, dia, dias) - descansados;
}

/** Qué día lee el grupo esa. */
export function diaDeLaLectura(calendario: CalendarioDelGrupo, numero: number): string {
  const { empieza, descansos } = calendario;
  // Cada descanso cuesta como mucho lo que dura, hasta completar la semana: leyendo los sábados,
  // parar uno solo mueve siete días.
  const deDescanso = descansos.reduce(
    (suma, { desde, hasta }) => suma + diasEntre(desde, hasta) + 7,
    0,
  );
  // Leyendo un día a la semana, y con todos los descansos por medio: más tarde no puede ser.
  let antes = 0;
  let despues = numero * 7 + deDescanso;
  while (antes < despues) {
    const enMedio = Math.floor((antes + despues) / 2);
    if (vanHasta(moverDia(empieza, enMedio), calendario) >= numero) despues = enMedio;
    else antes = enMedio + 1;
  }
  return moverDia(empieza, antes);
}

/** El día de la última. */
export const cuandoTerminaElGrupo = (calendario: CalendarioDelGrupo): string =>
  diaDeLaLectura(calendario, calendario.lecturas.length);

/** Las que caen entre dos días, los dos incluidos. Para la semana, y para preparar la reunión. */
export function lecturasDelGrupoEntre(
  calendario: CalendarioDelGrupo,
  desde: string,
  hasta: string,
): readonly LecturaConDia[] {
  const suyas: LecturaConDia[] = [];
  let dia = desde > calendario.empieza ? desde : calendario.empieza;
  let numero = vanHasta(moverDia(dia, -1), calendario);
  for (; dia <= hasta && numero < calendario.lecturas.length; dia = moverDia(dia, 1)) {
    if (!tocaLeer(dia, calendario)) continue;
    numero += 1;
    suyas.push({ numero, dia });
  }
  return suyas;
}

// ── Por dónde va ─────────────────────────────────────────────────────────

/** `pasadas` es cuántas han quedado atrás. La de hoy no cuenta todavía. */
export type DondeVaElGrupo = { readonly pasadas: number } & (
  | { readonly clase: 'porEmpezar'; readonly numero: 1; readonly dia: string }
  /** Hoy se lee esa. */
  | { readonly clase: 'hoy'; readonly numero: number }
  /** Hoy no se lee: la siguiente es esa, y ese día. */
  | {
      readonly clase: 'otroDia';
      readonly numero: number;
      readonly dia: string;
      /** Si hoy no se lee porque se ha puesto un descanso, cuál. */
      readonly descanso: Descanso | null;
    }
  /** Ha pasado el día de la última, que fue ese. */
  | { readonly clase: 'terminado'; readonly dia: string }
);

/**
 * Dónde está el grupo hoy.
 *
 * Una lectura que se cerró antes de tiempo sigue teniendo calendario: que está cerrada lo dice
 * su ficha, y hay que mirarlo antes.
 */
export function dondeVaElGrupo(calendario: CalendarioDelGrupo, hoy: string): DondeVaElGrupo {
  const total = calendario.lecturas.length;
  const pasadas = Math.min(total, vanHasta(moverDia(hoy, -1), calendario));
  if (pasadas === total) {
    return { clase: 'terminado', pasadas, dia: cuandoTerminaElGrupo(calendario) };
  }
  const numero = pasadas + 1;
  if (hoy >= calendario.empieza && tocaLeer(hoy, calendario)) {
    return { clase: 'hoy', pasadas, numero };
  }
  const dia = diaDeLaLectura(calendario, numero);
  if (pasadas === 0) return { clase: 'porEmpezar', pasadas, numero: 1, dia };
  const descanso =
    calendario.descansos.find(({ desde, hasta }) => desde <= hoy && hoy <= hasta) ?? null;
  return { clase: 'otroDia', pasadas, numero, dia, descanso };
}

/** Por cuántas ha llegado el grupo, contando la de hoy. */
export const llegaronA = (donde: DondeVaElGrupo): number =>
  donde.clase === 'hoy' ? donde.numero : donde.pasadas;

/**
 * Con cuántos días de adelanto se puede contar lo que uno se lleva de una lectura. El servidor
 * pone el mismo tope, con un día más por los husos (migración 0044).
 */
export const DIAS_POR_DELANTE = 14;

/** ¿Está cerca el grupo de esa lectura, o la ha pasado ya? */
export const yaSeCuenta = (calendario: CalendarioDelGrupo, numero: number, hoy: string): boolean =>
  numero <= llegaronA(dondeVaElGrupo(calendario, moverDia(hoy, DIAS_POR_DELANTE)));

/** Leída entera; cerrada antes, por donde fueran; o cerrada sin haber llegado a empezar. */
export type ComoAcabo = 'entera' | 'aMedias' | 'sinEmpezar';

/** De una que ya ha acabado, cómo. `donde` es el del día en que se mira (`diaDeMirarla`). */
export function comoAcabo(lecturas: readonly string[], donde: DondeVaElGrupo): ComoAcabo {
  const leidas = llegaronA(donde);
  if (leidas === lecturas.length) return 'entera';
  return leidas === 0 ? 'sinEmpezar' : 'aMedias';
}

/**
 * El día en que se mira por dónde va: hoy o, en una que se cerró, el de entonces. Después ya no
 * se leyó junta ninguna más, aunque el calendario siga.
 */
export const diaDeMirarla = (
  { cerrada, terminadaEn }: { readonly cerrada: boolean; readonly terminadaEn: string | null },
  hoy: string,
): string => (cerrada && terminadaEn !== null ? diaDe(terminadaEn) : hoy);

/**
 * ¿Voy por la misma que el grupo? También si ya la he leído.
 *
 * Si no, se dice por cuál va cada cual y se ofrece ir con el grupo. Nunca quién va delante o
 * detrás, ni por cuántas (invariante 12).
 */
export function voyConElGrupo(
  donde: DondeVaElGrupo,
  yo: {
    /** La que me toca. `null` si ya he terminado. */
    readonly actual: number | null;
    readonly leidas: ReadonlySet<number>;
  },
): boolean {
  if (donde.clase === 'terminado') return yo.actual === null;
  return yo.actual === donde.numero || yo.leidas.has(donde.numero);
}

// ── Los libros ───────────────────────────────────────────────────────────

export interface LibroDelGrupo {
  readonly libro: string;
  /** Los que se leen de él, cada uno una vez. */
  readonly capitulos: number;
  /** De esos, los que el grupo ha dejado atrás. */
  readonly pasados: number;
}

function capitulosPorLibro(lecturas: readonly string[]): ReadonlyMap<string, number> {
  const cuantos = new Map<string, number>();
  for (const clave of new Set(lecturas.flatMap(capitulosDe))) {
    const { libro } = capituloDeClave(clave);
    cuantos.set(libro, (cuantos.get(libro) ?? 0) + 1);
  }
  return cuantos;
}

/** Los libros que se leen, en el orden en que se empiezan, y cuánto llevan con `pasadas`. */
export function librosDelGrupo(
  lecturas: readonly string[],
  pasadas: number,
): readonly LibroDelGrupo[] {
  const llevan = capitulosPorLibro(lecturas.slice(0, pasadas));
  return [...capitulosPorLibro(lecturas)].map(([libro, capitulos]) => ({
    libro,
    capitulos,
    pasados: llevan.get(libro) ?? 0,
  }));
}

/**
 * Los libros que se acaban con esa lectura. Para «El grupo ha terminado Génesis».
 *
 * Solo los que se han leído enteros: de unos capítulos sueltos no se dice que se ha terminado.
 */
export function librosQueTerminaElGrupo(
  lecturas: readonly string[],
  numero: number,
): readonly string[] {
  const enteros = (hasta: number): readonly string[] =>
    [...capitulosPorLibro(lecturas.slice(0, hasta))]
      .filter(([libro, cuantos]) => cuantos === capitulosDelLibro(libro))
      .map(([libro]) => libro);
  const deAntes = enteros(numero - 1);
  return enteros(numero).filter((libro) => !deAntes.includes(libro));
}
