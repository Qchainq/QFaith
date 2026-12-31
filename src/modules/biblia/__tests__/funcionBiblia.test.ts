// La función que pide a API.Bible las traducciones que no están en la base de datos.
//
// Se ejecuta el archivo que se despliega, con un `Deno` de mentira. Al otro lado hay una base
// de datos y un API.Bible falsos que contestan como los de verdad. El texto no es bíblico.
const SUPABASE = 'https://ejemplo.supabase.co';
const API = 'https://rest.api.bible/v1';
const LIBRE = '1111111111111111-01';
const OTRA = '2222222222222222-01';
const NUESTRA = '99999999-9999-4999-8999-999999999999';

interface Fila {
  id: string;
  code: string;
  is_active: boolean;
  updated_at: string;
  [campo: string]: unknown;
}

const biblia = (id: string, cambio: Record<string, unknown> = {}) => ({
  id,
  name: `Bible ${id[0]}`,
  nameLocal: `Biblia ${id[0]}`,
  abbreviation: `B${id[0]}`,
  abbreviationLocal: `B${id[0]}`,
  language: { id: 'spa' },
  copyright: '<p>© 2020 Editorial&nbsp;Inventada</p>',
  info: null,
  ...cambio,
});
const texto = (de: string, dice: string) => ({ type: 'text', text: dice, attrs: { verseId: de } });
const parrafo = (style: string, ...items: unknown[]) => ({
  type: 'tag',
  name: 'para',
  attrs: { style },
  items,
});
const numero = (number: string) => ({
  type: 'tag',
  name: 'verse',
  attrs: { number, style: 'v' },
  items: [{ type: 'text', text: number }],
});

const LIBROS = [
  { id: 'INT', name: 'Introducción', chapters: [{ number: 'intro' }] },
  { id: 'RUT', name: 'Rut', chapters: [{ number: 'intro' }, { number: '1' }, { number: '2' }] },
  { id: 'JUD', name: 'Judas', chapters: [{ number: '1' }] },
];

const deSiempre = () => ({
  filas: [] as Fila[],
  libros: {} as Record<string, Record<string, unknown>[]>,
  biblias: [biblia(LIBRE)] as Record<string, unknown>[],
  /** Lo que contesta API.Bible a lo demás. Con `estado`, un error. */
  contenido: [] as unknown,
  halladas: { verses: [] } as unknown,
  falla: null as { estado: number; message?: string } | null,
  /** Solo al pedir los libros. */
  sinLibros: false,
  /** Lo que dice la base al apuntar una consulta. `null`: no tiene la migración 0045. */
  cabeHoy: true as boolean | null,
  topes: [] as unknown[],
  peticiones: [] as { url: URL; metodo: string; cabeceras: Headers; opciones: RequestInit }[],
});
let mundo = deSiempre();
const entorno: Record<string, string> = {};
let atender: (peticion: Request) => Promise<Response>;

const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado });

function enLaBase(url: URL, metodo: string, cuerpo: unknown, quien: string): Response {
  if (!['Bearer token-ana', 'Bearer de-servicio'].includes(quien)) {
    return responder({ code: '42501' }, 401);
  }
  const deServicio = quien === 'Bearer de-servicio';
  const id = url.searchParams.get('id')?.replace('eq.', '');
  if (metodo === 'GET') {
    return responder(
      mundo.filas
        .filter((fila) => (deServicio || fila.is_active) && (id === undefined || fila.id === id))
        .map((fila) => ({ ...fila, bible_books: (mundo.libros[fila.id] ?? []).slice(0, 1) })),
    );
  }
  if (url.pathname.endsWith('/rpc/fn_contar_consulta_biblia')) {
    if (deServicio) return responder({ code: '42501' }, 403);
    if (mundo.cabeHoy === null) return responder({ code: 'PGRST202' }, 404);
    mundo.topes.push((cuerpo as { p_tope: unknown }).p_tope);
    return responder(mundo.cabeHoy);
  }
  if (!deServicio) return responder({ code: '42501' }, 403);
  const updated_at = new Date().toISOString();
  if (metodo === 'PATCH') {
    for (const fila of mundo.filas) {
      if (fila.id === id) Object.assign(fila, cuerpo, { updated_at });
    }
    return responder([{ id }]);
  }
  if (url.pathname.endsWith('/bible_books')) {
    for (const libro of cuerpo as { translation_id: string }[]) {
      (mundo.libros[libro.translation_id] ??= []).push(libro);
    }
    return new Response('', { status: 201 });
  }
  return responder(
    (cuerpo as Fila[]).map((nueva) => {
      const hay = mundo.filas.find(({ code }) => code === nueva.code);
      if (hay !== undefined) return Object.assign(hay, nueva, { updated_at });
      const fila = { ...nueva, id: `${nueva.code.slice(0, 8)}-0000-4000-8000-000000000000` };
      mundo.filas.push({ ...fila, updated_at });
      return fila;
    }),
    201,
  );
}

