// Quien llega aquí tiene la cuenta a medio crear. Cada fallo tiene que decir qué pasa y dejar
// una salida: otro código, haberlo confirmado ya, o corregir el correo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ErrorApp, type CategoriaError } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaConfirmarCorreo } from '../PantallaConfirmarCorreo';

const { autenticacion, errores, comun } = es;
const { confirmarCorreo, recuperar, cambiarCorreo } = autenticacion;
const CORREO = 'ana@ejemplo.invalid';

function montar({ enviado = true } = {}) {
  const acciones = {
    alConfirmar: jest.fn(async (_codigo: string) => undefined),
    alDecirQueYaEsta: jest.fn(async () => undefined),
    alPedirOtro: jest.fn(async () => undefined),
    alCorregirCorreo: jest.fn(),
    alOlvidarContrasena: jest.fn(),
    alVolver: jest.fn(),
  };
  renderizar(<PantallaConfirmarCorreo correo={CORREO} enviado={enviado} {...acciones} />);
  return acciones;
}

const boton = (name: string) => screen.getByRole('button', { name });
const inactivo = (name: string) => boton(name).props.accessibilityState?.disabled === true;
const campo = () => screen.getByLabelText(recuperar.codigo);
const pulsar = async (name: string) => act(async () => fireEvent.press(boton(name)));

const fallo = (claveMensaje: string, categoria: CategoriaError = 'autenticacion') =>
  new ErrorApp({ codigo: 'X', categoria, claveMensaje, puedeReintentarse: false });

it('dice a qué correo se ha mandado, y entrega el código sin espacios', async () => {
  const { alConfirmar } = montar();
  expect(screen.getByText(new RegExp(`Hemos enviado un código a ${CORREO}`))).toBeTruthy();
  expect(screen.getByText(/correo no deseado/)).toBeTruthy();
  expect(inactivo(cambiarCorreo.confirmar)).toBe(true);

  fireEvent.changeText(campo(), ' 123 456 ');
  await pulsar(cambiarCorreo.confirmar);

  expect(alConfirmar).toHaveBeenCalledWith('123456');
});

it('a quien vuelve otro día no le dice que se ha mandado uno, sino cómo pedirlo', () => {
  montar({ enviado: false });

  expect(screen.queryByText(/Hemos enviado/)).toBeNull();
  const texto = screen.getByText(new RegExp(`${CORREO} está sin confirmar`));
  expect(texto).toHaveTextContent(new RegExp(`«${recuperar.otroCodigo}»`));
});

it('el teléfono sabe que es un código de un solo uso', () => {
  montar();

  expect(campo().props).toMatchObject({
    keyboardType: 'number-pad',
    textContentType: 'oneTimeCode',
    autoComplete: 'one-time-code',
  });
});

it.each(['12345', 'abcdef', '12345678901'])('con «%s» no deja continuar', async (codigo) => {
  const { alConfirmar } = montar();
  fireEvent.changeText(campo(), codigo);
  expect(screen.queryByText(autenticacion.codigoInvalido)).toBeNull();

  await pulsar(cambiarCorreo.confirmar);

  expect(screen.getByText(autenticacion.codigoInvalido)).toBeTruthy();
  expect(alConfirmar).not.toHaveBeenCalled();
});

it.each([
  [fallo('errores.cuenta.codigoNoValido'), errores.cuenta.codigoNoValido],
  [fallo('errores.sinConexion', 'conectividad'), errores.cuenta.sinConexion],
  // Nunca el detalle técnico, que puede llevar el correo dentro.
  [new Error(`auth: ${CORREO}`), errores.generico],
])('si no se puede confirmar lo dice y conserva lo escrito', async (causa, texto) => {
  const { alConfirmar } = montar();
  alConfirmar.mockRejectedValueOnce(causa);
  fireEvent.changeText(campo(), '123456');

  await pulsar(cambiarCorreo.confirmar);

  expect(screen.getByText(texto)).toBeTruthy();
  expect(campo().props.value).toBe('123456');
  expect(inactivo(cambiarCorreo.confirmar)).toBe(false);
});

it('pedir otro quita el error y deja el campo listo para el nuevo', async () => {
  const { alConfirmar, alPedirOtro } = montar();
  alConfirmar.mockRejectedValueOnce(fallo('errores.cuenta.codigoNoValido'));
  fireEvent.changeText(campo(), '123456');
  await pulsar(cambiarCorreo.confirmar);

  await pulsar(recuperar.otroCodigo);

  expect(alPedirOtro).toHaveBeenCalledTimes(1);
  expect(screen.getByText(recuperar.reenviado)).toBeTruthy();
  expect(screen.queryByText(errores.cuenta.codigoNoValido)).toBeNull();
  expect(campo().props.value).toBe('');
});

