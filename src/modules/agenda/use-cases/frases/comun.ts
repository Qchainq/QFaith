// Lo que comparten las reglas de todos los idiomas.
//
// Una regla reconoce un trozo de la frase y dice qué significa. Se escriben sobre el texto
// sin tildes ni mayúsculas, que mide lo mismo que el original: así lo reconocido se puede
// quitar del título sin estropear lo que queda.
import {
  diaDeLaSemanaDe,
  mesDe,
  moverDia,
  moverMes,
  primerDiaDe,
  ultimoDiaDe,
  type Mes,
} from '@shared/i18n/calendario';
import { EL_ULTIMO, type Cada } from '@shared/services/contenido/agenda';

import { diasEntre, porOrden } from '../../models/repeticion';

export type Franja = 'am' | 'pm' | 'madrugada' | 'manana' | 'mediodia' | 'tarde' | 'noche';

/** Tal como se dijo. «Las cinco» no dice de cuál de las dos se habla. */
export interface HoraDicha {
  readonly hora: number;
  readonly minuto: number;
  readonly franja: Franja | null;
  /** «17:00», «05:30»: no hay otra. */
  readonly exacta: boolean;
}

export interface Repite {
  readonly cada: Cada;
  readonly intervalo?: number;
  readonly dias?: readonly number[];
  /** «El primer domingo»: qué orden y qué día de la semana. */
  readonly orden?: { readonly cual: number; readonly dia: number };
}

export interface Hallazgo {
  readonly fecha?: string;
  /** La fecha se dijo con su número y su mes: «el 14 de mayo», y no «el sábado». */
  readonly conMes?: true;
  /** La fecha solo sale del nombre, como en «Sunday school»: lo que se diga manda. */
  readonly supuesta?: true;
  readonly fechaFin?: string;
  readonly empieza?: HoraDicha;
  readonly acaba?: HoraDicha;
  /** Cuántos minutos dura. De un día en adelante, cuántos días seguidos son. */
  readonly dura?: number;
  /** Dentro de cuántos minutos es, desde ahora. */
  readonly dentroDe?: number;
  readonly franja?: Franja;
  readonly repite?: Repite;
  /** El último día en que se repite. */
  readonly hasta?: string;
  readonly aviso?: number;
  readonly esTarea?: true;
}

/** Donde había algo que ya se ha entendido. */
export const HUECO = '\n';

export interface Lectura {
  /** Los trozos del patrón, vacíos si no estaban. */
  readonly grupos: readonly string[];
  /** Todo lo reconocido, y lo que va delante y detrás. */
  readonly entero: string;
  readonly antes: string;
  readonly despues: string;
  readonly hoy: string;
  /** Lo que ya han entendido los temas de antes. */
  readonly hallado: Hallazgo;
}

export interface Regla {
  readonly patron: RegExp;
  /** `null` si, visto de cerca, no era eso. */
  readonly leer: (lectura: Lectura) => Hallazgo | null;
}

/** Las mismas reglas, salvo donde lo de al lado cambia lo que dicen: «hasta el viernes». */
export const salvoSi = (
  cambia: (lectura: Lectura) => boolean,
  reglas: readonly Regla[],
): readonly Regla[] =>
  reglas.map(({ patron, leer }) => ({
    patron,
    leer: (lectura) => (cambia(lectura) ? null : leer(lectura)),
  }));

export interface Lengua {
  /** Por temas. De cada tema vale la primera regla que acierte, y las demás no se miran. */
  readonly temas: readonly (readonly Regla[])[];
  /** Lo que se repite cada año sin que nadie lo diga. Mira lo que queda de la frase. */
  readonly anual: RegExp;
  /** «Llamar a Juan» se hace; a «Cenar con Juan» se va. Mira la primera palabra. */
  readonly seHace: (palabra: string) => boolean;
  /** Palabras que dicen si es por la mañana o por la tarde. */
  readonly deManana: RegExp;
  readonly deTarde: RegExp;
  /** Lo que suele acabar pasada la medianoche. «De siete a cuatro», sin más, es un trabajo. */
  readonly deNoche: RegExp;
  /** Es el desayuno, o levantarse. «Comprar pan para el desayuno» solo lo nombra. */
  readonly esAlEmpezarElDia: (frase: string, hora: number) => boolean;
  /** Lo que se queda colgando al quitar lo de alrededor. */
  readonly colgante: RegExp;
  /** Y lo que se queda delante de un encargo: «Recuérdame mañana que…». */
  readonly alEmpezar: RegExp;
  /** Con quién. Sobre el texto original, que las mayúsculas son lo que dice que es un nombre. */
  readonly conQuien: RegExp;
  readonly entreNombres: RegExp;
}