function enApiBible(url: URL): Response {
  if (mundo.falla !== null) {
    return responder(
      { statusCode: mundo.falla.estado, message: mundo.falla.message },
      mundo.falla.estado,
    );
  }
  const ruta = url.pathname.replace('/v1', '');
  if (ruta === '/bibles') {
    return responder({
      data: mundo.biblias.filter(
        ({ language }) => (language as { id: string }).id === url.searchParams.get('language'),
      ),
    });
  }
  if (ruta.endsWith('/books')) {
    return mundo.sinLibros ? responder({}, 500) : responder({ data: LIBROS });
  }
  if (ruta.endsWith('/search')) return responder({ data: mundo.halladas });
  return responder({ data: { id: 'x', content: mundo.contenido }, meta: { fumsToken: 'x' } });
}

async function alOtroLado(entrada: unknown, opciones: RequestInit = {}): Promise<Response> {
  const url = new URL(String(entrada));
  const metodo = opciones.method ?? 'GET';
  const cabeceras = new Headers(opciones.headers);
  mundo.peticiones.push({ url, metodo, cabeceras, opciones });
  if (url.origin === new URL(API).origin) return enApiBible(url);
  const cuerpo = opciones.body === undefined ? null : JSON.parse(String(opciones.body));
  return enLaBase(url, metodo, cuerpo, cabeceras.get('authorization') ?? '');
}

const pedir = async (cuerpo: unknown, token = 'token-ana') => {
  const contestado = await atender(
    new Request(`${SUPABASE}/functions/v1/Biblia`, {
      method: 'POST',
      headers: { apikey: 'publica', Authorization: `Bearer ${token}` },
      body: JSON.stringify(cuerpo),
    }),
  );
  return { estado: contestado.status, datos: await contestado.json() };
};
const aApiBible = () => mundo.peticiones.filter(({ url }) => url.href.startsWith(API));
const ponerEnElCatalogo = (code = LIBRE, id = NUESTRA) =>
  mundo.filas.push({ id, code, is_active: true, updated_at: '2026-01-01T00:00:00Z' });

let registro: jest.SpyInstance;

