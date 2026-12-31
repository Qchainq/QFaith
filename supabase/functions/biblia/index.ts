// Función Edge de la Biblia: las traducciones que sirve API.Bible.
//
// Existe por lo mismo que la del asistente: **la clave no puede vivir en el teléfono.** Y
// por algo más: así, a API.Bible le pregunta siempre el servidor. Sabe qué capítulo se ha
// pedido, pero no quién, ni desde dónde.
//
// Está entera en un solo archivo a propósito, para poder publicarla pegándola en el panel
// de Supabase, sin instalar nada (`docs/poner-la-biblia.md`).
//
// Hace tres cosas y ninguna más:
//
//   · `catalogo` — pone en `bible_translations` y `bible_books` las traducciones que la
//                  clave deja leer, y retira las que ya no.
//   · `capitulo` — el texto de un capítulo.
//   · `buscar`   — los versículos que tienen unas palabras.
//
// Reglas:
//
//   1. **El texto no se guarda en el servidor.** Es de su editorial, y lo que se contrata es
//      leerlo, no quedarse una copia. Aquí solo queda la ficha de cada traducción: cómo se
//      llama, de quién es y qué libros trae.
//   2. **Nunca se registra qué se lee ni qué se busca** (invariante 2). Solo qué clase de
//      petición ha fallado y por qué.
//   3. **Solo contesta a quien ha entrado.** Lo primero es siempre preguntar a la base de
//      datos con el token de la persona, y el rol anónimo no puede leer el catálogo.
//   4. **Nada de lo que llega en la petición se escribe.** La clave de servicio solo se usa
//      para el catálogo, y todo lo que guarda viene de API.Bible.
//
// No se avisa a API.Bible de cada lectura (lo que llaman FUMS): a una aplicación que solo
// existe para teléfonos no se lo piden. Si algún día hay una versión web, sí.
//
// Variables de entorno (Edge Functions → Secrets):
//   API_BIBLE_KEY     — la clave. Sin ella no contesta a nadie.
//   API_BIBLE_IDIOMAS — opcional. En qué idiomas se ofrecen, con los códigos de API.Bible y
//                       separados por comas. Sin decirlo, `spa`. Con `spa,eng`, también en
//                       inglés: son varias decenas.
//   API_BIBLE_AL_DIA  — opcional. Cuántas consultas puede hacer cada persona en un día. Sin
//                       decirlo, 100. Las cuenta la base de datos (migración 0045).
//
// Deno, no Node: este archivo se ejecuta en el entorno de Supabase.
// @ts-nocheck — el proyecto compila con la configuración de React Native, que
// no conoce los tipos globales de Deno.
/* eslint-disable */

const API = 'https://rest.api.bible/v1';

/**
 * El `code` de una traducción de API.Bible es el identificador que tiene allí. La
 * aplicación las reconoce por eso (`vieneDeFuera`): si cambia aquí, cambia también allí.
 */
const DE_API_BIBLE = /^[0-9a-f]{16}-\d{2}$/;

/** La Reina-Valera 1909, que también se puede tener en la base y descargarse. */
const LA_MISMA = { alli: '592420522e16049f-01', aqui: 'rv1909' };

/** Cómo llama la aplicación a cada idioma. */
const IDIOMAS: Record<string, string> = { spa: 'es', eng: 'en' };

const NUEVO_TESTAMENTO = new Set(
  (
    'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE ' +
    '1JN 2JN 3JN JUD REV'
  ).split(' '),
);

/**
 * Mientras no pase esto, no se vuelve a preguntar qué traducciones hay. Cada cinco minutos, la
 * lista sola se llevaría más consultas al mes de las que da el plan gratuito.
 */
const VIGENCIA_DEL_CATALOGO_MS = 3 * 60 * 60 * 1000;
/** Si alguna se quedó a medias, sin sus libros. */
const VIGENCIA_A_MEDIAS_MS = 5 * 60 * 1000;
/** Cuánto puede pedir cada persona en un día. Se cambia con el secreto `API_BIBLE_AL_DIA`. */
const CONSULTAS_AL_DIA = 100;
const LIMITE_MS = 12 * 1000;
const MAXIMO_DE_VERSICULOS = 100;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Lo que acaba en una respuesta que no es la que se pedía. `motivo` es de una lista cerrada. */
class NoSePuede extends Error {
  constructor(
    readonly motivo: string,
    readonly estado: number,
  ) {
    super(motivo);
  }
}

