// Quien recorre lo que se le preparó al decir cómo está ya ha leído y ha orado: el camino lo sabe.
import { act, waitFor } from '@testing-library/react-native';

import { conCuenta, cuenta, USUARIO } from '@modules/biblia/__tests__/pestanaBiblia';
import { crearRepositorioAndado } from '@modules/camino/repositories/repositorioAndado';
import type { PropsPulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import { PulsoConCamino } from '../PulsoConCamino';

const HOY = '2027-01-11';
let mockTerminar: NonNullable<PropsPulsoContenedor['alTerminar']>;
jest.mock('@modules/pulso/screens/PulsoContenedor', () => ({
  PulsoContenedor: ({ alTerminar }: Required<PropsPulsoContenedor>) => {
    mockTerminar = alTerminar as typeof mockTerminar;
    return null;
  },
}));

const loAndado = () =>
  crearRepositorioAndado({
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  }).leer(HOY);

const montar = async () => {
  fingirHoy(`${HOY}T12:00:00.000Z`);
  const alTerminar = jest.fn();
  const nada = () => undefined;
  renderizar(
    conCuenta(
      <PulsoConCamino
        alLeer={nada}
        alApuntarPaso={nada}
        alEscribir={nada}
        alAbrirMiProceso={nada}
        alTerminar={alTerminar}
      />,
    ),
  );
  await waitFor(() => expect(mockTerminar).toBeDefined());
  return alTerminar;
};

it('al llegar al final constan esa lectura y esa oración, y se sale', async () => {
  const alTerminar = await montar();
  await act(async () => mockTerminar('ansioso'));
  expect(alTerminar).toHaveBeenCalledTimes(1);
  await waitFor(async () =>
    expect((await loAndado()).pasados).toEqual(['lee:ansioso', 'ora:ansioso']),
  );
});

it('lo de otro día no es de hoy, y no se apunta', async () => {
  const alTerminar = await montar();
  await act(async () => mockTerminar(null));
  expect(alTerminar).toHaveBeenCalledTimes(1);
  expect((await loAndado()).pasados).toEqual([]);
});
