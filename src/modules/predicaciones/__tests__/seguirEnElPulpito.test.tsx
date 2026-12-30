// La aplicación se cerró a mitad de una predicación: al abrirla se va a ella, y a nada más.
import { act, screen, waitFor } from '@testing-library/react-native';

import { conCuenta, cuenta, pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import es from '@shared/i18n/locales/es.json';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { renderizar } from '@shared/testing/renderizar';

import { useSeguirEnElPulpito } from '../hooks/useSeguirEnElPulpito';
import { CLAVE_DEL_CRONOMETRO, claveDelPulpito } from '../models/clave';
import { empezar, pausar, type Cronometro } from '../models/cronometro';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { PredicacionesContenedor } from '../screens/PredicacionesContenedor';
import {
  elRepositorio,
  LAS_ONCE,
  losBorradores,
  pararElReloj,
  PARTES,
  yaPreparada,
} from './tallerEnMarcha';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const alSeguir = jest.fn();
function AlAbrir({ listo = true }: { readonly listo?: boolean }) {
  useSeguirEnElPulpito(listo, alSeguir);
  return null;
}
const MINUTO = 60_000;
const enMarcha = (predicacionId: string, para: Cronometro['para'] = 'pulpito'): Cronometro =>
  empezar({ predicacionId, para, bloqueId: 'dos' }, Date.parse(LAS_ONCE));
const seGuardo = (cronometro: Cronometro) =>
  losBorradores().guardar(
    { tipo: TIPO_PREDICACION, clave: CLAVE_DEL_CRONOMETRO },
    { partida: cronometro, valores: cronometro },
  );
/** Da tiempo a que se mire de verdad. */
const yaHaMirado = () => act(async () => void (await new Promise((l) => setTimeout(l, 150))));

beforeEach(() => {
  jest.clearAllMocks();
  pararElReloj();
});

it('se vuelve a ella, una sola vez y cuando ya se puede', async () => {
  const id = await yaPreparada();
  await seGuardo(enMarcha(id));
  jest.setSystemTime(Date.parse(LAS_ONCE) + 2 * MINUTO);
  const { rerender } = renderizar(conCuenta(<AlAbrir listo={false} />));
  await yaHaMirado();
  expect(alSeguir).not.toHaveBeenCalled();
  rerender(conCuenta(<AlAbrir />));
  await waitFor(() => expect(alSeguir).toHaveBeenCalledWith(id));
  rerender(conCuenta(<AlAbrir listo={false} />));
  rerender(conCuenta(<AlAbrir />));
  await yaHaMirado();
  expect(alSeguir).toHaveBeenCalledTimes(1);
});

it.each([
  ['nada', async () => undefined],
  ['un ensayo, que no hay prisa', async (id: string) => seGuardo(enMarcha(id, 'ensayo'))],
  [
    'una que se quedó olvidada',
    async (id: string) => {
      await seGuardo(enMarcha(id));
      jest.setSystemTime(Date.parse(LAS_ONCE) + 300 * MINUTO);
    },
  ],
  [
    'una que ya no está',
    async (id: string) => {
      await seGuardo(enMarcha(id));
      await elRepositorio().eliminar(id);
    },
  ],
])('si había %s, se entra por donde siempre', async (_que, preparar) => {
  await preparar(await yaPreparada());
  renderizar(conCuenta(<AlAbrir />));
  await yaHaMirado();
  expect(alSeguir).not.toHaveBeenCalled();
});

it('si no se puede leer, se entra por donde siempre', async () => {
  const id = await yaPreparada();
  await seGuardo(enMarcha(id));
  jest.spyOn(cuenta.sincronizacion.almacen, 'obtenerBorrador').mockRejectedValue(new Error('roto'));
  renderizar(conCuenta(<AlAbrir />));
  await yaHaMirado();
  expect(alSeguir).not.toHaveBeenCalled();
});

it('se abre donde se iba, en pausa si lo estaba, y al salir se está en su camino', async () => {
  const id = await yaPreparada();
  await seGuardo(pausar(enMarcha(id), Date.parse(LAS_ONCE) + 90_000));
  jest.setSystemTime(Date.parse(LAS_ONCE) + 20 * MINUTO);
  renderizar(
    conCuenta(
      <ProveedorNotificaciones
        servicio={crearServicioNotificaciones(puertoDePrueba('sinDecidir').puerto)}
      >
        <PredicacionesContenedor porSeguir={{ clave: claveDelPulpito(id) }} />
      </ProveedorNotificaciones>,
    ),
  );
  const { pulpito } = es.predicaciones;
  expect(await screen.findByText(PARTES[1]!.texto)).toBeOnTheScreen();
  expect(screen.getByText('1:30')).toBeOnTheScreen();
  expect(screen.getByText(pulpito.enPausa)).toBeOnTheScreen();
  await pulsar(es.comun.cerrar);
  await pulsar(pulpito.terminar.sinApuntar);
  expect(screen.queryByText(PARTES[1]!.texto)).toBeNull();
  expect((await screen.findAllByText('El buen pastor')).length).toBeGreaterThan(0);
});