it('si no se puede pedir otro, no dice que se ha enviado', async () => {
  const { alPedirOtro } = montar();
  alPedirOtro.mockRejectedValueOnce(fallo('errores.cuenta.correoNoEnviado'));
  fireEvent.changeText(campo(), '123456');

  await pulsar(recuperar.otroCodigo);

  expect(screen.getByText(errores.cuenta.correoNoEnviado)).toBeTruthy();
  expect(screen.queryByText(recuperar.reenviado)).toBeNull();
  expect(campo().props.value).toBe('123456');
});

it('quien ya lo ha confirmado no necesita código, y si aún no consta se le dice', async () => {
  const { alDecirQueYaEsta, alConfirmar } = montar();
  alDecirQueYaEsta.mockRejectedValueOnce(fallo('autenticacion.confirmarCorreo.todaviaNo'));

  await pulsar(confirmarCorreo.yaConfirmado);

  expect(screen.getByText(confirmarCorreo.todaviaNo)).toBeTruthy();
  await pulsar(confirmarCorreo.yaConfirmado);
  expect(alDecirQueYaEsta).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(confirmarCorreo.todaviaNo)).toBeNull();
  expect(alConfirmar).not.toHaveBeenCalled();
});

it('si solo queda elegir otra contraseña lleva a hacerlo, y con otro fallo no lo ofrece', async () => {
  const { alConfirmar, alOlvidarContrasena } = montar();
  const olvide = () => screen.queryByRole('button', { name: autenticacion.olvideContrasena });
  alConfirmar.mockRejectedValueOnce(fallo('errores.servidor', 'servidor'));
  fireEvent.changeText(campo(), '123456');
  await pulsar(cambiarCorreo.confirmar);
  expect(olvide()).toBeNull();

  alConfirmar.mockRejectedValueOnce(fallo('autenticacion.confirmarCorreo.faltaContrasena'));
  await pulsar(cambiarCorreo.confirmar);

  expect(screen.getByText(confirmarCorreo.faltaContrasena)).toBeTruthy();
  await pulsar(autenticacion.olvideContrasena);
  expect(alOlvidarContrasena).toHaveBeenCalledTimes(1);
});

it('pedir otro código no impide volver: no hay nada que se quede a medias', async () => {
  const { alPedirOtro, alVolver } = montar();
  let acabar = (): void => undefined;
  alPedirOtro.mockReturnValueOnce(
    new Promise((resolver) => {
      acabar = () => resolver(undefined);
    }),
  );
  fireEvent.press(boton(recuperar.otroCodigo));

  await waitFor(() => expect(inactivo(confirmarCorreo.yaConfirmado)).toBe(true));
  expect(inactivo(comun.volver)).toBe(false);
  fireEvent.press(boton(comun.volver));
  expect(alVolver).toHaveBeenCalledTimes(1);
  await act(async () => acabar());
});

it('mientras confirma no se puede hacer otra cosa, y se sabe que está en ello', async () => {
  const { alConfirmar } = montar();
  let acabar = (): void => undefined;
  alConfirmar.mockReturnValueOnce(
    new Promise((resolver) => {
      acabar = () => resolver(undefined);
    }),
  );
  fireEvent.changeText(campo(), '123456');
  fireEvent.press(boton(cambiarCorreo.confirmar));
  // El segundo toque gastaría otra vez el mismo código.
  fireEvent.press(boton(cambiarCorreo.confirmar));

  await waitFor(() => expect(inactivo(recuperar.otroCodigo)).toBe(true));
  for (const otro of [confirmarCorreo.yaConfirmado, cambiarCorreo.otraVez, comun.volver]) {
    expect(inactivo(otro)).toBe(true);
  }
  expect(campo().props.editable).toBe(false);
  expect(screen.getByText(es.seguridad.generandoClaves)).toBeTruthy();
  expect(alConfirmar).toHaveBeenCalledTimes(1);
  await act(async () => acabar());
});

it('si el correo estaba mal se vuelve a escribir, y volver es otra cosa', () => {
  const { alCorregirCorreo, alVolver } = montar();

  fireEvent.press(boton(cambiarCorreo.otraVez));
  expect(alCorregirCorreo).toHaveBeenCalledTimes(1);
  expect(alVolver).not.toHaveBeenCalled();

  fireEvent.press(boton(comun.volver));
  expect(alVolver).toHaveBeenCalledTimes(1);
});