function respuesta(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      'Content-Type': 'application/json',
      // Va para quien lo ha pedido: que no lo guarde nadie de camino.
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// ── La base de datos ─────────────────────────────────────────────────────

interface Permiso {
  readonly apikey: string;
  readonly autorizacion: string;
  /** Que no le dejen a esta función no es que quien pregunta no haya entrado. */
  readonly deServicio?: true;
}

/** La clave de servicio, se llame como se llame en este proyecto: Supabase la ha cambiado. */
function comoServicio(): Permiso {
  let clave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  try {
    const nuevas = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    clave = nuevas.default ?? Object.values(nuevas)[0] ?? clave;
  } catch {
    // Con la de siempre.
  }
  return { apikey: clave, autorizacion: `Bearer ${clave}`, deServicio: true };
}

const NO_LO_TIENE = 'la_base_no_lo_tiene';

async function enLaBase(
  { apikey, autorizacion, deServicio }: Permiso,
  ruta: string,
  opciones: { readonly method?: string; readonly cuerpo?: unknown; readonly prefer?: string } = {},
): Promise<any[]> {
  let contestacion: Response;
  try {
    contestacion = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1${ruta}`, {
      method: opciones.method ?? 'GET',
      headers: {
        apikey,
        Authorization: autorizacion,
        'Content-Type': 'application/json',
        Prefer: opciones.prefer ?? 'return=representation',
      },
      ...(opciones.cuerpo === undefined ? {} : { body: JSON.stringify(opciones.cuerpo) }),
      signal: AbortSignal.timeout(LIMITE_MS),
    });
  } catch {
    throw new NoSePuede('base_no_disponible', 503);
  }
  if (contestacion.status === 401 || contestacion.status === 403) {
    throw deServicio === true
      ? new NoSePuede('sin_permiso_en_la_base', 503)
      : new NoSePuede('sin_sesion', 401);
  }
  if (contestacion.status === 404) throw new NoSePuede(NO_LO_TIENE, 503);
  if (!contestacion.ok) throw new NoSePuede('base_no_disponible', 503);
  // Al guardar sin pedir que lo devuelva, contesta en blanco.
  const texto = await contestacion.text();
  return texto === '' ? [] : JSON.parse(texto);
}

// ── API.Bible ────────────────────────────────────────────────────────────

/**
 * Apunta una consulta de esta persona, y corta si hoy ya no le quedan.
 *
 * Las de API.Bible son para todas: sin esto, una sola cuenta podría acabar con las del mes.
 */
async function contar(quien: Permiso): Promise<void> {
  let cabe: unknown;
  try {
    cabe = await enLaBase(quien, '/rpc/fn_contar_consulta_biblia', {
      method: 'POST',
      cuerpo: { p_tope: Number(Deno.env.get('API_BIBLE_AL_DIA')) || CONSULTAS_AL_DIA },
    });
  } catch (causa) {
    // Falta la migración 0045. Mejor sin contar que dejar a todo el mundo sin leer.
    if (causa instanceof NoSePuede && causa.motivo === NO_LO_TIENE) return;
    throw causa;
  }
  if (cabe !== true) throw new NoSePuede('demasiadas_hoy', 429);
}

async function enApiBible(ruta: string, parametros: Record<string, string>): Promise<any> {
  const clave = Deno.env.get('API_BIBLE_KEY') ?? '';
  let contestacion: Response;
  try {
    contestacion = await fetch(`${API}${ruta}?${new URLSearchParams(parametros)}`, {
      headers: { 'api-key': clave.trim(), Accept: 'application/json' },
      // Seguir una redirección le daría la clave a quien estuviera al otro lado.
      redirect: 'error',
      signal: AbortSignal.timeout(LIMITE_MS),
    });
  } catch {
    throw new NoSePuede('api_bible_no_contesta', 502);
  }
  if (contestacion.ok) return (await contestacion.json())?.data;

  if (contestacion.status === 404) throw new NoSePuede('no_esta', 404);
  // Todo lo demás llega con el mismo 403, y solo se distingue por lo que dice.
  const { message = '' } = await contestacion.json().catch(() => ({}));
  if (contestacion.status === 429 || /limit exceeded/i.test(message)) {
    throw new NoSePuede('sin_cupo', 429);
  }
  if (contestacion.status === 401 || /api key/i.test(message)) {
    throw new NoSePuede('clave_no_valida', 502);
  }
  if (contestacion.status === 403) {
    throw new NoSePuede(
      /application is/i.test(message) ? 'cuenta_suspendida' : 'sin_licencia',
      /application is/i.test(message) ? 502 : 404,
    );
  }
  throw new NoSePuede('api_bible_no_contesta', 502);
}

/** Los avisos de derechos pueden venir con HTML. */
function sinMarcas(texto: unknown): string | null {
  if (typeof texto !== 'string') return null;
  const limpio = texto
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, '’')
    .replace(/&copy;/g, '©')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return limpio.length === 0 ? null : limpio.slice(0, 2000);
}

// ── El catálogo ──────────────────────────────────────────────────────────

/** Los que traen capítulos. Las introducciones y los glosarios también vienen como libros. */
function librosDe(traduccionId: string, libros: any[]): any[] {
  return libros
    .map((libro) => ({
      libro,
      // «intro» no es un capítulo: es lo que hay antes del primero.
      capitulos: (libro.chapters ?? [])
        .map(({ number }: any) => Number(number))
        .filter((numero: number) => Number.isInteger(numero) && numero > 0),
    }))
    .filter(({ capitulos }) => capitulos.length > 0)
    .map(({ libro, capitulos }, posicion) => ({
      translation_id: traduccionId,
      book_code: libro.id,
      book_name: libro.name,
      testament: NUEVO_TESTAMENTO.has(libro.id) ? 'nuevo' : 'antiguo',
      book_order: posicion + 1,
      chapter_count: Math.max(...capitulos),
    }));
}

/**
 * Deja el catálogo como lo deja leer la clave.
 *
 * Una traducción nueva no se enseña hasta que tiene sus libros: si algo se corta a mitad,
 * no se ve, y la próxima vez sigue por ahí. Las que ya no están se retiran sin borrarlas,
 * porque hay notas y subrayados hechos en ellas.
 */
async function ponerAlDia(quien: Permiso): Promise<{ readonly cambios: boolean }> {
  const servicio = comoServicio();
  const todas = await enLaBase(
    servicio,
    '/bible_translations?select=id,code,is_active,updated_at,bible_books(book_code)&bible_books.limit=1',
  );
  const deAntes = todas.filter(({ code }) => DE_API_BIBLE.test(code));
  const laUltima = Math.max(0, ...deAntes.map(({ updated_at }) => Date.parse(updated_at)));
  const aMedias = deAntes.some(({ bible_books }) => (bible_books ?? []).length === 0);
  const vigencia = aMedias ? VIGENCIA_A_MEDIAS_MS : VIGENCIA_DEL_CATALOGO_MS;
  if (Date.now() - laUltima < vigencia) return { cambios: false };
  await contar(quien);

  const yaLaHay = todas.some(({ code, is_active }) => code === LA_MISMA.aqui && is_active);
  const hay: any[] = [];
  for (const idioma of (Deno.env.get('API_BIBLE_IDIOMAS') ?? 'spa').split(',')) {
    const suyas = await enApiBible('/bibles', {
      language: idioma.trim(),
      'include-full-details': 'true',
    });
    hay.push(
      ...suyas
        .filter(({ id }: any) => DE_API_BIBLE.test(id) && !(yaLaHay && id === LA_MISMA.alli))
        .map((una: any) => ({ ...una, idioma: IDIOMAS[idioma.trim()] ?? idioma.trim() })),
    );
  }

  const antes = new Map(deAntes.map((fila) => [fila.code, fila]));
  const conLibros = (code: string): boolean => (antes.get(code)?.bible_books ?? []).length > 0;
  const nombre = (una: any): string => (una.nameLocal || una.name).trim();
  const repetido = (una: any): boolean =>
    hay.filter((otra) => nombre(otra) === nombre(una)).length > 1;

  const puestas =
    hay.length === 0
      ? []
      : await enLaBase(servicio, '/bible_translations?on_conflict=code&select=id,code', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates,return=representation',
          cuerpo: hay.map((una) => ({
            code: una.id,
            name: repetido(una)
              ? `${nombre(una)} (${una.abbreviationLocal || una.abbreviation})`
              : nombre(una),
            language_code: una.idioma,
            publisher: sinMarcas(una.copyright),
            license_type: 'licencia_comercial',
            license_reference: sinMarcas(una.info),
            offline_available: false,
            audio_available: false,
            is_active: conLibros(una.id),
          })),
        });

  let cambios = hay.some(({ id }) => conLibros(id) && !antes.get(id)?.is_active);
  for (const { id, code } of puestas) {
    if (conLibros(code)) continue;
    const libros = librosDe(
      id,
      await enApiBible(`/bibles/${code}/books`, { 'include-chapters': 'true' }),
    );
    if (libros.length === 0) continue;
    await enLaBase(servicio, '/bible_books?on_conflict=translation_id,book_code', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      cuerpo: libros,
    });
    await enLaBase(servicio, `/bible_translations?id=eq.${id}&select=id`, {
      method: 'PATCH',
      cuerpo: { is_active: true },
    });
    cambios = true;
  }

  const siguen = new Set(hay.map(({ id }) => id));
  for (const { id, code, is_active } of deAntes) {
    if (siguen.has(code) || !is_active) continue;
    await enLaBase(servicio, `/bible_translations?id=eq.${id}&select=id`, {
      method: 'PATCH',
      cuerpo: { is_active: false },
    });
    cambios = true;
  }
  return { cambios };
}

// ── El texto ─────────────────────────────────────────────────────────────

/** Los párrafos que no son texto bíblico: títulos, referencias, introducciones. */
const NO_ES_TEXTO = /^(mt|mte|ms|mr|s|sr|r|d|sp|cl|cp|cd|qa|rem|imt|is|ip|ie)\d*$/;

/** `GEN.1.3`, y también `GEN.1.3-GEN.1.4`, que es cuando van dos juntos: cuenta el primero. */
const numeroDeVersiculo = (id: unknown): number | null => {
  const numero = Number(/^[0-9A-Z]{3}\.\d+\.(\d+)/.exec(String(id))?.[1]);
  return numero > 0 ? numero : null;
};

/**
 * Los versículos de un capítulo, a partir del árbol que da API.Bible.
 *
 * Un versículo puede estar repartido en varios párrafos, sobre todo en la poesía. Cada trozo
 * dice de cuál es; si alguno no lo dijera, es del último número que se ha visto.
 */
function versiculosDe(contenido: unknown): { readonly numero: number; readonly texto: string }[] {
  const textos = new Map<number, string>();
  let actual: number | null = null;
  let parrafoNuevo = false;

  const recorrer = (nodos: unknown): void => {
    if (!Array.isArray(nodos)) return;
    for (const nodo of nodos) {
      const { type, name, text, items, attrs = {} } = nodo ?? {};
      if (type === 'text' || (type === undefined && typeof text === 'string')) {
        actual = numeroDeVersiculo(attrs.verseId) ?? actual;
        if (actual === null) continue;
        const antes = textos.get(actual) ?? '';
        textos.set(actual, antes + (parrafoNuevo ? ' ' : '') + text);
        parrafoNuevo = false;
      } else if (name === 'verse') {
        // Lo que lleva dentro es el número, escrito para verse.
        const numero = Number.parseInt(attrs.number, 10);
        if (numero > 0) actual = numero;
      } else if (name === 'para') {
        parrafoNuevo = true;
        if (!NO_ES_TEXTO.test(attrs.style ?? '')) recorrer(items);
      } else if (name !== 'note' && name !== 'chapter' && name !== 'figure') {
        recorrer(items);
      }
    }
  };
  recorrer(contenido);

  return [...textos]
    .map(([numero, texto]) => ({
      numero,
      texto: texto.replace(/¶/g, ' ').replace(/\s+/g, ' ').trim(),
    }))
    .filter(({ texto }) => texto.length > 0)
    .sort((uno, otro) => uno.numero - otro.numero);
}

async function capitulo(code: string, { libro, capitulo: cual }: any) {
  if (!/^[0-9A-Z]{3}$/.test(libro) || !Number.isInteger(cual) || cual < 1 || cual > 200) {
    throw new NoSePuede('peticion_invalida', 400);
  }
  const datos = await enApiBible(`/bibles/${code}/chapters/${libro}.${cual}`, {
    'content-type': 'json',
    'include-notes': 'false',
    'include-titles': 'false',
    'include-chapter-numbers': 'false',
    'include-verse-numbers': 'true',
    'include-verse-spans': 'false',
  });
  const versiculos = versiculosDe(datos?.content);
  // Un capítulo en blanco parecería que esa traducción no lo tiene.
  if (versiculos.length === 0) throw new NoSePuede('sin_texto', 502);
  return { versiculos };
}

async function buscar(code: string, { palabras }: any) {
  const sirven =
    Array.isArray(palabras) &&
    palabras.length > 0 &&
    palabras.length <= 20 &&
    palabras.every(
      (palabra) => typeof palabra === 'string' && /^[\p{L}\p{M}\p{N}]{1,60}$/u.test(palabra),
    );
  if (!sirven) throw new NoSePuede('peticion_invalida', 400);

  const datos = await enApiBible(`/bibles/${code}/search`, {
    query: palabras.join(' '),
    limit: String(MAXIMO_DE_VERSICULOS),
    sort: 'canonical',
    fuzziness: '0',
  });
  // Si lo escrito parece una cita contesta con el pasaje. Eso ya lo entiende la aplicación.
  const versiculos = (datos?.verses ?? []).flatMap(({ id, text }: any) => {
    const [libro, elCapitulo] = String(id).split('.');
    const numero = numeroDeVersiculo(id);
    const texto = sinMarcas(text)?.replace(/¶/g, '').trim();
    return numero === null || !texto
      ? []
      : [{ libro, capitulo: Number(elCapitulo), numero, texto }];
  });
  return { versiculos };
}

Deno.serve(async (peticion: Request) => {
  if (peticion.method !== 'POST') return respuesta({ error: 'metodo_no_permitido' }, 405);
  if (!Deno.env.get('API_BIBLE_KEY')) return respuesta({ error: 'sin_configurar' }, 503);

  const cuerpo = await peticion.json().catch(() => null);
  const pide = cuerpo?.pide;
  if (!['catalogo', 'capitulo', 'buscar'].includes(pide)) {
    return respuesta({ error: 'peticion_invalida' }, 400);
  }

  const quien = {
    apikey: peticion.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    autorizacion: peticion.headers.get('Authorization') ?? '',
  };
  try {
    if (pide === 'catalogo') {
      await enLaBase(quien, '/bible_translations?select=id&limit=1');
      return respuesta(await ponerAlDia(quien));
    }

    if (!UUID.test(cuerpo.traduccion)) throw new NoSePuede('peticion_invalida', 400);
    const [suya] = await enLaBase(
      quien,
      `/bible_translations?id=eq.${cuerpo.traduccion}&select=code`,
    );
    if (!DE_API_BIBLE.test(suya?.code)) throw new NoSePuede('no_esta', 404);
    await contar(quien);
    return respuesta(await (pide === 'capitulo' ? capitulo : buscar)(suya.code, cuerpo));
  } catch (causa) {
    const { motivo, estado } =
      causa instanceof NoSePuede ? causa : new NoSePuede('fallo_inesperado', 500);
    // Lo que se ve en Edge Functions → Logs. Ni el pasaje, ni las palabras, ni la persona.
    if (estado >= 429) console.error(`biblia: ${pide}: ${motivo}`);
    return respuesta({ error: motivo }, estado);
  }
});
