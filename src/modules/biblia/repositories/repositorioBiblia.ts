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
// Lo que se baja para tenerlo sin conexión lo guarda `repositorioBibliaGuardada`.
import { ErrorApp } from '@shared/errores/erroresApp';
import type { ClienteRest } from '@shared/services/supabase/rest';

import type { Libro, Traduccion, Versiculo } from '../models/biblia';

interface FilaTraduccion {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly language_code: string;
  readonly publisher: string | null;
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

const aVersiculo = (fila: FilaVersiculo): Versiculo => ({
  libro: fila.book_code,
  capitulo: fila.chapter_number,
  numero: fila.verse_number,
  texto: fila.verse_text,
});

/** Lo que Supabase da como mucho de una vez, si no se cambia. */
const POR_PAGINA = 1000;

export interface DependenciasRepositorioBiblia {
  readonly rest: ClienteRest;
}

export function crearRepositorioBiblia({ rest }: DependenciasRepositorioBiblia) {
  async function pedirTraducciones(filtro: string): Promise<readonly Traduccion[]> {
    const respuesta = await rest.peticion<FilaTraduccion>({
      metodo: 'GET',
      ruta:
        '/bible_translations?is_active=eq.true' +
        `${filtro}&select=id,code,name,language_code,publisher,offline_available,updated_at&order=name.asc`,
    });
    if (respuesta.estado >= 400) {
      throw rest.comoError(respuesta, 'leer:bible_translations');
    }
    return respuesta.filas.map((fila) => ({
      id: fila.id,
      codigo: fila.code,
      nombre: fila.name,
      idioma: fila.language_code,
      editor: fila.publisher ?? null,
      disponibleSinConexion: fila.offline_available,
      revision: fila.updated_at,
    }));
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

  const capitulo = (parametros: {
    readonly traduccionId: string;
    readonly libro: string;
    readonly capitulo: number;
  }): Promise<readonly Versiculo[]> =>
    pedirVersiculos(parametros, `chapter_number=eq.${parametros.capitulo}&order=verse_number.asc`);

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

  return { traducciones, traduccion, libros, capitulo, libro, buscar };
}

export type RepositorioBiblia = ReturnType<typeof crearRepositorioBiblia>;
