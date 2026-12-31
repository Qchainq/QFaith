// Los movimientos una vez apuntados: abrir uno, corregirlo, repetirlo, quitarlo y encontrarlo.
import { screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import { claveDeParte } from '../models/clave';
import {
  afuera,
  contenido,
  escribirEn,
  estrenar,
  guardadas,
  HOY,
  montar,
  pulsar,
  sembrar,
} from './montado';

jest.mock('@modules/personas/hooks/useNombrados', () => ({
  useNombrados: () => (nombres: readonly string[]) =>
    nombres.map((nombre) => ({ nombre, id: nombre === 'Marta' ? 'persona-1' : null })),
}));

const { movimientos, categorias } = es.finanzas;
const { escribir, uno, lista } = movimientos;
beforeEach(estrenar);

const guardar = () => pulsar(es.comun.guardar);
const elUltimo = async () => (await guardadas()).finanzas.movimientos[0];

describe('uno', () => {
  it('dice todo lo que tiene, y a una persona se va a su ficha', async () => {
    const banco = await sembrar(contenido.cuenta());
    const id = await sembrar(
      contenido.movimiento('gasto', 45_000, HOY, {
        cuenta: banco,
        categoria: 'alimentacion',
        descripcion: 'Mercado',
        persona: 'Marta',
        etiquetas: ['casa'],
        nota: 'Con el descuento.',
      }),
    );
    montar({ clave: id });
    await screen.findByRole('header', { name: 'Mercado' });
    screen.getByText('$45.000');
    screen.getByText(uno.apuntado);
    screen.getByText('Con el descuento.');
    screen.getByRole('button', { name: 'casa' });
    await pulsar(/^Marta/);
    expect(afuera).toHaveBeenCalledWith({ a: 'persona', id: 'persona-1' });
  });

  it('al corregirlo queda cómo estaba antes', async () => {
    const id = await sembrar(
      contenido.movimiento('gasto', 45_000, HOY, { descripcion: 'Mercado' }),
    );
    montar({ clave: id });
    await pulsar(escribir.cambiar);
    await escribirEn(/^Cuánto/, '54000');
    await guardar();
    await screen.findByText(uno.historial);
    screen.getByText('$54.000');
    screen.getByText(/^Antes: Gasto · \$45\.000/);
  });

  it('cuadrado solo si se comparó la cuenta después, y con sus palabras', async () => {
    const banco = await sembrar(
      contenido.cuenta({
        cuadres: [{ dia: HOY, saldo: 0, diferencia: 0, cuando: '2030-01-01T00:00:00.000Z' }],
      }),
    );
    const id = await sembrar(contenido.movimiento('gasto', 10, HOY, { cuenta: banco }));
    montar({ clave: id });
    await screen.findByText(uno.cuadrado);
    screen.getByText(uno.cuadradoExplica);
  });

  it('repetirlo lo trae escrito, de hoy', async () => {
    const id = await sembrar(
      contenido.movimiento('gasto', 7000, '2026-07-01', { descripcion: 'Bus' }),
    );
    montar({ clave: id });
    await pulsar(uno.repetir);
    await screen.findByDisplayValue('Bus');
    await guardar();
    await waitFor(async () => expect((await guardadas()).finanzas.movimientos).toHaveLength(2));
    expect(await elUltimo()).toMatchObject({ valor: 7000, dia: HOY, descripcion: 'Bus' });
  });

  it('va a la papelera después de preguntarlo, y dice que su pago vuelve a estar pendiente', async () => {
    const fijoId = await sembrar(contenido.fijo());
    const id = await sembrar(
      contenido.movimiento('gasto', 10, HOY, { origen: { fijoId, dia: '2026-08-05' } }),
    );
    montar({ clave: id });
    await pulsar(es.comun.masOpciones);
    await pulsar(uno.eliminar);
    await screen.findByText(new RegExp(uno.volveraPendiente));
    expect((await guardadas()).finanzas.movimientos).toHaveLength(1);
    await pulsar(es.finanzas.pagos.eliminar.boton);
    await waitFor(async () => expect((await guardadas()).finanzas.movimientos).toHaveLength(0));
  });
});

describe('la lista', () => {
  const abrir = () => montar({ clave: claveDeParte('movimientos') });

  it('sin nada, invita a apuntar el primero', async () => {
    abrir();
    await screen.findByText(movimientos.vacio.titulo);
    expect(screen.queryByLabelText(lista.buscar)).toBeNull();
  });

  it('por meses con lo que entró y salió; se busca, se filtra y al volver sigue igual', async () => {
    await sembrar(
      contenido.movimiento('gasto', 45_000, HOY, {
        categoria: 'alimentacion',
        descripcion: 'Mercado',
      }),
    );
    await sembrar(contenido.movimiento('ingreso', 900_000, '2026-08-01', { categoria: 'salario' }));
    await sembrar(contenido.movimiento('gasto', 20_000, '2026-07-10', { descripcion: 'Un taxi' }));
    abrir();
    await screen.findByText(/Entró \$900\.000/);
    screen.getByText(/Salió \$45\.000/);

    await escribirEn(lista.buscar, 'taxi');
    await waitFor(() => expect(screen.queryByText('Mercado')).toBeNull());
    await escribirEn(lista.buscar, 'nada de esto');
    await screen.findByText(lista.nadaAsi);
    await pulsar(lista.quitarTodos);
    await screen.findByText('Mercado');

    await pulsar(lista.filtrar);
    await pulsar(categorias.alimentacion);
    await pulsar('Ver 1 movimiento');
    await waitFor(() => expect(screen.queryByText('Un taxi')).toBeNull());
    await pulsar(/^Mercado/);
    await screen.findByText(uno.comprobante);
    await pulsar(es.comun.volver);
    await screen.findByRole('button', { name: `Quitar el filtro ${categorias.alimentacion}` });
    expect(screen.queryByText('Un taxi')).toBeNull();
  });
});
