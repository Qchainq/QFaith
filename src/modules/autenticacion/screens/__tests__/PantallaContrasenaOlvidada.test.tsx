// Quien llega aquí no puede entrar en su cuenta. Cada fallo tiene que decir qué
// pasa y dejar una salida, y nada de lo que se lee debe revelar si ese correo
// tiene cuenta.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ErrorApp, type CategoriaError } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaContrasenaOlvidada } from '../PantallaContrasenaOlvidada';

const { recuperar } = es.autenticacion;
const CORREO = 'ana@ejemplo.invalid';

function montar(correoInicial?: string) {
  const dobles = {
    pedirCodigo: jest.fn(async () => undefined),
    terminar: jest.fn(async () => ({ tipo: 'contrasenaCambiada' }) as const),
    alTerminar: jest.fn(),
    alVolver: jest.fn(),
  };
  const crearRecuperacion = jest.fn(() => ({
    pedirCodigo: dobles.pedirCodigo,
    terminar: dobles.terminar,
  }));
  renderizar(
    <PantallaContrasenaOlvidada
      {...(correoInicial === undefined ? {} : { correoInicial })}
      crearRecuperacion={crearRecuperacion}
      alTerminar={dobles.alTerminar}
      alVolver={dobles.alVolver}
    />,
  );
  return { ...dobles, crearRecuperacion };
}

const boton = (name: string) => screen.getByRole('button', { name });
const inactivo = (name: string) => boton(name).props.accessibilityState?.disabled === true;
const campo = (etiqueta: string) => screen.getByLabelText(etiqueta);

async function llegarAlCodigo(): Promise<void> {
  fireEvent.press(boton('Enviar código'));
  await screen.findByLabelText('Código del correo');
}

function rellenar(codigo = '123456', contrasena = 'una-nueva-larga'): void {
  fireEvent.changeText(campo('Código del correo'), codigo);
  fireEvent.changeText(campo('Contraseña nueva'), contrasena);
}

const fallo = (claveMensaje: string, categoria: CategoriaError = 'autenticacion') =>
  new ErrorApp({ codigo: 'X', categoria, claveMensaje, puedeReintentarse: false });

it('pide el código, cambia la contraseña y entrega el paso siguiente', async () => {
  const { pedirCodigo, terminar, alTerminar, crearRecuperacion } = montar(CORREO);

  await llegarAlCodigo();
  expect(pedirCodigo).toHaveBeenCalledWith(CORREO);
  expect(screen.getByText(new RegExp(`Si hay una cuenta con ${CORREO}`))).toBeTruthy();
  expect(screen.queryByText(/Usa siempre el código más reciente/)).toBeNull();

  rellenar(' 123 456 ');
  fireEvent.press(boton('Cambiar contraseña'));

  await waitFor(() => expect(alTerminar).toHaveBeenCalledWith({ tipo: 'contrasenaCambiada' }));
  expect(terminar).toHaveBeenCalledWith({
    correo: CORREO,
    codigo: '123456',
    contrasena: 'una-nueva-larga',
  });
  // Una sola en toda la visita: es la que recuerda que el código está canjeado.
  expect(crearRecuperacion).toHaveBeenCalledTimes(1);
});

it('explica qué pasa con el contenido antes de cambiarla', async () => {
  montar(CORREO);
  // Antes de empezar, que tenga a mano la anterior: hará falta en un teléfono nuevo.
  expect(screen.getByText(recuperar.anteriorTexto)).toBeTruthy();
  await llegarAlCodigo();

  expect(screen.getByText(recuperar.enEsteTelefono)).toBeTruthy();
  expect(screen.getByText(recuperar.quePasa)).toBeTruthy();
});

it('no deja pedirlo sin un correo válido, y dice por qué', () => {
  const { pedirCodigo } = montar();
  expect(inactivo('Enviar código')).toBe(true);
  expect(inactivo('Ya tengo un código')).toBe(true);

  fireEvent.changeText(campo('Correo electrónico'), 'ana@');
  expect(screen.queryByText('Escribe un correo válido.')).toBeNull();
  fireEvent(campo('Correo electrónico'), 'blur');
  expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();

  fireEvent.press(boton('Enviar código'));
  expect(pedirCodigo).not.toHaveBeenCalled();
  fireEvent.press(boton('Ya tengo un código'));
  expect(screen.queryByLabelText('Código del correo')).toBeNull();
});

it.each(['Enviar código', 'Ya tengo un código'])(
  'al pulsar «%s» con el correo mal escrito, lo dice',
  (nombre) => {
    montar();
    fireEvent.changeText(campo('Correo electrónico'), 'ana@');
    fireEvent.press(boton(nombre));

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
  },
);

