// Repositorio del texto bíblico. **Contenido público, sin cifrar.**
//
// Es el primero del proyecto que no pasa por el motor de sincronización, y
// tiene su motivo: el motor existe para propagar los cambios de una persona
// entre sus dispositivos, con control de versión y resolución de conflictos.
// Aquí no hay nada de eso. El texto es el mismo para todo el mundo, nadie lo
// edita desde la aplicación y no tiene dueño.
//
// Se lee directamente de PostgREST y se cachea. El Documento 9 lo permite
// expresamente para contenido público, y solo para él.
//
// Las que sirve API.Bible están en el catálogo como las demás, pero su texto no: es de su
// editorial, y se pide a la función `Biblia` (`supabase/functions/biblia`), que es quien
// tiene la clave. De eso solo se entera este archivo.
// Lo que se baja para tenerlo sin conexión lo guarda `repositorioBibliaGuardada`.
import { ErrorApp } from '@shared/errores/erroresApp';
import type { ClienteRest } from '@shared/services/supabase/rest';

import { vieneDeFuera, type Libro, type Traduccion, type Versiculo } from '../models/biblia';

interface FilaTraduccion {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly language_code: string;
  readonly publisher: string | null;
  readonly license_reference?: string | null;
  readonly offline_available: boolean;
  readonly updated_at: string;
}

interface FilaLibro {
  readonly book_code: string;
  readonly book_name: string;
  readonly testament: string;
  readonly book_order: number;
  readonly chapter_count: number;
}

interface FilaVersiculo {
  readonly book_code: string;
  readonly chapter_number: number;
  readonly verse_number: number;
  readonly verse_text: string;
}

/** Lo que contesta la función. Al pedir un capítulo no repite cuál es. */
interface TextoDeFuera {
  readonly error?: string;
  readonly versiculos?: readonly (Pick<Versiculo, 'numero' | 'texto'> & Partial<Versiculo>)[];
  readonly cambios?: boolean;
}

const aVersiculo = (fila: FilaVersiculo): Versiculo => ({
  libro: fila.book_code,
  capitulo: fila.chapter_number,
  numero: fila.verse_number,
  texto: fila.verse_text,
});

/** Lo que Supabase da como mucho de una vez, si no se cambia. */
const POR_PAGINA = 1000;

/** Como está publicada en Supabase, con su mayúscula: allí `biblia` sería otra. */
const FUNCION = 'Biblia';

/**
 * Qué traducciones vienen de fuera, por su identificador. Es del módulo y no de cada
 * repositorio porque cada pantalla tiene el suyo, y lo que se sabe de una no cambia.
 */
const deFuera = new Map<string, boolean>();

export interface DependenciasRepositorioBiblia {
  readonly rest: ClienteRest;
}

