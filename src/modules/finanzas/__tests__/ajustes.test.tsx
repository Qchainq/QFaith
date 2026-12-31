// Los ajustes y las categorías, con lo que queda guardado después de tocar cada cosa.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { Vista } from '../models/vistas';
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

const mockIdentificarse = jest.fn(async () => true);
const mockSePuede = jest.fn(async () => true);
jest.mock('@shared/services/keys/almacenSeguro', () => ({
  ...jest.requireActual<object>('@shared/services/keys/almacenSeguro'),
  pedirDesbloqueoBiometrico: () => mockIdentificarse(),
  sePuedePedirIdentificarse: () => mockSePuede(),
}));

// La portada es de otra pantalla: aquí solo hace falta para llegar.
let mockA: Vista = { nombre: 'ajustes' };
jest.mock('../screens/resumen', () => {
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  const { useEnFinanzas } = jest.requireActual<typeof import('../services/contextoFinanzas')>(
    '../services/contextoFinanzas',
  );
  return {
    PantallaResumen: () => {
      const { ir } = useEnFinanzas();
      return (
        <Pressable accessibilityRole="button" onPress={() => ir(mockA)}>
          <Text>Ir</Text>
        </Pressable>
      );
    },
  };
});

jest.setTimeout(30_000);
beforeEach(async () => {
  mockIdentificarse.mockResolvedValue(true);
  mockSePuede.mockResolvedValue(true);
  await estrenar();
});

const abrir = async (nombre: 'ajustes' | 'categorias'): Promise<void> => {
  mockA = { nombre };
  montar();
  await pulsar('Ir');
};
const encender = async (etiqueta: string, valor: boolean): Promise<void> => {
  const uno = await screen.findByRole('switch', { name: etiqueta });
  await act(async () => void fireEvent(uno, 'valueChange', valor));
};
const losAjustes = async () => (await guardadas()).finanzas.ajustes;

describe('los ajustes', () => {
  it('la moneda principal se cambia, y lo apuntado se queda en la suya', async () => {
    await sembrar(contenido.cuenta({ nombre: 'Banco' }));
    await abrir('ajustes');
    await pulsar('Moneda principal');
    expect(screen.getByText(/nada se convierte/)).toBeTruthy();
    await pulsar('Sol peruano');
    await waitFor(async () => expect((await losAjustes()).moneda).toBe('PEN'));
    expect((await guardadas()).finanzas.cuentas[0]?.moneda).toBe('COP');
  });

  it('tapa las cifras', async () => {
    await abrir('ajustes');
    await encender('Tapar las cifras', true);
    await waitFor(async () => expect((await losAjustes()).tapadas).toBe(true));
  });

  it('pide identificarse al entrar; para quitarlo hay que hacerlo antes', async () => {
    await abrir('ajustes');
    await encender('Pedir que me identifique al entrar', true);
    await waitFor(async () => expect((await losAjustes()).conLlave).toBe(true));
    // No echa a quien lo acaba de encender.
    await screen.findByText('Qué se guarda y quién lo ve');

    mockIdentificarse.mockResolvedValue(false);
    await encender('Pedir que me identifique al entrar', false);
    expect((await losAjustes()).conLlave).toBe(true);
    mockIdentificarse.mockResolvedValue(true);
    await encender('Pedir que me identifique al entrar', false);
    await waitFor(async () => expect((await losAjustes()).conLlave).toBe(false));
  });

  it('en un teléfono sin código dice que no protege', async () => {
    mockSePuede.mockResolvedValue(false);
    await abrir('ajustes');
    await screen.findByText(/se abrirán sin preguntar, aunque esto esté encendido/);
  });

  it('dice qué se guarda, quién lo ve y que hoy es solo personal', async () => {
    await abrir('ajustes');
    await screen.findByText(/^Solo tú\. Ni nosotros, ni tu iglesia/);
    expect(screen.getByText(/No nos conectamos con tu banco/)).toBeTruthy();
    expect(screen.getByText('Este espacio es personal')).toBeTruthy();
    // Sin a dónde ir, los avisos no se ofrecen.
    expect(screen.queryByRole('button', { name: 'Avisos' })).toBeNull();
    await pulsar('Repetir los primeros pasos');
    await screen.findByText('¿En qué moneda llevas tus cuentas?');
  });
});

describe('las categorías', () => {
  it('se crea una propia, se le cambia el nombre, se retira y se recupera', async () => {
    await abrir('categorias');
    await pulsar('Nueva categoría');
    await escribirEn('Nombre', ' Mascotas ');
    await pulsar('Crear');
    await pulsar('Mascotas');
    const [suya] = (await losAjustes()).categorias;
    expect(suya).toMatchObject({ nombre: 'Mascotas', de: 'gasto', retirada: false });

    await escribirEn('Nombre', 'Perro');
    await pulsar('Guardar');
    await pulsar('Perro');
    await pulsar('Retirar');
    await screen.findByText('Retiradas');
    // La misma, con lo que se hubiera apuntado en ella.
    expect((await losAjustes()).categorias).toEqual([
      { id: suya?.id, nombre: 'Perro', de: 'gasto', retirada: true },
    ]);
    await pulsar('Recuperar «Perro»');
    await screen.findByRole('button', { name: 'Perro' });
    expect((await losAjustes()).categorias[0]?.retirada).toBe(false);
  });

  it('no deja dos con el mismo nombre, y dice dónde está la otra', async () => {
    await repositorio.cambiarAjustes((los) => ({
      ...los,
      categorias: [{ id: 'c1', nombre: 'Gimnasio', de: 'gasto', retirada: true }],
      escondidas: ['compras'],
    }));
    await abrir('categorias');
    await pulsar('Nueva categoría');
    await pulsar('Crear');
    expect(screen.getByText('Escribe un nombre.')).toBeTruthy();
    for (const [nombre, dice] of [
      ['alimentacion', /Ya hay una categoría con ese nombre/],
      ['GIMNASIO', /Ya tienes una retirada con ese nombre/],
      ['Compras', /apagada/],
    ] as const) {
      await escribirEn('Nombre', nombre);
      await pulsar('Crear');
      expect(screen.getByText(dice)).toBeTruthy();
    }
    expect((await losAjustes()).categorias).toHaveLength(1);
  });

  it('las de serie se esconden y se vuelven a enseñar; «Otros» siempre está', async () => {
    await abrir('categorias');
    await encender('Impuestos', false);
    await waitFor(async () => expect((await losAjustes()).escondidas).toEqual(['impuestos']));
    await encender('Impuestos', true);
    await waitFor(async () => expect((await losAjustes()).escondidas).toEqual([]));
    expect(screen.queryByRole('switch', { name: 'Otros' })).toBeNull();
  });

  it('las de ingreso van aparte', async () => {
    await abrir('categorias');
    const ingresos = await screen.findByText('Ingresos');
    await act(async () => void fireEvent.press(ingresos));
    expect(screen.getByRole('switch', { name: 'Salario' })).toBeTruthy();
    await pulsar('Nueva categoría');
    await escribirEn('Nombre', 'Clases');
    await pulsar('Crear');
    await screen.findByRole('button', { name: 'Clases' });
    expect((await losAjustes()).categorias[0]?.de).toBe('ingreso');
  });
});
