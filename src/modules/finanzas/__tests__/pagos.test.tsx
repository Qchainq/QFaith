// Los pagos, como se usan: ver lo que viene, decir que ya está, y apuntar uno nuevo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import { claveDe, claveDeParte } from '../models/clave';
import { CADA_MES, cuando } from './datosDePrueba';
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

const textos = es.finanzas.pagos;
const PAGOS = { clave: claveDeParte('pagos') };

beforeEach(estrenar);

describe('la lista', () => {
  it('sin nada, invita a apuntar el primero', async () => {
    montar(PAGOS);
    await screen.findByText(textos.vacio.titulo);
    await pulsar(textos.anadirIngreso);
    await screen.findByText(textos.escribir.cuando.ingreso);
  });

  it('dice cuánto suma lo que viene, y cuántos no se sabe', async () => {
    await sembrar(contenido.fijo({ cuando: cuando('2026-08-20') }));
    await sembrar(
      contenido.fijo({ nombre: 'Luz', valor: null, varia: true, cuando: cuando('2026-08-18') }),
    );
    await sembrar(
      contenido.deuda({ inicial: 900_000, cuota: 200_000, cuando: cuando('2026-08-25') }),
    );
    montar(PAGOS);
    await screen.findByText('$1.200.000');
    screen.getByText(textos.proximos.sinValor_one.replace('{{count}}', '1'));
    screen.getByText('La cuota toca el 25 de agosto');
    expect(screen.queryByText(textos.proximos.deAntes)).toBeNull();
  });

  it('dar por pasados los de antes: se quitan de en medio y no se apunta nada', async () => {
    const id = await sembrar(contenido.fijo({ cuando: cuando('2026-06-05') }));
    montar(PAGOS);
    await screen.findByText(textos.proximos.deAntes);
    await pulsar(textos.pasadas.accion);
    screen.getByText(textos.pasadas.detalle_other.replace('{{count}}', '3'));
    await pulsar(textos.pasadas.boton);
    await waitFor(() => expect(screen.queryByText(textos.proximos.deAntes)).toBeNull());
    const { finanzas } = await guardadas();
    expect(finanzas.fijos.find((uno) => uno.id === id)?.cuando.saltadas).toEqual([
      '2026-06-05',
      '2026-07-05',
      '2026-08-05',
    ]);
    expect(finanzas.movimientos).toEqual([]);
  });

  it('desde la lista se paga, y sale entre lo ya pagado', async () => {
    const cuenta = await sembrar(contenido.cuenta({ inicial: 3_000_000 }));
    const id = await sembrar(contenido.fijo({ cuenta, cuando: cuando('2026-08-20') }));
    montar(PAGOS);
    await pulsar(textos.fila.yaEsta.replace('{{que}}', 'Arriendo'));
    await pulsar(textos.pagar.apuntar.pago);
    await screen.findByText(textos.proximos.yaPagado);
    const { finanzas, libro } = await guardadas();
    expect(finanzas.movimientos).toMatchObject([
      { tipo: 'gasto', valor: 1_000_000, cuenta, origen: { fijoId: id, dia: '2026-08-20' } },
    ]);
    expect(libro.cuentas.get(cuenta)).toBe(2_000_000);
  });

  it('el mes dice qué hay cada día, y al volver de un pago se sigue en el mes', async () => {
    await sembrar(contenido.fijo({ cuando: cuando('2026-08-20') }));
    montar(PAGOS);
    await act(async () => void fireEvent.press(await screen.findByText(textos.ver.mes)));
    await screen.findByText(textos.mes.nadaEseDia);
    await pulsar(/20 de agosto de 2026, 1 pago/);
    const fila = await screen.findByRole('button', { name: /^Arriendo\. Toca el jueves/ });
    await act(async () => void fireEvent.press(fila));
    await screen.findByText(textos.uno.comoEs);
    await pulsar(es.comun.volver);
    await screen.findByText(textos.mes.enTotal);
  });

  it('lo fijo separa lo que se paga de lo que se recibe, y dice de dónde salen las cuotas', async () => {
    await sembrar(contenido.fijo({ enPausa: true }));
    await sembrar(contenido.fijo({ de: 'ingreso', nombre: 'Sueldo', categoria: 'salario' }));
    await sembrar(contenido.ahorro({ aporte: 50_000, cuando: cuando('2026-08-20') }));
    montar(PAGOS);
    await act(async () => void fireEvent.press(await screen.findByText(textos.ver.fijos)));
    await screen.findByRole('button', { name: `Arriendo. ${textos.fijos.enPausa}` });
    screen.getByRole('button', { name: /^Sueldo/ });
    screen.getByText(textos.fijos.deOtroSitio);
    await pulsar(/^Vacaciones/);
    await screen.findByText(es.finanzas.ahorros.uno.llevas);
  });
});

