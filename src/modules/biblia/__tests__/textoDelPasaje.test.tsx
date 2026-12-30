// Lo que dice un pasaje citado en otro sitio, y si estará a mano cuando haga falta.
import { act, screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { TextoDelPasaje } from '../components/TextoDelPasaje';
import { usePasajesAMano, versiculosDe, type PasajesAMano } from '../hooks/useTextoDelPasaje';
import { conCuenta, elTexto, noSeLee, pulsar } from './pestanaBiblia';
import { fuera, pedidos } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { pasaje: textos } = es.biblia;
const JUAN = { libro: 'JHN', capitulo: 3, versiculoInicio: 2, versiculoFin: 4 } as const;
const ENTERO = { ...JUAN, versiculoInicio: null, versiculoFin: null } as const;

it('un versículo, varios o el capítulo entero', () => {
  const capitulo = [1, 2, 3, 4, 5].map((numero) => ({
    libro: 'JHN',
    capitulo: 3,
    numero,
    texto: `v${numero}`,
  }));
  const numeros = (cual: Parameters<typeof versiculosDe>[1]) =>
    versiculosDe(capitulo, cual).map(({ numero }) => numero);
  expect(numeros(JUAN)).toEqual([2, 3, 4]);
  expect(numeros({ ...JUAN, versiculoFin: null })).toEqual([2]);
  expect(numeros(ENTERO)).toEqual([1, 2, 3, 4, 5]);
});

describe('leerlo donde se cita', () => {
  it('solo lo citado, y de qué traducción es', async () => {
    renderizar(conCuenta(<TextoDelPasaje pasaje={JUAN} />));
    expect(await elTexto('t1 JHN 3', 2)).toBeOnTheScreen();
    expect(await elTexto('t1 JHN 3', 4)).toBeOnTheScreen();
    expect(noSeLee('t1 JHN 3', 1)).toBe(true);
    expect(noSeLee('t1 JHN 3', 5)).toBe(true);
    expect(screen.getByText(/Traducción t1/)).toBeOnTheScreen();
  });

  it('de un capítulo largo se ve el principio, y el resto al pedirlo', async () => {
    renderizar(conCuenta(<TextoDelPasaje pasaje={ENTERO} comoMucho={4} />));
    await elTexto('t1 JHN 3', 4);
    expect(noSeLee('t1 JHN 3', 5)).toBe(true);
    await pulsar(textos.entero_other.replace('{{count}}', '12'));
    expect(await elTexto('t1 JHN 3', 12)).toBeOnTheScreen();
  });

  it('sin conexión ni Biblia se dice, y al volver se abre', async () => {
    fuera.hayRed = false;
    renderizar(conCuenta(<TextoDelPasaje pasaje={JUAN} />));
    const reintentar = await screen.findByRole('button', { name: es.comun.reintentar });
    expect(reintentar).toBeOnTheScreen();
    fuera.hayRed = true;
    await pulsar(es.comun.reintentar);
    expect(await elTexto('t1 JHN 3', 2)).toBeOnTheScreen();
  });

  it('el que no trae esa traducción lo dice', async () => {
    renderizar(
      conCuenta(<TextoDelPasaje pasaje={{ ...JUAN, versiculoInicio: 90, versiculoFin: 91 }} />),
    );
    expect(await screen.findByText(textos.noLoTrae)).toBeOnTheScreen();
  });
});

describe('tenerlos a mano', () => {
  let aMano: PasajesAMano | undefined;
  const LOS_DOS = [JUAN, { ...JUAN, versiculoInicio: 8, versiculoFin: null }];
  function Mirar() {
    aMano = usePasajesAMano(LOS_DOS);
    return null;
  }
  beforeEach(() => void (aMano = undefined));

  it('los pide ya, una vez cada capítulo, y dice si se abren', async () => {
    renderizar(conCuenta(<Mirar />));
    await waitFor(() =>
      expect(aMano).toEqual({ mirando: false, seAbren: true, sinConexion: false }),
    );
    expect(pedidos.filter((uno) => uno === 't1 JHN 3')).toHaveLength(1);
  });

  it('sin red y sin Biblia, que no se abren', async () => {
    fuera.hayRed = false;
    renderizar(conCuenta(<Mirar />));
    await waitFor(() =>
      expect(aMano).toEqual({ mirando: false, seAbren: false, sinConexion: false }),
    );
    await act(async () => undefined);
  });
});
