import { crearTurno } from '../turno';

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

it('las ejecuta de una en una y en orden, aunque la primera tarde más', async () => {
  const enTurno = crearTurno();
  const pasos: string[] = [];
  const tarea = (nombre: string, ms: number) => async () => {
    pasos.push(`empieza ${nombre}`);
    await esperar(ms);
    pasos.push(`acaba ${nombre}`);
    return nombre;
  };

  const resultados = await Promise.all([enTurno(tarea('a', 10)), enTurno(tarea('b', 0))]);

  expect(resultados).toEqual(['a', 'b']);
  expect(pasos).toEqual(['empieza a', 'acaba a', 'empieza b', 'acaba b']);
});

it('un fallo lo ve quien lo pidió y no los que vienen detrás', async () => {
  const enTurno = crearTurno();

  const falla = enTurno(async () => {
    throw new Error('no se pudo');
  });
  const detras = enTurno(async () => 'bien');

  await expect(falla).rejects.toThrow('no se pudo');
  await expect(detras).resolves.toBe('bien');
});

describe('con un tope de espera', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('una que no contesta nunca no deja parado a todo lo demás', async () => {
    const enTurno = crearTurno({ esperaMaximaMs: 1_000 });
    const tareas = jest.fn(async () => 'hecha');
    void enTurno(() => new Promise(() => undefined));
    const detras = enTurno(tareas);

    await jest.advanceTimersByTimeAsync(999);
    expect(tareas).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await expect(detras).resolves.toBe('hecha');
  });

  it('si la de antes acaba no queda ningún reloj en marcha', async () => {
    const enTurno = crearTurno({ esperaMaximaMs: 1_000 });
    await enTurno(async () => undefined);
    await enTurno(async () => undefined);

    expect(jest.getTimerCount()).toBe(0);
  });
});