beforeAll(() => {
  Object.assign(globalThis, {
    Deno: {
      env: { get: (nombre: string) => entorno[nombre] },
      serve: (manejador: typeof atender) => {
        atender = manejador;
      },
    },
  });
  jest.requireActual('../../../../supabase/functions/biblia/index');
});
afterAll(() => {
  delete (globalThis as { Deno?: unknown }).Deno;
});
beforeEach(() => {
  mundo = deSiempre();
  for (const nombre of Object.keys(entorno)) delete entorno[nombre];
  Object.assign(entorno, {
    API_BIBLE_KEY: 'la-clave',
    SUPABASE_URL: SUPABASE,
    SUPABASE_SERVICE_ROLE_KEY: 'de-servicio',
  });
  jest.spyOn(globalThis, 'fetch').mockImplementation(alOtroLado);
  registro = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

const leer = (cambio: Record<string, unknown> = {}) =>
  pedir({ pide: 'capitulo', traduccion: NUESTRA, libro: 'RUT', capitulo: 2, ...cambio });
const buscar = (palabras: unknown) => pedir({ pide: 'buscar', traduccion: NUESTRA, palabras });

describe('quién puede preguntar', () => {
  it.each(['catalogo', 'capitulo', 'buscar'])(
    '%s: sin sesión no se llega a API.Bible ni se escribe nada',
    async (pide) => {
      const cuerpo = { pide, traduccion: NUESTRA, libro: 'RUT', capitulo: 1, palabras: ['uno'] };
      expect(await pedir(cuerpo, 'publica')).toEqual({
        estado: 401,
        datos: { error: 'sin_sesion' },
      });
      expect(aApiBible()).toEqual([]);
      expect(mundo.peticiones.every(({ metodo }) => metodo === 'GET')).toBe(true);
    },
  );

  it('sin la clave guardada lo dice, y no pregunta a nadie', async () => {
    delete entorno['API_BIBLE_KEY'];
    expect(await leer()).toEqual({ estado: 503, datos: { error: 'sin_configurar' } });
    expect(mundo.peticiones).toEqual([]);
  });

  it('la clave solo va a API.Bible, y a él no le llega nada de la persona', async () => {
    ponerEnElCatalogo();
    mundo.contenido = [parrafo('p', texto('RUT.2.1', 'Uno.'))];
    await leer();
    const [suya] = aApiBible();
    expect(suya?.cabeceras.get('api-key')).toBe('la-clave');
    expect(suya?.cabeceras.get('authorization')).toBeNull();
    expect([...(suya?.cabeceras.keys() ?? [])].sort()).toEqual(['accept', 'api-key']);
    // Una redirección le daría la clave a otro.
    expect(suya?.opciones.redirect).toBe('error');
    for (const { url, cabeceras } of mundo.peticiones) {
      if (!url.href.startsWith(API)) expect(cabeceras.get('api-key')).toBeNull();
    }
  });

  it.each([
    [{ pide: 'todo' }],
    [{ pide: 'capitulo', traduccion: 'x', libro: 'RUT', capitulo: 1 }],
    [{ pide: 'capitulo', traduccion: NUESTRA, libro: '../books', capitulo: 1 }],
    [{ pide: 'capitulo', traduccion: NUESTRA, libro: 'RUT', capitulo: '1/../..' }],
    [{ pide: 'capitulo', traduccion: NUESTRA, libro: 'RUT', capitulo: 0 }],
    [{ pide: 'buscar', traduccion: NUESTRA, palabras: [] }],
    [{ pide: 'buscar', traduccion: NUESTRA, palabras: ['a&limit=1'] }],
    [{ pide: 'buscar', traduccion: NUESTRA, palabras: 'uno' }],
    [null],
  ])('lo que no se entiende no sale de aquí: %j', async (cuerpo) => {
    ponerEnElCatalogo();
    expect(await pedir(cuerpo)).toEqual({ estado: 400, datos: { error: 'peticion_invalida' } });
    expect(aApiBible()).toEqual([]);
  });
});

describe('un capítulo', () => {
  beforeEach(() => ponerEnElCatalogo());

  it('junta cada versículo, venga en los trozos que venga', async () => {
    mundo.contenido = [
      parrafo('s1', { type: 'text', text: 'Un título' }),
      parrafo(
        'p',
        numero('1'),
        texto('RUT.2.1', '¶ Primero, '),
        { type: 'tag', name: 'char', attrs: { style: 'nd' }, items: [texto('RUT.2.1', 'seguido')] },
        texto('RUT.2.1', '.'),
        { type: 'tag', name: 'note', items: [texto('RUT.2.1', 'una nota')] },
        numero('2'),
        texto('RUT.2.2', ' Segundo'),
      ),
      parrafo('q2', texto('RUT.2.2', 'en otra línea.')),
    ];
    expect((await leer()).datos).toEqual({
      versiculos: [
        { numero: 1, texto: 'Primero, seguido.' },
        { numero: 2, texto: 'Segundo en otra línea.' },
      ],
    });
    const [{ url } = { url: new URL(API) }] = aApiBible();
    expect(url.pathname).toBe(`/v1/bibles/${LIBRE}/chapters/RUT.2`);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      'content-type': 'json',
      'include-titles': 'false',
      'include-notes': 'false',
    });
  });

  it('si los trozos no dicen de qué versículo son, es del último número', async () => {
    const suelto = (dice: string) => ({ type: 'text', text: dice });
    mundo.contenido = [
      parrafo('p', suelto('Antes del primero.'), numero('1'), suelto('Uno.'), numero('2-3')),
      parrafo('p', suelto('Dos y tres juntos.')),
    ];
    expect((await leer()).datos).toEqual({
      versiculos: [
        { numero: 1, texto: 'Uno.' },
        { numero: 2, texto: 'Dos y tres juntos.' },
      ],
    });
  });

  it('dos versículos unidos van en el primero', async () => {
    mundo.contenido = [parrafo('p', texto('RUT.2.4-RUT.2.5', 'Los dos.'))];
    expect((await leer()).datos).toEqual({ versiculos: [{ numero: 4, texto: 'Los dos.' }] });
  });

  it('en blanco es un fallo: parecería que no tiene ese capítulo', async () => {
    mundo.contenido = '<p>otra cosa</p>';
    expect(await leer()).toEqual({ estado: 502, datos: { error: 'sin_texto' } });
  });

  it('de una traducción nuestra, o que no está, no se pregunta fuera', async () => {
    mundo.filas = [];
    ponerEnElCatalogo('rv1909');
    expect(await leer()).toEqual({ estado: 404, datos: { error: 'no_esta' } });
    expect(await leer({ traduccion: NUESTRA.replace('9', '8') })).toMatchObject({ estado: 404 });
    expect(aApiBible()).toEqual([]);
  });
});

