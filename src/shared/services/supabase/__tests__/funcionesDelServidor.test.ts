// Llamar a una función de `supabase/functions`: a dónde se pregunta, con qué sesión, y que lo
// que conteste llega tal cual, porque qué significa cada estado lo sabe quien la llama.
import { crearClienteRest } from '../rest';

const con = (contestar: () => Promise<Response>) => {
  const transporte = jest.fn(contestar);
  return {
    transporte,
    rest: crearClienteRest({
      url: 'https://ejemplo.supabase.co',
      claveAnonima: 'publica',
      proveerToken: async () => 'token-ana',
      transporte: transporte as unknown as typeof fetch,
    }),
  };
};

it('pregunta a la función, con la sesión de la persona', async () => {
  const { rest, transporte } = con(async () => new Response('{"cambios":true}', { status: 200 }));
  await expect(rest.funcion('biblia', { pide: 'catalogo' })).resolves.toEqual({
    estado: 200,
    datos: { cambios: true },
  });
  const [url, opciones] = transporte.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('https://ejemplo.supabase.co/functions/v1/biblia');
  expect(opciones.method).toBe('POST');
  expect((opciones.headers as Record<string, string>).Authorization).toBe('Bearer token-ana');
  expect(JSON.parse(String(opciones.body))).toEqual({ pide: 'catalogo' });
});

it.each([
  ['{"error":"sin_cupo"}', 429, { error: 'sin_cupo' }],
  ['<html>no está</html>', 404, null],
  ['', 500, null],
])('%s: no lanza, lo cuenta', async (texto, estado, datos) => {
  const { rest } = con(async () => new Response(texto, { status: estado }));
  await expect(rest.funcion('biblia', {})).resolves.toEqual({ estado, datos });
});

it('sin red, lo dice como en lo demás', async () => {
  const { rest } = con(() => Promise.reject(new TypeError('Network request failed')));
  await expect(rest.funcion('biblia', {})).rejects.toMatchObject({
    categoria: 'conectividad',
    puedeReintentarse: true,
  });
});
