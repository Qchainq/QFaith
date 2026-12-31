// Todo lo que se puede empezar en la aplicación.
//
// Es la única lista: de aquí salen el menú del «+» y lo que se puede tener a mano en Inicio.

/** La agenda, la primera: es lo que más se apunta, y lo que da nombre a la aplicación. */
export const CREABLES = [
  'agenda',
  'persona',
  'predicacion',
  'diario',
  'peticion',
  'gasto',
  'ingreso',
  'habito',
  'meta',
  'plan',
  'recuerdo',
  'sermon',
] as const;
export type Creable = (typeof CREABLES)[number];

/** Las del dinero, en el orden en que más se usan. */
export const DE_LAS_CUENTAS = ['gasto', 'ingreso'] as const satisfies readonly Creable[];
const ES_DE_LAS_CUENTAS: ReadonlySet<Creable> = new Set(DE_LAS_CUENTAS);

/**
 * Las que se pueden tener a mano en Inicio. Las del dinero, solo quien ya lleva aquí sus cuentas: a
 * los demás no les dirían nada, y Inicio no es el sitio de ofrecérselo.
 */
export const creablesAMano = (llevaCuentas: boolean): readonly Creable[] =>
  CREABLES.filter((que) => llevaCuentas || !ES_DE_LAS_CUENTAS.has(que));
