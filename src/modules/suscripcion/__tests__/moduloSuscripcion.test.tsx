// La pantalla de suscripción.
//
// Lo que se vigila aquí es el tono. Es la pantalla donde más fácil resulta
// apretar —urgencia, culpa, letra pequeña— y donde peor sienta: alguien que
// está decidiendo si paga por acompañamiento espiritual no debería sentirse
// empujado.
import { act, fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import {
  pagosNoDisponibles,
  type ProductoTienda,
  type PuertoPagos,
} from '@shared/services/suscripcion/puertoPagos';
import type {
  RepositorioSuscripcion,
  Suscripcion,
} from '@shared/services/suscripcion/repositorioSuscripcion';
import { renderizar } from '@shared/testing/renderizar';

import { SuscripcionContenedor } from '../screens/SuscripcionContenedor';

const EN_UN_MES = '2099-09-04T10:00:00.000Z';

const repositorioCon = (suscripcion: Suscripcion | null): RepositorioSuscripcion => ({
  actual: async () => suscripcion,
});

/** Tienda con lo que se le diga, y que nunca concede acceso por sí sola. */
const tiendaCon = (productos: readonly ProductoTienda[]): PuertoPagos => ({
  disponible: true,
  productos: async () => productos,
  comprar: async () => null,
  restaurar: async () => [],
});

const { suscripcion } = es;

const PRODUCTO: ProductoTienda = {
  id: 'anual',
  precio: '29,99 €',
  periodicidad: 'anual',
  diasDePrueba: 7,
};

const montar = (opciones: { suscripcion?: Suscripcion | null; pagos?: PuertoPagos } = {}) =>
  renderizar(
    <SuscripcionContenedor
      alVolver={() => undefined}
      repositorio={repositorioCon(opciones.suscripcion ?? null)}
      pagos={opciones.pagos ?? tiendaCon([])}
    />,
  );

describe('el tono', () => {
  it('lo primero que dice es que la aplicación funciona sin pagar', async () => {
    montar();

    expect(await screen.findByText(suscripcion.lema)).toBeTruthy();
    expect(screen.getByText(suscripcion.invitacion)).toBeTruthy();
  });

  it('dice que el contenido sigue siendo suyo pase lo que pase', async () => {
    // Y lo dice siempre, también estando suscrito: es lo que quita el miedo.
    montar({
      suscripcion: {
        plan: 'anual',
        estado: 'active',
        renuevaEn: EN_UN_MES,
        terminaAlAcabarElPeriodo: false,
        enGraciaHasta: null,
      },
    });

    expect(await screen.findByText(suscripcion.siempre.titulo)).toBeTruthy();
  });

  it('un pago rechazado se cuenta sin amenazar', async () => {
    montar({
      suscripcion: {
        plan: 'anual',
        estado: 'grace',
        renuevaEn: null,
        terminaAlAcabarElPeriodo: false,
        enGraciaHasta: EN_UN_MES,
      },
    });

    // «Sigues teniendo acceso mientras lo resuelves» es literal: el periodo de
    // gracia existe en el esquema.
    expect(await screen.findByText(/Sigues teniendo acceso mientras lo resuelves/)).toBeTruthy();
  });

  it('no mete prisa ni culpa', async () => {
    montar({ pagos: tiendaCon([PRODUCTO]) });
    await screen.findByText(suscripcion.lema);

    const texto = JSON.stringify(screen.toJSON()).toLowerCase();
    for (const prohibido of [
      'última oportunidad',
      'no pierdas',
      'solo hoy',
      'te quedan',
      'urgente',
    ]) {
      expect(texto).not.toContain(prohibido);
    }
  });
});

describe('sin tienda conectada', () => {
  it('lo dice, sin botones que no hacen nada y sin preguntar al servidor', async () => {
    const actual = jest.fn(async () => null);
    renderizar(
      <SuscripcionContenedor
        alVolver={() => undefined}
        repositorio={{ actual }}
        pagos={pagosNoDisponibles}
      />,
    );

    expect(await screen.findByText(suscripcion.noDisponible)).toBeTruthy();
    expect(screen.queryByRole('button', { name: suscripcion.comprar })).toBeNull();
    expect(screen.queryByRole('button', { name: suscripcion.restaurar })).toBeNull();
    expect(actual).not.toHaveBeenCalled();
  });
});

describe('con tienda y nada a la venta', () => {
  it('restaurar compras sigue estando a la vista', async () => {
    // Cambiar de teléfono no puede obligar a pagar dos veces, y esconderlo lo
    // haría en la práctica.
    montar();

    expect(await screen.findByRole('button', { name: suscripcion.restaurar })).toBeTruthy();
    expect(screen.getByText(suscripcion.noDisponible)).toBeTruthy();
  });
});

describe('con productos en la tienda', () => {
  it('el precio se enseña tal y como lo da la tienda', async () => {
    // No se formatea aquí: la tienda ya lo da en la moneda de la persona, y
    // reformatearlo produciría un número distinto al del diálogo de compra.
    montar({ pagos: tiendaCon([PRODUCTO]) });

    expect(await screen.findByText('29,99 € al año')).toBeTruthy();
    expect(screen.getByText('7 días de prueba')).toBeTruthy();
  });

  it('comprar no concede acceso por sí solo', async () => {
    // El recibo lo valida el servidor. Entre pulsar y tener acceso hay una
    // validación que esta pantalla no puede saltarse.
    const pagos = tiendaCon([PRODUCTO]);
    montar({ pagos });

    const boton = await screen.findByRole('button', { name: 'Suscribirme' });
    await act(async () => {
      fireEvent.press(boton);
    });

    // El repositorio sigue diciendo que no hay suscripción, y la pantalla lo
    // respeta en vez de adelantarse.
    expect(await screen.findByText(suscripcion.estado.sinSuscripcion)).toBeTruthy();
  });
});

describe('el estado de la suscripción', () => {
  it('una activa dice cuándo se renueva', async () => {
    montar({
      suscripcion: {
        plan: 'anual',
        estado: 'active',
        renuevaEn: EN_UN_MES,
        terminaAlAcabarElPeriodo: false,
        enGraciaHasta: null,
      },
    });

    expect(await screen.findByText(suscripcion.estado.activa)).toBeTruthy();
    expect(screen.getByText(/Se renueva el 4 de septiembre de 2099/)).toBeTruthy();
  });

  it('una cancelada dice cuándo termina, no cuándo se renueva', async () => {
    // Decir «se renueva» de algo que no se va a renovar sería mentir.
    montar({
      suscripcion: {
        plan: 'anual',
        estado: 'canceled',
        renuevaEn: EN_UN_MES,
        terminaAlAcabarElPeriodo: true,
        enGraciaHasta: null,
      },
    });

    expect(await screen.findByText(/Termina el 4 de septiembre de 2099/)).toBeTruthy();
    expect(screen.queryByText(/Se renueva/)).toBeNull();
  });

  it.each([
    ['caducada', 'expired', '2026-02-04T10:00:00.000Z', null, /^Terminó el 4 de febrero de 2026/],
    ['cancelada hace tiempo', 'canceled', '2026-02-04T10:00:00.000Z', null, /^Terminó el 4 de feb/],
    [
      'con un pago que no llegó a resolverse',
      'grace',
      '2026-02-04T10:00:00.000Z',
      '2026-02-20T10:00:00.000Z',
      /^Terminó el 20 de febrero de 2026/,
    ],
  ] as const)('una %s lo dice en pasado', async (_cual, estado, renuevaEn, enGraciaHasta, dice) => {
    montar({
      suscripcion: {
        plan: 'anual',
        estado,
        renuevaEn,
        terminaAlAcabarElPeriodo: false,
        enGraciaHasta,
      },
    });

    expect(await screen.findByText(suscripcion.estado.caducada)).toBeTruthy();
    expect(screen.getByText(dice)).toBeTruthy();
    expect(screen.queryByText(/Se renueva|Termina el/)).toBeNull();
  });

  it('de una devuelta antes de tiempo no se da una fecha que no ha llegado', async () => {
    montar({
      suscripcion: {
        plan: 'anual',
        estado: 'expired',
        renuevaEn: EN_UN_MES,
        terminaAlAcabarElPeriodo: false,
        enGraciaHasta: null,
      },
    });

    expect(await screen.findByText(suscripcion.estado.caducada)).toBeTruthy();
    expect(screen.queryByText(/2099/)).toBeNull();
  });

  it('sin suscripción no inventa fechas', async () => {
    montar();

    expect(await screen.findByText(suscripcion.estado.sinSuscripcion)).toBeTruthy();
    expect(screen.queryByText(/Se renueva/)).toBeNull();
    expect(screen.queryByText(/Termina el/)).toBeNull();
  });
});

describe('cuando algo no sale', () => {
  const falla = async (): Promise<never> => Promise.reject(new Error('StoreKit: 0'));
  const pulsar = async (nombre: string): Promise<void> => {
    const boton = await screen.findByRole('button', { name: nombre });
    await act(async () => void fireEvent.press(boton));
  };

  it('a quien paga no se le dice «no tienes suscripción» por no haber podido mirarlo', async () => {
    const actual = jest
      .fn<Promise<Suscripcion | null>, []>()
      .mockImplementationOnce(falla)
      .mockResolvedValue({
        plan: 'anual',
        estado: 'active',
        renuevaEn: EN_UN_MES,
        terminaAlAcabarElPeriodo: false,
        enGraciaHasta: null,
      });
    renderizar(
      <SuscripcionContenedor
        alVolver={() => undefined}
        repositorio={{ actual }}
        pagos={tiendaCon([])}
      />,
    );

    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
    expect(screen.queryByText(suscripcion.estado.sinSuscripcion)).toBeNull();

    await pulsar('Reintentar');
    expect(await screen.findByText(suscripcion.estado.activa)).toBeTruthy();
  });

  it('de una compra a medias no se asegura ni que se cobró ni que no', async () => {
    montar({ pagos: { ...tiendaCon([PRODUCTO]), comprar: falla } });
    await pulsar('Suscribirme');

    expect(await screen.findByText(/^No pudimos terminar la suscripción/)).toBeTruthy();
    expect(screen.getByText(/mira en la tienda si llegó a hacerse/)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain('StoreKit');
  });

  it('cancelarla en la tienda no es un fallo', async () => {
    montar({ pagos: tiendaCon([PRODUCTO]) });
    await pulsar('Suscribirme');

    expect(await screen.findByRole('button', { name: 'Suscribirme' })).toBeTruthy();
    expect(screen.queryByText(/^No pudimos/)).toBeNull();
  });

  it('no poder consultar la tienda no es que no haya nada', async () => {
    montar({ pagos: { ...tiendaCon([]), restaurar: falla } });
    await pulsar('Ya pagué en otro teléfono');

    expect(await screen.findByText(/^No pudimos consultar la tienda/)).toBeTruthy();
    expect(screen.queryByText(suscripcion.nadaQueRestaurar)).toBeNull();
  });

  it('buscar y no encontrar también se dice', async () => {
    montar();
    expect(await screen.findByText(suscripcion.estado.sinSuscripcion)).toBeTruthy();
    expect(screen.queryByText(suscripcion.nadaQueRestaurar)).toBeNull();

    await pulsar('Ya pagué en otro teléfono');

    expect(await screen.findByText(suscripcion.nadaQueRestaurar)).toBeTruthy();
  });

  it('los precios que no llegan se pueden volver a pedir', async () => {
    const productos = jest
      .fn<Promise<readonly ProductoTienda[]>, []>()
      .mockImplementationOnce(falla)
      .mockResolvedValue([PRODUCTO]);
    montar({ pagos: { ...tiendaCon([]), productos } });

    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
    expect(screen.queryByText(suscripcion.noDisponible)).toBeNull();

    await pulsar('Reintentar');
    expect(await screen.findByRole('button', { name: 'Suscribirme' })).toBeTruthy();
  });
});
