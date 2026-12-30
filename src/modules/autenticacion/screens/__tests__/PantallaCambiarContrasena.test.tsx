// Quien cambia la contraseña tiene que acabar sabiendo cuál vale. Y lo que falle
// tiene que decir qué pasa sin borrar lo que ya había escrito.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ErrorApp, type CategoriaError } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import type { ResultadoDelCambio } from '../../use-cases/cambiarContrasena';
import { PantallaCambiarContrasena } from '../PantallaCambiarContrasena';

const { cambiar: textos } = es.autenticacion;
const ACTUAL = 'lámpara violín montaña';
const NUEVA = 'puente cometa naranja';

const alCambiar = jest.fn();
const alVolver = jest.fn();
beforeEach(() => {
  alCambiar.mockReset().mockResolvedValue('hecho');
  alVolver.mockReset();
  renderizar(
    <PantallaCambiarContrasena
      correo="margarita@ejemplo.invalid"
      alCambiar={alCambiar}
      alVolver={alVolver}
    />,
  );
});

const boton = (name: string) => screen.getByRole('button', { name });
const pulsar = (name = textos.cambiar) => fireEvent.press(boton(name));
const escribir = (etiqueta: string, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(etiqueta), texto);
const rellenar = (actual = ACTUAL, nueva = NUEVA) => {
  escribir(textos.actual, actual);
  escribir(textos.nueva, nueva);
};
const fallo = (claveMensaje: string, categoria: CategoriaError = 'autenticacion') =>
  new ErrorApp({ codigo: 'X', categoria, claveMensaje, puedeReintentarse: false });

it('dice antes lo que va a pasar, y qué hacer si no recuerda la actual', () => {
  expect(screen.getByText(textos.quePasa)).toBeTruthy();
  expect(screen.getByText(textos.noLaRecuerdas)).toBeTruthy();
  expect(screen.getByText(es.autenticacion.nadieTexto)).toBeTruthy();
  expect(boton(textos.cambiar).props.accessibilityState.disabled).toBe(true);
});

it('la cambia y lo dice', async () => {
  rellenar();
  pulsar();

  expect(await screen.findByText(textos.hecho)).toBeTruthy();
  expect(screen.getByText(textos.enLosOtros)).toBeTruthy();
  expect(alCambiar.mock.calls).toEqual([[{ actual: ACTUAL, nueva: NUEVA }]]);
  pulsar(textos.listo);
  expect(alVolver).toHaveBeenCalledTimes(1);
});

it('si falta un paso lo dice sin alarmar', async () => {
  alCambiar.mockResolvedValue('faltaSubir');
  rellenar();
  pulsar();

  expect(await screen.findByText(textos.faltaSubir)).toBeTruthy();
});

it('si no se sabe, no dice que esté hecho', async () => {
  alCambiar.mockResolvedValue('noSeSabe');
  rellenar();
  pulsar();

  expect(await screen.findByText(textos.noSeSabe)).toBeTruthy();
  expect(screen.queryByText(textos.enLosOtros)).toBeNull();
});

it.each([
  ['corta', es.autenticacion.contrasenaCorta],
  ['contraseña2026', es.autenticacion.contrasenaFacil],
  // Hecha con su correo, que es lo primero que probaría cualquiera.
  ['margarita2026', es.autenticacion.contrasenaFacil],
  [ACTUAL, textos.esLaMisma],
  // La misma, escrita como la mandan otros teclados.
  [ACTUAL.normalize('NFD'), textos.esLaMisma],
])('con «%s» no la cambia y dice por qué', (nueva, motivo) => {
  rellenar(ACTUAL, nueva);
  expect(screen.queryByText(motivo)).toBeNull();
  pulsar();

  expect(screen.getByText(motivo)).toBeTruthy();
  expect(alCambiar).not.toHaveBeenCalled();
});

it('al salir del campo ya dice si no vale', () => {
  escribir(textos.nueva, 'corta');
  fireEvent(screen.getByLabelText(textos.nueva), 'blur');

  expect(screen.getByText(es.autenticacion.contrasenaCorta)).toBeTruthy();
});

it('si la actual no es, lo dice en su campo hasta que se corrige', async () => {
  alCambiar.mockRejectedValueOnce(fallo('autenticacion.cambiar.noEsLaActual'));
  rellenar('otra');
  pulsar();
  expect(await screen.findByText(textos.noEsLaActual)).toBeTruthy();
  expect(screen.getByLabelText(textos.nueva).props.value).toBe(NUEVA);

  escribir(textos.actual, ACTUAL);
  expect(screen.queryByText(textos.noEsLaActual)).toBeNull();
  pulsar();
  expect(await screen.findByText(textos.hecho)).toBeTruthy();
});

it.each([
  [fallo('errores.cuenta.sinConexion'), es.errores.cuenta.sinConexion],
  // Se cortó a mitad: no se ha cambiado nada, ni se cambiará sola más tarde.
  [fallo('errores.sinConexion', 'conectividad'), es.errores.cuenta.sinConexion],
  [new Error('connect ECONNREFUSED'), es.errores.generico],
])('si falla lo explica y deja volver a intentarlo', async (causa, texto) => {
  alCambiar.mockRejectedValueOnce(causa);
  rellenar();
  pulsar();
  expect(await screen.findByText(texto)).toBeTruthy();
  expect(screen.getByLabelText(textos.actual).props.value).toBe(ACTUAL);

  pulsar();
  expect(await screen.findByText(textos.hecho)).toBeTruthy();
});

it('mientras tanto avisa de que tarda, y no se puede salir ni pulsar dos veces', async () => {
  let terminar: (como: ResultadoDelCambio) => void = () => undefined;
  alCambiar.mockReturnValue(new Promise((resolver) => (terminar = resolver)));
  rellenar();
  pulsar();
  expect(screen.getByText(textos.cambiando)).toBeTruthy();

  pulsar();
  fireEvent.press(boton(es.comun.volver));
  expect(alVolver).not.toHaveBeenCalled();
  expect(alCambiar).toHaveBeenCalledTimes(1);

  await act(async () => terminar('hecho'));
  await waitFor(() => expect(screen.getByText(textos.hecho)).toBeTruthy());
});