describe('al apuntarlo, lo que quedó atrás se dice en pasado', () => {
  const { pendiente, vencida } = textos.pagar.cual;
  const { ya } = textos.vez;
  const conDia = (dia: string) => ({ cuando: cuando(dia) });
  const casos = {
    pago: (dia: string) => contenido.fijo(conDia(dia)),
    ingreso: (dia: string) =>
      contenido.fijo({ de: 'ingreso', categoria: 'salario', ...conDia(dia) }),
    cuota: (dia: string) => contenido.deuda({ cuota: 1000, ...conDia(dia) }),
    aporte: (dia: string) => contenido.ahorro({ aporte: 1000, ...conDia(dia) }),
  };

  it.each(['pago', 'ingreso', 'cuota', 'aporte'] as const)('%s', async (de) => {
    const deAyer = montar({ clave: await sembrar(casos[de]('2026-08-14')) });
    await pulsar(ya[de]);
    await screen.findByText(vencida[de].replace('{{dia}}', 'ayer'));
    deAyer.unmount();
    montar({ clave: await sembrar(casos[de](HOY)) });
    await pulsar(ya[de]);
    await screen.findByText(pendiente[de].replace('{{dia}}', 'hoy'));
  });
});

describe('uno', () => {
  it('de lo que cambia no se da por buena la cifra de siempre: se pregunta', async () => {
    const id = await sembrar(
      contenido.fijo({ nombre: 'Luz', valor: 90_000, varia: true, cuando: cuando('2026-08-10') }),
    );
    montar({ clave: id });
    await pulsar(textos.vez.ya.pago);
    await pulsar(textos.pagar.apuntar.pago);
    await screen.findByText(textos.errores.sinCuanto);
    await escribirEn(new RegExp(`^${textos.pagar.cuanto.pago.replace('?', '\\?')}`), '87500');
    await pulsar(textos.pagar.apuntar.pago);
    expect(await screen.findAllByText('Pagado hoy')).toHaveLength(2);
    expect((await guardadas()).finanzas.movimientos).toMatchObject([
      { valor: 87_500, dia: '2026-08-15', origen: { fijoId: id, dia: '2026-08-10' } },
    ]);
  });

  it('esta vez no hubo, y se puede deshacer', async () => {
    const id = await sembrar(contenido.fijo({ cuando: cuando('2026-08-10') }));
    montar({ clave: id });
    await pulsar(textos.vez.noHubo);
    // Arriba, y en la lista de las anteriores.
    expect(await screen.findAllByText('No hubo pago el lunes')).toHaveLength(2);
    await pulsar(textos.vez.siHubo);
    await screen.findByText('Tocaba el lunes');
    expect((await guardadas()).finanzas.fijos[0]?.cuando.saltadas).toEqual([]);
  });

  it('el día con el que se llega abre esa vez', async () => {
    const id = await sembrar(contenido.fijo({ cuando: cuando('2026-07-20') }));
    montar({ clave: id, dia: '2026-08-20' });
    await screen.findByText('Toca el jueves');
    screen.getByText(textos.uno.otrasDeAntes);
  });

  it('en pausa deja de pedir, y se retoma', async () => {
    const id = await sembrar(contenido.fijo({ cuando: cuando('2026-08-20') }));
    montar({ clave: id });
    await screen.findByText('Toca el jueves');
    await pulsar(es.comun.masOpciones);
    await pulsar(textos.uno.pausar);
    await screen.findByText(textos.uno.enPausa);
    expect(screen.queryByText('Toca el jueves')).toBeNull();
    await pulsar(textos.uno.seguir);
    await screen.findByText('Toca el jueves');
  });

  it('a la papelera, y los pagos ya hechos se quedan', async () => {
    const id = await sembrar(contenido.fijo({ cuando: cuando('2026-08-10') }));
    await sembrar(
      contenido.movimiento('gasto', 5, '2026-08-10', {
        origen: { fijoId: id, dia: '2026-08-10' },
      }),
    );
    montar({ clave: id });
    await screen.findByText(textos.uno.vecesDePago);
    await pulsar(es.comun.masOpciones);
    await pulsar(textos.uno.eliminar);
    await screen.findByText(textos.uno.eliminarDetalle);
    await pulsar(textos.eliminar.boton);
    await waitFor(async () => expect((await guardadas()).finanzas.fijos).toEqual([]));
    expect((await guardadas()).finanzas.movimientos).toHaveLength(1);
  });

  it('dice de quién es y lo que se anotó', async () => {
    const id = await sembrar(contenido.fijo({ persona: 'Marta', nota: 'Del segundo piso' }));
    montar({ clave: id });
    await screen.findByText('Del segundo piso');
    screen.getByText('Marta');
  });

  it('si ya no está, lo dice', async () => {
    montar({ clave: '0b3cf1de-6a0e-4c8b-9a52-1f0f3f2b7c11' });
    await screen.findByText(es.notificaciones.apertura.noExiste);
  });
});

