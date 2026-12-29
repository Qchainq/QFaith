// Las cuentas de un calendario: qué días tiene un mes y cómo se llaman.
//
// Un día es siempre `AAAA-MM-DD`, el mismo en cualquier parte del mundo. Se calcula en
// UTC para que un cambio de hora no se salte ninguno, y así escritos se comparan y se
// ordenan como texto.
import { getCalendars } from 'expo-localization';

export interface Mes {
  readonly ano: number;
  /** De 1 a 12. */
  readonly mes: number;
}

const enUtc = (ano: number, mes: number, dia = 1): Date => new Date(Date.UTC(ano, mes - 1, dia));
const comoDia = (fecha: Date): string => fecha.toISOString().slice(0, 10);

/** Nadie recuerda de primera mano nada anterior. */
export const EL_PRIMER_DIA = '1900-01-01';

/** Un día que existe y está bien escrito: el 30 de febrero, al leerlo, sale marzo. */
export function esDia(valor: string): boolean {
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && comoDia(fecha) === valor;
}

/** De 1, lunes, a 7, domingo (ISO 8601). Para JavaScript el domingo es 0. */
export const diaDeLaSemanaDe = (dia: string): number =>
  new Date(`${dia}T00:00:00.000Z`).getUTCDay() || 7;

/** El día que cae tantos días después, o antes si es negativo. */
export function moverDia(dia: string, cuantos: number): string {
  const fecha = new Date(`${dia}T00:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() + cuantos);
  return comoDia(fecha);
}

export const mesDe = (dia: string): Mes => ({
  ano: Number(dia.slice(0, 4)),
  mes: Number(dia.slice(5, 7)),
});

export function moverMes({ ano, mes }: Mes, cuantos: number): Mes {
  const fecha = enUtc(ano, mes + cuantos);
  return { ano: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1 };
}

export const primerDiaDe = ({ ano, mes }: Mes): string => comoDia(enUtc(ano, mes));
export const ultimoDiaDe = ({ ano, mes }: Mes): string => comoDia(enUtc(ano, mes + 1, 0));

/**
 * El mes en semanas. Los huecos, antes del día 1 y después del último, son `null`.
 *
 * Siempre seis: si no, lo que hay debajo sube y baja al pasar de mes.
 *
 * @param empieza Por qué día empieza la semana: 0 es domingo y 6, sábado.
 */
export function semanasDe(mes: Mes, empieza: number): readonly (readonly (string | null)[])[] {
  const huecos = (enUtc(mes.ano, mes.mes).getUTCDay() - empieza + 7) % 7;
  const dias = Number(ultimoDiaDe(mes).slice(8));
  return Array.from({ length: 6 }, (_, semana) =>
    Array.from({ length: 7 }, (_hueco, columna) => {
      const dia = semana * 7 + columna - huecos + 1;
      return dia < 1 || dia > dias ? null : comoDia(enUtc(mes.ano, mes.mes, dia));
    }),
  );
}

/** Por qué día empieza la semana en este teléfono. 0 es domingo y 6, sábado. */
export function inicioDeLaSemana(idioma: string): number {
  // El sistema cuenta desde 1, que es domingo. Y puede no saberlo.
  const delTelefono = getCalendars()[0]?.firstWeekday ?? null;
  if (delTelefono !== null) return delTelefono - 1;
  return idioma.startsWith('es') ? 1 : 0;
}

export interface EscrituraDelCalendario {
  /** «Lunes, 28 de diciembre de 2026». */
  readonly dia: (dia: string) => string;
  /** «Diciembre de 2026». */
  readonly mes: (mes: Mes) => string;
  /** «Diciembre», del 1 al 12. */
  readonly nombreDelMes: (mes: number) => string;
  /** «Dic». */
  readonly mesCorto: (mes: number) => string;
  /** «Lunes», de 1 a 7: el 7 es domingo (ISO 8601). */
  readonly diaDeLaSemana: (dia: number) => string;
  /** Lo mismo en mitad de una frase: «cada lunes». */
  readonly diaEnFrase: (dia: number) => string;
  /** «L», «M», «M»…, empezando por el que toque. */
  readonly inicialesDeLaSemana: (empieza: number) => readonly string[];
}

/** Cómo se escribe todo en un idioma. Prepararlo cuesta: una vez, y no una por día. */
export function escrituraDelCalendario(idioma: string): EscrituraDelCalendario {
  const escritor = (opciones: Intl.DateTimeFormatOptions) => {
    // El día ya está decidido; aquí solo se escribe.
    const formato = new Intl.DateTimeFormat(idioma, { ...opciones, timeZone: 'UTC' });
    return (fecha: Date): string => {
      const escrito = formato.format(fecha);
      // En español van en minúscula, pero aquí todos encabezan algo.
      return escrito.charAt(0).toLocaleUpperCase(idioma) + escrito.slice(1);
    };
  };
  const dia = escritor({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const mes = escritor({ month: 'long', year: 'numeric' });
  const nombreDelMes = escritor({ month: 'long' });
  const mesCorto = escritor({ month: 'short' });
  const diaDeLaSemana = escritor({ weekday: 'long' });
  const enFrase = new Intl.DateTimeFormat(idioma, { weekday: 'long', timeZone: 'UTC' });

  return {
    dia: (cual) => dia(new Date(`${cual}T00:00:00.000Z`)),
    mes: (cual) => mes(enUtc(cual.ano, cual.mes)),
    nombreDelMes: (cual) => nombreDelMes(enUtc(2026, cual)),
    mesCorto: (cual) => mesCorto(enUtc(2026, cual)),
    // El 1 de febrero de 2026 es domingo.
    diaDeLaSemana: (cual) => diaDeLaSemana(enUtc(2026, 2, 1 + cual)),
    diaEnFrase: (cual) => enFrase.format(enUtc(2026, 2, 1 + cual)),
    inicialesDeLaSemana: (empieza) =>
      // La primera letra, y no la abreviatura del idioma: en español el miércoles sale «X», y
      // en casi toda América nadie lo escribe así.
      Array.from({ length: 7 }, (_, i) =>
        diaDeLaSemana(enUtc(2026, 2, 1 + ((empieza + i) % 7))).charAt(0),
      ),
  };
}