it.each([
  ['12345', 'una-nueva-larga', /El código son solo números/],
  ['abcdef', 'una-nueva-larga', /El código son solo números/],
  ['12345678901', 'una-nueva-larga', /El código son solo números/],
  ['123456', 'corta', /al menos 12 caracteres/],
  ['123456', 'contraseña123', /fácil de adivinar/],
])('con «%s» y «%s» no deja continuar', async (codigo, contrasena, mensaje) => {
  const { terminar } = montar(CORREO);
  await llegarAlCodigo();

  expect(inactivo('Cambiar contraseña')).toBe(true);
  rellenar(codigo, contrasena);
  expect(screen.queryByText(mensaje)).toBeNull();
  fireEvent.press(boton('Cambiar contraseña'));

  expect(screen.getByText(mensaje)).toBeTruthy();
  expect(terminar).not.toHaveBeenCalled();
});

it('quien ya tiene un código no necesita pedir otro, y no se le dice que llegará', () => {
  const { pedirCodigo } = montar(CORREO);

  fireEvent.press(boton('Ya tengo un código'));

  expect(campo('Código del correo')).toBeTruthy();
  expect(pedirCodigo).not.toHaveBeenCalled();
  expect(screen.queryByText(/te llegará un código/)).toBeNull();
  expect(screen.getByText(/Escribe el código que te enviamos a/)).toBeTruthy();
});

it.each([
  fallo('errores.cuenta.sinConexion'),
  // No se ha pedido nada: no se puede decir que se hará más tarde.
  fallo('errores.sinConexion', 'conectividad'),
])('si no se puede pedir, lo dice y se queda donde estaba', async (causa) => {
  const { pedirCodigo } = montar(CORREO);
  pedirCodigo.mockRejectedValueOnce(causa);

  fireEvent.press(boton('Enviar código'));

  expect(await screen.findByText(/no hay conexión/)).toBeTruthy();
  expect(campo('Correo electrónico')).toBeTruthy();
  expect(inactivo('Enviar código')).toBe(false);

  // Y el aviso no acompaña al paso siguiente.
  fireEvent.press(boton('Ya tengo un código'));
  expect(screen.queryByText(/no hay conexión/)).toBeNull();
});

it('si el código no vale, conserva lo escrito y deja pedir otro', async () => {
  const { terminar, alTerminar, pedirCodigo } = montar(CORREO);
  terminar.mockRejectedValueOnce(fallo('errores.cuenta.codigoNoValido'));
  await llegarAlCodigo();
  rellenar();

  fireEvent.press(boton('Cambiar contraseña'));
  expect(await screen.findByText(/Ese código no coincide/)).toBeTruthy();
  expect(campo('Contraseña nueva').props.value).toBe('una-nueva-larga');
  expect(alTerminar).not.toHaveBeenCalled();

  fireEvent.press(boton('Enviar otro código'));
  expect(await screen.findByText(/Usa siempre el código más reciente/)).toBeTruthy();
  expect(screen.queryByText(/Ese código no coincide/)).toBeNull();
  expect(pedirCodigo).toHaveBeenCalledTimes(2);
});

it('un fallo inesperado no enseña el detalle técnico', async () => {
  const { terminar } = montar(CORREO);
  terminar.mockRejectedValueOnce(new Error(`auth: ${CORREO}`));
  await llegarAlCodigo();
  rellenar();

  fireEvent.press(boton('Cambiar contraseña'));

  expect(await screen.findByText('Algo no ha salido bien. Inténtalo de nuevo.')).toBeTruthy();
});

it('mientras la cambia no se puede pedir otro código ni volver', async () => {
  // Pedir otro anularía el que se está canjeando.
  const { terminar } = montar(CORREO);
  let acabar = (): void => undefined;
  terminar.mockReturnValueOnce(
    new Promise((resolver) => {
      acabar = () => resolver({ tipo: 'contrasenaCambiada' });
    }),
  );
  await llegarAlCodigo();
  rellenar();
  fireEvent.press(boton('Cambiar contraseña'));

  await waitFor(() => expect(inactivo('Enviar otro código')).toBe(true));
  expect(inactivo('Volver')).toBe(true);
  expect(campo('Código del correo').props.editable).toBe(false);
  await act(async () => acabar());
});

it('la contraseña nueva no se lee en pantalla', async () => {
  montar(CORREO);
  await llegarAlCodigo();

  expect(campo('Contraseña nueva').props.secureTextEntry).toBe(true);
});

it.each([
  ['un aviso', undefined, /Usa siempre el código más reciente/],
  ['un error', 'errores.cuenta.demasiadosIntentos', /Demasiados intentos/],
])('al volver no se lleva %s de este paso', async (_caso, clave, texto) => {
  const { pedirCodigo } = montar(CORREO);
  await llegarAlCodigo();
  if (clave !== undefined) pedirCodigo.mockRejectedValueOnce(fallo(clave));
  fireEvent.press(boton('Enviar otro código'));
  await screen.findByText(texto);

  fireEvent.press(boton('Volver'));

  expect(screen.queryByText(texto)).toBeNull();
});

it('vuelve al correo y, desde ahí, sale', async () => {
  const { alVolver } = montar(CORREO);
  await llegarAlCodigo();

  fireEvent.press(boton('Volver'));
  expect(campo('Correo electrónico').props.value).toBe(CORREO);
  expect(alVolver).not.toHaveBeenCalled();

  fireEvent.press(boton('Volver'));
  expect(alVolver).toHaveBeenCalledTimes(1);
});
