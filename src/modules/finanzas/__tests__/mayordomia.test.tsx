// La mayordomía como se usa: se abre un tema, se lee, se marca y se hace algo con lo suyo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { TextoDelPasaje } from '@modules/biblia/hooks/useTextoDelPasaje';
import type { Versiculo } from '@modules/biblia/models/biblia';

import { claveDeParte, claveDeTema } from '../models/clave';
import {
  afuera,
  contenido,
  escribirEn,
  estrenar,
  guardadas,
  montar,
  pulsar,
  repositorio,
  sembrar,
} from './montado';

// Lo que dice el pasaje lo trae la Biblia de la aplicación, que tiene sus pruebas.
const mockTexto = jest.fn<TextoDelPasaje, []>();
jest.mock('@modules/biblia/hooks/useTextoDelPasaje', () => ({
  useTextoDelPasaje: () => mockTexto(),
}));
const CON_TEXTO: TextoDelPasaje = {
  versiculos: [{ numero: 1, texto: 'Un texto de prueba.' }] as unknown as Versiculo[],
  traduccion: null,
  buscando: false,
  sinTexto: null,
};

jest.setTimeout(30_000);
beforeEach(async () => {
  mockTexto.mockReturnValue(CON_TEXTO);
  await estrenar();
});

it('dice por qué está aquí y lo que el dinero no dice de nadie, y enseña los diez temas', async () => {
  montar({ clave: claveDeParte('mayordomia') });
  await screen.findByText('Por qué está esto aquí');
  expect(
    screen.getByText(/no es prueba de ser más espiritual, y pasar apuros no es falta de fe/),
  ).toBeTruthy();
  for (const titulo of [
    'Diligencia',
    'Deudas',
    'Honestidad',
    'Planificación',
    'Interés compuesto',
  ]) {
    expect(screen.getByRole('button', { name: titulo })).toBeTruthy();
  }
  expect(screen.queryByText('Leído')).toBeNull();
});

it('un tema tiene sus cuatro partes, se marca leído, se desmarca y se pasa al siguiente', async () => {
  montar({ clave: claveDeTema('deudas') });
  for (const parte of ['La Palabra', 'Comprensión', 'Educación', 'Aplicación']) {
    await screen.findByRole('header', { name: parte });
  }
  expect(screen.getByText('Proverbios 22:7')).toBeTruthy();
  for (const punto of [
    'Qué son los intereses',
    'Cuánto puedes pagar',
    'Cómo recuperar estabilidad',
  ]) {
    expect(screen.getByText(punto)).toBeTruthy();
  }
  // El ejemplo, en su moneda.
  expect(screen.getByText(/Acaba en 26 meses/)).toBeTruthy();

  await pulsar('Marcar como leído');
  await screen.findByText('Leído');
  expect((await guardadas()).finanzas.ajustes.leidos).toEqual(['deudas']);

  await pulsar('Más opciones');
  await pulsar('Quitar la marca de leído');
  await waitFor(() => expect(screen.queryByText('Leído')).toBeNull());

  await pulsar('Marcar como leído');
  await pulsar('Siguiente: Generosidad');
  await screen.findByText('2 Corintios 9:7');
});

it('si el pasaje no se puede traer, el tema se lee igual', async () => {
  const alReintentar = jest.fn();
  mockTexto.mockReturnValue({
    ...CON_TEXTO,
    versiculos: [],
    sinTexto: { error: 'errores.cargar', alReintentar },
  });
  montar({ clave: claveDeTema('ahorro') });
  await pulsar('Reintentar');
  expect(alReintentar).toHaveBeenCalled();
  expect(screen.getByText(/La hormiga trabaja y guarda/)).toBeTruthy();
  // Y desde el tema se llega a las lecciones.
  await pulsar('Interés compuesto');
  await screen.findByText('El tiempo es lo que más ayuda');
});

it('lleva al capítulo, a la reflexión y a la oración', async () => {
  montar({ clave: claveDeTema('planificacion') });
  const pasaje = expect.objectContaining({ libro: 'LUK', capitulo: 14, versiculoInicio: 28 });
  await pulsar('Leerlo en su capítulo');
  expect(afuera).toHaveBeenLastCalledWith({ a: 'biblia', pasaje });
  await pulsar('Reflexionar sobre este pasaje');
  expect(afuera).toHaveBeenLastCalledWith({ a: 'reflexion', pasaje });
  await pulsar('Llevarlo a la oración');
  expect(afuera).toHaveBeenLastCalledWith({ a: 'oracion' });
});

it('la aplicación habla de lo que ya tiene', async () => {
  await sembrar(contenido.cuenta({ nombre: 'Banco' }));
  montar({ clave: claveDeTema('administracion') });
  expect(
    await screen.findByRole('button', { name: 'Compara «Banco» con lo que hay de verdad' }),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Apunta un gasto de hoy' })).toBeTruthy();
});

it('el fondo de emergencia se cuenta con lo que gasta', async () => {
  await sembrar(contenido.movimiento('gasto', 900_000, '2026-07-10'));
  montar({ clave: claveDeTema('fondoDeEmergencia') });
  await screen.findByText(/Tres meses serían \$\s?2\.700\.000/);
});

it('con las cifras tapadas, lo suyo no se ve', async () => {
  await sembrar(contenido.movimiento('gasto', 900_000, '2026-07-10'));
  await repositorio.cambiarAjustes((los) => ({ ...los, tapadas: true }));
  montar({ clave: claveDeTema('fondoDeEmergencia') });
  await screen.findByText(/Tres meses serían •••••/);
  expect(screen.queryByText(/900\.000/)).toBeNull();
});

it('sin un mes apuntado lo dice, en vez de inventar una cifra', async () => {
  montar({ clave: claveDeTema('fondoDeEmergencia') });
  await screen.findByText(/Cuando lleves un mes entero apuntando/);
});

it('las cuentas del ahorro se hacen con los números que se pongan', async () => {
  montar({ clave: claveDeTema('ahorroProgramado') });
  await escribirEn('Cuánto apartarías cada vez', '100000');
  expect(screen.getByLabelText(/^En 1 año: \$\s?1\.200\.000$/)).toBeTruthy();
  await act(async () => void fireEvent.press(screen.getByLabelText(/Cada semana/)));
  expect(screen.getByLabelText(/^En 1 año: \$\s?5\.200\.000$/)).toBeTruthy();
});

it('el interés compuesto separa lo puesto de los intereses, y avisa si la tasa no se entiende', async () => {
  montar({ clave: claveDeTema('interesCompuesto') });
  await escribirEn('Tasa al año (%)', '0');
  expect(screen.getByLabelText(/^Lo que habrían dado los intereses: \$\s?0$/)).toBeTruthy();
  await escribirEn('Tasa al año (%)', '5,,');
  expect(screen.getByText('Escribe un número, como 5 o 5,5')).toBeTruthy();
  expect(screen.queryByText('Tendrías')).toBeNull();
  expect(screen.getByText(/No es una promesa/)).toBeTruthy();
});

it('un tema que esta versión no conoce se dice', async () => {
  montar({ clave: claveDeTema('criptomonedas') });
  await screen.findByText(/no está en esta versión/);
});
