// Los pasos se guardan solos: marcando deprisa, escribiendo, saliendo y cuando no se puede.
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { usePasosQueSeGuardan } from '../hooks/usePasosQueSeGuardan';
import { juntarPasos, type CambioDePasos, type Pasos } from '../use-cases/pasos';

const paso = (id: string, texto = id, hecho = false) => ({ id, texto, hecho });
const GUARDADOS: Pasos = [paso('a'), paso('b')];

const oyentes = new Set<(estado: AppStateStatus) => void>();
beforeEach(() => {
  jest.useFakeTimers();
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.useRealTimers());

/** Lo guardado, y una puerta que cada escritura espera a que se le abra. */
function conAlmacen() {
  const almacen = { guardados: GUARDADOS };
  const puertas: ((sale: boolean) => void)[] = [];
  let turno: Promise<unknown> = Promise.resolve();
  const alGuardar = jest.fn((cambio: CambioDePasos): Promise<Pasos> => {
    const permiso = new Promise<boolean>((abrir) => puertas.push(abrir));
    const escritura = turno.then(async () => {
      if (!(await permiso)) throw new Error('disco lleno');
      almacen.guardados = juntarPasos(cambio, almacen.guardados);
      return almacen.guardados;
    });
    turno = escritura.catch(() => undefined);
    return escritura;
  });
  const montado = renderHook(
    ({ guardados }: { guardados: Pasos }) => usePasosQueSeGuardan(guardados, alGuardar),
    { initialProps: { guardados: GUARDADOS } },
  );
  const ahora = () => montado.result.current;
  return {
    almacen,
    alGuardar,
    montado,
    ahora,
    poner: (pasos: Pasos) => act(() => ahora().alCambiar(pasos)),
    /** Cambiar y soltar, como al marcar una casilla. */
    dejar: (pasos: Pasos) =>
      act(async () => {
        ahora().alCambiar(pasos);
        void ahora().asentar();
      }),
    dejarPasar: (cual: number, sale = true) => act(async () => puertas[cual]?.(sale)),
    llega: (guardados: Pasos) => {
      almacen.guardados = guardados;
      act(() => montado.rerender({ guardados }));
    },
  };
}

it('marcar y desmarcar antes de que se guarde deja lo último', async () => {
  const { almacen, ahora, dejar, dejarPasar } = conAlmacen();
  await dejar([paso('a', 'a', true), paso('b')]);
  await dejar([paso('a'), paso('b')]);
  await dejarPasar(0);
  // El primero ya está, y lo que se ve sigue siendo lo último que se hizo.
  expect(ahora().pasos).toEqual(GUARDADOS);
  await dejarPasar(1);
  expect(almacen.guardados).toEqual(GUARDADOS);
  expect(ahora().pasos).toEqual(GUARDADOS);
});

it('lo que llega de otro teléfono se ve, sin tocar la línea que se escribe', async () => {
  const { almacen, ahora, poner, llega, dejarPasar } = conAlmacen();
  poner([paso('a'), paso('b', 'a medio escr')]);
  llega([paso('a', 'a', true), paso('b'), paso('c')]);
  const juntos = [paso('a', 'a', true), paso('b', 'a medio escr'), paso('c')];
  expect(ahora().pasos).toEqual(juntos);

  await act(async () => void ahora().asentar());
  await dejarPasar(0);
  expect(almacen.guardados).toEqual(juntos);
});

it('se guarda mientras se escribe, y una línea vacía no es un paso', async () => {
  const { alGuardar, ahora, poner, dejarPasar } = conAlmacen();
  poner([...GUARDADOS, paso('n', '')]);
  await act(async () => jest.advanceTimersByTime(5_000));
  expect(alGuardar).not.toHaveBeenCalled();

  poner([...GUARDADOS, paso('n', 'Llamar ')]);
  await act(async () => jest.advanceTimersByTime(5_000));
  await dejarPasar(0);
  expect(alGuardar).toHaveBeenCalledTimes(1);
  // Lo que se ve no se recorta bajo los dedos.
  expect(ahora().pasos.at(-1)).toEqual(paso('n', 'Llamar '));
  expect(ahora().sinGuardar).toBe(false);
});

it('al dejar de estar delante, y al irse la pantalla, se guarda lo que hubiera', async () => {
  const { almacen, alGuardar, poner, montado, dejarPasar } = conAlmacen();
  poner([paso('a', 'uno'), paso('b')]);
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  await dejarPasar(0);
  expect(almacen.guardados[0]?.texto).toBe('uno');

  poner([paso('a', 'uno y dos'), paso('b')]);
  montado.unmount();
  await dejarPasar(1);
  expect(alGuardar).toHaveBeenCalledTimes(2);
  expect(almacen.guardados[0]?.texto).toBe('uno y dos');
});

describe('si no se puede guardar', () => {
  it('lo marcado vuelve a como estaba, y se dice', async () => {
    const { ahora, dejar, dejarPasar } = conAlmacen();
    await dejar([paso('a', 'a', true), paso('b')]);
    await dejarPasar(0, false);
    expect(ahora().pasos).toEqual(GUARDADOS);
    expect(ahora().error).toBe('errores.cambio');
    expect(ahora().sinGuardar).toBe(false);
  });

  it('lo escrito sigue ahí, y se puede volver a intentar', async () => {
    const { almacen, ahora, dejar, dejarPasar } = conAlmacen();
    await dejar([paso('a', 'nuevo texto'), paso('b')]);
    await dejarPasar(0, false);
    expect(ahora().pasos[0]?.texto).toBe('nuevo texto');
    expect(ahora().error).toBe('errores.guardar');
    expect(ahora().sinGuardar).toBe(true);

    let aSalvo: Promise<boolean> | undefined;
    act(() => void (aSalvo = ahora().asentar()));
    await dejarPasar(1);
    await expect(aSalvo).resolves.toBe(true);
    expect(almacen.guardados[0]?.texto).toBe('nuevo texto');
    expect(ahora()).toMatchObject({ error: null, sinGuardar: false });
  });

  it('si falla uno y el siguiente sale, el primero no se da por guardado', async () => {
    const { almacen, ahora, dejar, dejarPasar } = conAlmacen();
    await dejar([paso('a', 'escrito'), paso('b')]);
    await dejar([paso('a', 'escrito'), paso('b', 'b', true)]);
    await dejarPasar(0, false);
    await dejarPasar(1);
    expect(almacen.guardados).toEqual([paso('a'), paso('b', 'b', true)]);
    expect(ahora().pasos).toEqual([paso('a', 'escrito'), paso('b', 'b', true)]);
    expect(ahora().sinGuardar).toBe(true);
  });

  it('descartar lo deja como está guardado, y salir ya no lo intenta', async () => {
    const { alGuardar, ahora, dejar, dejarPasar, montado } = conAlmacen();
    await dejar([paso('a', 'nuevo texto'), paso('b')]);
    await dejarPasar(0, false);
    act(() => ahora().descartar());
    expect(ahora()).toMatchObject({ pasos: GUARDADOS, error: null, sinGuardar: false });
    montado.unmount();
    expect(alGuardar).toHaveBeenCalledTimes(1);
  });
});