describe('buscar', () => {
  beforeEach(() => ponerEnElCatalogo());

  it('da los versículos, con su sitio y en su orden', async () => {
    mundo.halladas = {
      verses: [
        { id: 'RUT.2.3', text: ' Uno <em>dos</em>. ' },
        { id: 'JUD.1.4-JUD.1.5', text: 'Tres.' },
        { id: 'roto', text: 'x' },
      ],
    };
    expect((await buscar(['señor', 'jesús'])).datos).toEqual({
      versiculos: [
        { libro: 'RUT', capitulo: 2, numero: 3, texto: 'Uno dos .' },
        { libro: 'JUD', capitulo: 1, numero: 4, texto: 'Tres.' },
      ],
    });
    expect(aApiBible()[0]?.url.searchParams.get('query')).toBe('señor jesús');
  });

  it('si le parece una cita contesta otra cosa, y es no haber hallado nada', async () => {
    mundo.halladas = { passages: [{ id: 'RUT.2.3', content: '<p>x</p>' }] };
    expect(await buscar(['juan', '3'])).toEqual({ estado: 200, datos: { versiculos: [] } });
  });
});

describe('cuando API.Bible dice que no', () => {
  it.each([
    [{ estado: 403, message: 'Monthly limit exceeded, please upgrade' }, 429, 'sin_cupo'],
    [{ estado: 403, message: 'Daily limit exceeded' }, 429, 'sin_cupo'],
    [{ estado: 429 }, 429, 'sin_cupo'],
    [{ estado: 403, message: 'Invalid API key' }, 502, 'clave_no_valida'],
    [{ estado: 401, message: 'Missing API key' }, 502, 'clave_no_valida'],
    [{ estado: 403, message: 'Application is suspended' }, 502, 'cuenta_suspendida'],
    [{ estado: 403, message: 'You are not authorized to access that bible' }, 404, 'sin_licencia'],
    [{ estado: 404 }, 404, 'no_esta'],
    [{ estado: 500 }, 502, 'api_bible_no_contesta'],
  ])('%j', async (falla, estado, error) => {
    ponerEnElCatalogo();
    mundo.falla = falla;
    expect(await leer()).toEqual({ estado, datos: { error } });
  });

  it('en los registros queda por qué, y nunca qué se leía ni qué se buscaba', async () => {
    ponerEnElCatalogo();
    mundo.falla = { estado: 403, message: 'Invalid API key' };
    await leer();
    await buscar(['angustia']);
    expect(registro.mock.calls).toEqual([
      ['biblia: capitulo: clave_no_valida'],
      ['biblia: buscar: clave_no_valida'],
    ]);
  });
});

