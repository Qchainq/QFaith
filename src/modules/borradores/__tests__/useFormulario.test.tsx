// Cuándo se guarda la copia de lo que se escribe, y cuándo se quita.
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { configuracion } from '@shared/constants/configuracion';
import { useIntento } from '@shared/errores/fallos';
import { ErrorApp } from '@shared/errores/erroresApp';

import { useFormulario } from '../hooks/useFormulario';
import type { AMedias, ContenidoBorrador } from '../models/borrador';

const { esperaMs } = configuracion.borradores;

const VACIO = { titulo: '', cuerpo: '' };
type Valores = typeof VACIO;

const oyentes = new Set<(estado: AppStateStatus) => void>();
const pasarA = (estado: AppStateStatus): void =>
  act(() => oyentes.forEach((oyente) => oyente(estado)));

beforeEach(() => {
  jest.useFakeTimers();
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function montar({
  contenido = null,
  ilegible = false,
  partida = VACIO,
  esNuevo = true,
  loQueCuenta,
  aSalvo = async () => true,
}: {
  contenido?: ContenidoBorrador<Valores> | null;
  ilegible?: boolean;
  partida?: Valores;
  esNuevo?: boolean;
  loQueCuenta?: (valores: Valores) => unknown;
  aSalvo?: () => Promise<boolean>;
} = {}) {
  const anotar = jest.fn<Promise<boolean>, [ContenidoBorrador<Valores>]>(aSalvo);
  const quitar = jest.fn(async () => undefined);
  const aMedias: AMedias<Valores> = { contenido, ilegible, anotar, quitar };
  const { result, unmount } = renderHook(() =>
    useFormulario({
      partida,
      esNuevo,
      aMedias,
      ...(loQueCuenta === undefined ? {} : { loQueCuenta }),
    }),
  );
  return {
    anotar,
    quitar,
    cerrar: unmount,
    formulario: () => result.current,
    escribir: (cambio: Partial<Valores>) => act(() => result.current.cambiar(cambio)),
    /** Lo que había en cada copia que se guardó. */
    copias: () => anotar.mock.calls.map(([{ valores }]) => valores.cuerpo),
  };
}
const pasan = (ms: number): Promise<void> => act(async () => jest.advanceTimersByTime(ms));

it('lo que termina de cargar no borra «Falta el título» si deja todo como estaba', async () => {
  const { result } = renderHook(() => {
    const formulario = useFormulario<Valores>({ partida: VACIO, esNuevo: true });
    return { ...formulario, ...useIntento(formulario.valores) };
  });
  await act(async () => {
    await result.current.intentar(async () => {
      throw new ErrorApp({
        codigo: 'FALTA',
        categoria: 'validacion',
        claveMensaje: 'falta.titulo',
        puedeReintentarse: false,
      });
    }, 'comun.errorGuardar');
  });
  const aviso = result.current.error;
  expect(aviso).not.toBeNull();

  act(() => result.current.cambiar({ titulo: '' }));
  expect(result.current.error).toBe(aviso);
  // Al escribir algo, sí se va.
  act(() => result.current.cambiar({ titulo: 'Gracias' }));
  expect(result.current.error).toBeNull();
});

describe('mientras se escribe', () => {
  it('queda una copia al poco, con lo último y con de qué se partía', async () => {
    const { anotar, escribir } = montar();

    escribir({ cuerpo: 'Hoy' });
    await pasan(esperaMs - 1);
    expect(anotar).not.toHaveBeenCalled();
    escribir({ cuerpo: 'Hoy he' });
    await pasan(1);

    expect(anotar.mock.calls).toEqual([
      [{ partida: VACIO, valores: { titulo: '', cuerpo: 'Hoy he' } }],
    ]);
  });

  it('quien no para de escribir también tiene su copia', async () => {
    const { copias, escribir } = montar();

    for (const texto of ['a', 'ab', 'abc', 'abcd']) {
      escribir({ cuerpo: texto });
      await pasan(esperaMs * 0.6);
    }

    expect(copias()).toEqual(['ab', 'abcd']);
  });

  it('sin cambios no se escribe nada', async () => {
    const { anotar, quitar } = montar();

    await pasan(esperaMs * 5);
    pasarA('background');

    expect(anotar).not.toHaveBeenCalled();
    expect(quitar).not.toHaveBeenCalled();
  });

  it('al dejarlo todo como estaba, la copia sobra', async () => {
    const { quitar, escribir, formulario } = montar();
    escribir({ cuerpo: 'Hoy' });
    await pasan(esperaMs);
    expect(formulario().sinGuardar).toBe(true);

    escribir({ cuerpo: '' });

    expect(quitar).toHaveBeenCalledTimes(1);
    expect(formulario().sinGuardar).toBe(false);
  });

  it('lo que se deshizo antes de la copia no llega a tenerla', async () => {
    const { anotar, escribir } = montar();

    escribir({ cuerpo: 'Hoy' });
    escribir({ cuerpo: '' });
    await pasan(esperaMs);

    expect(anotar).not.toHaveBeenCalled();
  });
});

describe('cuando la aplicación deja de estar delante', () => {
  it.each(['background', 'inactive'] as const)('no espera: %s', async (estado) => {
    const { copias, escribir } = montar();

    escribir({ cuerpo: 'La última palabra' });
    pasarA(estado);
    expect(copias()).toEqual(['La última palabra']);

    await pasan(esperaMs);
    expect(copias()).toHaveLength(1);
  });

  it('volver a primer plano no es un motivo', () => {
    const { anotar, escribir } = montar();

    escribir({ cuerpo: 'Hoy' });
    pasarA('active');

    expect(anotar).not.toHaveBeenCalled();
  });

  it('si la copia no se pudo guardar, se vuelve a intentar', async () => {
    const aSalvo = jest.fn<Promise<boolean>, []>().mockResolvedValue(true);
    aSalvo.mockResolvedValueOnce(false);
    const { copias, escribir } = montar({ aSalvo });
    escribir({ cuerpo: 'Hoy' });
    await pasan(esperaMs);

    pasarA('background');
    await pasan(0);
    pasarA('background');

    expect(copias()).toEqual(['Hoy', 'Hoy']);
  });
});

describe('al cerrarse la pantalla', () => {
  it('si nadie ha decidido nada, queda lo último', () => {
    const { copias, quitar, escribir, cerrar } = montar();
    escribir({ cuerpo: 'Se cerró la sesión' });

    cerrar();

    expect(copias()).toEqual(['Se cerró la sesión']);
    expect(quitar).not.toHaveBeenCalled();
    expect(oyentes.size).toBe(0);
  });

  it('lo que ya estaba en la copia no se escribe dos veces', async () => {
    const { copias, escribir, cerrar } = montar();
    escribir({ cuerpo: 'Hoy' });
    await pasan(esperaMs);

    cerrar();

    expect(copias()).toHaveLength(1);
  });

  it('descartado, no vuelve', async () => {
    const { anotar, quitar, escribir, formulario, cerrar } = montar();
    escribir({ cuerpo: 'Hoy' });

    await act(async () => formulario().descartar());
    cerrar();
    await pasan(esperaMs);

    expect(quitar).toHaveBeenCalledTimes(1);
    expect(anotar).not.toHaveBeenCalled();
  });

  it('pero si al final no se salió, sigue a salvo', async () => {
    // Se eligió salir sin guardar para marcarla respondida, y eso falló.
    const { copias, escribir, formulario } = montar();
    escribir({ cuerpo: 'Hoy' });
    await pasan(esperaMs);
    await act(async () => formulario().descartar());

    pasarA('background');

    expect(copias()).toEqual(['Hoy', 'Hoy']);
  });
});

describe('al volver a abrirlo', () => {
  const aMedias = (valores: Partial<Valores>, partida = VACIO) => ({
    partida,
    valores: { ...partida, ...valores },
  });

  it('en uno nuevo vuelve entero, y cuenta como sin guardar', async () => {
    const { anotar, formulario } = montar({
      contenido: aMedias({ cuerpo: 'Hoy' }, { titulo: 'Empezado ayer', cuerpo: '' }),
      partida: { titulo: 'Empezado hoy', cuerpo: '' },
    });

    expect(formulario()).toMatchObject({
      valores: { titulo: 'Empezado ayer', cuerpo: 'Hoy' },
      sinGuardar: true,
      aviso: 'recuperado',
    });
    // Ya está en la copia: no hay nada que escribir.
    await pasan(esperaMs);
    expect(anotar).not.toHaveBeenCalled();
  });

  it('en uno guardado se compara con lo que hay ahora', () => {
    const guardado = { titulo: 'Corregido', cuerpo: 'Texto' };
    const { formulario } = montar({
      contenido: aMedias({ cuerpo: 'Texto y más' }, { titulo: 'Título', cuerpo: 'Texto' }),
      partida: guardado,
      esNuevo: false,
    });

    expect(formulario()).toMatchObject({
      valores: { titulo: 'Corregido', cuerpo: 'Texto y más' },
      aviso: 'recuperado',
    });
  });

  it('si lo guardado cambió en lo mismo, se dice', () => {
    const { formulario } = montar({
      contenido: aMedias({ cuerpo: 'Lo de aquí' }),
      partida: { titulo: '', cuerpo: 'Lo de allí' },
      esNuevo: false,
    });

    expect(formulario()).toMatchObject({
      valores: { cuerpo: 'Lo de aquí' },
      sinGuardar: true,
      aviso: 'cambiado',
    });
  });

  it('lo que cambia por debajo al ir a guardar se junta, y no choca dos veces', async () => {
    const partida = { titulo: 'Título', cuerpo: 'Texto' };
    const { formulario, escribir } = montar({ partida, esNuevo: false });
    escribir({ cuerpo: 'Lo de aquí' });
    let alDia: ReturnType<ReturnType<typeof formulario>['ponerAlDia']> | null = null;
    const ponerAlDia = (actual: Valores) =>
      act(() => {
        alDia = formulario().ponerAlDia(actual);
      });

    // Otra cosa: queda todo, y sigue sin guardar solo lo escrito aquí.
    const conTitulo = { titulo: 'Lo de allí', cuerpo: 'Texto' };
    await ponerAlDia(conTitulo);
    const juntos = { titulo: 'Lo de allí', cuerpo: 'Lo de aquí' };
    expect(alDia).toEqual({ partida: conTitulo, valores: juntos, choca: false });
    expect(formulario()).toMatchObject({ partida: conTitulo, valores: juntos, sinGuardar: true });

    // Lo mismo: se dice una vez, y se ve lo escrito.
    const conCuerpo = { titulo: 'Lo de allí', cuerpo: 'Y esto también' };
    await ponerAlDia(conCuerpo);
    expect(alDia).toEqual({ partida: conCuerpo, valores: juntos, choca: true });
    await ponerAlDia(conCuerpo);
    expect(alDia).toEqual({ partida: conCuerpo, valores: juntos, choca: false });
  });

  it('si ya es lo que hay guardado, la copia se quita sola', () => {
    const { quitar, formulario } = montar({
      contenido: aMedias({ cuerpo: 'Hoy' }),
      partida: { titulo: '', cuerpo: 'Hoy' },
      esNuevo: false,
    });

    expect(formulario().sinGuardar).toBe(false);
    expect(quitar).toHaveBeenCalledTimes(1);
  });

  it('lo que no se puede abrir se dice y no se toca hasta que se escribe encima', async () => {
    const { anotar, quitar, escribir, formulario, cerrar } = montar({ ilegible: true });
    expect(formulario()).toMatchObject({ valores: VACIO, sinGuardar: false, aviso: 'ilegible' });
    await pasan(esperaMs);
    expect(quitar).not.toHaveBeenCalled();
    expect(anotar).not.toHaveBeenCalled();

    escribir({ cuerpo: 'Empiezo otra vez' });
    await pasan(esperaMs);
    expect(anotar).toHaveBeenCalledTimes(1);
    cerrar();
  });

  it('descartarlo retira también el aviso', async () => {
    const { quitar, formulario } = montar({ ilegible: true });

    await act(async () => formulario().descartar());

    expect(formulario().aviso).toBeNull();
    expect(quitar).toHaveBeenCalledTimes(1);
  });
});

describe('si solo duele perder una parte', () => {
  const loQueCuenta = ({ cuerpo }: Valores): string => cuerpo.trim();

  it('lo demás no hace que haya algo sin guardar, ni deja copia', async () => {
    const { anotar, escribir, formulario } = montar({ loQueCuenta });

    escribir({ titulo: 'Solo esto', cuerpo: '  ' });
    await pasan(esperaMs);
    pasarA('background');

    expect(formulario()).toMatchObject({ sinGuardar: false, valores: { titulo: 'Solo esto' } });
    expect(anotar).not.toHaveBeenCalled();
  });

  it('pero va en la copia, y si cambia después también', async () => {
    const { anotar, escribir } = montar({ loQueCuenta });

    escribir({ titulo: 'Uno', cuerpo: 'Hoy' });
    await pasan(esperaMs);
    escribir({ titulo: 'Dos' });
    await pasan(esperaMs);

    expect(anotar.mock.calls.map(([{ valores }]) => valores)).toEqual([
      { titulo: 'Uno', cuerpo: 'Hoy' },
      { titulo: 'Dos', cuerpo: 'Hoy' },
    ]);
  });
});

describe('si se guarda y se sigue en él', () => {
  it('lo guardado pasa a ser de lo que se parte', async () => {
    const { anotar, quitar, escribir, formulario } = montar();
    escribir({ cuerpo: 'Hoy' });
    await pasan(esperaMs);

    await act(async () => formulario().asentar({ titulo: '', cuerpo: 'Hoy' }));
    expect(formulario()).toMatchObject({ sinGuardar: false, valores: { cuerpo: 'Hoy' } });
    expect(quitar).toHaveBeenCalledTimes(1);

    escribir({ cuerpo: 'Hoy y más' });
    await pasan(esperaMs);
    expect(formulario().sinGuardar).toBe(true);
    expect(anotar).toHaveBeenLastCalledWith({
      partida: { titulo: '', cuerpo: 'Hoy' },
      valores: { titulo: '', cuerpo: 'Hoy y más' },
    });
  });

  it('lo que se escribió mientras se guardaba sigue sin guardar, con su copia', async () => {
    const { copias, escribir, formulario } = montar();
    escribir({ cuerpo: 'Hoy y más' });

    await act(async () => formulario().asentar({ titulo: '', cuerpo: 'Hoy' }));

    expect(formulario().sinGuardar).toBe(true);
    await pasan(esperaMs);
    expect(copias()).toEqual(['Hoy y más']);
  });

  it('si ya tenía copia, se rehace: la vieja partía de otra cosa', async () => {
    const { anotar, escribir, formulario } = montar();
    escribir({ cuerpo: 'Hoy y más' });
    await pasan(esperaMs);

    await act(async () => formulario().asentar({ titulo: '', cuerpo: 'Hoy' }));
    await pasan(esperaMs);

    expect(anotar.mock.calls.map(([{ partida }]) => partida.cuerpo)).toEqual(['', 'Hoy']);
  });
});

it('dejarlo como estaba suelta la copia, y no vuelve al cerrar', async () => {
  const { anotar, quitar, formulario } = montar({
    contenido: { partida: VACIO, valores: { titulo: '', cuerpo: 'Hoy' } },
    esNuevo: false,
  });

  await act(async () => formulario().dejarComoEstaba());
  pasarA('background');

  expect(formulario()).toMatchObject({ valores: VACIO, sinGuardar: false, aviso: null });
  expect(quitar).toHaveBeenCalledTimes(1);
  expect(anotar).not.toHaveBeenCalled();
});

it('dejarlo como estaba también suelta una copia que no se abre', async () => {
  const { quitar, formulario } = montar({ ilegible: true });

  await act(async () => formulario().dejarComoEstaba());

  expect(formulario().aviso).toBeNull();
  expect(quitar).toHaveBeenCalledTimes(1);
});

it('sin dónde guardar la copia, el formulario funciona igual', async () => {
  const { result, unmount } = renderHook(() => useFormulario({ partida: VACIO, esNuevo: true }));

  act(() => result.current.cambiar({ cuerpo: 'Hoy' }));
  await pasan(esperaMs);
  pasarA('background');
  await act(async () => result.current.descartar());

  expect(result.current.valores).toEqual({ titulo: '', cuerpo: 'Hoy' });
  expect(result.current.sinGuardar).toBe(true);
  unmount();
});