describe('escribirlo', () => {
  const NUEVO = { clave: claveDe('fijo') };

  it('sin cuánto no se guarda; con cuánto, basta', async () => {
    montar(NUEVO);
    await pulsar(es.comun.guardar);
    await screen.findByText(textos.errores.sinValor);
    await escribirEn(/^¿Cuánto es\?/, '950000');
    await pulsar(es.comun.guardar);
    await screen.findByText('Toca hoy');
    expect((await guardadas()).finanzas.fijos).toMatchObject([
      {
        de: 'pago',
        que: 'arriendo',
        nombre: 'Arriendo',
        valor: 950_000,
        categoria: 'vivienda',
        cuando: { primera: '2026-08-15', repeticion: CADA_MES },
      },
    ]);
  });

  it('las monedas se eligen por su nombre también al oírlas', async () => {
    montar(NUEVO);
    await pulsar(textos.escribir.masDetalles);
    await pulsar(textos.escribir.otraMoneda);
    await pulsar(new RegExp(`: ${es.finanzas.monedas.EUR}$`));
    await escribirEn(/^¿Cuánto es\?/, '12,50');
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.fijos).toMatchObject([{ moneda: 'EUR', valor: 1250 }]),
    );
  });

  it('un crédito se puede llevar mejor como deuda', async () => {
    montar(NUEVO);
    await pulsar(`${textos.escribir.quePagas}: ${es.finanzas.clasesDePago.credito}`);
    await pulsar(textos.escribir.mejorComoDeuda);
    await screen.findByText(es.finanzas.deudas.anadir);
  });

  it('a partir de un gasto, ese gasto pasa a ser la primera vez', async () => {
    const de = await sembrar(
      contenido.movimiento('gasto', 40_000, '2026-08-10', {
        descripcion: 'Gimnasio',
        categoria: 'salud',
      }),
    );
    montar({ clave: claveDe('fijo', { como: 'igual', sobre: de }) });
    await screen.findByDisplayValue('Gimnasio');
    await pulsar(es.comun.guardar);
    await screen.findByText('Toca el 10 de septiembre');
    const { finanzas } = await guardadas();
    expect(finanzas.movimientos).toHaveLength(1);
    expect(finanzas.movimientos[0]?.origen).toEqual({
      fijoId: finanzas.fijos[0]?.id,
      dia: '2026-08-10',
    });
  });

  it('cambiarle el nombre no le cambia el día de siempre ni lo saltado', async () => {
    const suyo = cuando('2026-01-31', { saltadas: ['2026-07-31'] });
    const id = await sembrar(contenido.fijo({ cuando: suyo }));
    montar({ clave: claveDe('fijo', { id }) });
    await screen.findByDisplayValue('Arriendo');
    await escribirEn(new RegExp(`^${textos.escribir.nombre}`), 'El apartamento');
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.fijos).toMatchObject([
        { nombre: 'El apartamento', cuando: suyo },
      ]),
    );
  });

  it('lo que se deja a medias sigue ahí', async () => {
    const { unmount } = montar(NUEVO);
    await escribirEn(/^¿Cuánto es\?/, '321000');
    await act(async () => new Promise((listo) => setTimeout(listo, 700)));
    unmount();
    montar(NUEVO);
    await screen.findByDisplayValue(/321/);
    expect((await guardadas()).finanzas.fijos).toEqual([]);
  });
});

it('las pantallas dicen su nombre a quien no las ve', async () => {
  await sembrar(contenido.fijo({ cuando: cuando('2026-08-20') }));
  montar(PAGOS);
  await screen.findByRole('header', { name: textos.titulo });
  for (const boton of screen.getAllByRole('button')) {
    expect(boton.props['accessibilityLabel'] ?? '').not.toBe('');
  }
});
