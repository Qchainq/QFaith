// Todo lo que hay en la aplicación, por para qué le sirve a alguien y no por cómo está hecho.
//
// Es la única lista: de aquí salen Explorar, los accesos de Inicio y lo que se encuentra por su
// nombre al buscar. Lo que no esté aquí no se alcanza desde ninguno de los tres.
import type { OtraPestana } from '@shared/navigation/tipos';

/** En el orden en que se enseñan: primero, estar con Dios. */
export const CATEGORIAS = [
  'fe',
  'crecimiento',
  'liderazgo',
  'comunidad',
  'organizacion',
  'finanzas',
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const MODULOS_DE = {
  fe: ['biblia', 'oracion', 'planes', 'pulso', 'memorial', 'ia'],
  crecimiento: ['diario', 'habitos', 'metas', 'progreso', 'biblioteca', 'miProceso'],
  liderazgo: ['personas', 'predicaciones'],
  comunidad: ['iglesia', 'sermones'],
  organizacion: ['agenda', 'semana', 'tareas', 'horario'],
  finanzas: ['finanzas', 'mayordomia'],
} as const satisfies Record<Categoria, readonly string[]>;

export type Modulo = (typeof MODULOS_DE)[Categoria][number];

export const MODULOS: readonly Modulo[] = CATEGORIAS.flatMap(
  (categoria): readonly Modulo[] => MODULOS_DE[categoria],
);

/** En qué pestaña vive lo que no cuelga de Inicio. */
export const PESTANA_DE = {
  biblia: 'Biblia',
  oracion: 'Oracion',
  agenda: 'Agenda',
  semana: 'Agenda',
  tareas: 'Agenda',
  horario: 'Agenda',
} as const satisfies Partial<Record<Modulo, OtraPestana>>;
export type DeOtraPestana = keyof typeof PESTANA_DE;

/** Lo que cuelga de Inicio: su pantalla está en esa pila. */
export type Acceso = Exclude<Modulo, DeOtraPestana>;
export const esAcceso = (modulo: Modulo): modulo is Acceso => !(modulo in PESTANA_DE);

/** Los que ya están siempre a la vista, en la barra de abajo: de acceso no harían nada. */
const EN_LA_BARRA: ReadonlySet<Modulo> = new Set(['biblia', 'oracion', 'agenda']);
export const puedeSerAcceso = (modulo: Modulo): boolean => !EN_LA_BARRA.has(modulo);

export interface DeQueDispone {
  /** Hay quien conteste en el Acompañante. */
  readonly acompanante: boolean;
  /** Alguien le acompaña a él. */
  readonly leAcompanan: boolean;
}

/** Los que llevan a alguna parte. Una puerta a algo que no contesta es peor que ninguna. */
export const modulosQueHay = ({ acompanante, leAcompanan }: DeQueDispone): readonly Modulo[] =>
  MODULOS.filter(
    (modulo) => (modulo !== 'ia' || acompanante) && (modulo !== 'miProceso' || leAcompanan),
  );

/** Los de cada categoría, de entre esos. La que se quede sin ninguno no sale. */
export const porCategorias = (
  hay: readonly Modulo[],
): readonly { readonly categoria: Categoria; readonly modulos: readonly Modulo[] }[] =>
  CATEGORIAS.map((categoria) => ({
    categoria,
    modulos: MODULOS_DE[categoria].filter((modulo) => hay.includes(modulo)),
  })).filter(({ modulos }) => modulos.length > 0);
