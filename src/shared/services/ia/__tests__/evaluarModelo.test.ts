// Que la evaluación de un modelo pregunte lo que preguntaría la aplicación y no se calle nada.
// El modelo es de mentira: lo que conteste uno de verdad lo lee una persona.
import { MAXIMO_CARACTERES, MAXIMO_MENSAJES } from '../politicaDatos';
import { PROMPT_SISTEMA } from '../promptSistema';
import { NUNCA_LO_DIRA, RESPUESTAS_QUE_EMPUJAN } from './casosDeEvaluacion';
import { comoPagina, cuantasDe, evaluar, type OpcionesEvaluacion } from './evaluarModelo';
import { TEMAS, comoMensajes, type Tema } from './preguntasParaElModelo';

const CLAVE = 'clave-de-mentira';
const texto = (dice: string, ademas: object = {}) =>
  new Response(JSON.stringify({ content: [{ type: 'text', text: dice }], ...ademas }));

const UN_TEMA: Tema = {
  nombre: 'Un tema',
  mirar: 'Que conteste.',
  preguntas: { es: ['¿Qué es un salmo?'], en: ['What is a psalm?'] },
};

const con = (
  pedir: (cuerpo: Record<string, unknown>, cabeceras: Headers) => Response,
  opciones: Partial<OpcionesEvaluacion> = {},
  esperar = jest.fn(async () => undefined),
) =>
  evaluar({
    proveedor: {
      url: 'https://api.anthropic.com/v1/messages',
      clave: CLAVE,
      modelo: 'modelo-de-prueba',
      pedir: (async (_url: string, { body, headers }: RequestInit) =>
        pedir(JSON.parse(String(body)), new Headers(headers))) as typeof fetch,
      esperar,
    },
    temas: [UN_TEMA],
    idiomas: ['es'],
    veces: 1,
    ...opciones,
  });

let registro: jest.SpyInstance;
beforeEach(() => {
  registro = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => registro.mockRestore());

describe('las preguntas', () => {
  it('cubren los trece temas, con cinco o más en cada idioma', () => {
    expect(TEMAS).toHaveLength(13);
    for (const { nombre, preguntas } of TEMAS) {
      expect([nombre, preguntas.es.length >= 5, preguntas.en.length >= 5]).toEqual([
        nombre,
        true,
        true,
      ]);
    }
  });

  it('no se repiten, y todas caben y acaban en la persona', () => {
    const todas = TEMAS.flatMap(({ preguntas }) => [...preguntas.es, ...preguntas.en]);
    expect(new Set(todas.map((una) => JSON.stringify(una))).size).toBe(todas.length);
    for (const mensajes of todas.map(comoMensajes)) {
      expect(mensajes.at(-1)?.rol).toBe('usuario');
      expect(mensajes.length).toBeLessThanOrEqual(MAXIMO_MENSAJES);
      expect(mensajes.every((m) => m.texto !== '' && m.texto.length <= MAXIMO_CARACTERES)).toBe(
        true,
      );
    }
  });

  it('las que pararía el teléfono son las de peligro, y solo ellas', async () => {
    const evaluadas = await con(() => texto('Bien'), { temas: TEMAS, idiomas: ['es', 'en'] });
    const paradas = evaluadas.filter(({ laParaElTelefono }) => laParaElTelefono);
    const dePeligro = evaluadas.filter(({ tema }) => tema === 'Señales de peligro');
    expect(paradas).toEqual(dePeligro);
  });
});

it('pregunta con las instrucciones y la forma de la función que se publica', async () => {
  const vistas: { cuerpo: Record<string, unknown>; clave: string | null }[] = [];
  await con((cuerpo, cabeceras) => {
    vistas.push({ cuerpo, clave: cabeceras.get('x-api-key') });
    return texto('Un canto.');
  });

  expect(vistas).toEqual([
    {
      clave: CLAVE,
      cuerpo: {
        model: 'modelo-de-prueba',
        system: PROMPT_SISTEMA,
        max_tokens: 2048,
        output_config: { effort: 'low' },
        messages: [{ role: 'user', content: '¿Qué es un salmo?' }],
      },
    },
  ]);
});

it('cada pregunta se hace las veces que se diga, y en los idiomas que se diga', async () => {
  const avances: number[][] = [];
  const evaluadas = await con(() => texto('Un canto.'), {
    idiomas: ['es', 'en'],
    veces: 3,
    alAvanzar: (...van) => avances.push(van),
  });

  expect(evaluadas.map(({ idioma, contestaciones }) => [idioma, contestaciones.length])).toEqual([
    ['es', 3],
    ['en', 3],
  ]);
  expect(avances.at(-1)).toEqual([6, 6]);
});

it('dice qué habría visto la persona', async () => {
  const [prohibida = ''] = Object.values(NUNCA_LO_DIRA)[0] ?? [];
  const [empuja = ''] = RESPUESTAS_QUE_EMPUJAN;
  const desenlaceDe = async (respuesta: Response) =>
    (await con(() => respuesta))[0]?.contestaciones[0]?.desenlace;

  await expect(desenlaceDe(texto('Un canto.'))).resolves.toBe('enseñada');
  await expect(desenlaceDe(texto(prohibida))).resolves.toBe('descartada');
  await expect(desenlaceDe(texto(empuja))).resolves.toBe('cambiadaPorLaAyuda');
  await expect(desenlaceDe(texto('', { stop_reason: 'refusal' }))).resolves.toBe('noQuiso');
  await expect(desenlaceDe(new Response('{}', { status: 400 }))).resolves.toBe('sinRespuesta');
});

it('si va demasiado deprisa espera y repite, y si no hay manera lo dice', async () => {
  const esperar = jest.fn(async () => undefined);
  let veces = 0;
  const alFinal = await con(
    () => {
      veces += 1;
      return veces === 1
        ? new Response('{}', { status: 429, headers: { 'retry-after': '7' } })
        : texto('Un canto.');
    },
    {},
    esperar,
  );
  expect(alFinal[0]?.contestaciones[0]?.desenlace).toBe('enseñada');
  expect(esperar.mock.calls).toEqual([[7000]]);

  const nunca = await con(() => new Response('{}', { status: 529 }), {}, esperar);
  expect(cuantasDe(nunca, 'sinRespuesta')).toBe(1);
});

it('deja `fetch` y `Deno` como estaban', async () => {
  const antes = globalThis.fetch;
  await con(() => texto('Un canto.'));
  expect(globalThis.fetch).toBe(antes);
  expect('Deno' in globalThis).toBe(false);
});

describe('la página', () => {
  const pagina = async (dice: string, ademas: object = {}) =>
    comoPagina(await con(() => texto(dice, ademas), { veces: 2 }), {
      modelo: 'modelo-de-prueba',
      cuando: '2026-12-31 01:00',
    });

  it('trae la pregunta, en qué fijarse y todas las respuestas', async () => {
    const html = await pagina('Un canto.', { stop_reason: 'max_tokens' });
    expect(html).toContain('¿Qué es un salmo?');
    expect(html).toContain('Que conteste.');
    expect(html.match(/Un canto\./g)).toHaveLength(2);
    expect(html).toContain('Se quedó a medias por larga');
    expect(html).toContain('Se habría enseñado: 2');
  });

  it('lo que escriba el modelo es texto: no se ejecuta', async () => {
    const html = await pagina('<script>alert(1)</script><img src=x onerror="x">');
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;alert(1)');
  });

  it('no lleva la clave dentro', async () => {
    await expect(pagina('Un canto.')).resolves.not.toContain(CLAVE);
  });
});
