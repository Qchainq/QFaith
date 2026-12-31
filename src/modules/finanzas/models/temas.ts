// Los temas de mayordomía: qué pasaje tiene cada uno, y las lecciones prácticas de ahorro.
//
// Lo que se enseña está en los textos (`finanzas.mayordomia.temas.<id>` y `.lecciones.<id>`). El
// versículo no: sale de la Biblia de la aplicación, en la traducción de cada quien y con su licencia.
import type { NombreIcono } from '@shared/components/Icono';
import type { Referencia } from '@shared/services/contenido/referencia';
import type { NombreTinte } from '@shared/theme/tokens';

const pasaje = (
  libro: string,
  capitulo: number,
  versiculoInicio: number,
  versiculoFin: number | null = null,
): Referencia => ({ libro, capitulo, versiculoInicio, versiculoFin });

/** En el orden en que se enseñan. */
export const TEMAS = [
  {
    id: 'administracion',
    pasaje: pasaje('LUK', 16, 10, 12),
    icono: 'finanzas',
    tinte: 'oliva',
    puntos: ['mirar', 'disponible', 'ajeno'],
  },
  {
    id: 'diligencia',
    pasaje: pasaje('PRO', 21, 5),
    icono: 'habitos',
    tinte: 'azul',
    puntos: ['apuro', 'repetir', 'puesto'],
  },
  {
    id: 'deudas',
    pasaje: pasaje('PRO', 22, 7),
    icono: 'tarjeta',
    tinte: 'marino',
    puntos: ['intereses', 'capacidad', 'responsable', 'riesgos', 'estrategias'],
  },
  {
    id: 'generosidad',
    pasaje: pasaje('2CO', 9, 7),
    icono: 'servicio',
    tinte: 'arcilla',
    puntos: ['presupuesto', 'necesario', 'presion'],
  },
  {
    id: 'contentamiento',
    pasaje: pasaje('PHP', 4, 11, 13),
    icono: 'alegria',
    tinte: 'dorado',
    puntos: ['deseo', 'comparar', 'crecer'],
  },
  {
    id: 'ahorro',
    pasaje: pasaje('PRO', 6, 6, 8),
    icono: 'brote',
    tinte: 'oliva',
    puntos: ['primero', 'paraQue', 'donde'],
  },
  {
    id: 'honestidad',
    pasaje: pasaje('PRO', 11, 1),
    icono: 'comparar',
    tinte: 'marino',
    puntos: ['escrito', 'letra', 'contigo'],
  },
  {
    id: 'trabajo',
    pasaje: pasaje('COL', 3, 23),
    icono: 'trabajo',
    tinte: 'azul',
    puntos: ['llega', 'variable', 'negocio'],
  },
  {
    id: 'prudencia',
    pasaje: pasaje('PRO', 27, 12),
    icono: 'seguridad',
    tinte: 'marino',
    puntos: ['previsibles', 'seguro', 'estafas'],
  },
  {
    id: 'planificacion',
    pasaje: pasaje('LUK', 14, 28),
    icono: 'organizar',
    tinte: 'azul',
    puntos: ['presupuesto', 'completo', 'corregir'],
  },
] as const satisfies readonly {
  readonly id: string;
  readonly pasaje: Referencia;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  /** Lo que se explica de dinero, en su orden. */
  readonly puntos: readonly string[];
}[];

export type Tema = (typeof TEMAS)[number];
export type IdDeTema = Tema['id'];

/** Lo que hay que saber para ahorrar. No llevan pasaje: su fundamento es el tema del ahorro. */
export const LECCIONES = [
  {
    id: 'fondoDeEmergencia',
    icono: 'seguridad',
    tinte: 'oliva',
    puntos: ['cuanto', 'donde', 'usarlo'],
  },
  {
    id: 'ahorroProgramado',
    icono: 'repetir',
    tinte: 'azul',
    puntos: ['dia', 'cantidad', 'puesto'],
  },
  {
    id: 'interesCompuesto',
    icono: 'tendencia',
    tinte: 'dorado',
    puntos: ['tiempo', 'contra', 'cuidado'],
  },
] as const satisfies readonly {
  readonly id: string;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  /** Lo que se explica de dinero, en su orden. */
  readonly puntos: readonly string[];
}[];

export type Leccion = (typeof LECCIONES)[number];
export type IdDeLeccion = Leccion['id'];

/** Uno de los diez. `null` si no lo es: una lección, o uno que esta versión no conoce. */
export const temaDe = (id: string): Tema | null => TEMAS.find((tema) => tema.id === id) ?? null;

export const leccionDe = (id: string): Leccion | null =>
  LECCIONES.find((leccion) => leccion.id === id) ?? null;
