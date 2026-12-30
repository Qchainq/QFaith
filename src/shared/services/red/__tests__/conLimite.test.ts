// Que nada se quede esperando a la red para siempre.
import { configuracion } from '@shared/constants/configuracion';

import { conLimite, limiteParaUnArchivo } from '../conLimite';

const agotado = () => new Error('agotado');

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

it('si contesta a tiempo, da lo que haya contestado y no deja nada en marcha', async () => {
  await expect(conLimite(1000, async () => 'hola', agotado)).resolves.toBe('hola');
  expect(jest.getTimerCount()).toBe(0);
});

it('si falla, falla con lo suyo', async () => {
  const tarea = () => Promise.reject(new Error('de verdad'));
  await expect(conLimite(1000, tarea, agotado)).rejects.toThrow('de verdad');
  expect(jest.getTimerCount()).toBe(0);
});

it('si no contesta, corta la petición y sigue aunque nadie haga caso del corte', async () => {
  let corte: AbortSignal | undefined;
  const espera = conLimite(
    1000,
    (senal) => {
      corte = senal;
      return new Promise(() => undefined);
    },
    agotado,
  );
  const resultado = expect(espera).rejects.toThrow('agotado');

  await jest.advanceTimersByTimeAsync(999);
  expect(corte?.aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(1);

  await resultado;
  expect(corte?.aborted).toBe(true);
});

it('a un archivo grande se le da más tiempo', () => {
  const { limiteMs, bytesPorSegundo } = configuracion.red;
  expect(limiteParaUnArchivo(0)).toBe(limiteMs);
  expect(limiteParaUnArchivo(10 * bytesPorSegundo)).toBe(limiteMs + 10_000);
});
