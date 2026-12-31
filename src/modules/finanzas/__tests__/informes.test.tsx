import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { selectorDeCarpetaExpo } from '@shared/services/storage/selectorDeCarpetaExpo';

import { claveDeParte } from '../models/clave';
import { ultimoALaVista } from '../use-cases/informes';
import { contenido, estrenar, montar, pulsar, repositorio, sembrar } from './montado';

jest.mock('@shared/services/storage/selectorDeCarpetaExpo', () => ({
  selectorDeCarpetaExpo: { elegir: jest.fn() },
}));
jest.mock('@shared/services/keys/almacenSeguro', () => ({
  ...jest.requireActual('@shared/services/keys/almacenSeguro'),
  pedirDesbloqueoBiometrico: jest.fn(),
}));

const elegir = selectorDeCarpetaExpo.elegir as jest.Mock;
const identificarse = pedirDesbloqueoBiometrico as jest.Mock;

beforeEach(async () => {
  await estrenar();
  elegir.mockReset();
  identificarse.mockReset().mockResolvedValue(true);
});

const gasto = (valor: number, dia: string, categoria: string, suyo: object = {}) =>
  contenido.movimiento('gasto', valor, dia, { categoria, ...suyo });
const abrir = () => montar({ clave: claveDeParte('informes') });

async function dosMeses(): Promise<void> {
  await sembrar(contenido.movimiento('ingreso', 2_000_000, '2026-07-01', { categoria: 'salario' }));
  await sembrar(gasto(300_000, '2026-07-03', 'alimentacion'));
  await sembrar(gasto(100_000, '2026-07-28', 'transporte'));
  await sembrar(contenido.movimiento('ingreso', 2_000_000, '2026-08-01', { categoria: 'salario' }));
  await sembrar(gasto(180_000, '2026-08-03', 'alimentacion'));
  await sembrar(gasto(50_000, '2026-08-04', 'generosidad', { dar: 'ofrenda' }));
}

it('la ventana de meses no se mueve al mirar uno de los que ya se ven', () => {
  expect(ultimoALaVista('2026-08', '2026-08-15', 6)).toBe('2026-08');
  expect(ultimoALaVista('2026-03', '2026-08-15', 6)).toBe('2026-08');
  expect(ultimoALaVista('2026-02', '2026-08-15', 6)).toBe('2026-02');
});