const LETRAS = 'A-Za-zÀ-ÖØ-öø-ÿ';
const MAYUSCULAS = 'A-ZÀ-ÖØ-Þ';
/** Con su punto: sin contarlo, «con la Dra. Ruiz» era quedar con alguien llamado «Dra». */
const TRATAMIENTO =
  '(?:(?:D|Dña|Dra?|Sra?|Srta|Prof|Lic|Ing|Arq|Hno|Hna|Pbro|Pr|Rev|Mrs?|Ms|St|Sto|Sta)\\. )?';
/**
 * «María del Carmen», «Pedro de la Cruz», «Jan van der Berg». Con mayúscula detrás: en «Marta de
 * la iglesia», lo de detrás no es de su nombre.
 */
const EN_MEDIO = '(?:(?:del|de(?: l[ao]s?)?|d[aio]s?|du|van(?: de[rn]?)?|von(?: de[rnm])?) )?';
const PALABRA = `[${MAYUSCULAS}][${LETRAS}'’-]*`;
const NOMBRE = `${TRATAMIENTO}${PALABRA}(?: ${EN_MEDIO}${PALABRA})*`;

/** «con Marta, Luis y Ana Ruiz». */
export const nombresTras = (palabra: string, y: string): RegExp =>
  new RegExp(`(?:^|\\s)${palabra} (${NOMBRE}(?:(?:, | ${y} |, ${y} )${NOMBRE})*)`);

const con2 = (numero: number): string => String(numero).padStart(2, '0');

/** El día con ese número que toque a partir de uno, él incluido. */
export function proximoNumero(numero: number, desde: string): string | null {
  if (numero < 1 || numero > 31) return null;
  for (let i = 0; i < 12; i += 1) {
    const ultimo = ultimoDiaDe(moverMes(mesDe(desde), i));
    if (numero > Number(ultimo.slice(8))) continue;
    const dia = `${ultimo.slice(0, 8)}${con2(numero)}`;
    if (dia >= desde) return dia;
  }
  return null;
}

/** Un día de un mes. Sin año, el próximo. `null` si no existe. */
export function diaYMes(
  numero: number,
  mes: number,
  ano: string | undefined,
  desde: string,
): string | null {
  const enElAno = (cual: number): string | null => {
    if (mes < 1 || mes > 12 || numero < 1) return null;
    const ultimo = ultimoDiaDe({ ano: cual, mes });
    return numero > Number(ultimo.slice(8)) ? null : `${ultimo.slice(0, 8)}${con2(numero)}`;
  };
  if (ano !== undefined && ano !== '') {
    const entero = Number(ano);
    return enElAno(ano.length <= 2 ? 2000 + entero : entero);
  }
  const este = enElAno(mesDe(desde).ano);
  // El 29 de febrero, de aquí a que toque.
  for (let i = 0, dia = este; i < 8; i += 1, dia = enElAno(mesDe(desde).ano + i)) {
    if (dia !== null && dia >= desde) return dia;
  }
  return null;
}

/** «El domingo 21»: el próximo en que coincidan el número y el día de la semana. */
export function proximoNumeroEn(numero: number, dia: number, hoy: string): string | null {
  let fecha = proximoNumero(numero, hoy);
  // De un viernes 13 al siguiente pueden pasar catorce meses.
  for (let i = 0; fecha !== null && i < 24; i += 1) {
    if (diaDeLaSemanaDe(fecha) === dia) return fecha;
    fecha = proximoNumero(numero, moverDia(fecha, 1));
  }
  return null;
}

/** Lo que empezó hace más ya no es lo de ahora: en mayo, «del 4 de septiembre» es el curso que viene. */
const HACE_MUCHO = 60;

/**
 * De un día a otro, contando desde el último, que es de quien se dicen el mes y el año.
 * Contando desde el primero, «del 28 al 2 de abril» eran once meses.
 */
export function deUnoAOtro(
  /** Sin mes, es el del otro o, si el número baja, el de antes. */
  uno: { readonly numero: number; readonly mes: number | undefined },
  otro: { readonly numero: number; readonly mes: number },
  ano: string | undefined,
  hoy: string,
): Hallazgo | null {
  const fechaFin = diaYMes(otro.numero, otro.mes, ano, hoy);
  if (fechaFin === null) return null;
  const mes = uno.mes ?? (uno.numero > otro.numero ? otro.mes - 1 || 12 : otro.mes);
  const suAno = mesDe(fechaFin).ano - (mes > otro.mes ? 1 : 0);
  const fecha = diaYMes(uno.numero, mes, String(suAno), hoy);
  const esElDeAhora = fecha !== null && diasEntre(fecha, hoy) <= HACE_MUCHO;
  if (uno.mes !== undefined && (ano ?? '') === '' && !esElDeAhora) {
    // También el 29 de febrero, que este año puede no existir.
    const primero = diaYMes(uno.numero, uno.mes, undefined, hoy);
    const ultimo = primero === null ? null : diaYMes(otro.numero, otro.mes, undefined, primero);
    return primero === null || ultimo === null ? null : { fecha: primero, fechaFin: ultimo };
  }
  return fecha === null || fecha > fechaFin ? null : { fecha, fechaFin };
}

