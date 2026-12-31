import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { claveDe, claveDeParte } from '../models/clave';
import { guardarPresupuesto } from '../use-cases/apuntar';
import { presupuestoDelMes } from '../use-cases/presupuesto';
import {
  contenido,
  escribirEn,
  estrenar,
  guardadas,
  montar,
  pulsar,
  repositorio,
  sembrar,
} from './montado';

beforeEach(estrenar);

/** Con el identificador de su mes, que es como los guarda la aplicación. */
const sembrarPresupuesto = (mes: string, suyo: Parameters<typeof contenido.presupuesto>[1]) =>
  guardarPresupuesto(repositorio, contenido.presupuesto(mes, suyo));

const linea = (categoria: string, valor: number) => ({ categoria, valor });
const gasto = (valor: number, dia: string, categoria: string) =>
  contenido.movimiento('gasto', valor, dia, { categoria });
const abrir = () => montar({ clave: claveDeParte('presupuesto') });
const escribir = (mes = '2026-08') => montar({ clave: claveDe('presupuesto', { id: mes }) });
const campo = (nombre: string | RegExp) => screen.findByLabelText(nombre);

/** Alimentación se ha pasado por 50.000; en transporte sobran 200.000. */
async function unMesConExceso(): Promise<void> {
  await sembrarPresupuesto('2026-07', {
    ingreso: 2_000_000,
    lineas: [
      linea('alimentacion', 600_000),
      linea('transporte', 250_000),
      linea('ahorro', 250_000),
    ],
  });
  await sembrar(gasto(650_000, '2026-08-04', 'alimentacion'));
  await sembrar(gasto(50_000, '2026-08-05', 'transporte'));
  await sembrar(gasto(400_000, '2026-07-05', 'alimentacion'));
}

