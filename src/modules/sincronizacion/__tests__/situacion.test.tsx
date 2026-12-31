// La línea que dice dónde está lo escrito. Lo que importa es que no diga que algo ha
// llegado cuando no ha llegado.
import { renderHook, screen } from '@testing-library/react-native';
import { create } from 'zustand';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { renderizar } from '@shared/testing/renderizar';

import { LineaDeSincronizacion } from '../components/LineaDeSincronizacion';
import {
  useSituacionDeSincronizacion,
  type SituacionDeSincronizacion,
} from '../hooks/useSituacionDeSincronizacion';

const PARTIDA = { seSabe: true, encendida: true, soloConWifi: false, hayWifi: false };
const mockAjustes = create(() => PARTIDA);
jest.mock('@modules/perfil/hooks/usePerfil', () => ({ useCopiaEnLaNube: () => mockAjustes() }));
jest.mock('@shared/services/red/wifi', () => ({
  useHayWifi: (mirar: boolean) => mockAjustes().hayWifi && mirar,
}));

const AHORA = '2026-08-03T13:30:00.000Z';
const estado = () => useEstadoSincronizacion.getState();
const situacion = () => renderHook(() => useSituacionDeSincronizacion('ana')).result.current;
const sincronizada = () => estado().terminar({ enviados: 0, recibidos: 0, instante: AHORA });

beforeEach(() => {
  mockAjustes.setState(PARTIDA);
  estado().reiniciar();
});

it('sin saber todavía nada, no dice nada', () => {
  expect(situacion()).toBeNull();
  mockAjustes.setState({ seSabe: false, encendida: false });
  // Un teléfono recién estrenado no tiene la copia apagada: aún no lo sabe.
  expect(situacion()).toBeNull();
});

it('al día, con la hora de la última vez', () => {
  sincronizada();
  expect(situacion()).toEqual({ en: 'alDia', desde: AHORA });
});

it('lo que está por subir manda sobre cuándo fue la última vez', () => {
  sincronizada();
  estado().anotarPorSubir(true);
  expect(situacion()).toEqual({ en: 'pendiente' });

  estado().fallar('errores.sinConexion');
  expect(situacion()).toEqual({ en: 'pendiente' });
});

it('solo dice que sincroniza cuando hay algo que mover', () => {
  estado().comenzar();
  expect(situacion()).toEqual({ en: 'sincronizando' });

  sincronizada();
  estado().comenzar();
  expect(situacion()).toEqual({ en: 'alDia', desde: AHORA });

  estado().anotarPorSubir(true);
  expect(situacion()).toEqual({ en: 'sincronizando' });
});

it('distingue no tener red de que algo falle', () => {
  sincronizada();
  estado().fallar('errores.sinConexion');
  expect(situacion()).toEqual({ en: 'sinConexion' });
  estado().fallar('errores.servidor');
  expect(situacion()).toEqual({ en: 'error' });
});

it('con la copia apagada, o esperando a una wifi, lo dice aunque antes fuera bien', () => {
  sincronizada();
  mockAjustes.setState({ soloConWifi: true });
  expect(situacion()).toEqual({ en: 'esperaWifi' });
  mockAjustes.setState({ hayWifi: true });
  expect(situacion()).toEqual({ en: 'alDia', desde: AHORA });
  mockAjustes.setState({ encendida: false });
  expect(situacion()).toEqual({ en: 'apagada' });
});

it('en un teléfono nuevo, que falte lo de la nube va antes que lo demás', () => {
  estado().anotarPorTraer('fallo');
  estado().fallar('errores.sinConexion');
  expect(situacion()).toEqual({ en: 'porTraer', por: 'fallo' });
  mockAjustes.setState({ encendida: false });
  estado().anotarPorTraer('apagada');
  expect(situacion()).toEqual({ en: 'porTraer', por: 'apagada' });
});

describe('lo que se lee', () => {
  const linea = (situacion: SituacionDeSincronizacion, resto: { corta?: true } = {}) =>
    renderizar(<LineaDeSincronizacion situacion={situacion} ahora={new Date(AHORA)} {...resto} />);

  it.each([
    ['2026-08-03T13:30:00.000Z', 'Sincronizado hoy, 08:30'],
    ['2026-08-03T04:30:00.000Z', 'Sincronizado ayer, 23:30'],
    ['2026-08-01T13:30:00.000Z', 'Sincronizado el sábado, 08:30'],
  ])('la última vez, como se diría', (desde, dicho) => {
    linea({ en: 'alDia', desde });
    expect(screen.getByText(dicho)).toBeTruthy();
  });

  it('que falta algo por traer', () => {
    linea({ en: 'porTraer', por: 'esperaWifi' });
    expect(screen.getByText(es.sincronizacion.porTraer.esperaWifi)).toBeTruthy();
    linea({ en: 'porTraer', por: 'fallo' }, { corta: true });
    expect(screen.getByText(es.sincronizacion.porTraer.corta)).toBeTruthy();
  });

  it('al lado del retrato, lo mismo en menos', () => {
    linea({ en: 'pendiente' }, { corta: true });
    expect(screen.getByText(es.sincronizacion.corta.pendiente)).toBeTruthy();
    linea({ en: 'pendiente' });
    expect(screen.getByText(es.sincronizacion.pendiente)).toBeTruthy();
  });
});