/** Lo que en cada idioma va delante de un número que no es un día. */
export interface Numerado {
  /** «Lección 3», «Romanos 8». */
  readonly esElNumeroDe: (antes: string, numero: number) => boolean;
  /** Una reunión no dura del 2 al 14: es la reunión 2, el día 14. */
  readonly duraPoco: RegExp;
  readonly duraDias: RegExp;
}
const COMO_MUCHO_UNA_SEMANA = 7;

/**
 * «Juan 3 - 21 de marzo», con el guion entre espacios y sin «del»: el tres puede no ser un día.
 * Si ya ha pasado tampoco lo es, salvo en una campaña o un ayuno que están en marcha.
 */
export function noEsElPrimero(
  { entero, antes, hoy }: Lectura,
  { fecha, fechaFin }: Hallazgo,
  { esElNumeroDe, duraPoco, duraDias }: Numerado,
): boolean {
  const numero = /^\d+(?= [-–] )/.exec(entero)?.[0];
  if (numero === undefined || !/[a-z.] $/.test(antes)) return false;
  if (fecha === undefined || fechaFin === undefined) return false;
  return (
    esElNumeroDe(antes, Number(numero)) ||
    (fecha < hoy && !duraDias.test(antes)) ||
    (duraPoco.test(antes) && diasEntre(fecha, fechaFin) > COMO_MUCHO_UNA_SEMANA)
  );
}

const COMO_MUCHO_UN_MES = 31;

/** «Del viernes 19 al domingo 21»: el próximo tramo en que coincidan, aunque haya empezado. */
export function deDiaADia(
  uno: { readonly numero: number; readonly dia: number | null },
  /** Sin número, el primero que venga después. */
  otro:
    | { readonly numero: number; readonly dia: number | null }
    | { readonly numero: null; readonly dia: number },
  hoy: string,
): Hallazgo | null {
  if (uno.numero === otro.numero) return null;
  let desde = otro.numero === null ? hoy : moverDia(hoy, -COMO_MUCHO_UN_MES);
  for (let i = 0; i < 24; i += 1) {
    const fecha =
      uno.dia === null
        ? proximoNumero(uno.numero, desde)
        : proximoNumeroEn(uno.numero, uno.dia, desde);
    if (fecha === null) return null;
    const siguiente = moverDia(fecha, 1);
    const fechaFin =
      otro.numero === null ? proximoDia(otro.dia, fecha) : proximoNumero(otro.numero, siguiente);
    if (
      fechaFin !== null &&
      fechaFin >= hoy &&
      (otro.dia === null || diaDeLaSemanaDe(fechaFin) === otro.dia) &&
      // «Del 30 al 31», en abril, no es del 30 de abril al 31 de mayo.
      (otro.numero === null ||
        uno.numero < otro.numero === (mesDe(fecha).mes === mesDe(fechaFin).mes)) &&
      diasEntre(fecha, fechaFin) <= COMO_MUCHO_UN_MES
    ) {
      return { fecha, fechaFin };
    }
    desde = siguiente;
  }
  return null;
}

const elDeAhoraOElProximo = (uno: number, otro: number, hoy: string): Hallazgo | null =>
  deDiaADia({ numero: uno, dia: null }, { numero: otro, dia: null }, hoy);

/** «Del 26 al 28», dicho el 27: pueden ser los de ahora o los del mes que viene. */
export const yaHaEmpezado = (uno: number, otro: number, hoy: string): boolean =>
  (elDeAhoraOElProximo(uno, otro, hoy)?.fecha ?? hoy) < hoy;

/** «Del 26 al 28», sin decir nada más: los próximos. Si no se sabe cuáles son, no se elige. */
export const deNumeroANumero = (uno: number, otro: number, hoy: string): Hallazgo | null =>
  yaHaEmpezado(uno, otro, hoy) ? null : elDeAhoraOElProximo(uno, otro, hoy);

/** «Del 26 al 28 del mes que viene». */
export function delMesQueViene(uno: number, otro: number, hoy: string): Hallazgo | null {
  const { ano, mes } = moverMes(mesDe(hoy), 1);
  return deUnoAOtro({ numero: uno, mes: undefined }, { numero: otro, mes }, String(ano), hoy);
}

/** Una fecha, o nada si no existe: el 31 de abril se queda en el título. */
export const enFecha = (fecha: string | null): Hallazgo | null =>
  fecha === null ? null : { fecha };

/** Lo mismo cuando se ha dicho con su número y su mes. */
export const enFechaConMes = (fecha: string | null): Hallazgo | null =>
  fecha === null ? null : { fecha, conMes: true };

