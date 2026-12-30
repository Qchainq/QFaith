// «¿Cómo fue?»: lo que se sabe ya está puesto, y nada es obligatorio.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { cuenta, pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import es from '@shared/i18n/locales/es.json';
import type { Vez } from '@shared/services/contenido/predicacion';

import { PantallaDespues } from '../screens/PantallaDespues';
import { comoQuedo, montarCon, pararElReloj, yaPreparada } from './tallerEnMarcha';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { despues, otraVez } = es.predicaciones;
const alVolver = jest.fn();
const alCitar = jest.fn();
const alRecordar = jest.fn();
const alUsarOtraVez = jest.fn(async () => undefined);
const montar = (id: string, segundos: number | null = null, conSalidas = true) =>
  montarCon(id, (una) => (
    <PantallaDespues
      predicacion={una}
      segundos={segundos}
      alTocar={jest.fn()}
      {...(conSalidas ? { alCitar, alRecordar } : {})}
      alUsarOtraVez={alUsarOtraVez}
      alVolver={alVolver}
    />
  ));
const escribir = async (campo: RegExp, texto: string): Promise<void> => {
  const caja = await screen.findByLabelText(campo);
  await act(async () => void fireEvent.changeText(caja, texto));
};
const vez = (cambio: Partial<Vez> = {}): Vez => ({
  id: 'v1',
  fecha: '2027-01-10',
  lugar: 'Salón de arriba',
  minutos: 34,
  comoFue: '',
  cambiaria: '',
  ...cambio,
});
const COMO_FUE = new RegExp(`^${despues.comoFue}`);
const CAMBIARIA = new RegExp(`^${despues.cambiaria}`);

beforeEach(() => {
  jest.clearAllMocks();
  // El domingo por la tarde.
  pararElReloj('2027-01-10T22:00:00.000Z');
});

it('viniendo del púlpito están puestos el día, el lugar y lo que duró, y se cuenta sin obligar', async () => {
  const id = await yaPreparada({ veces: [vez()] });
  montar(id, 34 * 60);
  expect(await screen.findByText('Hoy')).toBeOnTheScreen();
  expect(screen.getByText('Salón de arriba')).toBeOnTheScreen();
  expect(screen.getByText('Duró 34 min')).toBeOnTheScreen();
  await escribir(COMO_FUE, 'Una mujer se quedó a hablar.');
  await escribir(CAMBIARIA, 'Menos introducción.');
  await pulsar(despues.listo);
  await waitFor(() => expect(alVolver).toHaveBeenCalled());
  expect((await comoQuedo(id)).veces).toEqual([
    vez({ comoFue: 'Una mujer se quedó a hablar.', cambiaria: 'Menos introducción.' }),
  ]);
});

it('si solo ha pasado el día, abrirla para mirar no la apunta; «Listo», sí', async () => {
  const id = await yaPreparada();
  const { unmount } = montar(id);
  await screen.findByText('Hoy');
  expect((await comoQuedo(id)).veces).toEqual([]);
  unmount();
  montar(id);
  await pulsar(despues.listo);
  await waitFor(() => expect(alVolver).toHaveBeenCalled());
  expect((await comoQuedo(id)).veces).toMatchObject([
    // El mismo en todos los teléfonos: contarla en dos no la apunta dos veces.
    { id: `${id}:2027-01-10`, fecha: '2027-01-10', lugar: 'Salón de arriba' },
  ]);
});

it('se cambia dónde fue y cuánto duró', async () => {
  const id = await yaPreparada({ veces: [vez()] });
  montar(id);
  await pulsar(new RegExp(`^${despues.donde}`));
  await escribir(new RegExp(`^${despues.donde}$`), 'La plaza');
  await pulsar(new RegExp(`^${despues.cuanto}`));
  await pulsar(/: 45\smin$/);
  await pulsar(despues.listo);
  await waitFor(() => expect(alVolver).toHaveBeenCalled());
  expect((await comoQuedo(id)).veces).toEqual([vez({ lugar: 'La plaza', minutos: 45 })]);
});

it('de ahí se pone una cita o se guarda en el Memorial, con lo escrito ya guardado', async () => {
  const id = await yaPreparada({ veces: [vez()] });
  montar(id);
  await escribir(COMO_FUE, 'Hablar con Marta.');
  await pulsar(new RegExp(`^${despues.hablar.replace('?', '\\?')}`));
  await waitFor(() => expect(alCitar).toHaveBeenCalled());
  expect((await comoQuedo(id)).veces[0]!.comoFue).toBe('Hablar con Marta.');
  await pulsar(new RegExp(`^${despues.memorial}`));
  // Con lo de esa vez, para no volver a escribirlo.
  await waitFor(() =>
    expect(alRecordar).toHaveBeenCalledWith(expect.objectContaining({ fecha: '2027-01-10' })),
  );
});

it('sin a dónde llevar, no se ofrece', async () => {
  montar(await yaPreparada({ veces: [vez()] }), null, false);
  await screen.findByText('Hoy');
  expect(screen.queryByText(despues.hablar)).toBeNull();
  expect(screen.queryByText(despues.memorial)).toBeNull();
});

it('se ven las otras veces, y se vuelve a cualquiera', async () => {
  montar(
    await yaPreparada({
      veces: [
        vez({ id: 'v0', fecha: '2026-11-15', lugar: 'El campamento', comoFue: 'Llovía.' }),
        vez({ comoFue: 'Con calma.' }),
      ],
    }),
  );
  await screen.findByText(despues.veces);
  expect(screen.getByLabelText(COMO_FUE)).toHaveDisplayValue('Con calma.');
  await pulsar(/El campamento/);
  expect(screen.getByLabelText(COMO_FUE)).toHaveDisplayValue('Llovía.');
});

it('se apunta otra vez que se dio, y se puede quitar', async () => {
  const id = await yaPreparada({ veces: [vez()] });
  montar(id);
  await pulsar(despues.otra);
  await escribir(COMO_FUE, 'En casa de Lucas.');
  await waitFor(async () => {
    await act(async () => void fireEvent(screen.getByLabelText(COMO_FUE), 'blur'));
    expect((await comoQuedo(id)).veces).toHaveLength(2);
  });
  await pulsar(despues.quitar.accion);
  await pulsar(despues.quitar.confirmar);
  await pulsar(despues.listo);
  await waitFor(() => expect(alVolver).toHaveBeenCalled());
  expect((await comoQuedo(id)).veces).toEqual([vez()]);
});

it('«Usarla otra vez» se hace desde aquí, y si falla se dice', async () => {
  montar(await yaPreparada({ veces: [vez()] }));
  alUsarOtraVez.mockRejectedValueOnce(new Error('lleno'));
  await pulsar(otraVez.accion);
  expect(await screen.findByText(es.errores.guardar)).toBeOnTheScreen();
  await pulsar(otraVez.accion);
  await waitFor(() => expect(alUsarOtraVez).toHaveBeenCalledTimes(2));
});

it('si no se puede guardar, lo escrito sigue en la pantalla y se dice', async () => {
  montar(await yaPreparada({ veces: [vez()] }));
  await screen.findByText('Hoy');
  jest
    .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValue(new Error('lleno'));
  await escribir(COMO_FUE, 'No se puede perder.');
  await pulsar(despues.listo);
  expect(await screen.findByText(es.errores.guardar)).toBeOnTheScreen();
  expect(screen.getByLabelText(COMO_FUE)).toHaveDisplayValue('No se puede perder.');
  expect(alVolver).not.toHaveBeenCalled();
});
