// Los primeros pasos como los hace quien entra por primera vez, y quien los repite.
import { act, fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import {
  contenido,
  escribirEn,
  estrenar,
  guardadas,
  HOY,
  montar,
  pulsar,
  repositorio,
  sembrar,
} from './montado';

// Las demás pantallas tienen sus pruebas. De la portada interesa a dónde se ha llegado, y desde
// ella se vuelve a los primeros pasos como desde los ajustes.
jest.mock('../screens/resumen', () => {
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  const { useEnFinanzas: enFinanzas } = jest.requireActual<
    typeof import('../services/contextoFinanzas')
  >('../services/contextoFinanzas');
  return {
    PantallaResumen: () => {
      const { ir } = enFinanzas();
      return (
        <Pressable accessibilityRole="button" onPress={() => ir({ nombre: 'primerosPasos' })}>
          <Text>La portada</Text>
        </Pressable>
      );
    },
  };
});

// Los ajustes de quien usa la pantalla fallan una vez cuando se pide.
const mockFalla = { laProxima: false };
jest.mock('../repositories/repositorioFinanzas', () => {
  const real = jest.requireActual<typeof import('../repositories/repositorioFinanzas')>(
    '../repositories/repositorioFinanzas',
  );
  return {
    ...real,
    crearRepositorioFinanzas: (...con: Parameters<typeof real.crearRepositorioFinanzas>) => {
      const suyo = real.crearRepositorioFinanzas(...con);
      return {
        ...suyo,
        cambiarAjustes: async (cambio: Parameters<typeof suyo.cambiarAjustes>[0]) => {
          if (mockFalla.laProxima) {
            mockFalla.laProxima = false;
            throw new Error('sin sitio');
          }
          return suyo.cambiarAjustes(cambio);
        },
      };
    },
  };
});

jest.mock('../screens/deudas', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { EscribirDeuda: () => <Text>Apuntar una deuda</Text> };
});

jest.setTimeout(30_000);
const porEstrenar = (): Promise<unknown> =>
  repositorio.cambiarAjustes((los) => ({ ...los, empezo: null }));

beforeEach(async () => {
  await estrenar();
  act(() => useEstadoSincronizacion.setState({ porTraer: null }));
});

const elegir = async (nombre: RegExp): Promise<void> => {
  const uno = await screen.findByRole('radio', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};

it('tres preguntas, y se sigue por lo que se quiere primero con las cuentas ya puestas', async () => {
  await porEstrenar();
  montar();
  await screen.findByText('¿En qué moneda llevas tus cuentas?');
  expect(screen.getByText(/No lo ve nadie más/)).toBeTruthy();
  await pulsar('Seguir');

  await screen.findByText('¿Dónde está tu dinero?');
  await pulsar('Efectivo');
  await pulsar('Nequi');
  await escribirEn('Cuánto hay en Efectivo', '80000');
  await escribirEn('Cuánto hay en Nequi', '120000');
  expect(screen.getByText(/^Entre todo, \$\s?200\.000$/)).toBeTruthy();
  await pulsar('Seguir');

  await screen.findByText('¿Qué te gustaría hacer primero?');
  await elegir(/Ordenar lo que debo/);
  await pulsar('Empezar');
  await screen.findByText('Apuntar una deuda');

  const { finanzas } = await guardadas();
  expect(finanzas.ajustes).toMatchObject({ empezo: HOY, primero: 'deudas', moneda: 'COP' });
  expect(finanzas.cuentas.map(({ nombre, inicial }) => [nombre, inicial]).sort()).toEqual([
    ['Efectivo', 80_000],
    ['Nequi', 120_000],
  ]);
});

it('volver atrás no pierde lo puesto', async () => {
  await porEstrenar();
  montar();
  await pulsar('Seguir');
  await pulsar('Banco');
  await escribirEn('Cuánto hay en Banco', '5000');
  await pulsar('Volver');
  await screen.findByText('¿En qué moneda llevas tus cuentas?');
  // Con otra moneda, los cinco mil siguen siendo cinco mil.
  await pulsar('Peso mexicano');
  await pulsar('Seguir');
  expect(screen.getByLabelText('Cuánto hay en Banco').props.value).toBe('5,000');
  expect(screen.queryByRole('button', { name: 'Nequi' })).toBeNull();
});

it('saltarlo entero lleva a la portada, guarda lo que se hubiera puesto y no vuelve a salir', async () => {
  await porEstrenar();
  montar();
  await pulsar('Seguir');
  await pulsar('Ahorros');
  await pulsar('Saltar los primeros pasos');
  await screen.findByText('La portada');
  const { finanzas } = await guardadas();
  expect(finanzas.ajustes).toMatchObject({ empezo: HOY, primero: null });
  expect(finanzas.cuentas).toHaveLength(1);
  expect(finanzas.cuentas[0]).toMatchObject({ nombre: 'Ahorros', tipo: 'ahorros', inicial: 0 });
});

it('se puede pasar de largo sin contestar nada', async () => {
  await porEstrenar();
  montar();
  await pulsar('Seguir');
  await pulsar('Seguir sin apuntar cuentas');
  await pulsar('Entrar en mis finanzas');
  await screen.findByText('La portada');
  expect((await guardadas()).finanzas.cuentas).toHaveLength(0);
});

it('si lo suyo puede estar por llegar de la nube, se dice antes de empezar', async () => {
  await porEstrenar();
  montar();
  await screen.findByText('¿En qué moneda llevas tus cuentas?');
  act(() => useEstadoSincronizacion.setState({ porTraer: 'llegando' }));
  await screen.findByText('Lo tuyo todavía no está aquí');
});

it('repetirlos no duplica cuentas, ni cambia cuándo se empezó', async () => {
  await sembrar(contenido.cuenta({ nombre: 'Efectivo', tipo: 'efectivo', inicial: 7_000 }));
  montar();
  await pulsar('La portada');
  await screen.findByText('¿En qué moneda llevas tus cuentas?');
  // No es la primera vez: se sale con la flecha, y no hay nada que saltar.
  expect(screen.queryByRole('button', { name: 'Saltar los primeros pasos' })).toBeNull();
  await pulsar('Seguir');
  await screen.findByText(/Ya tienes apuntado: Efectivo/);
  expect(screen.queryByRole('button', { name: 'Efectivo' })).toBeNull();
  await pulsar('Banco');
  await pulsar('Seguir');
  await pulsar('Entrar en mis finanzas');
  await screen.findByText('La portada');
  const { finanzas } = await guardadas();
  expect(finanzas.cuentas).toHaveLength(2);
  expect(finanzas.cuentas.find(({ nombre }) => nombre === 'Efectivo')?.inicial).toBe(7_000);
  expect(finanzas.ajustes.empezo).toBe('2026-01-01');
});

it('si falla a la mitad lo dice, y al repetirlo no duplica lo que ya se guardó', async () => {
  await porEstrenar();
  montar();
  await pulsar('Seguir');
  await pulsar('Efectivo');
  await pulsar('Seguir');
  mockFalla.laProxima = true;
  await pulsar('Entrar en mis finanzas');
  await screen.findByText(es.errores.guardar);
  expect((await guardadas()).finanzas.cuentas).toHaveLength(1);
  await pulsar('Entrar en mis finanzas');
  await screen.findByText('La portada');
  const { finanzas } = await guardadas();
  expect(finanzas.cuentas).toHaveLength(1);
  expect(finanzas.ajustes.empezo).toBe(HOY);
});
