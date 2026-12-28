// Esperar a que se pueda volver a cifrar.
import { useEstadoSesion } from '../estadoSesion';
import { hastaDesbloquear } from '../hastaDesbloquear';

const MARTA = { id: 'usuario-1', correo: 'marta@ejemplo.invalid' };
const { abrirSesion, bloquear, cerrarSesion } = useEstadoSesion.getState();

beforeEach(() => abrirSesion(MARTA, 'dispositivo-1'));
afterAll(() => cerrarSesion());

it('con la sesión abierta no espera', async () => {
  await expect(hastaDesbloquear()).resolves.toBeUndefined();
});

it.each([
  ['se desbloquea', () => abrirSesion(MARTA, 'dispositivo-1')],
  [
    'se cierra la sesión: entonces fallará por no tener claves, pero no se queda colgado',
    cerrarSesion,
  ],
])('bloqueada, espera hasta que %s', async (_que, salir) => {
  bloquear();
  const alSeguir = jest.fn();
  const espera = hastaDesbloquear().then(alSeguir);
  // Otro cambio con la sesión todavía cerrada.
  useEstadoSesion.setState({ dispositivoId: 'otro' });
  await new Promise((listo) => setTimeout(listo, 5));
  expect(alSeguir).not.toHaveBeenCalled();

  salir();
  await espera;

  expect(alSeguir).toHaveBeenCalledTimes(1);
});
