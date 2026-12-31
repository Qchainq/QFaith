// Por dónde va alguien en su camino, y qué suele ayudar en cada trecho.
//
// **No es una nota ni una escalera.** Se puede empezar por cualquiera, volver a una anterior o
// no decir ninguna, y en ningún sitio se cuenta cuánto falta (invariante 12). Sirve para que
// quien acompaña sepa qué toca ahora, no para medir a nadie.
//
// Lo que hay aquí son claves: lo que dice cada una está en las traducciones, en
// `acompanamiento.etapas`. De los pasajes, solo la referencia: el texto es el de la Biblia de
// cada quien.
import type { Referencia } from '@shared/services/contenido/referencia';

export const ETAPAS = [
  'primerContacto',
  'integracion',
  'fundamentos',
  'consolidacion',
  'servicio',
  'multiplicacion',
] as const;
export type Etapa = (typeof ETAPAS)[number];

export interface IdeasDeEtapa {
  /** De qué hablar. */
  readonly temas: readonly string[];
  /** Para abrir la conversación. Se escucha más de lo que se pregunta. */
  readonly preguntas: readonly string[];
  /** Algo que se pueden proponer juntos. Pequeño, y que se pueda contar. */
  readonly objetivos: readonly string[];
  readonly pasajes: readonly Referencia[];
}

const pasaje = (
  libro: string,
  capitulo: number,
  versiculoInicio: number,
  versiculoFin: number,
): Referencia => ({ libro, capitulo, versiculoInicio, versiculoFin });

export const IDEAS_DE_ETAPA = {
  primerContacto: {
    temas: ['historia', 'familia', 'fe', 'necesidad'],
    preguntas: ['comoLlegaste', 'queTePreocupa', 'queEsperas'],
    objetivos: ['cafe', 'orarPorAlgo', 'leerUnEvangelio'],
    pasajes: [pasaje('JHN', 1, 35, 42), pasaje('LUK', 19, 1, 10), pasaje('LUK', 24, 13, 35)],
  },
  integracion: {
    temas: ['comunidad', 'amistades', 'dones', 'heridas'],
    preguntas: ['conQuienTeSientes', 'queTeCuesta', 'aQuienTraerias'],
    objetivos: ['grupo', 'conocerDosPersonas', 'servirUnDia'],
    pasajes: [pasaje('ACT', 2, 42, 47), pasaje('ROM', 12, 9, 16), pasaje('1CO', 12, 12, 27)],
  },
  fundamentos: {
    temas: ['biblia', 'oracion', 'identidad', 'perdon', 'bautismo'],
    preguntas: ['queLeiste', 'comoOras', 'quienDirias'],
    objetivos: ['plan', 'orarCadaDia', 'contarSuHistoria'],
    pasajes: [pasaje('EPH', 2, 1, 10), pasaje('MAT', 6, 5, 15), pasaje('COL', 2, 6, 7)],
  },
  consolidacion: {
    temas: ['habitos', 'caracter', 'relaciones', 'dinero', 'dificultades'],
    preguntas: ['queHaCambiado', 'dondeCaes', 'quienTeSostiene'],
    objetivos: ['habito', 'reconciliacion', 'descanso'],
    pasajes: [pasaje('GAL', 5, 16, 26), pasaje('PHP', 1, 3, 11), pasaje('JAS', 1, 2, 8)],
  },
  servicio: {
    temas: ['donesEspirituales', 'llamado', 'equipo', 'limites'],
    preguntas: ['queDisfrutas', 'dondeHaceFalta', 'comoDescansas'],
    objetivos: ['probarMinisterio', 'servirConAlguien', 'aprender'],
    pasajes: [pasaje('1PE', 4, 8, 11), pasaje('MRK', 10, 35, 45), pasaje('EPH', 4, 11, 16)],
  },
  multiplicacion: {
    temas: ['acompanar', 'escuchar', 'humildad', 'relevo'],
    preguntas: ['aQuienAcompanarias', 'queTeAyudo', 'queTemes'],
    objetivos: ['acompanarAAlguien', 'dirigirUnRato', 'orarPorUno'],
    pasajes: [pasaje('2TI', 2, 1, 7), pasaje('1TH', 2, 7, 12), pasaje('MAT', 28, 16, 20)],
  },
} as const satisfies Readonly<Record<Etapa, IdeasDeEtapa>>;

/** Las ideas de una etapa. Sin etapa dicha, las del principio: conocerse. */
export const ideasDe = (etapa: Etapa | null): IdeasDeEtapa =>
  IDEAS_DE_ETAPA[etapa ?? 'primerContacto'];
