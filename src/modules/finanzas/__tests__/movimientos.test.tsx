// Apuntar un movimiento como se usa: decirlo con una frase, escribirlo y unirlo a su pago.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import type {
  ArchivoElegido,
  DeDonde,
  QueSePuedeElegir,
} from '@shared/services/storage/selectorDeArchivos';

import { claveDe } from '../models/clave';
import { cuando } from './datosDePrueba';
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

type Entregar = (elegido: ArchivoElegido) => Promise<void>;
/** Lo que hace el teléfono al ir a por una foto. */
const mockElegir = jest.fn<Promise<void>, [DeDonde, QueSePuedeElegir, Entregar]>();
jest.mock('@shared/services/storage/selectorDeArchivosExpo', () => ({
  selectorDeArchivosExpo: {
    elegir: (deDonde: DeDonde, admite: QueSePuedeElegir, alTener: Entregar) =>
      mockElegir(deDonde, admite, alTener),
  },
}));
const RECIBO: ArchivoElegido = {
  tipo: 'image/jpeg',
  nombre: '',
  miniatura: 'bWluaQ==',
  contenido: new TextEncoder().encode('un recibo'),
};

// Lo que se guarda desde la pantalla falla a partir del que se diga, hasta que se arregle.
const mockFalla = { guardarDe: null as string | null };
jest.mock('../repositories/repositorioFinanzas', () => {
  const real = jest.requireActual<typeof import('../repositories/repositorioFinanzas')>(
    '../repositories/repositorioFinanzas',
  );
  return {
    ...real,
    crearRepositorioFinanzas: (...con: Parameters<typeof real.crearRepositorioFinanzas>) => {
      const suyo = real.crearRepositorioFinanzas(...con);
      const siFalla = (clase: string): void => {
        if (clase === mockFalla.guardarDe) throw new Error('sin sitio');
      };
      return {
        ...suyo,
        guardar: async (uno: Parameters<typeof suyo.guardar>[0]) => {
          siFalla(uno.contenido.clase);
          return suyo.guardar(uno);
        },
        cambiar: async (...que: Parameters<typeof suyo.cambiar>) => {
          siFalla(que[1]);
          return suyo.cambiar(...que);
        },
      };
    },
  };
});

const { movimientos, categorias, tipos } = es.finanzas;
const { frase, escribir, vez, uno, falta, nuevos } = movimientos;
beforeEach(async () => {
  mockElegir.mockReset().mockResolvedValue(undefined);
  mockFalla.guardarDe = null;
  await estrenar();
});

const nuevo = (como?: Parameters<typeof claveDe>[1]) =>
  montar({ clave: claveDe('movimiento', como) });
const guardar = () => pulsar(es.comun.guardar);
const elUltimo = async () => (await guardadas()).finanzas.movimientos[0];
const esperarUno = () =>
  waitFor(async () => expect((await guardadas()).finanzas.movimientos).toHaveLength(1));

describe('con una frase', () => {
  it('enseña lo que ha entendido, y solo entonces lo guarda', async () => {
    const banco = await sembrar(contenido.cuenta());
    nuevo();
    await escribirEn(frase.campo, 'Gasté 45.000 pesos en mercado');
    await screen.findByText(frase.entendi);
    screen.getByText('$45.000 COP');
    screen.getByText(new RegExp(`^${tipos.gasto} · ${categorias.alimentacion} · Hoy · Banco$`));
    // Los demás campos no están: no se sabría cuál vale.
    expect(screen.queryByLabelText(/^Cuánto/)).toBeNull();
    expect((await guardadas()).finanzas.movimientos).toHaveLength(0);

    await pulsar(frase.guardar);
    await esperarUno();
    expect(await elUltimo()).toMatchObject({
      tipo: 'gasto',
      valor: 45_000,
      categoria: 'alimentacion',
      cuenta: banco,
      dia: HOY,
    });
    // De vuelta en la portada, que ya lo cuenta.
    await screen.findByText(es.finanzas.resumen.esteMes);
  });

  it('si no dice cuánto, lo pide y pasa a los campos con lo demás puesto', async () => {
    nuevo();
    await escribirEn(frase.campo, 'Almuerzo ayer');
    await screen.findByText(falta.valor);
    expect(screen.queryByRole('button', { name: frase.guardar })).toBeNull();
    await pulsar(frase.completar);
    await escribirEn(/^Cuánto/, '18000');
    await guardar();
    await esperarUno();
    expect(await elUltimo()).toMatchObject({ valor: 18_000, dia: '2026-08-14' });
  });
});

