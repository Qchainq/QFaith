// Los ahorros, como se usan: elegir para qué, apartar, y llegar.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import { claveDe, claveDeParte } from '../models/clave';
import { CADA_MES, cuando } from './datosDePrueba';
import { contenido, escribirEn, estrenar, guardadas, montar, pulsar, sembrar } from './montado';

const textos = es.finanzas.ahorros;
const comunes = es.finanzas.pagos;
const AHORROS = { clave: claveDeParte('ahorros') };
const empiezaPor = (texto: string) => new RegExp(`^${texto.replace(/[?()]/g, '\\$&')}`);

beforeEach(estrenar);

describe('la lista', () => {
  it('sin ninguno, propone empezar por un fondo de emergencia', async () => {
    montar(AHORROS);
    await screen.findByText(textos.vacio.titulo);
    // Y lo que se aprende está ahí aunque todavía no haya nada.
    screen.getByText(textos.aprender.fondoDeEmergencia.titulo);
    await pulsar(textos.empezarPorEmergencia);
    await screen.findByText(textos.emergencia.titulo);
  });

  it('dice cuánto llevas, qué toca y cuánto avanza cada uno', async () => {
    await sembrar(
      contenido.ahorro({
        inicial: 300_000,
        objetivo: 1_200_000,
        aporte: 100_000,
        cuando: cuando('2026-08-25'),
      }),
    );
    await sembrar(contenido.ahorro({ nombre: 'Moto', cerrado: true, inicial: 50_000 }));
    montar(AHORROS);
    await screen.findByText(
      textos.fila.avance.replace('{{por}}', '25').replace('{{total}}', '$1.200.000'),
    );
    // Lo terminado no cuenta en el total: ya vuelve a estar disponible.
    expect(screen.queryByText('$350.000')).toBeNull();
    screen.getByText('Toca apartar el 25 de agosto');
    screen.getByText(textos.lista.cerrados);
    screen.getByText(empiezaPor(textos.sinEmergencia));
  });

  it.each(['fondoDeEmergencia', 'ahorroProgramado', 'interesCompuesto'] as const)(
    'abre lo que se aprende de %s',
    async (tema) => {
      montar(AHORROS);
      await pulsar(empiezaPor(textos.aprender[tema].titulo));
      await waitFor(() => expect(screen.queryByText(textos.vacio.titulo)).toBeNull());
    },
  );
});

describe('uno', () => {
  it('dice cuánto falta y cuánto apartar cada vez para llegar', async () => {
    const id = await sembrar(
      contenido.ahorro({ objetivo: 1_200_000, fecha: '2027-08-15', inicial: 600_000 }),
    );
    montar({ clave: id });
    await screen.findByText(
      textos.uno.falta.replace('{{por}}', '50').replace('{{valor}}', '$600.000'),
    );
    screen.getByText('Para llegar el 15 de agosto de 2027, harían falta $50.000 al mes.');
  });

  it('apartar lo que tocaba lo suma, y lo quita de lo disponible', async () => {
    const cuenta = await sembrar(contenido.cuenta({ inicial: 1_000_000 }));
    const id = await sembrar(
      contenido.ahorro({ cuenta, aporte: 100_000, cuando: cuando('2026-08-10') }),
    );
    montar({ clave: id });
    await pulsar(comunes.vez.ya.aporte);
    await pulsar(comunes.pagar.apuntar.aporte);
    await waitFor(async () => {
      const { finanzas, libro } = await guardadas();
      expect(finanzas.movimientos).toMatchObject([
        { ahorroId: id, valor: 100_000, origen: { fijoId: id, dia: '2026-08-10' } },
      ]);
      expect(libro.ahorros.get(id)).toBe(100_000);
    });
    await screen.findAllByText('Apartado hoy');
  });

  it('terminarlo dice qué pasa con lo que tiene, y se puede retomar', async () => {
    const id = await sembrar(contenido.ahorro({ inicial: 80_000 }));
    montar({ clave: id });
    await screen.findByText(textos.uno.llevas);
    await pulsar(es.comun.masOpciones);
    await pulsar(textos.cerrar.titulo);
    screen.getByText(textos.cerrar.detalleConSaldo.replace('{{valor}}', '$80.000'));
    await pulsar(textos.cerrar.boton);
    await screen.findByText(textos.cerrar.estaCerrado);
    expect((await guardadas()).finanzas.ahorros[0]?.cerrado).toBe(true);
    await pulsar(textos.cerrar.reabrir);
    await waitFor(() => expect(screen.queryByText(textos.cerrar.estaCerrado)).toBeNull());
  });

  it('cuando se llega se celebra, y va al Memorial sin cifras', async () => {
    const id = await sembrar(contenido.ahorro({ objetivo: 100_000, inicial: 100_000 }));
    montar({ clave: id });
    await pulsar(comunes.celebrar.guardar);
    await screen.findByDisplayValue(/Vacaciones/);
    expect(screen.queryByDisplayValue(/100/)).toBeNull();
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.ahorros[0]?.recuerdo).not.toBeNull(),
    );
  });

  it('cómo crecería: la tasa la pone la persona, y se dice con qué se cuenta', async () => {
    const id = await sembrar(contenido.ahorro({ inicial: 1_000_000 }));
    montar({ clave: id });
    await pulsar(empiezaPor(textos.crece.titulo));
    expect(screen.getAllByText(textos.crece.sinIntereses)).toHaveLength(3);
    await escribirEn(empiezaPor(textos.crece.tasa), '10');
    screen.getByText('En 1 año: $1.100.000');
    screen.getByText('$1.000.000 puestos por ti y $100.000 de intereses.');
    screen.getByText(/^Es un ejemplo, no una promesa/);
  });

  it('a la papelera', async () => {
    const id = await sembrar(contenido.ahorro());
    montar({ clave: id });
    await screen.findByText(textos.uno.llevas);
    await pulsar(es.comun.masOpciones);
    await pulsar(textos.uno.eliminar);
    await pulsar(comunes.eliminar.boton);
    await waitFor(async () => expect((await guardadas()).finanzas.ahorros).toEqual([]));
  });
});

