// La línea que dice dónde está lo escrito. Lo que importa es que no diga que algo ha
// llegado cuando no ha llegado.
import { renderHook, screen } from '@testing-library/react-native';
import { create } from 'zustand';

import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { renderizar } from '@shared/testing/renderizar';

import { LineaDeSincronizacion } from '../components/LineaDeSincronizacion';
import { useSituacionDeSincronizacion } from '../hooks/useSituacionDeSincronizacion';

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

it('se lee como una frase', () => {
  renderizar(<LineaDeSincronizacion situacion={{ en: 'alDia', desde: AHORA }} />);
  expect(screen.getByText('Sincronizado el 3 de agosto de 2026 a las 8:30')).toBeTruthy();
});