describe('un diezmo apuntado en «Iglesia»', () => {
  it('se ofrece pasarlo a Generosidad con un toque, y ahí se dice qué fue', async () => {
    nuevo({ como: 'gasto' });
    await escribirEn(/^Cuánto/, '200000');
    expect(screen.queryByText(escribir.esDeDar)).toBeNull();
    // Es de las que se piden: no está entre las primeras.
    const iglesia = new RegExp(`^${categorias.iglesia}`);
    if (screen.queryByRole('button', { name: iglesia }) === null)
      await pulsar(es.finanzas.elegir.masCategorias);
    await pulsar(iglesia);
    await screen.findByText(escribir.esDeDar);
    await pulsar(escribir.aGenerosidad);
    await waitFor(() => expect(screen.queryByText(escribir.esDeDar)).toBeNull());
    await pulsar(new RegExp(`${es.finanzas.destinos.diezmo}$`));
    await guardar();
    await esperarUno();
    expect(await elUltimo()).toMatchObject({ categoria: 'generosidad', dar: 'diezmo' });
  });

  it('no se cambia solo: dicho con una frase también se ofrece, y se puede dejar como está', async () => {
    nuevo();
    await escribirEn(frase.campo, 'Di 50.000 a la iglesia');
    await screen.findByText(escribir.esDeDar);
    await pulsar(frase.guardar);
    await esperarUno();
    expect(await elUltimo()).toMatchObject({ categoria: 'iglesia', dar: null });
  });

  it('desde la frase, el toque lo pasa con lo demás puesto', async () => {
    nuevo();
    await escribirEn(frase.campo, 'Di 50.000 a la iglesia');
    await pulsar(escribir.aGenerosidad);
    await screen.findByText(new RegExp(`^${escribir.paraDar}`));
    await guardar();
    await esperarUno();
    expect(await elUltimo()).toMatchObject({ categoria: 'generosidad', valor: 50_000 });
  });
});

