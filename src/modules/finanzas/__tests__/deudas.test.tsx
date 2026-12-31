// Las deudas, como se usan: apuntarla, pagar la cuota, abonar, y armar un plan para salir.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import { claveDe, claveDeParte } from '../models/clave';
import { CADA_MES, cuando } from './datosDePrueba';
import {
  afuera,
  contenido,
  escribirEn,
  estrenar,
  guardadas,
  montar,
  pulsar,
  sembrar,
  sinPoderGuardar,
} from './montado';

const textos = es.finanzas.deudas;
const DEUDAS = { clave: claveDeParte('deudas') };
/** Con cuota, interés y día: la cuota del 20 de agosto está por llegar. */
const conCuota = (suyo: Parameters<typeof contenido.deuda>[0] = {}) =>
  contenido.deuda({
    inicial: 3_000_000,
    tasa: 2,
    tasaEs: 'mensual',
    cuota: 200_000,
    cuando: cuando('2026-08-20'),
    ...suyo,
  });
const escapado = (texto: string) => new RegExp(`^${texto.replace(/[?()]/g, '\\$&')}`);

beforeEach(estrenar);

describe('la lista', () => {
  it('sin deudas no felicita ni riñe: dice para qué sirve', async () => {
    montar(DEUDAS);
    await screen.findByText(textos.vacio.titulo);
    await pulsar(textos.anadir);
    await screen.findByText(textos.escribir.acreedor);
  });

  it('dice cuánto falta, cuánto se va en cuotas, y cuál es la próxima', async () => {
    await sembrar(conCuota());
    await sembrar(
      contenido.deuda({ acreedor: 'Marta', tipo: 'persona', inicial: 500_000, cuota: 50_000 }),
    );
    await sembrar(contenido.deuda({ acreedor: 'Extranjera', inicial: 90_000, moneda: 'USD' }));
    montar(DEUDAS);
    // Los dólares van aparte. Y como las dos usan «$», se dice de cuál es cada una.
    await screen.findByText('$3.500.000 COP');
    expect(screen.getAllByText('$900 USD')).toHaveLength(2);
    screen.getByText(textos.lista.enCuotas.replace('{{valor}}', '$250.000 COP'));
    screen.getByText('La cuota toca el jueves');
  });

  it('orar por esto abre Oración, y no se lleva ningún dato', async () => {
    await sembrar(conCuota());
    montar(DEUDAS);
    await pulsar(escapado(textos.lista.orar));
    expect(afuera).toHaveBeenCalledWith({ a: 'oracion' });
  });

  it('lleva a lo que se aprende de las deudas', async () => {
    await sembrar(conCuota());
    montar(DEUDAS);
    await pulsar(escapado(textos.lista.leccion));
    await waitFor(() => expect(screen.queryByText(textos.lista.proximaCuota)).toBeNull());
  });
});

describe('una', () => {
  it('pagar la cuota separa los intereses, y solo lo demás baja la deuda', async () => {
    const cuenta = await sembrar(contenido.cuenta({ inicial: 1_000_000 }));
    const id = await sembrar(conCuota({ cuenta }));
    montar({ clave: id });
    await pulsar(es.finanzas.pagos.vez.ya.cuota);
    await pulsar(es.finanzas.pagos.pagar.apuntar.cuota);
    await screen.findByText('$2.860.000');
    const { finanzas, libro } = await guardadas();
    expect(finanzas.movimientos).toMatchObject([
      {
        tipo: 'pago',
        valor: 200_000,
        interes: 60_000,
        deudaId: id,
        origen: { fijoId: id, dia: '2026-08-20' },
      },
    ]);
    expect(libro.cuentas.get(cuenta)).toBe(800_000);
  });

  it('cuota a cuota: cuántas faltan y qué parte de cada una son intereses', async () => {
    montar({ clave: await sembrar(conCuota()) });
    await screen.findByText(textos.tabla.titulo);
    // El 2 % de tres millones.
    screen.getByText(/Intereses \$60\.000/);
    await pulsar(/^Ver \d+ más/);
    await pulsar(/^Ver \d+ más/);
    screen.getByText(/Queda \$0$/);
    screen.getByText(textos.tabla.supone);
  });

  it('si con la cuota no baja, lo dice con calma y propone por dónde empezar', async () => {
    montar({ clave: await sembrar(conCuota({ tasa: 5, cuota: 100_000 })) });
    await screen.findByText(textos.noBaja.titulo);
    screen.getByText(/\$150\.000.*\$100\.000/);
    expect(screen.queryByText(textos.tabla.titulo)).toBeNull();
  });

  it('cuadrar con el banco apunta la diferencia, y no toca ninguna cuenta', async () => {
    const cuenta = await sembrar(contenido.cuenta({ inicial: 100 }));
    const id = await sembrar(conCuota({ cuenta }));
    montar({ clave: id });
    await screen.findByText(textos.una.loApuntado);
    await pulsar(es.comun.masOpciones);
    await pulsar(textos.cuadrar.titulo);
    await escribirEn(escapado(textos.cuadrar.cuanto), '3050000');
    await pulsar(textos.cuadrar.boton);
    await screen.findByText('$3.050.000');
    const { finanzas, libro } = await guardadas();
    expect(finanzas.movimientos).toMatchObject([{ tipo: 'ajuste', deudaId: id, cuenta: null }]);
    expect(libro.deudas.get(id)).toBe(3_050_000);
    expect(libro.cuentas.get(cuenta)).toBe(100);
  });

  it('de una tarjeta se apuntan compras, y dice cuánto queda del cupo', async () => {
    montar({
      clave: await sembrar(contenido.deuda({ tipo: 'tarjeta', inicial: 0, cupo: 2_000_000 })),
    });
    await screen.findByText(textos.una.compra);
    screen.getByText(/\$2\.000\.000 libres/);
    expect(screen.queryByText(es.finanzas.pagos.celebrar.guardar)).toBeNull();
  });

  it('pagada del todo se celebra, y va al Memorial sin cifras', async () => {
    const id = await sembrar(contenido.deuda({ acreedor: 'Marta', tipo: 'persona' }));
    await sembrar(contenido.movimiento('pago', 1_000_000, '2026-08-02', { deudaId: id }));
    montar({ clave: id });
    await pulsar(es.finanzas.pagos.celebrar.guardar);
    await screen.findByDisplayValue(/Marta/);
    expect(screen.queryByText(/1\.000\.000/)).toBeNull();
    expect(screen.queryByDisplayValue(/1\.000\.000/)).toBeNull();
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.deudas[0]?.recuerdo).not.toBeNull(),
    );
    await screen.findByRole('button', { name: es.finanzas.pagos.celebrar.ver });
  });
});