export function crearRepositorioBiblia({ rest }: DependenciasRepositorioBiblia) {
  async function pedirTraducciones(filtro: string): Promise<readonly Traduccion[]> {
    const respuesta = await rest.peticion<FilaTraduccion>({
      metodo: 'GET',
      ruta:
        '/bible_translations?is_active=eq.true' +
        `${filtro}&select=id,code,name,language_code,publisher,license_reference,offline_available,updated_at&order=name.asc`,
    });
    if (respuesta.estado >= 400) {
      throw rest.comoError(respuesta, 'leer:bible_translations');
    }
    const publicadas = respuesta.filas.map((fila) => ({
      id: fila.id,
      codigo: fila.code,
      nombre: fila.name,
      idioma: fila.language_code,
      editor: fila.publisher ?? null,
      informacion: fila.license_reference ?? null,
      disponibleSinConexion: fila.offline_available,
      revision: fila.updated_at,
    }));
    for (const una of publicadas) deFuera.set(una.id, vieneDeFuera(una));
    return publicadas;
  }

  const traducciones = (idioma?: string): Promise<readonly Traduccion[]> =>
    pedirTraducciones(idioma === undefined ? '' : `&language_code=eq.${idioma}`);

  /** `null` si ya no se publica. */
  const traduccion = async (id: string): Promise<Traduccion | null> =>
    (await pedirTraducciones(`&id=eq.${encodeURIComponent(id)}`))[0] ?? null;

  async function libros(traduccionId: string): Promise<readonly Libro[]> {
    const respuesta = await rest.peticion<FilaLibro>({
      metodo: 'GET',
      ruta:
        `/bible_books?translation_id=eq.${encodeURIComponent(traduccionId)}` +
        '&select=book_code,book_name,testament,book_order,chapter_count&order=book_order.asc',
    });
    if (respuesta.estado >= 400) {
      throw rest.comoError(respuesta, 'leer:bible_books');
    }
    return respuesta.filas.map((fila) => ({
      codigo: fila.book_code,
      nombre: fila.book_name,
      testamento: fila.testament === 'nuevo' ? 'nuevo' : 'antiguo',
      orden: fila.book_order,
      capitulos: fila.chapter_count,
    }));
  }

  async function pedirVersiculos(
    { traduccionId, libro }: { readonly traduccionId: string; readonly libro: string },
    cuales: string,
  ): Promise<readonly Versiculo[]> {
    const respuesta = await rest.peticion<FilaVersiculo>({
      metodo: 'GET',
      ruta:
        `/bible_verses?translation_id=eq.${encodeURIComponent(traduccionId)}` +
        `&book_code=eq.${encodeURIComponent(libro)}` +
        `&select=book_code,chapter_number,verse_number,verse_text&${cuales}`,
    });
    if (respuesta.estado >= 400) {
      throw rest.comoError(respuesta, 'leer:bible_verses');
    }
    return respuesta.filas.map(aVersiculo);
  }

  /** Casi siempre se sabe ya: antes de leer se ha traído la lista. */
  async function esDeFuera(traduccionId: string): Promise<boolean> {
    if (!deFuera.has(traduccionId)) await traduccion(traduccionId);
    return deFuera.get(traduccionId) === true;
  }

  async function preguntarFuera(cuerpo: Readonly<Record<string, unknown>>): Promise<TextoDeFuera> {
    const { estado, datos } = await rest.funcion(FUNCION, cuerpo);
    const contestado = (datos ?? {}) as TextoDeFuera;
    if (estado < 400) return contestado;
    // Hay traducciones que solo traen el Nuevo Testamento. No es un fallo.
    if (estado === 404 && contestado.error === 'no_esta') return { versiculos: [] };
    throw new ErrorApp({
      codigo: `BIBLIA_${estado}`,
      categoria: estado === 401 ? 'autenticacion' : 'servidor',
      claveMensaje: estado === 401 ? 'errores.autenticacion' : 'biblia.noContesta',
      puedeReintentarse: estado >= 500,
    });
  }

  /**
   * Pone en el catálogo las traducciones que ofrece API.Bible y retira las que ya no. Dice si
   * ha cambiado algo. Quien no lo tenga puesto se queda con las suyas.
   */
  const ponerAlDia = async (): Promise<boolean> =>
    (await preguntarFuera({ pide: 'catalogo' })).cambios === true;

  async function capitulo(parametros: {
    readonly traduccionId: string;
    readonly libro: string;
    readonly capitulo: number;
  }): Promise<readonly Versiculo[]> {
    if (!(await esDeFuera(parametros.traduccionId))) {
      return pedirVersiculos(
        parametros,
        `chapter_number=eq.${parametros.capitulo}&order=verse_number.asc`,
      );
    }
    const { traduccionId, ...donde } = parametros;
    const { versiculos = [] } = await preguntarFuera({
      pide: 'capitulo',
      traduccion: traduccionId,
      ...donde,
    });
    return versiculos.map(({ numero, texto }) => ({ ...donde, numero, texto }));
  }

  /**
   * Un libro entero, para guardarlo.
   *
   * Por páginas: Supabase corta cada respuesta sin avisar, y un libro al que le
   * faltara el final parecería completo. Por eso no basta con que una página venga
   * corta; además tiene que haber llegado el último capítulo.
   */
  async function libro(parametros: {
    readonly traduccionId: string;
    readonly libro: string;
    readonly capitulos: number;
  }): Promise<readonly Versiculo[]> {
    const todos: Versiculo[] = [];
    // Nunca hacen falta más páginas que capítulos: si no se acaba, es que algo de por
    // medio devuelve siempre lo mismo, y seguir llenaría la memoria.
    for (let pagina = 0; pagina <= parametros.capitulos; pagina += 1) {
      const nuevos = await pedirVersiculos(
        parametros,
        `order=chapter_number.asc,verse_number.asc&limit=${POR_PAGINA}&offset=${todos.length}`,
      );
      todos.push(...nuevos);
      const hastaElFinal = (todos[todos.length - 1]?.capitulo ?? 0) >= parametros.capitulos;
      if (nuevos.length === 0 || (nuevos.length < POR_PAGINA && hastaElFinal)) return todos;
    }
    throw new ErrorApp({
      codigo: 'LIBRO_SIN_FINAL',
      categoria: 'servidor',
      claveMensaje: 'errores.servidor',
      puedeReintentarse: false,
    });
  }

  /**
   * Los versículos que tienen todas esas palabras.
   *
   * Va en el cuerpo de la petición y no en la dirección: las direcciones se quedan
   * escritas en los registros del servidor, y lo que alguien busca es suyo.
   */
  async function buscar(parametros: {
    readonly traduccionId: string;
    readonly palabras: readonly string[];
    readonly limite: number;
  }): Promise<readonly Versiculo[]> {
    if (await esDeFuera(parametros.traduccionId)) {
      const { versiculos = [] } = await preguntarFuera({
        pide: 'buscar',
        traduccion: parametros.traduccionId,
        palabras: parametros.palabras,
      });
      return versiculos.flatMap(({ libro, capitulo: cual, numero, texto }) =>
        libro === undefined || cual === undefined ? [] : [{ libro, capitulo: cual, numero, texto }],
      );
    }
    const respuesta = await rest.peticion<FilaVersiculo>({
      metodo: 'POST',
      ruta: '/rpc/buscar_versiculos',
      cuerpo: {
        p_traduccion: parametros.traduccionId,
        p_palabras: parametros.palabras,
        p_limite: parametros.limite,
      },
    });
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, 'buscar:bible_verses');
    return respuesta.filas.map(aVersiculo);
  }

  return { traducciones, traduccion, ponerAlDia, libros, capitulo, libro, buscar };
}

export type RepositorioBiblia = ReturnType<typeof crearRepositorioBiblia>;