/** ¿Va justo detrás de algo ya entendido? «A las 5 de la tarde del viernes» sí es cuándo. */
export const trasHueco = (antes: string): boolean => /\n\s*$/.test(antes);

/**
 * «El último domingo de marzo», «el primer día del mes»: el próximo que venga.
 *
 * Sin `dia` se cuentan los días del mes; con él, las veces que cae ese día de la semana.
 * Sin decir de qué mes, es el de este o, si ya pasó, el del siguiente.
 */
export function ordinalDelMes(
  orden: number,
  dia: number | null,
  cuando: { readonly mes?: number | undefined; readonly ano?: string | undefined },
  hoy: string,
): string {
  const este = mesDe(hoy);
  const enEl = (mes: Mes): string => {
    if (dia !== null) return porOrden(mes, dia, orden);
    return orden === EL_ULTIMO ? ultimoDiaDe(mes) : moverDia(primerDiaDe(mes), orden - 1);
  };
  const { mes, ano = '' } = cuando;
  if (mes !== undefined && ano !== '') return enEl({ ano: Number(ano), mes });
  const primero = enEl(mes === undefined ? este : { ano: este.ano, mes });
  if (primero >= hoy) return primero;
  return enEl(mes === undefined ? moverMes(este, 1) : { ano: este.ano + 1, mes });
}

/**
 * Lo que se repite solo durante un mes, o de un mes a otro: desde cuándo y hasta cuándo.
 *
 * Los de ahora si aún queda alguno, y si no, los del año que viene. `null` si no se repite por
 * semanas ni por días: «el 5 de cada mes en enero» no se entiende.
 */
export function duranteUnMes(
  mes: number,
  /** El último, si se dicen dos. */
  otro: number | undefined,
  ano: string | undefined,
  { hallado: { repite }, hoy }: Pick<Lectura, 'hallado' | 'hoy'>,
): Hallazgo | null {
  if (repite === undefined || !['semana', 'dia'].includes(repite.cada)) return null;
  const { dias = [] } = repite;
  const cuantosMeses = ((otro ?? mes) - mes + 12) % 12;
  const enElAno = (cual: number): Hallazgo | null => {
    const hasta = ultimoDiaDe(moverMes({ ano: cual, mes }, cuantosMeses));
    const primero = primerDiaDe({ ano: cual, mes });
    let fecha = primero < hoy && hoy <= hasta ? hoy : primero;
    while (dias.length > 0 && !dias.includes(diaDeLaSemanaDe(fecha))) fecha = moverDia(fecha, 1);
    return fecha <= hasta ? { fecha, hasta } : null;
  };
  if (ano !== undefined && ano !== '') return enElAno(Number(ano));
  const este = mesDe(hoy).ano;
  // De noviembre a febrero, dicho en enero, empezó el año pasado.
  const candidatos = [este - 1, este, este + 1].map(enElAno);
  return candidatos.find((uno) => uno !== null && (uno.fecha ?? '') >= hoy) ?? null;
}

/** Hasta aquí, varios días seguidos son algo que dura. Más ya es un horario. */
const SEGUIDOS_COMO_MUCHO = 4;

/** ¿«Sábado y domingo», o «lunes y miércoles»? Los primeros son una cosa que dura dos días. */
export const vanSeguidos = (dias: readonly number[]): boolean =>
  dias.length > 1 &&
  dias.length <= SEGUIDOS_COMO_MUCHO &&
  dias.every((dia, i) => i === 0 || dia === ((dias[i - 1] ?? 0) % 7) + 1);

/** El próximo de ese día de la semana. Hoy no: para hoy se dice «hoy». */
export const proximoDia = (dia: number, hoy: string): string =>
  moverDia(hoy, ((dia - diaDeLaSemanaDe(hoy) + 6) % 7) + 1);

/** De una fecha a otra si van seguidas, y nada si no: dos días sueltos no son un tramo. */
export function deSeguidas(fechas: readonly (string | null)[]): Hallazgo | null {
  const [fecha = null] = fechas;
  const fechaFin = fechas[fechas.length - 1] ?? null;
  if (fecha === null || fechaFin === null) return null;
  const seguidas = fechas.every(
    (una, i) => una !== null && (i === 0 || diasEntre(fechas[i - 1] ?? una, una) === 1),
  );
  return seguidas ? { fecha, fechaFin } : null;
}

/** Una de las palabras de una tabla, de la más larga a la más corta. */
export const unaDe = (tabla: Readonly<Record<string, unknown>>): string =>
  `(?:${Object.keys(tabla)
    .sort((una, otra) => otra.length - una.length)
    .join('|')})`;

export const MINUTOS_POR = { minuto: 1, hora: 60, dia: 1440, semana: 10_080 } as const;
