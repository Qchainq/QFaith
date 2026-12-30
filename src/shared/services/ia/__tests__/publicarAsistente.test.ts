// La orden de la guía que junta la función del asistente en un solo archivo.
//
// El editor del panel de Supabase recibe uno, y la función son tres. Aquí se ejecuta la orden
// tal como está escrita en la guía y se arranca lo que sale: si se añade otro archivo, o un
// `import` ocupa dos renglones, lo que se pega en el panel no funcionaría y nadie lo vería
// hasta publicarlo.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';

const RAIZ = join(__dirname, '../../../../..');

function loQueSePega(): string {
  const guia = readFileSync(join(RAIZ, 'docs/encender-el-acompanante.md'), 'utf8');
  const orden = /^ *cd ~\/QFaith && git pull && (cat .*) \| pbcopy$/m.exec(guia)?.[1];
  if (orden === undefined) throw new Error('la guía ya no lleva la orden');
  return execFileSync('sh', ['-c', orden], { cwd: RAIZ, encoding: 'utf8' });
}

const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado });

function publicar(codigo: string) {
  const entorno: Record<string, string> = {
    IA_URL: 'https://api.anthropic.com/v1/messages',
    IA_CLAVE: 'clave-del-proveedor',
    IA_MODELO: 'modelo',
    SUPABASE_URL: 'https://ejemplo.supabase.co',
  };
  let atender: ((peticion: Request) => Promise<Response>) | undefined;
  const alProveedor: string[] = [];

  const { outputText } = transpileModule(codigo, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  });
  // Sin `require`: un `import` que quede falla al arrancar, como en el panel.
  runInNewContext(outputText, {
    exports: {},
    console,
    Response,
    URL,
    Deno: {
      env: { get: (nombre: string) => entorno[nombre] },
      serve: (manejador: typeof atender) => {
        atender = manejador;
      },
    },
    fetch: async (entrada: unknown, opciones: RequestInit = {}) => {
      const url = String(entrada);
      if (url === entorno.IA_URL) {
        alProveedor.push(String(opciones.body));
        return responder({ content: [{ type: 'text', text: 'Una respuesta.' }] });
      }
      const conSesion = new Headers(opciones.headers).get('authorization') === 'Bearer token-ana';
      if (!conSesion) return responder({ code: 403 }, 403);
      return responder(url.endsWith('/rpc/fn_contar_consulta_ia') ? true : { id: 'ana' });
    },
  });

  return {
    alProveedor,
    preguntar: async (token: string) => {
      if (atender === undefined) throw new Error('no ha arrancado');
      return atender(
        new Request('https://ejemplo.supabase.co/functions/v1/asistente', {
          method: 'POST',
          headers: { apikey: 'publica', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ mensajes: [{ rol: 'usuario', texto: '¿Quién fue Rut?' }] }),
        }),
      );
    },
  };
}

it('lo que se pega en el panel es un archivo entero, y funciona', async () => {
  const { preguntar, alProveedor } = publicar(loQueSePega());

  const respuesta = await preguntar('token-ana');

  expect(respuesta.status).toBe(200);
  await expect(respuesta.json()).resolves.toEqual({ texto: 'Una respuesta.' });
  expect(alProveedor).toHaveLength(1);
  expect(alProveedor[0]).toContain('Acompañas; no eres una autoridad');
});

it('y sigue sin contestar a quien no tiene la sesión abierta', async () => {
  const { preguntar, alProveedor } = publicar(loQueSePega());

  expect((await preguntar('anonima')).status).toBe(401);
  expect(alProveedor).toEqual([]);
});
