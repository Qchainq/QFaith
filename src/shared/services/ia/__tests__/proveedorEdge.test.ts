// El proveedor que habla con la función Edge.
//
// Lo que se comprueba aquí es sobre todo **lo que no hace**: no lleva ninguna
// credencial del modelo, no manda más que el prompt y la conversación, y no
// deja que el texto de un error del proveedor se convierta en un mensaje.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ErrorApp } from '@shared/errores/erroresApp';

import { MAXIMO_CARACTERES, MAXIMO_MENSAJES } from '../politicaDatos';
import { crearProveedorEdge as crear, type OpcionesProveedorEdge } from '../proveedorEdge';
import type { MensajeIa } from '../tipos';

const PETICION = {
  promptSistema: 'instrucciones',
  mensajes: [{ rol: 'usuario' as const, texto: 'Hola' }],
};

const crearProveedorEdge = (opciones: Partial<OpcionesProveedorEdge>) =>
  crear({ proveerToken: async () => 'token', siNoQuiere: 'Prefiero no responder.', ...opciones });

function respuesta(cuerpo: unknown, estado = 200): Response {
  return {
    ok: estado >= 200 && estado < 300,
    status: estado,
    json: async () => cuerpo,
  } as Response;
}

describe('proveedor por función Edge', () => {
  it('manda el token del usuario y solo la conversación', async () => {
    let recibida: { url: string; init: RequestInit } | null = null;
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token-de-sesion',
      url: 'https://ejemplo.supabase.co',
      claveAnonima: 'anonima',
      transporte: async (url, init) => {
        recibida = { url: String(url), init: init ?? {} };
        return respuesta({ texto: 'Respuesta' });
      },
    });

    expect(await proveedor.responder(PETICION)).toEqual({ texto: 'Respuesta' });

    const llamada = recibida as unknown as { url: string; init: RequestInit };
    expect(llamada.url).toBe('https://ejemplo.supabase.co/functions/v1/asistente');
    expect((llamada.init.headers as Record<string, string>).Authorization).toBe(
      'Bearer token-de-sesion',
    );

    // El cuerpo tiene exactamente dos campos. Si alguien añadiera «contexto»
    // con el diario o las oraciones para mejorar la respuesta, esto lo para.
    expect(Object.keys(JSON.parse(String(llamada.init.body)) as object).sort()).toEqual([
      'mensajes',
      'promptSistema',
    ]);
  });

  it('una respuesta que no cupo entera llega diciéndolo', async () => {
    const con = (cuerpo: unknown) =>
      crearProveedorEdge({
        proveerToken: async () => 'token',
        transporte: async () => respuesta(cuerpo),
      }).responder(PETICION);

    expect(await con({ texto: 'Primera parte', cortada: true })).toEqual({
      texto: 'Primera parte',
      cortada: true,
    });
    expect(await con({ texto: 'Entera', cortada: 'sí' })).toEqual({ texto: 'Entera' });
  });

  it('la función lo dice cuando el proveedor se queda sin sitio', () => {
    const funcion = readFileSync(
      join(__dirname, '../../../../../supabase/functions/asistente/index.ts'),
      'utf8',
    );
    expect(funcion).toContain('max_tokens: MAXIMO_DE_RESPUESTA');
    expect(funcion).toContain("stop_reason === 'max_tokens'");
    expect(funcion).toContain('seCorto(datos) ? { cortada: true }');
  });

  it('sin sesión no llama a nada', async () => {
    let llamado = false;
    const proveedor = crearProveedorEdge({
      proveerToken: async () => null,
      transporte: async () => {
        llamado = true;
        return respuesta({ texto: 'x' });
      },
    });

    await expect(proveedor.responder(PETICION)).rejects.toThrow();
    expect(llamado).toBe(false);
  });

  it('el error no repite nada de lo que el usuario escribió', async () => {
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      transporte: async () =>
        respuesta({ error: 'contenido rechazado: «no aguanto más»' }, 400) as Response,
    });

    // El cuerpo del error de un proveedor suele devolver el texto que provocó
    // el fallo. Ese texto no puede acabar en un mensaje ni en una traza
    // (invariante 2).
    const fallo = await proveedor.responder(PETICION).catch((causa: unknown) => causa);
    expect(fallo).toBeInstanceOf(ErrorApp);
    expect(fallo).toMatchObject({ codigo: 'IA_400', categoria: 'servidor' });
    expect(JSON.stringify([String(fallo), fallo, (fallo as Error).cause])).not.toContain('aguanto');
  });

  it('distingue el tope del día de un límite de la plataforma, que se pasa en un rato', async () => {
    const con = (cuerpo: unknown) =>
      crearProveedorEdge({
        proveerToken: async () => 'token',
        transporte: async () => respuesta(cuerpo, 429),
      }).responder(PETICION);

    await expect(con({ error: 'tope_diario' })).rejects.toMatchObject({
      codigo: 'IA_TOPE_DIARIO',
      claveMensaje: 'ia.topeDiario',
      puedeReintentarse: false,
    });
    await expect(con({ error: 'otro' })).rejects.toMatchObject({
      codigo: 'IA_429',
      claveMensaje: 'ia.sinServicio',
    });
  });

  it('si el modelo no quiere contestar se dice eso, y no que pruebe más tarde', async () => {
    const con = (cuerpo: unknown) =>
      crearProveedorEdge({ transporte: async () => respuesta(cuerpo) }).responder(PETICION);

    expect(await con({ rechazada: true })).toEqual({ texto: 'Prefiero no responder.' });
    await expect(con({ rechazada: 'sí' })).rejects.toMatchObject({ categoria: 'servidor' });
  });

  it('una respuesta vacía se trata como fallo, no como silencio del asistente', async () => {
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      transporte: async () => respuesta({ texto: '   ' }),
    });

    await expect(proveedor.responder(PETICION)).rejects.toMatchObject({ categoria: 'servidor' });
  });

  it('una respuesta que no se entiende es un fallo del servicio, no de la conexión', async () => {
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      transporte: async () =>
        ({
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError('Unexpected token <');
          },
        }) as unknown as Response,
    });

    await expect(proveedor.responder(PETICION)).rejects.toMatchObject({ categoria: 'servidor' });
  });

  it('deja de esperar en lugar de dejar a alguien mirando «Pensando…»', async () => {
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      tiempoLimiteMs: 5,
      transporte: (_url, init) =>
        new Promise<Response>((_resolver, rechazar) => {
          init?.signal?.addEventListener('abort', () => rechazar(new Error('abortada')));
        }),
    });

    // La red puede estar bien: es el servicio el que no contesta.
    await expect(proveedor.responder(PETICION)).rejects.toMatchObject({ categoria: 'servidor' });
  });

  it('no llegar a salir no se confunde con un servicio caído', async () => {
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      transporte: async () => {
        throw new TypeError('Network request failed');
      },
    });

    const fallo = await proveedor.responder(PETICION).catch((causa: unknown) => causa);
    expect(fallo).toBeInstanceOf(TypeError);
  });

  it('conserva la referencia opaca si el proveedor la da', async () => {
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      transporte: async () => respuesta({ texto: 'Hola', referencia: 'ref-opaca' }),
    });

    expect(await proveedor.responder(PETICION)).toEqual({
      texto: 'Hola',
      referencia: 'ref-opaca',
    });
  });
});

