// Las finanzas, con la aplicación entera y sin conexión: del «+» a las cuentas, a la agenda, al
// buscador y a la papelera.
import { DatabaseSync } from 'node:sqlite';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import { AccessibilityInfo } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrir, abrirPerfil, crear, enInicio, escribir, estaEn, irA, pulsar } from './laAppEntera';

const { comun, finanzas } = es;
const { movimientos, pagos, empezar } = finanzas;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => {
      throw new Error('sin red');
    },
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () =>
  jest.requireActual('@shared/testing/expoSqlite').expoSqliteSobre(() => mockBase),
);

const autenticar = jest.mocked(AutenticacionLocal.authenticateAsync);
let atras: ReturnType<typeof simularBotonAtras>;

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  // Con la hora quieta, un anillo que se llena no acabaría nunca de llenarse.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  atras = simularBotonAtras();
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
  await enInicio();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const dice = (texto: string | RegExp) => screen.findByText(texto);
const titulo = (nombre: string) => screen.findByRole('header', { name: nombre });
const enElMenu = async (accion: string) => {
  await pulsar(comun.masOpciones);
  await pulsar(accion);
};
/** Con el «+» y una frase, como se diría. */
async function decir(frase: string, que: 'gasto' | 'ingreso' = 'gasto'): Promise<void> {
  await crear(que);
  await escribir(movimientos.frase.campo, frase);
}

it('un gasto dicho con una frase se confirma, se encuentra, se borra y vuelve', async () => {
  await decir('Gasté 45.000 pesos en mercado');
  // Nada se guarda sin verlo.
  await dice('$45.000 COP');
  await dice(/Alimentación/);
  await pulsar(movimientos.frase.guardar);
  await estaEn('inicio');
  // Ya las usa: quedan a mano en Inicio, sin ir a elegirlo.
  await screen.findByRole('button', { name: finanzas.titulo });

  // Desde el buscador, se abre él.
  await pulsar(es.inicio.buscar);
  await escribir(es.busqueda.campo, 'mercado');
  await pulsar(/^Mercado/);
  await dice('$45.000');
  await enElMenu(movimientos.uno.eliminar);
  await pulsar(pagos.eliminar.boton);

  await atras.pulsar();
  await atras.pulsar();
  await abrirPerfil();
  await pulsar(es.papelera.titulo);
  await dice('Mercado');
  await pulsar(es.papelera.restaurar);
  await waitFor(() => expect(screen.queryByText('Mercado')).toBeNull());
});

it('por Explorar se entra a llevar las cuentas, y también a lo que enseña la Biblia', async () => {
  await abrir('finanzas');
  await titulo(empezar.moneda.titulo);
  await atras.pulsar();
  await titulo(es.explorar.titulo);

  await pulsar(finanzas.mayordomia.titulo);
  await titulo(finanzas.mayordomia.titulo);
  await pulsar(/^Diligencia/);
  await titulo(finanzas.mayordomia.temas.diligencia.titulo);
  await atras.pulsar();
  await atras.pulsar();
  await titulo(es.explorar.titulo);
});

it('un pago fijo sale en la agenda sin su cifra, y desde ella se apunta', async () => {
  await decir('Gasté 45.000 pesos en mercado');
  await pulsar(movimientos.frase.guardar);
  await estaEn('inicio');
  await pulsar(finanzas.titulo);
  await pulsar(finanzas.resumen.partes.pagos);
  await pulsar(pagos.anadir);
  await pulsar(finanzas.clasesDePago.arriendo);
  await escribir(pagos.escribir.valor, '900000');
  await pulsar(comun.guardar);
  await titulo('Arriendo');

  await irA('agenda');
  // Dice que toca y qué es. La cifra se ve al abrirlo.
  await dice('Arriendo');
  expect(screen.queryByText(/900[.]000/)).toBeNull();
  await pulsar(/^Por pagar, Arriendo/);
  await pulsar(pagos.vez.ya.pago);
  await pulsar(pagos.pagar.apuntar.pago);

  // De vuelta en la agenda, ya no está por pagar.
  await atras.pulsar();
  await estaEn('agenda');
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /^Por pagar, Arriendo/ })).toBeNull(),
  );
});

describe('a mano, en Inicio', () => {
  const { cambiarNombre } = es.inicio.accesos;
  const { gasto, ingreso, peticion } = es.crear;
  const hay = (nombre: string) => screen.queryByRole('button', { name: nombre }) !== null;

  it('antes de llevar cuentas no se habla de dinero; después se apunta desde ahí, y se cambia', async () => {
    await screen.findByRole('button', { name: cambiarNombre });
    expect(hay(gasto.titulo)).toBe(false);
    await decir('Gasté 45.000 pesos en mercado');
    await pulsar(movimientos.frase.guardar);
    await estaEn('inicio');

    // De un toque, y al guardar se sigue en Inicio.
    await pulsar(ingreso.titulo);
    await escribir(movimientos.frase.campo, 'Recibí 2 millones de sueldo');
    await pulsar(movimientos.frase.guardar);
    await waitFor(() => expect(screen.queryByLabelText(movimientos.frase.campo)).toBeNull());
    await enInicio();

    // Pone otra cosa en su lugar, y al volver ya está.
    await pulsar(cambiarNombre);
    await titulo(es.misAccesos.apuntar.titulo);
    await pulsar(ingreso.titulo);
    await pulsar(peticion.titulo);
    await atras.pulsar();
    await enInicio();
    await waitFor(() => expect(hay(ingreso.titulo)).toBe(false));
    expect(hay(gasto.titulo)).toBe(true);
    await pulsar(peticion.titulo);
    await screen.findByLabelText(es.oracion.campoTitulo);
    await pulsar(comun.cerrar);
    await estaEn('inicio');
  });

  it('con su llave puesta, el atajo también la pide', async () => {
    await decir('Gasté 45.000 pesos en mercado');
    await pulsar(movimientos.frase.guardar);
    await estaEn('inicio');
    await pulsar(finanzas.titulo);
    await pulsar(finanzas.resumen.partes.ajustes);
    const llave = await screen.findByRole('switch', { name: finanzas.ajustes.conLlave.titulo });
    await act(async () => void fireEvent(llave, 'valueChange', true));
    await atras.pulsar();
    await atras.pulsar();
    await enInicio();

    autenticar.mockResolvedValue({ success: false, error: 'user_cancel' });
    await pulsar(gasto.titulo);
    await titulo(es.arca.titulo);
    expect(screen.queryByLabelText(movimientos.frase.campo)).toBeNull();
    autenticar.mockResolvedValue({ success: true });
    await pulsar(es.arca.identificarme);
    expect(await screen.findByLabelText(movimientos.frase.campo)).toBeTruthy();
  });
});
