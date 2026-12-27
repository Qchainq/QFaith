// Preguntar por una eliminación cuando ya no hay cuenta con la que entrar.
import { eliminacionesCompletadas } from '../eliminacionesCompletadas';

const con = (estado: number, cuerpo: unknown) => {
  const transporte = jest.fn(
    async () => ({ status: estado, text: async () => JSON.stringify(cuerpo) }) as Response,
  );
  return {
    transporte,
    preguntar: () =>
      eliminacionesCompletadas(['s-1', 's-2'], {
        url: 'https://ejemplo.supabase.co',
        claveAnonima: 'publica',
        transporte: transporte as unknown as typeof fetch,
      }),
  };
};

it('pregunta sin sesión, por las solicitudes y no por la persona', async () => {
  const { transporte, preguntar } = con(200, ['s-2']);

  await expect(preguntar()).resolves.toEqual(['s-2']);

  const [url, opciones] = transporte.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('https://ejemplo.supabase.co/rest/v1/rpc/fn_eliminaciones_completadas');
  expect((opciones.headers as Record<string, string>).Authorization).toBe('Bearer publica');
  expect(JSON.parse(String(opciones.body))).toEqual({ p_solicitudes: ['s-1', 's-2'] });
});

it('un fallo del servidor no se confunde con «ninguna»', async () => {
  await expect(con(500, {}).preguntar()).rejects.toMatchObject({ codigo: 'REST_500' });
  // Si la migración 0021 no está aplicada.
  await expect(con(404, { code: 'PGRST202' }).preguntar()).rejects.toMatchObject({
    codigo: 'REST_404',
  });
});