describe('una conversación larga', () => {
  const conversacion = (cuantos: number): MensajeIa[] =>
    Array.from({ length: cuantos }, (_, i) => ({
      rol: i % 2 === 0 ? ('usuario' as const) : ('asistente' as const),
      texto: `mensaje ${i}`,
    }));

  async function enviado(mensajes: readonly MensajeIa[]): Promise<readonly MensajeIa[]> {
    let cuerpo = '';
    const proveedor = crearProveedorEdge({
      proveerToken: async () => 'token',
      transporte: async (_url, init) => {
        cuerpo = String(init?.body);
        return respuesta({ texto: 'Hola' });
      },
    });
    await proveedor.responder({ promptSistema: 'instrucciones', mensajes });
    return (JSON.parse(cuerpo) as { mensajes: MensajeIa[] }).mensajes;
  }

  it('manda lo último que cabe, y empieza por algo que dijo la persona', async () => {
    // Una pregunta nueva deja siempre un número impar: el corte cae en una
    // respuesta, y un proveedor no acepta que empiece por ahí.
    const mensajes = conversacion(101);

    const recibidos = await enviado(mensajes);

    expect(recibidos.length).toBe(MAXIMO_MENSAJES - 1);
    expect(recibidos[0]?.rol).toBe('usuario');
    expect(recibidos.at(-1)).toEqual(mensajes.at(-1));
  });

  it('la que cabe entera va entera', async () => {
    const mensajes = conversacion(MAXIMO_MENSAJES - 1);

    expect(await enviado(mensajes)).toEqual(mensajes);
  });

  it('un mensaje enorme de antes no impide seguir hablando', async () => {
    const [primero] = await enviado([
      { rol: 'usuario', texto: 'a'.repeat(MAXIMO_CARACTERES + 1) },
      { rol: 'asistente', texto: 'Te leo.' },
      { rol: 'usuario', texto: 'Gracias.' },
    ]);

    expect(primero?.texto).toHaveLength(MAXIMO_CARACTERES);
  });

  it('los límites son los mismos que pone la función', () => {
    const funcion = readFileSync(
      join(__dirname, '../../../../../supabase/functions/asistente/index.ts'),
      'utf8',
    );

    expect(funcion).toContain(`const MAXIMO_MENSAJES = ${MAXIMO_MENSAJES};`);
    expect(funcion).toContain(`const MAXIMO_CARACTERES = ${MAXIMO_CARACTERES};`);
  });
});