describe('el presupuesto del mes', () => {
  it('dice cuánto se puede gastar todavía, y de cada línea lo que lleva', async () => {
    await unMesConExceso();
    abrir();
    expect(await screen.findByText('Puedes gastar todavía')).toBeOnTheScreen();
    expect(screen.getByText('$150.000')).toBeOnTheScreen();
    expect(screen.getByText('Gastado $700.000 de $850.000')).toBeOnTheScreen();
    expect(
      screen.getByText('Quedan 17 días, contando hoy: son unos $8.823 al día.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Sigue valiendo el último que guardaste: Julio de 2026.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Alimentación. $50.000 más de lo que habías pensado. Gastado $650.000 de $600.000. 108 %. El mes anterior: $400.000',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Transporte. Disponible: $200.000. Gastado $50.000 de $250.000. 20 %',
      }),
    ).toBeOnTheScreen();
    // Lo que se espera recibir, y lo que falta por repartir.
    expect(screen.getByText('$900.000')).toBeOnTheScreen();
    expect(screen.getByText('Has apartado $0 de $250.000')).toBeOnTheScreen();
  });

  it('el exceso se dice con palabras, y se arregla tomando de otra solo este mes', async () => {
    await unMesConExceso();
    abrir();
    expect(
      await screen.findByText(
        /^Una categoría va por encima de lo que habías pensado: Alimentación/,
      ),
    ).toBeOnTheScreen();
    await pulsar('Tomar de otra categoría para Alimentación');
    // Propone lo justo, de la más holgada.
    expect((await campo('Cuánto')).props.value).toBe('50.000');
    await pulsar('Mover solo este mes');

    await waitFor(() => expect(screen.queryByText('Mover solo este mes')).toBeNull());
    expect(screen.queryByText(/^Una categoría va por encima/)).toBeNull();
    const { finanzas, libro } = await guardadas();
    expect(finanzas.presupuestos).toHaveLength(2);
    const lineas = (mes: string) =>
      presupuestoDelMes(finanzas, libro, mes)!.lineas.map(({ categoria, presupuestado }) => [
        categoria,
        presupuestado,
      ]);
    expect(lineas('2026-08')).toEqual([
      ['alimentacion', 650_000],
      ['transporte', 200_000],
    ]);
    // El siguiente queda como estaba.
    expect(lineas('2026-09')).toEqual([
      ['alimentacion', 600_000],
      ['transporte', 250_000],
    ]);
  });

  it('no deja tomar más de lo que hay, y lo movido se puede deshacer', async () => {
    await unMesConExceso();
    abrir();
    await pulsar('Tomar de otra categoría para Alimentación');
    await escribirEn('Cuánto', '300000');
    expect(await screen.findByText('En Transporte hay disponibles $200.000.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mover solo este mes' })).toBeDisabled();
    await escribirEn('Cuánto', '60000');
    await pulsar('Mover solo este mes');
    expect(await screen.findByText(/^Este mes has movido algo entre categorías/)).toBeOnTheScreen();

    await pulsar('Dejarlo como estaba');
    await waitFor(() => expect(screen.queryByText(/^Este mes has movido algo/)).toBeNull());
    const { finanzas } = await guardadas();
    expect(finanzas.presupuestos.every(({ soloEsteMes }) => soloEsteMes.length === 0)).toBe(true);
  });

  it('lo gastado sin línea va aparte, y también se puede cubrir', async () => {
    await unMesConExceso();
    await sembrar(gasto(80_000, '2026-08-06', 'salud'));
    abrir();
    expect(await screen.findByText('Fuera del presupuesto')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Salud. No estaba en el presupuesto. Gastado: $80.000',
      }),
    ).toBeOnTheScreen();
    await pulsar('Tomar de otra categoría para Salud');
    expect((await campo('Cuánto')).props.value).toBe('80.000');
  });

  it('con solo la línea de ahorro no dice que se ha pasado de nada', async () => {
    await sembrarPresupuesto('2026-08', { lineas: [linea('ahorro', 250_000)] });
    await sembrar(gasto(80_000, '2026-08-06', 'salud'));
    abrir();
    expect(await screen.findByText('Lo gastado')).toBeOnTheScreen();
    expect(screen.queryByText(/^Has gastado más/)).toBeNull();
  });

  it('lo de otra moneda no se suma, y se dice', async () => {
    await unMesConExceso();
    await sembrar({ ...gasto(40, '2026-08-06', 'salud'), moneda: 'USD' });
    abrir();
    expect(
      await screen.findByText(
        'Este presupuesto va en COP. Lo que gastaste en USD no está sumado aquí.',
      ),
    ).toBeOnTheScreen();
  });

  it('si el de este mes se guardó en otra moneda, ni se mueve ni se cambia sin decirlo', async () => {
    await unMesConExceso();
    await sembrarPresupuesto('2026-08', { moneda: 'USD', lineas: [linea('salud', 40)] });
    const { unmount } = abrir();
    await pulsar('Tomar de otra categoría para Alimentación');
    await pulsar('Mover solo este mes');
    expect(await screen.findByText(/guardado de este mes está en otra moneda/)).toBeOnTheScreen();
    const { finanzas } = await guardadas();
    expect(finanzas.presupuestos.find(({ mes }) => mes === '2026-08')).toMatchObject({
      moneda: 'USD',
      lineas: [linea('salud', 40)],
      soloEsteMes: [],
    });
    await act(async () => unmount());

    escribir();
    expect(
      await screen.findByText(/^El que tenías de este mes está en USD, y ahora usas COP/),
    ).toBeOnTheScreen();
    // Se parte del último en pesos, no de las cifras en dólares.
    expect((await campo('Transporte')).props.value).toBe('250.000');
  });

  it('un mes que ya pasó se cuenta en pasado y no se reorganiza', async () => {
    await unMesConExceso();
    await sembrar(gasto(300_000, '2026-07-06', 'alimentacion'));
    abrir();
    await pulsar('Mes anterior');
    expect(await screen.findByText('Quedó sin gastar')).toBeOnTheScreen();
    expect(screen.getByText(/^Una categoría quedó por encima/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Tomar de otra categoría/ })).toBeNull();
  });

  it('compara con los meses de antes, y tocar uno lo abre', async () => {
    await unMesConExceso();
    abrir();
    await pulsar('Julio de 2026: gastado $400.000 de $850.000');
    expect(await screen.findByText('Quedó sin gastar')).toBeOnTheScreen();
  });

  it('las cifras tapadas no salen por ningún lado', async () => {
    await unMesConExceso();
    await repositorio.cambiarAjustes((los) => ({ ...los, tapadas: true }));
    abrir();
    expect(await screen.findByText('Puedes gastar todavía')).toBeOnTheScreen();
    expect(screen.queryByText(/\d\.\d{3}/)).toBeNull();
  });

  it('sin él invita, y enseña de dónde se puede partir', async () => {
    await sembrar(gasto(412_000, '2026-07-05', 'alimentacion'));
    abrir();
    expect(await screen.findByText('Decide antes a dónde va')).toBeOnTheScreen();
    expect(screen.getByText('unos $420.000 al mes')).toBeOnTheScreen();
    await pulsar('Hacer mi presupuesto');
    expect(await campo(/^Lo que esperas recibir/)).toBeOnTheScreen();
  });
});

