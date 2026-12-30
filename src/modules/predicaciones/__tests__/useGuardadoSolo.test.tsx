// Lo que se escribe en una parada se guarda solo: al parar, al salir y cuando se puede.
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { LecturaBorrador } from '@modules/borradores/models/borrador';
import { configuracion } from '@shared/constants/configuracion';

import { useGuardadoSolo } from '../hooks/useGuardadoSolo';
import type { Taller } from '../models/predicacion';
import { juntarPartes } from '../use-cases/taller';

type Parte = Pick<Taller, 'idea' | 'serie'>;
const GUARDADAS: Parte = { idea: 'La de antes', serie: '' };
const ESPERA = configuracion.borradores.esperaMs;
const NO_CABE = { contenido: null, ilegible: false } as const;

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

/** Lo guardado, y cada escritura esperando a que se la deje pasar. */
async function conAlmacen(borrador: LecturaBorrador<Partial<Parte>> = NO_CABE) {
  const almacen = { hay: GUARDADAS };
  const puertas: ((sale: boolean) => void)[] = [];
  const alGuardar = jest.fn(async (cambio: { antes: Parte; ahora: Parte }): Promise<Parte> => {
    if (!(await new Promise<boolean>((abrir) => puertas.push(abrir)))) throw new Error('lleno');
    almacen.hay = juntarPartes(cambio, almacen.hay);
    return almacen.hay;
  });
  const porSiAcaso = {
    leer: jest.fn(async () => borrador),
    anotar: jest.fn(async () => undefined),
    quitar: jest.fn(async () => undefined),
  };
  const guardar = (cambio: { antes: Parte; ahora: Parte }) => alGuardar(cambio);
  const montado = renderHook(
    ({ guardadas }: { guardadas: Parte }) => useGuardadoSolo(guardadas, guardar, porSiAcaso),
    { initialProps: { guardadas: GUARDADAS } },
  );
  await act(async () => undefined);
  const ahora = () => montado.result.current;
  return {
    almacen,
    alGuardar,
    porSiAcaso,
    montado,
    ahora,
    escribir: (partes: Partial<Parte>) => act(async () => ahora().cambiar(partes)),
    pasa: (ms: number) => act(async () => jest.advanceTimersByTime(ms)),
    dejarPasar: (cual: number, sale = true) => act(async () => puertas[cual]?.(sale)),
    llega: (partes: Partial<Parte>) => {
      almacen.hay = { ...almacen.hay, ...partes };
      return act(async () => montado.rerender({ guardadas: almacen.hay }));
    },
  };
}

it('al parar de escribir se guarda una vez, con lo último', async () => {
  const { almacen, alGuardar, ahora, escribir, pasa, dejarPasar } = await conAlmacen();
  expect(ahora().estado).toBe('quieto');
  await escribir({ idea: 'L' });
  await pasa(ESPERA / 2);
  await escribir({ idea: 'La nueva ' });
  await pasa(ESPERA / 2);
  expect(alGuardar).not.toHaveBeenCalled();
  expect(ahora().estado).toBe('escribiendo');

  await pasa(ESPERA / 2);
  expect(alGuardar).toHaveBeenCalledTimes(1);
  expect(ahora().estado).toBe('guardando');
  await dejarPasar(0);
  expect(ahora().estado).toBe('guardado');
  expect(almacen.hay.idea).toBe('La nueva ');
  // El espacio del final no se quita debajo del cursor.
  expect(ahora().valores.idea).toBe('La nueva ');
});

it('quien no para de escribir también guarda', async () => {
  const { alGuardar, escribir, pasa } = await conAlmacen();
  for (let i = 0; i < 20; i += 1) {
    await escribir({ idea: 'a'.repeat(i + 1) });
    await pasa(ESPERA / 2);
  }
  expect(alGuardar).toHaveBeenCalled();
});

it('lo que se escribe mientras se guarda se queda, y se guarda después', async () => {
  const { almacen, alGuardar, ahora, escribir, pasa, dejarPasar } = await conAlmacen();
  await escribir({ idea: 'Una' });
  await pasa(ESPERA);
  await escribir({ idea: 'Una y media' });
  await dejarPasar(0);
  expect(ahora()).toMatchObject({ valores: { idea: 'Una y media' }, estado: 'escribiendo' });
  await pasa(ESPERA);
  expect(alGuardar).toHaveBeenLastCalledWith({
    antes: { idea: 'Una', serie: '' },
    ahora: { idea: 'Una y media', serie: '' },
  });
  await dejarPasar(1);
  expect(almacen.hay.idea).toBe('Una y media');
});

it('al salir, y al irse la aplicación, no se espera', async () => {
  const uno = await conAlmacen();
  await uno.escribir({ idea: 'Una' });
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  expect(uno.alGuardar).toHaveBeenCalledTimes(1);

  const otro = await conAlmacen();
  await otro.escribir({ idea: 'Otra' });
  await act(async () => otro.montado.unmount());
  await otro.dejarPasar(0);
  expect(otro.almacen.hay.idea).toBe('Otra');
});

