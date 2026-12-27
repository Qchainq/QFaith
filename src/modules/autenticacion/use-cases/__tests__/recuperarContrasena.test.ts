// Un código de un solo uso y tres cosas que pueden fallar después de gastarlo:
// que el servidor no acepte la contraseña, que se pierda la respuesta y que no
// se pueda entrar a continuación. En ninguna debe quedarse nadie fuera.
import { crearRecuperacionDeContrasena } from '../recuperarContrasena';

const mockPedir = jest.fn();
const mockCanjear = jest.fn();
const mockCambiar = jest.fn();
const mockEntrar = jest.fn();
const mockDerivar = jest.fn();

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  pedirCodigoDeRecuperacion: (...args: never[]) => mockPedir(...args),
  canjearCodigoDeRecuperacion: (...args: never[]) => mockCanjear(...args),
}));
jest.mock('@shared/services/crypto/contrasena', () => ({
  derivarDeContrasena: (...args: never[]) => mockDerivar(...args),
}));
jest.mock('../accesoACuenta', () => ({
  entrarConLlaves: (...args: never[]) => mockEntrar(...args),
}));

const DEPENDENCIAS = { plataforma: 'ios' as const };
const DATOS = { correo: 'persona@ejemplo.test', codigo: '123456', contrasena: 'una-nueva-larga' };
const llavesDe = (contrasena: string) => ({ secretoDeAcceso: `secreto de ${contrasena}` });
const LISTO = { tipo: 'listo', usuario: { id: 'u', correo: DATOS.correo }, dispositivoId: 'd' };

beforeEach(() => {
  jest.resetAllMocks();
  mockCanjear.mockResolvedValue({ cambiarContrasena: mockCambiar });
  mockEntrar.mockResolvedValue(LISTO);
  mockDerivar.mockImplementation(async ({ contrasena }) => llavesDe(contrasena));
});

it('canjea el código, cambia la contraseña y entra con la nueva', async () => {
  const recuperacion = crearRecuperacionDeContrasena(DEPENDENCIAS);

  await expect(recuperacion.terminar(DATOS)).resolves.toBe(LISTO);

  expect(mockCanjear).toHaveBeenCalledWith({ correo: DATOS.correo, codigo: DATOS.codigo });
  expect(mockDerivar).toHaveBeenCalledWith({
    correo: DATOS.correo,
    contrasena: DATOS.contrasena,
  });
  // Lo que se guarda en el servidor es el secreto, nunca la contraseña.
  expect(mockCambiar).toHaveBeenCalledWith(`secreto de ${DATOS.contrasena}`);
  // Y se entra con lo mismo: volver a derivarla costaría otros tantos segundos.
  expect(mockEntrar).toHaveBeenCalledWith(DEPENDENCIAS, DATOS.correo, llavesDe(DATOS.contrasena));
  expect(mockDerivar).toHaveBeenCalledTimes(1);
});

it('si la contraseña no se acepta, el segundo intento no gasta otro código', async () => {
  mockCambiar.mockRejectedValueOnce(new Error('demasiado común'));
  const recuperacion = crearRecuperacionDeContrasena(DEPENDENCIAS);

  await expect(recuperacion.terminar(DATOS)).rejects.toThrow('demasiado común');
  expect(mockEntrar).not.toHaveBeenCalled();
  await expect(recuperacion.terminar({ ...DATOS, contrasena: 'otra' })).resolves.toBe(LISTO);

  expect(mockCanjear).toHaveBeenCalledTimes(1);
  expect(mockCambiar).toHaveBeenLastCalledWith('secreto de otra');
});

it.each([
  ['otro código', { codigo: '654321' }],
  ['otro correo', { correo: 'otra@ejemplo.test' }],
])('con %s vuelve a canjear', async (_caso, cambio) => {
  mockCambiar.mockRejectedValueOnce(new Error('demasiado común'));
  const recuperacion = crearRecuperacionDeContrasena(DEPENDENCIAS);

  await recuperacion.terminar(DATOS).catch(() => undefined);
  await recuperacion.terminar({ ...DATOS, ...cambio });

  expect(mockCanjear).toHaveBeenCalledTimes(2);
});

it('pedir otro código olvida el que ya se había canjeado', async () => {
  mockCambiar.mockRejectedValueOnce(new Error('demasiado común'));
  const recuperacion = crearRecuperacionDeContrasena(DEPENDENCIAS);
  await recuperacion.terminar(DATOS).catch(() => undefined);

  await recuperacion.pedirCodigo(DATOS.correo);
  await recuperacion.terminar(DATOS);

  expect(mockPedir).toHaveBeenCalledWith(DATOS.correo);
  expect(mockCanjear).toHaveBeenCalledTimes(2);
});

it('un código equivocado no se da por canjeado', async () => {
  mockCanjear.mockRejectedValueOnce(new Error('no coincide'));
  const recuperacion = crearRecuperacionDeContrasena(DEPENDENCIAS);

  await expect(recuperacion.terminar(DATOS)).rejects.toThrow('no coincide');
  // Se dice enseguida, sin hacer esperar a la contraseña.
  expect(mockDerivar).not.toHaveBeenCalled();
  await expect(recuperacion.terminar(DATOS)).resolves.toBe(LISTO);

  expect(mockCanjear).toHaveBeenCalledTimes(2);
});

it('si se cambió pero no se pudo entrar, no parece que haya fallado', async () => {
  mockEntrar.mockRejectedValue(new Error('sin red'));

  await expect(crearRecuperacionDeContrasena(DEPENDENCIAS).terminar(DATOS)).resolves.toEqual({
    tipo: 'contrasenaCambiada',
  });
});
