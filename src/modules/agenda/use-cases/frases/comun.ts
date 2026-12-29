// Lo que comparten las reglas de todos los idiomas.
//
// Una regla reconoce un trozo de la frase y dice qué significa. Se escriben sobre el texto
// sin tildes ni mayúsculas, que mide lo mismo que el original: así lo reconocido se puede
// quitar del título sin estropear lo que queda.
import { mesDe, moverMes, ultimoDiaDe } from '@shared/i18n/calendario';
import type { Cada } from '@shared/services/contenido/agenda';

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
  readonly fechaFin?: string;
  readonly empieza?: HoraDicha;
  readonly acaba?: HoraDicha;
  /** Cuántos minutos dura. */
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

export interface Lectura {
  /** Los trozos del patrón, vacíos si no estaban. */
  readonly grupos: readonly string[];
  /** Todo lo reconocido, y lo que viene detrás. */
  readonly entero: string;
  readonly despues: string;
  readonly hoy: string;
}

export interface Regla {
  readonly patron: RegExp;
  /** `null` si, visto de cerca, no era eso. */
  readonly leer: (lectura: Lectura) => Hallazgo | null;
}

export interface Lengua {
  /** Por temas. De cada tema vale la primera regla que acierte, y las demás no se miran. */
  readonly temas: readonly (readonly Regla[])[];
  /** Lo que se repite cada año sin que nadie lo diga. */
  readonly anual: RegExp;
  /** «Llamar a Juan» se hace; a «Cenar con Juan» se va. Mira la primera palabra. */
  readonly seHace: (palabra: string) => boolean;
  /** Palabras que dicen si es por la mañana o por la tarde. */
  readonly deManana: RegExp;
  readonly deTarde: RegExp;
  /** Lo que se queda colgando al quitar lo de alrededor. */
  readonly colgante: RegExp;
  /** Con quién. Sobre el texto original, que las mayúsculas son lo que dice que es un nombre. */
  readonly conQuien: RegExp;
  readonly entreNombres: RegExp;
}

const LETRAS = 'A-Za-zÀ-ÖØ-öø-ÿ';
const MAYUSCULAS = 'A-ZÀ-ÖØ-Þ';
const NOMBRE = `[${MAYUSCULAS}][${LETRAS}'’-]*(?: [${MAYUSCULAS}][${LETRAS}'’-]*)*`;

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

/** Una fecha, o nada si no existe: el 31 de abril se queda en el título. */
export const enFecha = (fecha: string | null): Hallazgo | null =>
  fecha === null ? null : { fecha };

/** Una de las palabras de una tabla, de la más larga a la más corta. */
export const unaDe = (tabla: Readonly<Record<string, unknown>>): string =>
  `(?:${Object.keys(tabla)
    .sort((una, otra) => otra.length - una.length)
    .join('|')})`;

export const MINUTOS_POR = { minuto: 1, hora: 60, dia: 1440, semana: 10_080 } as const;