describe('el plan', () => {
  const PEQUENA = { acreedor: 'Tienda', inicial: 400_000, cuota: 50_000, tasa: 1 } as const;

  it('compara las dos formas con las cifras de uno, y la que se elige se queda', async () => {
    await sembrar(conCuota({ tasa: 3 }));
    await sembrar(contenido.deuda({ ...PEQUENA, tasaEs: 'mensual' }));
    montar(DEUDAS);
    await pulsar(escapado(textos.lista.plan));
    await screen.findByText(textos.plan.comoAhora.nombre);
    await escribirEn(escapado(textos.plan.extra), '100000');
    await pulsar(textos.plan.bola.elegir);
    // Lo extra va a la más pequeña.
    await screen.findByText(/\$100\.000 de más, a Tienda/);
    expect((await guardadas()).finanzas.ajustes).toMatchObject({ metodo: 'bola', extra: 100_000 });
    await pulsar(textos.plan.avalancha.elegir);
    await screen.findByText(/\$100\.000 de más, a Banco Central/);
    screen.getByText(textos.plan.supone.titulo);
  });

  it('con dos monedas, un plan para cada una, y cada moneda por su nombre', async () => {
    await sembrar(conCuota());
    await sembrar(
      contenido.deuda({ acreedor: 'Extranjera', inicial: 90_000, cuota: 9000, moneda: 'USD' }),
    );
    montar(DEUDAS);
    await pulsar(escapado(textos.lista.plan));
    await screen.findByText(/\$3\.000\.000 COP/);
    await pulsar(new RegExp(`: ${es.finanzas.monedas.USD}$`));
    await screen.findByText(/\$900 USD/);
    screen.getByText(textos.plan.extraDePrueba);
  });

  it('si falta la cuota de alguna, dice cuál y deja completarla', async () => {
    await sembrar(conCuota());
    await sembrar(contenido.deuda({ acreedor: 'Marta', tipo: 'persona' }));
    montar(DEUDAS);
    await pulsar(escapado(textos.lista.plan));
    await screen.findByText(textos.plan.sinCuota.replace('{{nombres}}', 'Marta'));
    await pulsar(/Marta/);
    await screen.findByDisplayValue('Marta');
  });
});

describe('escribirla', () => {
  const NUEVA = { clave: claveDe('deuda') };

  it('dice qué falta, y con acreedor y cuánto basta', async () => {
    montar(NUEVA);
    await pulsar(es.comun.guardar);
    await screen.findByText(textos.errores.sinAcreedor);
    await escribirEn(escapado(textos.escribir.acreedor), 'Banco Central');
    await pulsar(es.comun.guardar);
    await screen.findByText(textos.errores.sinSaldo);
    await escribirEn(escapado(textos.escribir.saldo), '1500000');
    await pulsar(es.comun.guardar);
    await screen.findByText(textos.una.queda);
    expect((await guardadas()).finanzas.deudas).toMatchObject([
      { acreedor: 'Banco Central', inicial: 1_500_000, tasa: null, cuota: null, cuando: null },
    ]);
  });

  it('dice lo mismo en la otra tasa, y avisa mientras se escribe si no va a bajar', async () => {
    montar(NUEVA);
    await escribirEn(escapado(textos.escribir.acreedor), 'Banco');
    await escribirEn(escapado(textos.escribir.saldo), '1000000');
    await escribirEn(escapado(textos.escribir.tasa), '26,8');
    await screen.findByText(textos.una.equivale.mensual.replace('{{tasa}}', '2'));
    await escribirEn(/^Cuota/, '15000');
    await screen.findByText(textos.noBaja.titulo);
    // Avisa, pero no impide.
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.deudas).toMatchObject([{ tasa: 26.8, cuota: 15_000 }]),
    );
  });

  it('con día de pago, las cuotas entran en los pagos', async () => {
    const id = await sembrar(contenido.deuda({ cuota: 100_000 }));
    montar({ clave: claveDe('deuda', { id }) });
    await screen.findByDisplayValue('Banco Central');
    const conDia = screen.getByLabelText(escapado(textos.escribir.conDia));
    await act(async () => void fireEvent(conDia, 'valueChange', true));
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.deudas[0]?.cuando).toMatchObject({
        repeticion: CADA_MES,
      }),
    );
  });
});

it('si no se puede guardar, lo dice y no pierde lo escrito', async () => {
  montar({ clave: claveDe('deuda') });
  await escribirEn(escapado(textos.escribir.acreedor), 'Banco');
  await escribirEn(escapado(textos.escribir.saldo), '1000');
  sinPoderGuardar();
  await pulsar(es.comun.guardar);
  await screen.findByText(es.errores.guardar);
  screen.getByDisplayValue('Banco');
});
