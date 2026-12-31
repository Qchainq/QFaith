// Las claves con las que se llega a algo de las finanzas, y con las que se guarda lo que queda a
// medio escribir.
//
// Quien llega de fuera (un aviso, el buscador, el «+», «Seguir con…») solo trae una clave: con ella
// tiene que bastar para volver a abrir lo mismo, también con lo que se había propuesto.
export const NUEVO = 'nuevo';

export const FORMULARIOS = [
  'movimiento',
  'cuenta',
  'fijo',
  'presupuesto',
  'deuda',
  'ahorro',
] as const;
export type Formulario = (typeof FORMULARIOS)[number];

/** Lo que se propone al empezar uno nuevo. */
export const COMO_EMPIEZA = [
  // Un movimiento: de qué tipo. `sobre` es la cuenta, la deuda o el ahorro del que se parte.
  'gasto',
  'ingreso',
  'traspaso',
  'aporte',
  'retiro',
  'pago',
  'prestamo',
  /** Otro igual que `sobre`, para hoy. Y un pago fijo, a partir de un movimiento. */
  'igual',
  /** Un gasto que se paga con lo apartado para `sobre`. */
  'usar',
  /** Un gasto para dar. */
  'dar',
  // Un ahorro.
  'emergencia',
] as const;
export type ComoEmpieza = (typeof COMO_EMPIEZA)[number];

export interface CualFormulario {
  readonly que: Formulario;
  /** El de lo que se cambia, o `null` si es nuevo. Un presupuesto se dice por su mes. */
  readonly id: string | null;
  readonly como: ComoEmpieza | null;
  /** De qué se parte: una cuenta, una deuda, un ahorro o un movimiento. */
  readonly sobre: string | null;
}

/** «movimiento:nuevo», «movimiento:nuevo-pago:<deuda>», «cuenta:<id>», «presupuesto:2026-08». */
export function claveDe(
  que: Formulario,
  {
    id = null,
    como = null,
    sobre = null,
  }: {
    readonly id?: string | null;
    readonly como?: ComoEmpieza | null;
    readonly sobre?: string | null;
  } = {},
): string {
  if (id !== null) return `${que}:${id}`;
  const nuevo = como === null ? NUEVO : `${NUEVO}-${como}`;
  return `${que}:${nuevo}${sobre === null ? '' : `:${sobre}`}`;
}

const esDe =
  <T extends string>(hay: readonly T[]) =>
  (uno: string | undefined): uno is T =>
    hay.some((otro) => otro === uno);
const esFormulario = esDe(FORMULARIOS);
const esComo = esDe(COMO_EMPIEZA);

/** `null` si no es de un formulario. */
export function leerClave(clave: string): CualFormulario | null {
  const [que, cual, sobre = null] = clave.split(':');
  if (!esFormulario(que) || cual === undefined || cual === '') return null;
  if (cual === NUEVO) return { que, id: null, como: null, sobre };
  const como = cual.startsWith(`${NUEVO}-`) ? cual.slice(NUEVO.length + 1) : undefined;
  if (como === undefined) return { que, id: cual, como: null, sobre: null };
  return { que, id: null, como: esComo(como) ? como : null, sobre };
}

// ── Lo que no es un formulario ───────────────────────────────────────────

const DE_UN_TEMA = 'tema:';
export const claveDeTema = (tema: string): string => `${DE_UN_TEMA}${tema}`;
export const leerClaveDeTema = (clave: string): string | null =>
  clave.startsWith(DE_UN_TEMA) ? clave.slice(DE_UN_TEMA.length) : null;

/** Una parte entera del módulo, para enlazar a ella desde fuera. */
export const PARTES = [
  'movimientos',
  'cuentas',
  'presupuesto',
  'pagos',
  'deudas',
  'ahorros',
  'generosidad',
  'informes',
  'mayordomia',
] as const;
export type Parte = (typeof PARTES)[number];
const DE_UNA_PARTE = 'ver:';
export const claveDeParte = (parte: Parte): string => `${DE_UNA_PARTE}${parte}`;
const esParte = esDe(PARTES);
export function leerClaveDeParte(clave: string): Parte | null {
  if (!clave.startsWith(DE_UNA_PARTE)) return null;
  const parte = clave.slice(DE_UNA_PARTE.length);
  return esParte(parte) ? parte : null;
}
