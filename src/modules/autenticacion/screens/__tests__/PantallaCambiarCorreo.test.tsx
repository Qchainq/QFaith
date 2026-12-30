// Quien cambia el correo tiene que saber en todo momento con cuál se entra, y a cuál
// ha ido cada código.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ErrorApp, type CategoriaError } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import type { EstadoDelCambio } from '../../use-cases/cambiarCorreo';
import { PantallaCambiarCorreo } from '../PantallaCambiarCorreo';

const { cambiarCorreo: textos, cambiar, recuperar } = es.autenticacion;
const ACTUAL = 'ana@ejemplo.invalid';
const NUEVO = 'otra@ejemplo.invalid';
const CONTRASENA = 'lámpara violín montaña';
const con = (texto: string, correo: string) => texto.replace('{{correo}}', correo);

const acciones = { pedir: jest.fn(), pedirOtro: jest.fn(), confirmar: jest.fn() };
const alVolver = jest.fn();
const HECHO: EstadoDelCambio = { tipo: 'hecho', usuario: { id: 'u', correo: NUEVO } };

beforeEach(() => {
  acciones.pedir.mockReset().mockResolvedValue({ tipo: 'porConfirmar' });
  acciones.pedirOtro.mockReset().mockResolvedValue({ tipo: 'porConfirmar' });
  acciones.confirmar.mockReset().mockResolvedValue(HECHO);
  alVolver.mockReset();
});

const pantalla = (porConfirmar: string | null = null, correo = ACTUAL) => (
  <PantallaCambiarCorreo
    correo={correo}
    porConfirmar={porConfirmar}
    acciones={acciones}
    alVolver={alVolver}
  />
);
const boton = (name: string) => screen.getByRole('button', { name });
const pulsar = (name: string) => fireEvent.press(boton(name));
const campo = (etiqueta: string) => screen.getByLabelText(etiqueta);
const escribir = (etiqueta: string, texto: string) => fireEvent.changeText(campo(etiqueta), texto);
const rellenar = (nuevo = NUEVO, contrasena = CONTRASENA) => {
  escribir(textos.nuevo, nuevo);
  escribir(cambiar.actual, contrasena);
};
const fallo = (claveMensaje: string, categoria: CategoriaError = 'autenticacion') =>
  new ErrorApp({ codigo: 'X', categoria, claveMensaje, puedeReintentarse: false });

describe('pedirlo', () => {
  it('dice con cuál se entra ahora y qué va a pasar', () => {
    renderizar(pantalla());
    expect(screen.getByText(con(textos.ahora, ACTUAL))).toBeTruthy();
    expect(screen.getByText(textos.quePasa)).toBeTruthy();
    expect(boton(textos.enviar).props.accessibilityState.disabled).toBe(true);
  });

  it('lo pide como lo guarda el servidor, y pasa a esperar el código', async () => {
    renderizar(pantalla());
    rellenar(' Otra@Ejemplo.invalid ');
    pulsar(textos.enviar);

    expect(await screen.findByText(con(textos.pideCodigo, NUEVO))).toBeTruthy();
    expect(acciones.pedir.mock.calls).toEqual([[{ correo: NUEVO, contrasena: CONTRASENA }]]);
    expect(screen.getByText(textos.mientrasTanto)).toBeTruthy();
  });

  it.each([
    ['no es un correo', es.autenticacion.correoInvalido],
    ['ANA@ejemplo.invalid', textos.esElMismo],
  ])('con «%s» no pide nada y dice por qué', (nuevo, motivo) => {
    renderizar(pantalla());
    rellenar(nuevo);
    expect(screen.queryByText(motivo)).toBeNull();
    pulsar(textos.enviar);

    expect(screen.getByText(motivo)).toBeTruthy();
    expect(acciones.pedir).not.toHaveBeenCalled();
  });

  it('si la contraseña no es, lo dice en su campo hasta que se corrige', async () => {
    acciones.pedir.mockRejectedValueOnce(fallo('autenticacion.cambiar.noEsLaActual'));
    renderizar(pantalla());
    rellenar(NUEVO, 'otra');
    pulsar(textos.enviar);
    expect(await screen.findByText(cambiar.noEsLaActual)).toBeTruthy();
    expect(campo(textos.nuevo).props.value).toBe(NUEVO);

    escribir(cambiar.actual, CONTRASENA);
    expect(screen.queryByText(cambiar.noEsLaActual)).toBeNull();
  });

  it.each([
    [fallo('autenticacion.cambiarCorreo.yaEnUso'), textos.yaEnUso],
    [fallo('errores.sinConexion', 'conectividad'), es.errores.cuenta.sinConexion],
    [new Error(`connect ${NUEVO}`), es.errores.generico],
  ])('si falla lo explica y deja volver a intentarlo', async (causa, texto) => {
    acciones.pedir.mockRejectedValueOnce(causa);
    renderizar(pantalla());
    rellenar();
    pulsar(textos.enviar);
    expect(await screen.findByText(texto)).toBeTruthy();

    pulsar(textos.enviar);
    expect(await screen.findByText(con(textos.pideCodigo, NUEVO))).toBeTruthy();
    expect(screen.queryByText(texto)).toBeNull();
  });

  it('mientras tanto avisa de que tarda, y no se puede salir', async () => {
    let seguir: (como: EstadoDelCambio) => void = () => undefined;
    acciones.pedir.mockReturnValue(new Promise((resolver) => (seguir = resolver)));
    renderizar(pantalla());
    rellenar();
    pulsar(textos.enviar);
    expect(screen.getByText(textos.preparando)).toBeTruthy();
    pulsar(textos.enviar);
    pulsar(es.comun.volver);
    expect(alVolver).not.toHaveBeenCalled();
    expect(acciones.pedir).toHaveBeenCalledTimes(1);

    await act(async () => seguir({ tipo: 'porConfirmar' }));
    await waitFor(() => expect(campo(recuperar.codigo)).toBeTruthy());
  });
});