describe('los informes', () => {
  it('sin nada apuntado lo dice e invita', async () => {
    abrir();
    expect(await screen.findByText('Aquí verás a dónde va')).toBeOnTheScreen();
    expect(screen.queryByText('Llevarte tus movimientos')).toBeNull();
  });

  it('explica el mes con frases, y compara los mismos días del anterior', async () => {
    await dosMeses();
    abrir();
    expect(
      await screen.findByText(
        'Este mes ha entrado más de lo que ha salido: $1.770.000 de diferencia.',
      ),
    ).toBeOnTheScreen();
    // El transporte fue el 28: hoy es 15, y todavía no cuenta.
    expect(
      screen.getByText('Donde más bajó fue en Alimentación: $120.000 menos.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Transporte: .* menos/)).toBeNull();
    // De lo que se da no se dice si es más o menos.
    expect(screen.queryByText(/fue en Generosidad/)).toBeNull();
    expect(screen.getByText('El mes va por el día 15: todavía no está entero.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Alimentación: $180.000' })).toBeOnTheScreen();
    expect(screen.queryByText(/ %/)).toBeNull();
  });

  it('cada mes se lee, y tocarlo lo abre', async () => {
    await dosMeses();
    abrir();
    await pulsar('Julio de 2026: ingresos $2.000.000, gastos $400.000');
    expect(
      await screen.findByText('Ese mes entró más de lo que salió: $1.600.000 de diferencia.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Lo que viene')).toBeNull();
  });

  it('las monedas se miran de una en una', async () => {
    await dosMeses();
    await sembrar(gasto(40, '2026-08-05', 'compras', { moneda: 'USD' }));
    abrir();
    expect(
      await screen.findByRole('button', { name: /^Alimentación: .*180\.000/ }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Compras: / })).toBeNull();
    await act(async () => void fireEvent.press(screen.getByLabelText('Moneda: USD')));
    expect(await screen.findByRole('button', { name: /^Compras: / })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Alimentación: / })).toBeNull();
  });

  it('presupuesto, ahorro, deudas y lo que viene, cada uno con su cifra', async () => {
    await dosMeses();
    await sembrar(
      contenido.presupuesto('2026-08', { lineas: [{ categoria: 'alimentacion', valor: 150_000 }] }),
    );
    const ahorro = await sembrar(contenido.ahorro());
    await sembrar(contenido.movimiento('aporte', 90_000, '2026-08-06', { ahorroId: ahorro }));
    await sembrar(contenido.deuda({ valorInicial: 700_000 }));
    await sembrar(contenido.fijo({ nombre: 'Arriendo', valor: 800_000 }));
    abrir();
    expect(await screen.findByText('Gastado $230.000 de $150.000')).toBeOnTheScreen();
    expect(screen.getByText('Es $80.000 más de lo que habías pensado.')).toBeOnTheScreen();
    expect(
      screen.getByText('Por encima de lo que habías pensado: Alimentación.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Ese mes apartaste $90.000.')).toBeOnTheScreen();
    expect(screen.getByText('Lo que viene')).toBeOnTheScreen();
    expect(screen.getAllByText('Arriendo').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Ver las deudas' })).toBeOnTheScreen();
  });

  it('las cifras tapadas tampoco se leen en los dibujos', async () => {
    await dosMeses();
    await repositorio.cambiarAjustes((los) => ({ ...los, tapadas: true }));
    abrir();
    expect(await screen.findByText('En qué se fue')).toBeOnTheScreen();
    expect(screen.queryByText(/\d\.\d{3}/)).toBeNull();
    expect(screen.queryByRole('button', { name: /\d\.\d{3}/ })).toBeNull();
  });
});

describe('llevárselos', () => {
  const carpetaQueGuarda = () => {
    const escritos: { nombre: string; texto: string }[] = [];
    elegir.mockResolvedValue({
      crear: (nombre: string) => ({
        escribir: (texto: string) => void escritos.push({ nombre, texto }),
        borrar: () => undefined,
      }),
    });
    return escritos;
  };

  it('avisa de que va sin cifrar, pide identificarse y guarda lo del mes', async () => {
    await dosMeses();
    const escritos = carpetaQueGuarda();
    abrir();
    expect(await screen.findByText('Este archivo sale sin cifrar')).toBeOnTheScreen();
    await pulsar('Guardar 3 movimientos');
    expect(
      await screen.findByText('El archivo está en la carpeta que elegiste.'),
    ).toBeOnTheScreen();
    expect(identificarse).toHaveBeenCalled();
    expect(escritos).toHaveLength(1);
    expect(escritos[0]!.nombre).toBe('Movimientos - Agosto de 2026.csv');
    expect(escritos[0]!.texto).toContain('Alimentación');
    expect(escritos[0]!.texto).not.toContain('2026-07');
  });

  it('sin identificarse no sale nada, y si se cierra el selector no se dice que se guardó', async () => {
    await dosMeses();
    identificarse.mockResolvedValue(false);
    abrir();
    await pulsar('Guardar 3 movimientos');
    await waitFor(() => expect(identificarse).toHaveBeenCalled());
    expect(elegir).not.toHaveBeenCalled();

    identificarse.mockResolvedValue(true);
    elegir.mockResolvedValue(null);
    await pulsar('Guardar 3 movimientos');
    await waitFor(() => expect(elegir).toHaveBeenCalled());
    await act(async () => undefined);
    expect(screen.queryByText('El archivo está en la carpeta que elegiste.')).toBeNull();
  });
});