describe('escribirlo', () => {
  it('sin ninguna cuenta también se puede', async () => {
    nuevo({ como: 'gasto' });
    await escribirEn(/^Cuánto/, '12000');
    await pulsar(new RegExp(categorias.transporte));
    await guardar();
    await esperarUno();
    expect(await elUltimo()).toMatchObject({ categoria: 'transporte', cuenta: null });
  });

  it('sin valor no se guarda, y dice qué falta', async () => {
    nuevo({ como: 'gasto' });
    await guardar();
    await screen.findByText(falta.valor);
    expect((await guardadas()).finanzas.movimientos).toHaveLength(0);
  });

  it('un traspaso entre monedas pide las dos cifras, y no es ni gasto ni ingreso', async () => {
    const banco = await sembrar(contenido.cuenta({ inicial: 1_000_000 }));
    const dolares = await sembrar(contenido.cuenta({ nombre: 'Dólares', moneda: 'USD' }));
    nuevo({ como: 'traspaso', sobre: banco });
    await screen.findByRole('header', { name: nuevos.traspaso });
    await escribirEn(/^Cuánto$/, '400000');
    await pulsar(/A dónde llega: Dólares/);
    await escribirEn(/^Cuánto llegó/, '100');
    await guardar();
    await esperarUno();
    const { libro } = await guardadas();
    expect(libro.cuentas.get(banco)).toBe(600_000);
    expect(libro.cuentas.get(dolares)).toBe(10_000);
  });

  it('el pago de una deuda propone el interés, y no cuenta dos veces', async () => {
    const id = await sembrar(
      contenido.deuda({ inicial: 1_000_000, tasa: 2, tasaEs: 'mensual', cuota: 200_000 }),
    );
    nuevo({ como: 'pago', sobre: id });
    await screen.findByRole('header', { name: nuevos.pago });
    await guardar();
    await esperarUno();
    expect(await elUltimo()).toMatchObject({ tipo: 'pago', valor: 200_000, interes: 20_000 });
    // De los 200.000, 180.000 bajan lo que se debe.
    expect((await guardadas()).libro.deudas.get(id)).toBe(820_000);
  });

  it('si se repite, deja también el pago fijo, con la primera vez ya hecha', async () => {
    nuevo({ como: 'gasto' });
    await escribirEn(/^Cuánto/, '60000');
    await escribirEn(escribir.descripcion, 'El gimnasio');
    await pulsar(escribir.masDetalles);
    const seRepite = await screen.findByLabelText(new RegExp(escribir.seRepite));
    await act(async () => void fireEvent(seRepite, 'valueChange', true));
    await guardar();
    await esperarUno();
    const { finanzas } = await guardadas();
    expect(finanzas.fijos).toMatchObject([{ nombre: 'El gimnasio', valor: 60_000 }]);
    expect(finanzas.movimientos[0]?.origen).toEqual({ fijoId: finanzas.fijos[0]?.id, dia: HOY });
  });

  it('si falla a la mitad lo dice, no pierde nada, y al repetirlo no deja dos pagos fijos', async () => {
    nuevo({ como: 'gasto' });
    await escribirEn(/^Cuánto/, '60000');
    await pulsar(escribir.masDetalles);
    const seRepite = await screen.findByLabelText(new RegExp(escribir.seRepite));
    await act(async () => void fireEvent(seRepite, 'valueChange', true));
    mockFalla.guardarDe = 'movimiento';
    await guardar();
    await screen.findByText(es.errores.guardar);
    expect((await guardadas()).finanzas.movimientos).toHaveLength(0);

    mockFalla.guardarDe = null;
    await escribirEn(/^Cuánto/, '70000');
    await guardar();
    await esperarUno();
    const { finanzas } = await guardadas();
    expect(finanzas.fijos).toMatchObject([{ valor: 70_000 }]);
    expect(finanzas.movimientos).toMatchObject([
      { valor: 70_000, origen: { fijoId: finanzas.fijos[0]?.id } },
    ]);
  });

  it('lleva la foto del recibo, y se ve al abrirlo', async () => {
    mockElegir.mockImplementationOnce(async (_deDonde, _admite, alTener) => alTener(RECIBO));
    const { unmount } = nuevo({ como: 'gasto' });
    await escribirEn(/^Cuánto/, '30000');
    await pulsar(escribir.masDetalles);
    await pulsar(es.archivos.origen.camara);
    await screen.findByRole('button', { name: 'Foto 1 de 1' });
    await guardar();
    await esperarUno();
    unmount();
    montar({ clave: (await elUltimo())!.id });
    await screen.findByText(uno.comprobante);
    await screen.findByRole('button', { name: 'Foto 1 de 1' });
  });

  it('lo que se deja a medias sigue ahí al volver', async () => {
    const { unmount } = nuevo({ como: 'gasto' });
    await escribirEn(escribir.descripcion, 'Los zapatos');
    await act(async () => new Promise((seguir) => setTimeout(seguir, 1200)));
    unmount();
    nuevo({ como: 'gasto' });
    const campo = await screen.findByLabelText(escribir.descripcion);
    expect((campo.props as { value?: string }).value).toBe('Los zapatos');
  });
});

describe('si se parece a un pago pendiente', () => {
  const elArriendo = () =>
    sembrar(contenido.fijo({ valor: 900_000, cuando: cuando('2026-08-05') }));
  const pagarlo = async () => {
    nuevo({ como: 'gasto' });
    await escribirEn(/^Cuánto/, '900000');
    await pulsar(new RegExp(categorias.vivienda));
    await guardar();
    await screen.findByText('¿Es «Arriendo»?');
    expect((await guardadas()).finanzas.movimientos).toHaveLength(0);
  };

  it('pregunta, y si lo es queda pagado', async () => {
    const fijoId = await elArriendo();
    await pagarlo();
    await pulsar(vez.si);
    await esperarUno();
    expect((await elUltimo())?.origen).toEqual({ fijoId, dia: '2026-08-05' });
  });

  it('y si no, se guarda suelto; después todavía se puede unir', async () => {
    const fijoId = await elArriendo();
    await pagarlo();
    await pulsar(vez.no);
    await esperarUno();
    const suelto = await elUltimo();
    expect(suelto?.origen).toBeNull();
    montar({ clave: suelto!.id });
    await screen.findByText(/^¿Es «Arriendo»\? Tocaba/);
    await pulsar(vez.si);
    await waitFor(async () =>
      expect((await elUltimo())?.origen).toEqual({ fijoId, dia: '2026-08-05' }),
    );
  });
});