describe('el catálogo', () => {
  const catalogo = () => pedir({ pide: 'catalogo' });
  const fila = (code: string) => mundo.filas.find((una) => una.code === code);

  it('pone las que hay, con sus libros y sus derechos', async () => {
    mundo.biblias = [biblia(LIBRE, { info: '<b>Con</b> permiso &amp; gratis' }), biblia(OTRA)];
    expect((await catalogo()).datos).toEqual({ cambios: true });
    expect(fila(LIBRE)).toMatchObject({
      name: 'Biblia 1',
      language_code: 'es',
      publisher: '© 2020 Editorial Inventada',
      license_type: 'licencia_comercial',
      license_reference: 'Con permiso & gratis',
      offline_available: false,
      is_active: true,
    });
    // Ni la introducción es un libro, ni «intro» un capítulo.
    expect(mundo.libros[String(fila(LIBRE)?.id)]).toEqual([
      expect.objectContaining({
        book_code: 'RUT',
        book_name: 'Rut',
        testament: 'antiguo',
        book_order: 1,
        chapter_count: 2,
      }),
      expect.objectContaining({ book_code: 'JUD', testament: 'nuevo', book_order: 2 }),
    ]);
  });

  it('dos con el mismo nombre se distinguen', async () => {
    mundo.biblias = [LIBRE, OTRA].map((id) => biblia(id, { nameLocal: 'Biblia igual' }));
    await catalogo();
    expect(mundo.filas.map(({ name }) => name)).toEqual(['Biblia igual (B1)', 'Biblia igual (B2)']);
  });

  it('solo en español, si no se dice otra cosa', async () => {
    mundo.biblias = [biblia(LIBRE), biblia(OTRA, { language: { id: 'eng' } })];
    await catalogo();
    expect(mundo.filas.map(({ code }) => code)).toEqual([LIBRE]);

    mundo.filas = [];
    entorno['API_BIBLE_IDIOMAS'] = 'spa, eng';
    await catalogo();
    expect(mundo.filas.map(({ language_code }) => language_code)).toEqual(['es', 'en']);
  });

  it('la Reina-Valera 1909 no sale dos veces si ya está la que se puede descargar', async () => {
    const LA_MISMA = '592420522e16049f-01';
    mundo.biblias = [biblia(LIBRE), biblia(LA_MISMA)];
    ponerEnElCatalogo('rv1909');
    await catalogo();
    expect(fila(LA_MISMA)).toBeUndefined();
    expect(fila('rv1909')).toMatchObject({ is_active: true, id: NUESTRA });
  });

  it('preguntar seguido no gasta consultas', async () => {
    await catalogo();
    const van = aApiBible().length;
    expect((await catalogo()).datos).toEqual({ cambios: false });
    expect(aApiBible()).toHaveLength(van);
  });

  const pasaElRato = () => {
    for (const una of mundo.filas) una.updated_at = '2026-01-01T00:00:00Z';
  };

  it('después, solo se pregunta por la lista: los libros no cambian', async () => {
    await catalogo();
    pasaElRato();
    mundo.peticiones = [];
    expect((await catalogo()).datos).toEqual({ cambios: false });
    expect(aApiBible().map(({ url }) => url.pathname)).toEqual(['/v1/bibles']);
    expect(fila(LIBRE)?.is_active).toBe(true);
  });

  it('la que ya no se puede leer se retira sin borrarla, y si vuelve, vuelve la misma', async () => {
    mundo.biblias = [biblia(LIBRE), biblia(OTRA)];
    ponerEnElCatalogo('rv1909');
    await catalogo();
    const { id } = fila(OTRA) ?? {};

    pasaElRato();
    mundo.biblias = [biblia(LIBRE)];
    expect((await catalogo()).datos).toEqual({ cambios: true });
    expect(fila(OTRA)).toMatchObject({ id, is_active: false });
    expect(fila('rv1909')?.is_active).toBe(true);

    pasaElRato();
    mundo.biblias = [biblia(LIBRE), biblia(OTRA)];
    expect((await catalogo()).datos).toEqual({ cambios: true });
    expect(fila(OTRA)).toMatchObject({ id, is_active: true });
    expect(mundo.peticiones.some(({ metodo }) => metodo === 'DELETE')).toBe(false);
  });

  it('una sin sus libros no se enseña, y la próxima vez sigue por ahí', async () => {
    mundo.sinLibros = true;
    expect(await catalogo()).toMatchObject({ estado: 502 });
    expect(fila(LIBRE)?.is_active).toBe(false);

    pasaElRato();
    mundo.sinLibros = false;
    expect((await catalogo()).datos).toEqual({ cambios: true });
    expect(fila(LIBRE)?.is_active).toBe(true);
  });

  it('si la base no deja escribir a la función, no dice que falta la sesión', async () => {
    entorno['SUPABASE_SERVICE_ROLE_KEY'] = 'ya-no-vale';
    expect(await catalogo()).toEqual({
      estado: 503,
      datos: { error: 'sin_permiso_en_la_base' },
    });
    expect(registro).toHaveBeenCalledWith('biblia: catalogo: sin_permiso_en_la_base');
  });

  it('si API.Bible no contesta, se queda todo como estaba', async () => {
    await catalogo();
    pasaElRato();
    const antes = JSON.stringify(mundo.filas);
    mundo.falla = { estado: 403, message: 'Invalid API key' };
    expect(await catalogo()).toMatchObject({ estado: 502, datos: { error: 'clave_no_valida' } });
    expect(JSON.stringify(mundo.filas)).toBe(antes);
  });

  it.each([
    ['la nueva', '{"default":"de-servicio","otra":"x"}'],
    ['la nueva con otro nombre', '{"movil":"de-servicio"}'],
  ])('entra en la base con %s, si el proyecto ya no tiene la antigua', async (_, claves) => {
    entorno['SUPABASE_SERVICE_ROLE_KEY'] = 'ya-no-vale';
    entorno['SUPABASE_SECRET_KEYS'] = claves;
    expect((await catalogo()).datos).toEqual({ cambios: true });
  });
});

