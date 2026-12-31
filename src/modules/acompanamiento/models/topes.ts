// Cuánto cabe en lo que se guarda, y se mira **antes** de guardarlo.
//
// Nada se recorta ni se quita solo para hacer sitio: o cabe, o se dice. Lo que ya estaba escrito
// se queda aunque se pase —al juntar dos teléfonos puede pasar—, y lo que no se puede es añadir.
import { ErrorApp } from '@shared/errores/erroresApp';
import { aBytes } from '@shared/services/crypto/codificacion';

import {
  AVANCES_COMO_MUCHO,
  LARGO_DE_UN_AVANCE,
  LARGO_DE_UN_OBJETIVO,
  LARGO_DE_UN_TEMA,
  LARGO_DE_UNAS_PALABRAS,
  LARGO_DEL_NOMBRE,
  LARGO_DEL_PUNTO_DE_PARTIDA,
  OBJETIVOS_COMO_MUCHO,
  PASOS_COMO_MUCHO,
  PROPUESTAS_COMO_MUCHO,
  TEMAS_COMO_MUCHO,
  type Cierre,
  type ContenidoAcompanamiento,
} from './registros';

/**
 * Lo que ocupa todo junto. El servidor admite dos megas ya cifrado, y tienen que caber las dos
 * partes de lo que dos teléfonos llenaron por separado.
 */
const LO_QUE_OCUPA_COMO_MUCHO = 700_000;

export const noCabe = (): ErrorApp =>
  new ErrorApp({
    codigo: 'CONTENIDO_INVALIDO',
    categoria: 'validacion',
    claveMensaje: 'acompanamiento.errores.noCabe',
    puedeReintentarse: false,
  });

interface Medido {
  readonly textos: readonly (readonly [texto: string, tope: number])[];
  readonly listas: readonly (readonly [cuantos: number, tope: number])[];
}

const deUnCierre = (cierre: Cierre | null | undefined): Medido['textos'] =>
  cierre === null || cierre === undefined
    ? []
    : [
        [cierre.balance, LARGO_DE_UN_AVANCE],
        [cierre.palabras, LARGO_DE_UNAS_PALABRAS],
      ];
const cada = (
  unos: readonly { readonly texto: string }[],
  tope: number,
): readonly (readonly [string, number])[] => unos.map(({ texto }) => [texto, tope]);

function medir(contenido: ContenidoAcompanamiento): Medido {
  switch (contenido.clase) {
    case 'proceso': {
      const { puntoDePartida, pasos, objetivos, temas, cierre } = contenido;
      return {
        textos: [
          [puntoDePartida, LARGO_DEL_PUNTO_DE_PARTIDA],
          ...cada(objetivos, LARGO_DE_UN_OBJETIVO),
          ...cada(temas, LARGO_DE_UN_TEMA),
          ...deUnCierre(cierre),
        ],
        listas: [
          [pasos.length, PASOS_COMO_MUCHO],
          [objetivos.length, OBJETIVOS_COMO_MUCHO],
          [temas.length, TEMAS_COMO_MUCHO],
        ],
      };
    }
    case 'avance':
      return { textos: [[contenido.texto, LARGO_DE_UN_AVANCE]], listas: [] };
    case 'nota':
      // Lo que dice está cerrado: se mira al cerrarlo (`notas.ts`).
      return { textos: [], listas: [] };
    case 'vinculo': {
      const { miNombre, palabras } = contenido;
      return {
        textos: [
          [miNombre, LARGO_DEL_NOMBRE],
          [palabras?.texto ?? '', LARGO_DE_UNAS_PALABRAS],
        ],
        listas: [],
      };
    }
    case 'atencion':
      return { textos: [[contenido.motivo, LARGO_DE_UNAS_PALABRAS]], listas: [] };
    case 'mio': {
      const { miNombre, respuestas, propuestos, avances } = contenido;
      return {
        textos: [
          [miNombre, LARGO_DEL_NOMBRE],
          ...respuestas.map(({ nota }) => [nota, LARGO_DE_UNAS_PALABRAS] as const),
          ...cada(propuestos, LARGO_DE_UN_OBJETIVO),
          ...cada(avances, LARGO_DE_UN_AVANCE),
        ],
        // De lo que contesta y lo que acepta no hay tope: hay uno por objetivo, y nadie puede
        // quedarse sin poder decir que no.
        listas: [
          [propuestos.length, PROPUESTAS_COMO_MUCHO],
          [avances.length, AVANCES_COMO_MUCHO],
        ],
      };
    }
  }
}

const loQueOcupa = (contenido: ContenidoAcompanamiento): number =>
  aBytes(JSON.stringify(contenido)).length;

/** Si se puede guardar, sabiendo lo que había. */
export function cabe(
  contenido: ContenidoAcompanamiento,
  habia: ContenidoAcompanamiento | null,
): boolean {
  const { textos, listas } = medir(contenido);
  const antes = habia === null ? null : medir(habia);
  const yaEstaban = new Set(antes?.textos.map(([texto]) => texto));
  const ocupa = loQueOcupa(contenido);
  return (
    textos.every(([texto, tope]) => texto.length <= tope || yaEstaban.has(texto)) &&
    listas.every(([son, tope], i) => son <= tope || son <= (antes?.listas[i]?.[0] ?? 0)) &&
    (ocupa <= LO_QUE_OCUPA_COMO_MUCHO || (habia !== null && ocupa <= loQueOcupa(habia)))
  );
}

/** Si lo de dos teléfonos se puede guardar junto. Aquí no se añade nada: ya estaba escrito. */
export const cabeJunto = (contenido: ContenidoAcompanamiento): boolean =>
  loQueOcupa(contenido) <= 2 * LO_QUE_OCUPA_COMO_MUCHO;