describe('confirmarlo', () => {
  const confirmar = (codigo = '123 456') => {
    escribir(recuperar.codigo, codigo);
    pulsar(textos.confirmar);
  };

  it('quien vuelve al rato lo encuentra donde lo dejó', async () => {
    const { rerender } = renderizar(pantalla(NUEVO));
    expect(screen.getByText(con(textos.pideCodigo, NUEVO))).toBeTruthy();
    confirmar();

    expect(await screen.findByText(con(textos.hecho, NUEVO))).toBeTruthy();
    expect(acciones.confirmar.mock.calls).toEqual([[{ en: 'nuevo', codigo: '123456' }]]);
    expect(screen.getByText(textos.enLosOtros)).toBeTruthy();
    expect(screen.getByText(textos.avisoDeContrasena)).toBeTruthy();
    // El de ahora ya es el nuevo, y no por eso cambia lo que se está diciendo.
    rerender(pantalla(null, NUEVO));
    expect(screen.getByText(con(textos.hecho, NUEVO))).toBeTruthy();
    pulsar(cambiar.listo);
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('si hacen falta los dos, dice a cuál ha llegado cada uno', async () => {
    acciones.confirmar.mockResolvedValueOnce({ tipo: 'faltaElOtro' });
    renderizar(pantalla(NUEVO));
    confirmar();

    expect(await screen.findByText(con(textos.pideElOtro, ACTUAL))).toBeTruthy();
    expect(campo(recuperar.codigo).props.value).toBe('');
    confirmar('654321');
    expect(await screen.findByText(con(textos.hecho, NUEVO))).toBeTruthy();
    expect(acciones.confirmar).toHaveBeenLastCalledWith({ en: 'actual', codigo: '654321' });
  });

  it('si falta un paso lo dice, sin dar nada por perdido', async () => {
    acciones.confirmar.mockResolvedValue({ tipo: 'faltaTerminar' });
    renderizar(pantalla(NUEVO));
    confirmar();
    expect(await screen.findByText(con(textos.faltaTerminar, NUEVO))).toBeTruthy();
  });

  it('un código que no puede ser no se manda', () => {
    renderizar(pantalla(NUEVO));
    confirmar('12');
    expect(screen.getByText(es.autenticacion.codigoInvalido)).toBeTruthy();
    expect(acciones.confirmar).not.toHaveBeenCalled();
  });

  it('si no vale, se puede pedir otro', async () => {
    acciones.confirmar.mockRejectedValueOnce(fallo('errores.cuenta.codigoNoValido'));
    renderizar(pantalla(NUEVO));
    confirmar();
    expect(await screen.findByText(es.errores.cuenta.codigoNoValido)).toBeTruthy();

    pulsar(recuperar.otroCodigo);
    expect(await screen.findByText(recuperar.reenviado)).toBeTruthy();
    expect(screen.queryByText(es.errores.cuenta.codigoNoValido)).toBeNull();
    expect(campo(recuperar.codigo).props.value).toBe('');
  });

  it('pedir otro estando en el segundo vuelve a empezar por el primero', async () => {
    acciones.confirmar.mockResolvedValueOnce({ tipo: 'faltaElOtro' });
    renderizar(pantalla(NUEVO));
    confirmar();
    await screen.findByText(con(textos.pideElOtro, ACTUAL));
    pulsar(recuperar.otroCodigo);
    expect(await screen.findByText(con(textos.pideCodigo, NUEVO))).toBeTruthy();
  });

  it('se puede volver a escribir el correo, por si iba mal', () => {
    renderizar(pantalla('mal.escrito@ejemplo.invalid'));
    pulsar(textos.otraVez);
    expect(campo(textos.nuevo).props.value).toBe('');
    expect(screen.getByText(con(textos.ahora, ACTUAL))).toBeTruthy();
  });
});
