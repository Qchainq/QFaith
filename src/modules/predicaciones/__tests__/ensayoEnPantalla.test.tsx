// El ensayo: con lo mismo que se tendrá delante, y al acabar cuánto duró cada parte.
import { act, screen, waitFor } from '@testing-library/react-native';

import { cuenta, pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import es from '@shared/i18n/locales/es.json';
import { useEstadoLectura } from '@shared/services/seguridad/lectura';

import { PantallaEnsayo } from '../screens/PantallaEnsayo';
import {
  comoQuedo,
  montarCon,
  pararElReloj,
  PARTES,
  pasan,
  tocarEn,
  yaPreparada,
} from './tallerEnMarcha';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { ensayo, pulpito } = es.predicaciones;
const alIr = jest.fn();
const alVolver = jest.fn();
const montar = (id: string) =>
  montarCon(id, (una) => (
    <PantallaEnsayo
      predicacion={una}
      letra={1}
      alCambiarLetra={jest.fn()}
      alTocar={jest.fn()}
      alIr={alIr}
      alVolver={alVolver}
    />
  ));
const hayTexto = (texto: string | RegExp) => screen.queryAllByText(texto).length > 0;

beforeEach(() => {
  jest.clearAllMocks();
  pararElReloj();
  act(() => useEstadoLectura.setState({ sinApagarse: true, leyendo: false }));
});

it('al acabar dice cuánto duró cada parte junto a lo previsto, y se puede poner como lo previsto', async () => {
  const id = await yaPreparada();
  montar(id);
  expect(await screen.findByText(ensayo.invita)).toBeOnTheScreen();
  await pulsar(ensayo.empezar);
  await pasan(65);
  await tocarEn('derecha', PARTES[0]!.texto);
  await pasan(100);
  await pulsar(es.comun.cerrar);
  await pulsar(pulpito.terminar.si.ensayo);

  expect(await screen.findByText('2:45')).toBeOnTheScreen();
  expect(hayTexto('1:05')).toBe(true);
  expect(hayTexto('Previsto: 4 min')).toBe(true);
  // Por la última no se pasó, y no se dice nada más.
  expect(hayTexto(ensayo.sinPasar)).toBe(true);
  expect((await comoQuedo(id)).ensayos).toHaveLength(1);

  await pulsar(ensayo.ponerlos);
  expect(await screen.findByText(ensayo.yaPuestos)).toBeOnTheScreen();
  const { bloques } = await comoQuedo(id);
  // Con sus segundos, para que sumen lo que duró. La que no se dio se queda con el suyo.
  expect(bloques.map(({ minutos }) => minutos)).toEqual([65 / 60, 100 / 60, 3]);
});

it('salir a medias no lo guarda ni saca de la parada', async () => {
  const id = await yaPreparada();
  montar(id);
  await pulsar(ensayo.empezar);
  await pasan(20);
  await pulsar(es.comun.cerrar);
  expect(await screen.findByText(ensayo.invita)).toBeOnTheScreen();
  expect(alVolver).not.toHaveBeenCalled();
  expect((await comoQuedo(id)).ensayos).toEqual([]);
});

it('si no se puede guardar, se dice y el tiempo sigue ahí', async () => {
  const id = await yaPreparada();
  montar(id);
  await pulsar(ensayo.empezar);
  await pasan(90);
  const sinSitio = jest
    .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValue(new Error('lleno'));
  await pulsar(es.comun.cerrar);
  await pulsar(pulpito.terminar.si.ensayo);
  expect(await screen.findByText(es.errores.guardar)).toBeOnTheScreen();
  expect(hayTexto('Llevas 1:30.')).toBe(true);
  sinSitio.mockRestore();
  await pulsar(pulpito.terminar.si.ensayo);
  await waitFor(async () => expect((await comoQuedo(id)).ensayos).toHaveLength(1));
});

it('se miran los anteriores, del último al primero', async () => {
  const de = (fecha: string, segundos: number) => ({
    fecha,
    segundos,
    porBloque: [{ id: 'uno', segundos }],
  });
  const id = await yaPreparada({
    ensayos: [de('2027-01-08T15:00:00.000Z', 1500), de('2027-01-09T15:00:00.000Z', 1260)],
  });
  montar(id);
  await screen.findByText(ensayo.anteriores);
  // El último, arriba: lo que duró y su primera parte. Y además en la lista.
  expect(screen.getAllByText('21:00')).toHaveLength(3);
  expect(screen.getAllByText('25:00')).toHaveLength(1);
  await pulsar(/25:00/);
  expect(screen.getAllByText('25:00')).toHaveLength(3);
  expect(screen.getByText(ensayo.otraVez)).toBeOnTheScreen();
});

it('sin nada que decir todavía, lleva al bosquejo', async () => {
  montar(await yaPreparada({ bloques: [], idea: '', pasajes: [] }));
  await pulsar(ensayo.irAlBosquejo);
  expect(alIr).toHaveBeenCalledWith('bosquejo');
});

it('solo con la idea se puede ensayar, y no se habla de los tiempos de las partes', async () => {
  const id = await yaPreparada({ bloques: [], idea: 'Conoce a cada una' });
  montar(id);
  await pulsar(ensayo.empezar);
  expect(hayTexto('Conoce a cada una')).toBe(true);
  await pasan(70);
  await pulsar(pulpito.terminar.accion);
  await pulsar(pulpito.terminar.si.ensayo);
  expect(await screen.findByText('1:10')).toBeOnTheScreen();
  expect(screen.queryByText(ensayo.ponerlos)).toBeNull();
});