describe('el tope de cada persona', () => {
  beforeEach(() => {
    ponerEnElCatalogo();
    mundo.contenido = [parrafo('p', numero('1'), texto('RUT.2.1', 'Uno.'))];
  });

  it.each([
    ['un capítulo', () => leer()],
    ['una búsqueda', () => buscar(['uno'])],
    ['la lista', () => pedir({ pide: 'catalogo' })],
  ])('%s gasta una, y al llegar al tope no se pregunta a API.Bible', async (_, hacer) => {
    expect((await hacer()).estado).toBe(200);
    expect(mundo.topes).toEqual([100]);

    for (const una of mundo.filas) una.updated_at = '2026-01-01T00:00:00Z';
    mundo.peticiones = [];
    mundo.cabeHoy = false;
    expect(await hacer()).toEqual({ estado: 429, datos: { error: 'demasiadas_hoy' } });
    expect(aApiBible()).toEqual([]);
  });

  it('se puede cambiar, y si está mal escrito vale el de siempre', async () => {
    entorno['API_BIBLE_AL_DIA'] = '25';
    await leer();
    entorno['API_BIBLE_AL_DIA'] = 'muchas';
    await leer();
    expect(mundo.topes).toEqual([25, 100]);
  });

  it('con la base sin poner al día, se sigue leyendo', async () => {
    mundo.cabeHoy = null;
    expect((await leer()).estado).toBe(200);
  });

  it('la lista no se vuelve a pedir en tres horas, salvo que falten libros', async () => {
    const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000).toISOString();
    mundo.libros[NUESTRA] = [{ book_code: 'RUT' }];
    mundo.filas[0]!.updated_at = hace(170);
    await pedir({ pide: 'catalogo' });
    expect(aApiBible()).toEqual([]);

    mundo.libros[NUESTRA] = [];
    await pedir({ pide: 'catalogo' });
    expect(aApiBible()).not.toEqual([]);
  });

  it('lo que contesta no se lo guarda nadie de camino', async () => {
    const { headers } = await atender(new Request(SUPABASE, { method: 'GET' }));
    expect(headers.get('cache-control')).toBe('no-store');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    // Sin permiso para otras webs: aquí solo pregunta la aplicación.
    expect(headers.get('access-control-allow-origin')).toBeNull();
  });
});