describe('escribirlo', () => {
  it('parte de lo que ya gasta, suma mientras se escribe y se guarda', async () => {
    await sembrar(gasto(412_000, '2026-07-05', 'alimentacion'));
    await sembrar(gasto(90_000, '2026-07-06', 'transporte'));
    escribir();
    await pulsar('Poner lo que vengo gastando');
    expect((await campo('Alimentación')).props.value).toBe('420.000');
    await escribirEn(/^Lo que esperas recibir/, '1000000');
    await escribirEn(/^Ahorro/, '200000');
    expect(await screen.findByText('Repartido: $710.000')).toBeOnTheScreen();
    expect(screen.getByText('Quedan $290.000 por repartir')).toBeOnTheScreen();
    await escribirEn(/^Generosidad/, '400000');
    // Se dice, y no se impide.
    expect(await screen.findByText('$110.000 más de lo que esperas recibir')).toBeOnTheScreen();
    await pulsar('Guardar');

    await waitFor(async () => {
      const { finanzas } = await guardadas();
      expect(finanzas.presupuestos).toMatchObject([
        {
          mes: '2026-08',
          ingreso: 1_000_000,
          lineas: [
            linea('alimentacion', 420_000),
            linea('transporte', 90_000),
            linea('ahorro', 200_000),
            linea('generosidad', 400_000),
          ],
        },
      ]);
    });
  });

  it('se añaden y se quitan categorías', async () => {
    await sembrarPresupuesto('2026-08', {
      lineas: [linea('salud', 10_000), linea('compras', 5)],
    });
    escribir();
    await pulsar('Quitar Salud');
    await pulsar('Vivienda');
    await escribirEn('Vivienda', '800000');
    await pulsar('Guardar');
    await waitFor(async () => {
      const { finanzas } = await guardadas();
      expect(finanzas.presupuestos[0]!.lineas).toEqual([
        linea('compras', 5),
        linea('vivienda', 800_000),
      ]);
    });
  });

  it('vacío no se guarda, y dice qué falta', async () => {
    escribir();
    await campo(/^Lo que esperas recibir/);
    await pulsar('Guardar');
    expect(
      await screen.findByText('Pon al menos una cifra en alguna categoría.'),
    ).toBeOnTheScreen();
    expect((await guardadas()).finanzas.presupuestos).toEqual([]);
  });

  it('el ejemplo dice que es inventado, y no rellena nada', async () => {
    escribir();
    await pulsar('Ver un ejemplo');
    expect(await screen.findByText(/^Son cifras inventadas/)).toBeOnTheScreen();
    expect(screen.getByText('$800.000')).toBeOnTheScreen();
    expect(screen.getByText('Repartido: $0')).toBeOnTheScreen();
  });

  it('el del mes que viene parte del que vale ahora, y no lo toca', async () => {
    await sembrarPresupuesto('2026-08', { lineas: [linea('salud', 10_000)] });
    escribir('2026-09');
    expect((await campo('Salud')).props.value).toBe('10.000');
    await escribirEn('Salud', '20000');
    await pulsar('Guardar');
    await waitFor(async () => {
      const { finanzas } = await guardadas();
      const deMes = (mes: string) => finanzas.presupuestos.find((uno) => uno.mes === mes)?.lineas;
      expect([deMes('2026-08'), deMes('2026-09')]).toEqual([
        [linea('salud', 10_000)],
        [linea('salud', 20_000)],
      ]);
    });
  });

  it('lo que no se guardó sigue ahí al volver', async () => {
    const { unmount } = escribir();
    await escribirEn(/^Lo que esperas recibir/, '750000');
    await act(async () => unmount());
    escribir();
    expect((await campo(/^Lo que esperas recibir/)).props.value).toBe('750.000');
  });

  it('se elimina preguntando antes', async () => {
    await sembrarPresupuesto('2026-08', { lineas: [linea('salud', 10_000)] });
    escribir();
    await pulsar('Eliminar este presupuesto');
    const si = await screen.findByRole('button', { name: 'Eliminar' });
    await act(async () => void fireEvent.press(si));
    await waitFor(async () => {
      expect((await guardadas()).finanzas.presupuestos).toEqual([]);
    });
  });
});