describe('escribirlo', () => {
  const NUEVO = { clave: claveDe('ahorro') };

  it('ofrece los ocho de siempre y otro, y con elegir basta', async () => {
    montar(NUEVO);
    await screen.findByText(textos.escribir.paraQue);
    for (const idea of Object.values(textos.ideas)) screen.getByText(idea);
    expect(Object.keys(textos.ideas)).toHaveLength(9);
    await pulsar(empiezaPor(es.finanzas.paraQueSeAhorra.vivienda));
    await pulsar(es.comun.guardar);
    await screen.findByText(textos.uno.sinMovimientos);
    expect((await guardadas()).finanzas.ahorros).toMatchObject([
      { para: 'vivienda', nombre: es.finanzas.paraQueSeAhorra.vivienda, objetivo: null },
    ]);
  });

  it('para otra cosa, pide un nombre', async () => {
    montar(NUEVO);
    await pulsar(empiezaPor(es.finanzas.paraQueSeAhorra.otro));
    await pulsar(es.comun.guardar);
    await screen.findByText(textos.errores.sinNombre);
  });

  it('el fondo de emergencia parte de lo que se gasta, y dice de dónde sale', async () => {
    await sembrar(contenido.movimiento('gasto', 1_000_000, '2026-06-10'));
    await sembrar(contenido.movimiento('gasto', 2_000_000, '2026-07-10'));
    montar({ clave: claveDe('ahorro', { como: 'emergencia' }) });
    await screen.findByText(textos.emergencia.titulo);
    screen.getByDisplayValue(/1\.500\.000/);
    screen.getByText(textos.emergencia.deDondeSale_other.replace('{{count}}', '2'));
    screen.getByText(textos.emergencia.referencia);
    await pulsar(/^3 meses de gastos/);
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.ahorros).toMatchObject([
        { para: 'emergencia', objetivo: 4_500_000 },
      ]),
    );
  });

  it('propone apartar lo que hace falta para llegar, y un día fijo', async () => {
    const id = await sembrar(contenido.ahorro({ objetivo: 1_200_000, fecha: '2027-08-15' }));
    montar({ clave: claveDe('ahorro', { id }) });
    await pulsar(textos.escribir.usarLoQueHaceFalta.replace('{{valor}}', '$100.000'));
    const conDia = screen.getByLabelText(empiezaPor(textos.escribir.conDia));
    await act(async () => void fireEvent(conDia, 'valueChange', true));
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect((await guardadas()).finanzas.ahorros).toMatchObject([
        { aporte: 100_000, cuando: { repeticion: CADA_MES } },
      ]),
    );
  });
});
