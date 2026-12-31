// Quién puede poner en marcha la limpieza. Se ejecuta el archivo que se despliega, con un `Deno`
// de mentira y un Supabase falso al otro lado. Lo que borra está en archivosSinCuenta.test.ts.
const DE_SIEMPRE = 'jwt-de-servicio';
const NUEVA = 'secreta-principal';
const OTRA = 'secreta-de-otra-cosa';

const entorno: Record<string, string> = {};
let atender: (peticion: Request) => Promise<Response>;
let llamadas: { readonly apikey: string | null; readonly autorizacion: string | null }[] = [];
let contesta = 200;
const fetchDeVerdad = globalThis.fetch;

beforeAll(() => {
  Object.assign(globalThis, {
    Deno: {
      env: { get: (nombre: string) => entorno[nombre] },
      serve: (funcion: typeof atender) => {
        atender = funcion;
      },
    },
  });
  jest.requireActual('../../../../../supabase/functions/limpieza/index');
});

beforeEach(() => {
  for (const nombre of Object.keys(entorno)) delete entorno[nombre];
  entorno.SUPABASE_URL = 'https://ejemplo.supabase.co';
  llamadas = [];
  contesta = 200;
  globalThis.fetch = (async (_url: string, { headers }: RequestInit) => {
    const cabeceras = new Headers(headers);
    llamadas.push({
      apikey: cabeceras.get('apikey'),
      autorizacion: cabeceras.get('Authorization'),
    });
    return new Response(JSON.stringify([]), { status: contesta });
  }) as typeof fetch;
});

afterAll(() => {
  globalThis.fetch = fetchDeVerdad;
  delete (globalThis as { Deno?: unknown }).Deno;
});

const llamar = (headers: Record<string, string>, method = 'POST') =>
  atender(new Request('https://ejemplo.supabase.co/functions/v1/limpieza', { method, headers }));

const conLasDos = () => {
  entorno.SUPABASE_SERVICE_ROLE_KEY = DE_SIEMPRE;
  entorno.SUPABASE_SECRET_KEYS = JSON.stringify({ otra: OTRA, default: NUEVA });
};

it.each([
  ['la de siempre, como la manda la tarea programada', { Authorization: `Bearer ${DE_SIEMPRE}` }],
  ['la nueva, en su cabecera', { apikey: NUEVA }],
  ['otra de las nuevas', { apikey: OTRA }],
])('atiende a quien trae %s', async (_, cabeceras) => {
  conLasDos();
  const respuesta = await llamar(cabeceras);

  expect(respuesta.status).toBe(200);
  await expect(respuesta.json()).resolves.toEqual({ borrados: 0 });
});

it.each([
  ['nada', {}],
  ['una que no es', { apikey: 'publica', Authorization: 'Bearer token-de-una-persona' }],
  ['una vacía', { apikey: '', Authorization: 'Bearer ' }],
])('no hace nada si trae %s', async (_, cabeceras) => {
  conLasDos();
  const respuesta = await llamar(cabeceras);

  expect(respuesta.status).toBe(403);
  expect(llamadas).toEqual([]);
});

it('con las claves de siempre apagadas, llama con la nueva', async () => {
  entorno.SUPABASE_SECRET_KEYS = JSON.stringify({ otra: OTRA, default: NUEVA });
  await llamar({ apikey: OTRA });

  expect(llamadas).toEqual([{ apikey: NUEVA, autorizacion: `Bearer ${NUEVA}` }]);
});

it('en un proyecto que solo tiene la de siempre, llama con ella', async () => {
  entorno.SUPABASE_SERVICE_ROLE_KEY = DE_SIEMPRE;
  entorno.SUPABASE_SECRET_KEYS = 'esto no es un objeto';
  await llamar({ Authorization: `Bearer ${DE_SIEMPRE}` });

  expect(llamadas).toEqual([{ apikey: DE_SIEMPRE, autorizacion: `Bearer ${DE_SIEMPRE}` }]);
});

it('sin ninguna clave en el servidor no deja pasar a nadie', async () => {
  const respuesta = await llamar({ apikey: '' });

  expect(respuesta.status).toBe(503);
  expect(llamadas).toEqual([]);
});

it('si falla, dice que no se acabó y no por qué', async () => {
  conLasDos();
  contesta = 500;
  const respuesta = await llamar({ apikey: NUEVA });

  expect(respuesta.status).toBe(500);
  await expect(respuesta.json()).resolves.toEqual({ error: 'limpieza_incompleta' });
});

it('solo atiende si se le pide con POST', async () => {
  conLasDos();
  await expect(llamar({ apikey: NUEVA }, 'GET')).resolves.toHaveProperty('status', 405);
});
