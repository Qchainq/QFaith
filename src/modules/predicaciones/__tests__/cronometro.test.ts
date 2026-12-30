// El tiempo sale de la hora que es, no de contar segundos.
import {
  alSalirPregunta,
  comoEnsayo,
  empezar,
  esquemaCronometro,
  estaEnPausa,
  irABloque,
  msDelBloque,
  msEnTotal,
  pausar,
  relojLegible,
  seguir,
  sigueEnMarcha,
} from '../models/cronometro';

const CERO = new Date('2027-01-09T18:00:00.000Z').getTime();
const alCabo = (segundos: number) => CERO + segundos * 1000;
const nuevo = () => empezar({ predicacionId: 'p1', para: 'ensayo', bloqueId: 'a' }, CERO);

it('lleva lo que haya pasado, aunque nadie lo mire mientras tanto', () => {
  expect(msEnTotal(nuevo(), CERO)).toBe(0);
  expect(msEnTotal(nuevo(), alCabo(725))).toBe(725_000);
});

it('la pausa no cuenta, dure lo que dure', () => {
  const parado = pausar(nuevo(), alCabo(60));
  expect(estaEnPausa(parado)).toBe(true);
  expect(msEnTotal(parado, alCabo(3_000))).toBe(60_000);
  const otraVez = seguir(parado, alCabo(3_000));
  expect(msEnTotal(otraVez, alCabo(3_030))).toBe(90_000);
  // Pulsar dos veces no cambia nada.
  expect(pausar(parado, alCabo(3_001))).toBe(parado);
  expect(seguir(otraVez, alCabo(3_031))).toBe(otraVez);
});

it('cada bloque lleva lo suyo, y volver a uno le suma', () => {
  let uno = irABloque(nuevo(), 'b', alCabo(30));
  uno = irABloque(uno, 'a', alCabo(50));
  expect(msDelBloque(uno, 'a', alCabo(60))).toBe(40_000);
  expect(msDelBloque(uno, 'b', alCabo(60))).toBe(20_000);
  expect(msDelBloque(uno, 'sin-pasar', alCabo(60))).toBe(0);
  expect(msEnTotal(uno, alCabo(60))).toBe(60_000);
  expect(irABloque(uno, 'a', alCabo(60))).toBe(uno);
});

it('pasar de bloque en pausa no lo pone en marcha', () => {
  const parado = irABloque(pausar(nuevo(), alCabo(10)), 'b', alCabo(20));
  expect(estaEnPausa(parado)).toBe(true);
  expect(msEnTotal(parado, alCabo(500))).toBe(10_000);
  expect(msDelBloque(seguir(parado, alCabo(500)), 'b', alCabo(505))).toBe(5_000);
});

it('al cerrar la aplicación y volver, sigue por el mismo bloque y con su tiempo', () => {
  const uno = irABloque(nuevo(), 'b', alCabo(30));
  const recuperado = esquemaCronometro.parse(JSON.parse(JSON.stringify(uno)));
  expect(recuperado).toEqual(uno);
  expect(sigueEnMarcha(recuperado, alCabo(600))).toBe(true);
  expect(msDelBloque(recuperado, 'b', alCabo(600))).toBe(570_000);
});

it('lo que se dejó corriendo ayer no se retoma, y lo que se paró hace un rato sí', () => {
  const unDia = 24 * 3600;
  expect(sigueEnMarcha(nuevo(), alCabo(unDia))).toBe(false);
  expect(sigueEnMarcha(pausar(nuevo(), alCabo(60)), alCabo(unDia))).toBe(false);
  expect(sigueEnMarcha(pausar(nuevo(), alCabo(60)), alCabo(3600))).toBe(true);
});

it('si se cambia la hora del teléfono, no resta', () => {
  const uno = irABloque(nuevo(), 'b', alCabo(30));
  expect(msEnTotal(uno, CERO - 60_000)).toBe(30_000);
  expect(msEnTotal(pausar(uno, CERO - 60_000), CERO)).toBe(30_000);
});

it('al acabar queda cuándo fue, cuánto duró y lo de cada parte', () => {
  const uno = irABloque(nuevo(), 'b', alCabo(30));
  expect(comoEnsayo(uno, alCabo(95))).toEqual({
    fecha: '2027-01-09T18:00:00.000Z',
    segundos: 95,
    porBloque: [
      { id: 'a', segundos: 30 },
      { id: 'b', segundos: 65 },
    ],
  });
});

it('salir pregunta solo si se llevaba más de un minuto', () => {
  expect(alSalirPregunta(nuevo(), alCabo(60))).toBe(false);
  expect(alSalirPregunta(nuevo(), alCabo(61))).toBe(true);
});

it.each([
  [0, '0:00'],
  [65, '1:05'],
  [725, '12:05'],
  [3_725, '1:02:05'],
  [-3, '0:00'],
])('%i segundos se leen %s', (segundos, escrito) => {
  expect(relojLegible(segundos * 1000)).toBe(escrito);
});
