// Lo que hace falta saber de un idioma para entender cómo se cuenta un gasto en él.
//
// Todo se escribe sin tildes ni mayúsculas: así se busca.
import type { Moneda } from '@shared/i18n/dinero';
import type {
  CategoriaDeSerie,
  DestinoDeDar,
  ParaQueSeAhorra,
  TipoDeMovimiento,
} from '@shared/services/contenido/finanzas';

export interface LenguaDelDinero {
  /** Los números en letra que van sueltos, y los que multiplican lo que llevan delante. */
  readonly sueltos: Readonly<Record<string, number>>;
  readonly multiplican: Readonly<Record<string, number>>;
  /** Lo que puede ir entre dos números: «treinta **y** cinco». */
  readonly entre: readonly string[];
  /** «Millón y **medio**», y «**medio** millón». */
  readonly medio: string;
  readonly monedas: Readonly<Record<string, Moneda>>;
  /** Las que comparten el nombre: vale la de la persona. */
  readonly deAhi: readonly string[];
  readonly meses: readonly string[];
  /** De lunes a domingo. */
  readonly dias: readonly string[];
  readonly fechas: {
    readonly hoy: RegExp;
    readonly ayer: RegExp;
    readonly anteayer: RegExp;
    /** En el primer grupo, cuántos días o semanas. */
    readonly haceDias: RegExp;
    readonly haceSemanas: RegExp;
    /** «El lunes», «el lunes pasado». En el primer grupo, cuál. */
    readonly diaDeLaSemana: RegExp;
    /** «El 5 de mayo»: el día y el mes, con sus nombres. */
    readonly diaYMes: RegExp;
    /** «El 5». */
    readonly soloElDia: RegExp;
    /** «5/12». */
    readonly conBarra: RegExp;
    readonly elDiaVaDelante: boolean;
  };
  /** De arriba abajo, la primera que casa dice qué es. */
  readonly tipos: readonly { readonly tipo: TipoDeMovimiento; readonly casa: RegExp }[];
  /**
   * «Pasé 50.000 a Nequi» y «pasé 50.000 a Marta» se dicen igual. Es entre lo suyo si nombra dos
   * cuentas, o una y el efectivo; si no, es un gasto.
   */
  readonly pasa: RegExp;
  /** Lo que dice qué se hizo y no en qué: se quita de la descripción. */
  readonly verbos: RegExp;
  readonly dar: readonly { readonly dar: DestinoDeDar | null; readonly casa: RegExp }[];
  readonly categorias: Readonly<Partial<Record<CategoriaDeSerie, string>>>;
  readonly ahorros: Readonly<Partial<Record<ParaQueSeAhorra, string>>>;
  readonly efectivo: RegExp;
  readonly tarjeta: RegExp;
  /** Lo que sobra al principio y al final de lo que queda. */
  readonly sobra: RegExp;
}

/** Alguna de estas palabras, entera. */
export const algunaDe = (palabras: string): RegExp => new RegExp(`\\b(?:${palabras})\\b`);