it('sin haber tocado nada, salir no guarda nada', async () => {
  const { alGuardar, montado } = await conAlmacen();
  await act(async () => montado.unmount());
  expect(alGuardar).not.toHaveBeenCalled();
});

describe('cuando no se puede', () => {
  it('se queda en pantalla, se dice y se deja un borrador', async () => {
    const { ahora, porSiAcaso, escribir, pasa, dejarPasar } = await conAlmacen();
    await escribir({ idea: 'Lo escrito' });
    await pasa(ESPERA);
    await dejarPasar(0, false);

    expect(ahora()).toMatchObject({
      valores: { idea: 'Lo escrito' },
      estado: 'fallo',
      error: 'errores.guardar',
      sinGuardar: true,
    });
    expect(porSiAcaso.anotar).toHaveBeenCalledWith({
      partida: GUARDADAS,
      valores: { idea: 'Lo escrito', serie: '' },
    });
  });

  it('al volver a intentarlo se guarda, y el borrador sobra', async () => {
    const { ahora, almacen, porSiAcaso, escribir, pasa, dejarPasar } = await conAlmacen();
    await escribir({ idea: 'Lo escrito' });
    await pasa(ESPERA);
    await dejarPasar(0, false);
    let bien: Promise<boolean> | undefined;
    await act(async () => void (bien = ahora().asentar()));
    await dejarPasar(1);
    expect(await bien).toBe(true);
    expect(almacen.hay.idea).toBe('Lo escrito');
    expect(ahora()).toMatchObject({ error: null, sinGuardar: false, estado: 'guardado' });
    expect(porSiAcaso.quitar).toHaveBeenCalledTimes(1);
  });

  it('dejarlo como estaba también vale', async () => {
    const { ahora, porSiAcaso, escribir, pasa, dejarPasar } = await conAlmacen();
    await escribir({ idea: 'Lo escrito' });
    await pasa(ESPERA);
    await dejarPasar(0, false);
    await act(async () => ahora().descartar());
    expect(ahora()).toMatchObject({ valores: GUARDADAS, error: null, estado: 'quieto' });
    expect(porSiAcaso.quitar).toHaveBeenCalledTimes(1);
    expect(await ahora().asentar()).toBe(true);
  });
});

describe('lo que quedó sin guardar la vez anterior', () => {
  const borrador = {
    ilegible: false,
    contenido: {
      partida: GUARDADAS,
      valores: { idea: 'La que no se guardó', serie: '' },
    },
  };

  it('está al volver, y se guarda', async () => {
    const { ahora, almacen, porSiAcaso, dejarPasar } = await conAlmacen(borrador);
    expect(ahora()).toMatchObject({
      valores: { idea: 'La que no se guardó' },
      recuperado: true,
    });
    await dejarPasar(0);
    expect(almacen.hay.idea).toBe('La que no se guardó');
    expect(porSiAcaso.quitar).toHaveBeenCalledTimes(1);
  });

  it('si mientras tanto cambió lo mismo, se guarda sabiendo de dónde partía', async () => {
    const deEntonces = {
      ilegible: false,
      contenido: {
        partida: { idea: 'La de hace una semana', serie: 'La de entonces' },
        valores: { idea: 'La que no se guardó', serie: 'La de entonces' },
      },
    };
    const { alGuardar } = await conAlmacen(deEntonces);
    // Quien guarda ve que la idea guardada ya no es la de hace una semana, y pregunta. De la
    // serie, que no se tocó, vale la que haya ahora.
    expect(alGuardar).toHaveBeenCalledWith({
      antes: { idea: 'La de hace una semana', serie: '' },
      ahora: { idea: 'La que no se guardó', serie: '' },
    });
  });
});

describe('lo que llega de otro teléfono mientras se escribe', () => {
  it('se ve, sin tocar lo que se está escribiendo', async () => {
    const { ahora, escribir, llega, pasa, dejarPasar, almacen } = await conAlmacen();
    await escribir({ idea: 'A medias' });
    await llega({ serie: 'Yo soy' });
    expect(ahora().valores).toEqual({ idea: 'A medias', serie: 'Yo soy' });
    await pasa(ESPERA);
    await dejarPasar(0);
    expect(almacen.hay).toEqual({ idea: 'A medias', serie: 'Yo soy' });
  });

  it('si es lo mismo que se escribe, se guarda diciendo que no se había visto', async () => {
    const { alGuardar, escribir, llega, pasa } = await conAlmacen();
    await escribir({ idea: 'A medias' });
    await llega({ idea: 'La de la tableta' });
    await pasa(ESPERA);
    expect(alGuardar).toHaveBeenCalledWith({
      antes: GUARDADAS,
      ahora: { idea: 'A medias', serie: '' },
    });
  });

  it('sin nada escrito, se ve lo nuevo y no se guarda nada', async () => {
    const { ahora, alGuardar, llega, pasa } = await conAlmacen();
    await llega({ idea: 'La de la tableta' });
    expect(ahora().valores.idea).toBe('La de la tableta');
    await pasa(ESPERA * 10);
    expect(alGuardar).not.toHaveBeenCalled();
  });
});
