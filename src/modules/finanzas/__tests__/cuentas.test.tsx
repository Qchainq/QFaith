// Las cuentas como se usan: añadir una, ver qué hay, cuadrarla, cerrarla y quitarla.
import { screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import { claveDe, claveDeParte } from '../models/clave';
import {
  contenido,
  escribirEn,
  estrenar,
  guardadas,
  HOY,
  montar,
  pulsar,
  sembrar,
} from './montado';

const { cuentas } = es.finanzas;
beforeEach(estrenar);

const abrir = () => montar({ clave: claveDeParte('cuentas') });

it('sin ninguna, invita a añadir la primera; Nequi se añade con un toque', async () => {
  abrir();
  await screen.findByText(cuentas.vacio.titulo);
  await pulsar(cuentas.vacio.crear);
  await pulsar('Nequi');
  await escribirEn(/^Cuánto hay ahora/, '250000');
  await pulsar(es.comun.guardar);
  await waitFor(async () => expect((await guardadas()).finanzas.cuentas).toHaveLength(1));
  const { finanzas } = await guardadas();
  expect(finanzas.cuentas[0]).toMatchObject({
    nombre: 'Nequi',
    tipo: 'billetera',
    inicial: 250_000,
    desde: HOY,
    moneda: 'COP',
  });
  // Ya en la lista, con su saldo.
  await screen.findByRole('button', { name: /^Nequi/ });
});

it('suma lo de cada día, deja aparte lo de ahorro y pliega las cerradas', async () => {
  await sembrar(contenido.cuenta({ inicial: 100_000 }));
  await sembrar(contenido.cuenta({ nombre: 'Bolsillo', tipo: 'efectivo', inicial: 20_000 }));
  await sembrar(contenido.cuenta({ nombre: 'Guardado', tipo: 'ahorros', inicial: 900_000 }));
  await sembrar(contenido.cuenta({ nombre: 'La vieja', cerrada: true, inicial: 5000 }));
  abrir();
  await screen.findByText(cuentas.enTusCuentas);
  screen.getByText('$120.000');
  screen.getByText('Aparte, $900.000 en cuentas de ahorro.');
  expect(screen.queryByText('La vieja')).toBeNull();
  await pulsar('1 cuenta cerrada');
  await screen.findByText('La vieja');
});

it('una dice su saldo, lo apartado y sus movimientos vistos desde ella', async () => {
  const banco = await sembrar(contenido.cuenta({ inicial: 500_000 }));
  const nequi = await sembrar(contenido.cuenta({ nombre: 'Nequi', tipo: 'billetera' }));
  await sembrar(contenido.ahorro({ cuenta: nequi, inicial: 30_000 }));
  await sembrar(
    contenido.movimiento('traspaso', 80_000, HOY, { cuenta: banco, cuentaDestino: nequi }),
  );
  montar({ clave: nequi });
  await screen.findByText(cuentas.una.saldo);
  screen.getByText('$80.000');
  screen.getByText('De ahí, $30.000 apartados para Vacaciones.');
  // A esta le llegó.
  screen.getByText('+$80.000');
  screen.getByText(new RegExp(cuentas.una.sinCuadrar));
});

describe('cuadrar', () => {
  const cuadrando = async (hay: string): Promise<string> => {
    const id = await sembrar(contenido.cuenta({ inicial: 100_000 }));
    montar({ clave: id });
    await pulsar(cuentas.una.cuadrar);
    await screen.findByText('¿Cuánto hay de verdad en «Banco»?');
    await escribirEn(/^Lo que hay de verdad/, hay);
    return id;
  };

  it('si falta, se ofrece apuntar el gasto que se olvidó', async () => {
    const id = await cuadrando('88000');
    await screen.findByText('Hay $12.000 menos de lo apuntado');
    await pulsar(new RegExp(es.finanzas.categorias.transporte));
    await pulsar(es.comun.guardar);
    await waitFor(async () => expect((await guardadas()).finanzas.movimientos).toHaveLength(1));
    const { finanzas, libro } = await guardadas();
    expect(finanzas.movimientos[0]).toMatchObject({
      tipo: 'gasto',
      valor: 12_000,
      categoria: 'transporte',
      cuenta: id,
      descripcion: cuentas.cuadrar.sinApuntar,
    });
    expect(libro.cuentas.get(id)).toBe(88_000);
    expect(finanzas.cuentas[0]?.cuadres).toHaveLength(1);
    // De vuelta en la cuenta, dice cuándo fue.
    await screen.findByText(/La cuadraste hoy\.$/);
  });

  it('si no se sabe qué fue, un ajuste que no es ni gasto ni ingreso', async () => {
    const id = await cuadrando('130000');
    await screen.findByText('Hay $30.000 más de lo apuntado');
    screen.getByText(cuentas.cuadrar.ingresoOlvidado);
    await pulsar(new RegExp(cuentas.cuadrar.noSe));
    await screen.findByText(cuentas.cuadrar.unAjuste);
    await pulsar(es.comun.guardar);
    await waitFor(async () => expect((await guardadas()).finanzas.movimientos).toHaveLength(1));
    const { finanzas, libro } = await guardadas();
    expect(finanzas.movimientos[0]).toMatchObject({ tipo: 'ajuste', valor: 30_000 });
    expect(libro.cuentas.get(id)).toBe(130_000);
  });

  it('si coincide no apunta nada, y queda dicho', async () => {
    await cuadrando('100000');
    await screen.findByText(cuentas.cuadrar.coincide);
    await pulsar(es.comun.guardar);
    await screen.findByText(/La cuadraste hoy\.$/);
    const { finanzas } = await guardadas();
    expect(finanzas.movimientos).toHaveLength(0);
    expect(finanzas.cuentas[0]?.cuadres).toMatchObject([{ saldo: 100_000, diferencia: 0 }]);
  });
});

it('se cierra y se vuelve a abrir', async () => {
  const id = await sembrar(contenido.cuenta());
  montar({ clave: id });
  await pulsar(es.comun.masOpciones);
  await pulsar(cuentas.una.cerrar);
  await screen.findByText(cuentas.una.cerrada);
  expect((await guardadas()).finanzas.cuentas[0]?.cerrada).toBe(true);
  await pulsar(cuentas.una.reabrir);
  await waitFor(() => expect(screen.queryByText(cuentas.una.cerrada)).toBeNull());
  expect((await guardadas()).finanzas.cuentas[0]?.cerrada).toBe(false);
});

it('antes de eliminarla dice qué pasa con lo suyo, y sus movimientos siguen', async () => {
  const id = await sembrar(contenido.cuenta());
  await sembrar(contenido.movimiento('gasto', 10, HOY, { cuenta: id }));
  await sembrar(contenido.movimiento('gasto', 20, HOY, { cuenta: id }));
  montar({ clave: id });
  await pulsar(es.comun.masOpciones);
  await pulsar(cuentas.una.eliminar);
  await screen.findByText(/^Sus 2 movimientos se quedan en tus gastos e ingresos/);
  await pulsar(es.finanzas.pagos.eliminar.boton);
  await waitFor(async () => expect((await guardadas()).finanzas.cuentas).toHaveLength(0));
  expect((await guardadas()).finanzas.movimientos).toHaveLength(2);
});

it('al cambiarla no pierde lo suyo, y con movimientos ya no se le cambia la moneda', async () => {
  const id = await sembrar(contenido.cuenta({ inicial: 5 }));
  await sembrar(contenido.movimiento('gasto', 10, HOY, { cuenta: id }));
  montar({ clave: claveDe('cuenta', { id }) });
  await escribirEn(cuentas.escribir.nombre, 'El de siempre');
  expect(screen.queryByText(es.finanzas.pagos.escribir.moneda)).toBeNull();
  await pulsar(es.comun.guardar);
  await waitFor(async () =>
    expect((await guardadas()).finanzas.cuentas[0]).toMatchObject({
      nombre: 'El de siempre',
      inicial: 5,
    }),
  );
});
