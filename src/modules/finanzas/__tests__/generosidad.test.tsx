import { act, fireEvent, screen } from '@testing-library/react-native';

import { claveDeParte } from '../models/clave';
import { ENSENANZAS_DE_DAR } from '../models/ensenanzasDeDar';
import { loDado, moverAno, periodoDeDar, vecesQueSeDio } from '../use-cases/generosidad';
import { afuera, contenido, estrenar, guardadas, montar, pulsar, sembrar } from './montado';

beforeEach(estrenar);

const dar = (valor: number, dia: string, suyo: object = {}) =>
  contenido.movimiento('gasto', valor, dia, { categoria: 'generosidad', ...suyo });
const abrir = () => montar({ clave: claveDeParte('generosidad') });

describe('la cuenta', () => {
  it('por tiempos y por destino, sin mezclar monedas ni contar los demás gastos', async () => {
    await sembrar(dar(50_000, '2026-08-02', { dar: 'ofrenda' }));
    await sembrar(dar(30_000, '2026-08-09', { dar: 'diezmo' }));
    await sembrar(dar(10_000, '2026-08-10'));
    await sembrar(dar(20_000, '2026-02-10', { dar: 'ofrenda' }));
    await sembrar(dar(5_000, '2025-12-31', { dar: 'misiones' }));
    await sembrar(dar(40, '2026-08-10', { dar: 'ayuda', moneda: 'USD' }));
    await sembrar(contenido.movimiento('gasto', 99_000, '2026-08-10', { categoria: 'salud' }));
    const { finanzas, libro } = await guardadas();
    const de = (tiempo: 'mes' | 'ano' | 'todo') =>
      loDado(finanzas, libro, periodoDeDar(tiempo, '2026-08'), ['COP', 'USD']).map(
        ({ moneda, total }) => [moneda, total],
      );
    expect(de('mes')).toEqual([
      ['COP', 90_000],
      ['USD', 40],
    ]);
    expect(de('ano')[0]).toEqual(['COP', 110_000]);
    expect(de('todo')[0]).toEqual(['COP', 115_000]);
    // En el orden de siempre: no es una clasificación.
    expect(loDado(finanzas, libro, periodoDeDar('mes', '2026-08'), ['COP'])[0]!.porDestino).toEqual(
      [
        { destino: 'diezmo', cuanto: 30_000 },
        { destino: 'ofrenda', cuanto: 50_000 },
        { destino: 'sinDecir', cuanto: 10_000 },
      ],
    );
    expect(vecesQueSeDio(finanzas, periodoDeDar('todo', '2026-08'))).toHaveLength(6);
    expect([moverAno('2026-08', -1), moverAno('2026-08', 1)]).toEqual(['2025-08', '2027-08']);
  });
});

describe('la pantalla', () => {
  it('sin nada no insiste, y deja claro quién lo ve', async () => {
    abrir();
    expect(await screen.findByText(/^De este tiempo no hay nada apuntado/)).toBeOnTheScreen();
    expect(screen.getByText('Esto solo lo ves tú')).toBeOnTheScreen();
    expect(screen.getByText(/^Ni tu iglesia, ni tus líderes, ni nosotros/)).toBeOnTheScreen();
  });

  it('dice cuánto y a qué, sin proporciones ni comparaciones', async () => {
    await sembrar(dar(50_000, '2026-08-02', { dar: 'ofrenda' }));
    await sembrar(dar(20_000, '2026-02-10', { dar: 'misiones' }));
    await sembrar(contenido.movimiento('ingreso', 2_000_000, '2026-08-01'));
    abrir();
    expect(await screen.findByText('Lo que diste · Agosto de 2026')).toBeOnTheScreen();
    expect(screen.queryByText('Misiones')).toBeNull();
    await act(async () => void fireEvent.press(screen.getByRole('tab', { name: 'Año' })));
    expect(await screen.findByText('Lo que diste · 2026')).toBeOnTheScreen();
    expect(screen.getByText('$70.000')).toBeOnTheScreen();
    expect(screen.getAllByText('Misiones').length).toBeGreaterThan(0);
    expect(screen.queryByText(/%|más que|menos que|meta|deberías/)).toBeNull();

    await pulsar('Año anterior');
    expect(await screen.findByText(/^De este tiempo no hay nada apuntado/)).toBeOnTheScreen();
    await pulsar('Año siguiente');
    expect(await screen.findByText('$70.000')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Año siguiente' })).toBeDisabled();
  });

  it('enseña seis cosas, cada una con dónde leerla', async () => {
    abrir();
    expect(ENSENANZAS_DE_DAR).toHaveLength(6);
    await pulsar(/Generosidad no es presión/);
    expect(await screen.findByText(/puedes decir que no/)).toBeOnTheScreen();
    await pulsar('Leer 2 Corintios 8:8');
    expect(afuera).toHaveBeenCalledWith({
      a: 'biblia',
      pasaje: expect.objectContaining({ libro: '2CO', capitulo: 8, versiculoInicio: 8 }),
    });
    // De una en una.
    await pulsar(/Dar porque quieres/);
    expect(screen.queryByText(/puedes decir que no/)).toBeNull();
  });
});
