// Cómo se nombra desde fuera algo de un acompañamiento: para abrirlo desde la búsqueda, o para
// seguir con lo que quedó a medias.
//
// Todo vive en la ficha de una persona, menos «Mi proceso», que es de quien es acompañado. Por
// eso la clave lleva de quién es.

/** Los formularios donde se escribe largo. */
export const FORMULARIOS = ['empezar', 'avance', 'nota', 'cierre', 'mio'] as const;
export type FormularioDeAcompanar = (typeof FORMULARIOS)[number];

export interface LugarDeAcompanar {
  readonly que: FormularioDeAcompanar;
  /** La persona, o el acompañamiento si es de «Mi proceso». */
  readonly de: string;
  /** Lo que se corrige. `null` si es nuevo. */
  readonly id: string | null;
}

const PREFIJO = 'acompanar:';
const NUEVO = 'nuevo';

export const claveDeAcompanar = ({ que, de, id }: LugarDeAcompanar): string =>
  `${PREFIJO}${que}:${de}:${id ?? NUEVO}`;

export function leerClaveDeAcompanar(clave: string): LugarDeAcompanar | null {
  if (!clave.startsWith(PREFIJO)) return null;
  const [que, de = '', id = NUEVO] = clave.slice(PREFIJO.length).split(':');
  const cual = FORMULARIOS.find((uno) => uno === que);
  return cual === undefined || de === '' ? null : { que: cual, de, id: id === NUEVO ? null : id };
}

// Alguien que participa y no se sabe quién es de la lista: lo pidió por la iglesia, o se quitó.
const PREFIJO_DE_ENLAZAR = 'enlazar:';

export const claveDeEnlazar = (acompanamientoId: string): string =>
  `${PREFIJO_DE_ENLAZAR}${acompanamientoId}`;

/** De qué acompañamiento se trata, o `null` si la clave es de otra cosa. */
export const leerClaveDeEnlazar = (clave: string): string | null =>
  clave.startsWith(PREFIJO_DE_ENLAZAR) ? clave.slice(PREFIJO_DE_ENLAZAR.length) || null : null;
