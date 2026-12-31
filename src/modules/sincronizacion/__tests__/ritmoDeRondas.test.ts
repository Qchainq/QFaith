import { configuracion } from '@shared/constants/configuracion';

import { empezarRitmo } from '../services/ritmoDeRondas';

const { intervaloMs, trasEscribirMs, reintentoMs } = configuracion.sincronizacion;

let delante: boolean;
let quedaAlgo: boolean;
const ronda = jest.fn(async () => quedaAlgo);
const pasan = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const empezar = async () => {
  const ritmo = empezarRitmo({ ronda, estaDelante: () => delante });
  await pasan(0);
  return ritmo;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  delante = true;
  quedaAlgo = false;
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

it('una al empezar y otra cada intervalo', async () => {
  await empezar();
  expect(ronda).toHaveBeenCalledTimes(1);
  await pasan(intervaloMs - 1);
  expect(ronda).toHaveBeenCalledTimes(1);
  await pasan(1);
  expect(ronda).toHaveBeenCalledTimes(2);
});

it('lo que se escribe seguido sube junto, al poco de acabar', async () => {
  const ritmo = await empezar();
  for (let n = 0; n < 4; n += 1) {
    ritmo.alEscribir();
    await pasan(trasEscribirMs - 1);
  }
  expect(ronda).toHaveBeenCalledTimes(1);

  await pasan(1);
  expect(ronda).toHaveBeenCalledTimes(2);
  await pasan(reintentoMs);
  expect(ronda).toHaveBeenCalledTimes(2);
});

it('mientras quede algo por subir insiste, cada vez más tarde', async () => {
  quedaAlgo = true;
  await empezar();

  const esperas: number[] = [];
  let desde = Date.now();
  while (esperas.length < 4) {
    const cuantas = ronda.mock.calls.length;
    while (ronda.mock.calls.length === cuantas) await pasan(1000);
    esperas.push(Date.now() - desde);
    desde = Date.now();
  }
  expect(esperas).toEqual([1, 2, 4, 8].map((veces) => veces * reintentoMs));

  // Al subirlo todo, la próxima vez se empieza otra vez por la espera más corta.
  quedaAlgo = false;
  await pasan(intervaloMs);
  const hastaAhora = ronda.mock.calls.length;
  await pasan(reintentoMs * 2);
  expect(ronda).toHaveBeenCalledTimes(hastaAhora);
});

it('nunca espera más que el intervalo', async () => {
  quedaAlgo = true;
  await empezar();
  await pasan(60 * 60_000);
  const antes = ronda.mock.calls.length;
  await pasan(intervaloMs);
  expect(ronda.mock.calls.length).toBeGreaterThan(antes);
});

it('detrás de otra aplicación no insiste, y al volver sube lo que quedara', async () => {
  const ritmo = await empezar();
  ritmo.alEscribir();
  delante = false;
  await pasan(trasEscribirMs + reintentoMs);
  expect(ronda).toHaveBeenCalledTimes(1);

  delante = true;
  ritmo.alVolver();
  await pasan(0);
  expect(ronda).toHaveBeenCalledTimes(2);

  // Ya no queda nada: asomarse a otra aplicación y volver no pregunta.
  await pasan(trasEscribirMs - 1);
  ritmo.alVolver();
  await pasan(0);
  expect(ronda).toHaveBeenCalledTimes(2);
  // Un rato después sí: en el otro teléfono se ha podido escribir.
  await pasan(1);
  ritmo.alVolver();
  await pasan(0);
  expect(ronda).toHaveBeenCalledTimes(3);
});

it('nunca dos a la vez, y lo escrito durante una va en la siguiente', async () => {
  let acabar: (queda: boolean) => void = () => undefined;
  ronda.mockReturnValueOnce(new Promise((resolver) => (acabar = resolver)));
  const ritmo = await empezar();
  ritmo.alEscribir();
  await pasan(intervaloMs * 2);
  expect(ronda).toHaveBeenCalledTimes(1);

  acabar(true);
  await pasan(trasEscribirMs);
  expect(ronda).toHaveBeenCalledTimes(2);
});

it('al parar no queda nada en camino', async () => {
  quedaAlgo = true;
  const ritmo = await empezar();
  ritmo.alEscribir();
  ritmo.parar();
  ritmo.alEscribir();
  ritmo.alVolver();
  await pasan(intervaloMs * 3);
  expect(ronda).toHaveBeenCalledTimes(1);
});

it('si se para durante una ronda, no se pone otra en camino', async () => {
  let acabar: (queda: boolean) => void = () => undefined;
  ronda.mockReturnValueOnce(new Promise((resolver) => (acabar = resolver)));
  const ritmo = await empezar();
  ritmo.parar();
  acabar(true);
  await pasan(intervaloMs * 3);
  expect(ronda).toHaveBeenCalledTimes(1);
});
