// Encontrar en lo ya preparado. Son milésimas: se hace mientras se escribe.
import { TEMAS, type Tema } from '@modules/biblioteca-vida/models/biblioteca';
import {
  fragmento,
  palabrasDe,
  prepararTexto,
  tienePalabra,
  type Trozo,
} from '@shared/services/contenido/palabras';

import { GRUPOS, type Documento, type Grupo } from '../models/busqueda';

/** Con una letra saldría casi todo. */
const LETRAS_MINIMAS = 2;

/** Lo que se busca, o nada si todavía es poco. */
export function loQueSeBusca(escrito: string): readonly string[] {
  const palabras = [...new Set(palabrasDe(escrito))];
  return palabras.join('').length < LETRAS_MINIMAS ? [] : palabras;
}

export interface Resultado {
  readonly documento: Documento;
  readonly trozos: readonly Trozo[];
  /** Los temas por los que ha salido. */
  readonly temas: readonly Tema[];
}

export interface GrupoDeResultados {
  readonly grupo: Grupo;
  readonly documentos: readonly Documento[];
}

type NombreDeTema = (tema: Tema) => string;

const temasQueEmpiezan = (palabra: string, nombreDeTema: NombreDeTema): readonly Tema[] =>
  TEMAS.filter((tema) => tienePalabra(prepararTexto(nombreDeTema(tema)), palabra));

/** Lo que tiene todas las palabras, por grupos y lo más reciente primero. */
export function buscar(
  documentos: readonly Documento[],
  palabras: readonly string[],
  nombreDeTema: NombreDeTema,
): readonly GrupoDeResultados[] {
  if (palabras.length === 0) return [];
  const pedidas = palabras.map((palabra) => ({
    palabra,
    temas: new Set(temasQueEmpiezan(palabra, nombreDeTema)),
  }));
  const hallados = documentos.filter((documento) =>
    pedidas.every(
      ({ palabra, temas }) =>
        tienePalabra(documento.palabras, palabra) || documento.temas.some((uno) => temas.has(uno)),
    ),
  );
  return GRUPOS.map((grupo) => ({
    grupo,
    documentos: hallados
      .filter((documento) => documento.grupo === grupo)
      .sort((uno, otro) => (otro.fecha ?? '').localeCompare(uno.fecha ?? '')),
  })).filter(({ documentos: suyos }) => suyos.length > 0);
}

/** Lo que se enseña de cada uno. Se hace solo con los que se ven. */
export function aResultado(
  documento: Documento,
  palabras: readonly string[],
  nombreDeTema: NombreDeTema,
): Resultado {
  const conAlguna = documento.textos.find((texto) => {
    const preparado = prepararTexto(texto);
    return palabras.some((palabra) => tienePalabra(preparado, palabra));
  });
  const porTema = new Set(
    palabras
      .filter((palabra) => !tienePalabra(documento.palabras, palabra))
      .flatMap((palabra) => temasQueEmpiezan(palabra, nombreDeTema)),
  );
  return {
    documento,
    trozos: fragmento(conAlguna ?? documento.textos[0] ?? '', palabras),
    temas: documento.temas.filter((tema) => porTema.has(tema)),
  };
}
