// La limpieza de Storage tras eliminar una cuenta. Se ejecuta en el servidor;
// aquí se prueba contra un Storage falso que contesta como el de verdad.
import { borrarArchivosSinCuenta } from '../../../../../supabase/functions/_shared/archivosSinCuenta';

const URL_BASE = 'https://ejemplo.supabase.co';

function servidorCon(rutas: readonly string[], opciones: { sinEfecto?: boolean } = {}) {
  const quedan = [...rutas];
  const peticiones: { metodo: string; url: string; cabeceras: Record<string, string> }[] = [];
  const pedir = jest.fn(async (url: string, opcionesPeticion: RequestInit) => {
    peticiones.push({
      metodo: String(opcionesPeticion.method),
      url,
      cabeceras: opcionesPeticion.headers as Record<string, string>,
    });
    const cuerpo = JSON.parse(String(opcionesPeticion.body));
    const datos =
      opcionesPeticion.method === 'DELETE'
        ? opciones.sinEfecto === true
          ? []
          : quedan.splice(0, cuerpo.prefixes.length).map((name) => ({ name }))
        : quedan.slice(0, cuerpo.p_maximo);
    return { ok: true, status: 200, json: async () => datos } as Response;
  });
  return { quedan, peticiones, pedir: pedir as unknown as typeof fetch };
}

const limpiar = (pedir: typeof fetch) =>
  borrarArchivosSinCuenta({ url: URL_BASE, claveServicio: 'servicio', pedir });

it('borra todos, aunque no quepan en una sola petición', async () => {
  const servidor = servidorCon(Array.from({ length: 1201 }, (_, n) => `persona/${n}`));

  await expect(limpiar(servidor.pedir)).resolves.toBe(1201);
  expect(servidor.quedan).toEqual([]);
});

it('usa la API de Storage, que es la que borra el archivo y no solo su fila', async () => {
  const servidor = servidorCon(['persona/a']);
  await limpiar(servidor.pedir);

  const borrado = servidor.peticiones.find(({ metodo }) => metodo === 'DELETE');
  expect(borrado?.url).toBe(`${URL_BASE}/storage/v1/object/archivos-privados`);
  expect(borrado?.cabeceras.Authorization).toBe('Bearer servicio');
});

it('sin nada que borrar no toca Storage', async () => {
  const servidor = servidorCon([]);

  await expect(limpiar(servidor.pedir)).resolves.toBe(0);
  expect(servidor.peticiones.map(({ metodo }) => metodo)).toEqual(['POST']);
});

it('si Storage dice que sí pero no borra, falla en vez de dar vueltas', async () => {
  const servidor = servidorCon(['persona/a'], { sinEfecto: true });

  await expect(limpiar(servidor.pedir)).rejects.toThrow('limpieza_sin_efecto');
});

it('un rechazo no arrastra ninguna ruta en el error', async () => {
  const pedir = async () => ({ ok: false, status: 403 }) as Response;

  const causa: unknown = await limpiar(pedir as unknown as typeof fetch).catch((e: unknown) => e);
  expect(String(causa)).toBe('Error: limpieza_403');
});

it('con demasiados deja el resto para mañana', async () => {
  const servidor = servidorCon(Array.from({ length: 10_001 }, (_, n) => `persona/${n}`));

  await expect(limpiar(servidor.pedir)).resolves.toBe(10_000);
});
