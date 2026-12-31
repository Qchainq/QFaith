// Las tres pantallas de las metas, cada una por su lado.
import { act, fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import type { ClaseConOrigen, LoQueSeElige } from '../hooks/useLoQueSeElige';
import type { MisMetas } from '../hooks/useMetas';
import type { Meta } from '../models/meta';
import {
  PantallaEscribirMeta,
  type PropsPantallaEscribirMeta,
} from '../screens/PantallaEscribirMeta';
import { PantallaMetas, type PropsPantallaMetas } from '../screens/PantallaMetas';
import { PantallaUnaMeta, type PropsPantallaUnaMeta } from '../screens/PantallaUnaMeta';
import { contarMeta, repartirMetas, type LoQueHayHecho } from '../use-cases/avance';
import { HOY, loQueHay, marcasDe, metaDePrueba } from './metaDePrueba';

const { comun, errores, metas: textos } = es;
const AYER = '2026-08-14';
const nada = (): undefined => undefined;

beforeEach(() => fingirHoy(`${HOY}T15:00:00.000Z`));
afterEach(() => jest.useRealTimers());

const boton = (name: string | RegExp) => screen.getByRole('button', { name });
const hay = (name: string | RegExp) => screen.queryByRole('button', { name }) !== null;
const pulsar = (name: string | RegExp) => act(async () => void fireEvent.press(boton(name)));
const enElMenu = async (name: string) => {
  await pulsar(comun.masOpciones);
  await pulsar(name);
};

describe('tus metas', () => {
  const mias = (
    metas: readonly Meta[],
    { ilegibles = 0, ...deFuera }: Partial<LoQueHayHecho & { ilegibles: number }> = {},
  ): MisMetas => {
    const repartidas = repartirMetas(metas, loQueHay(deFuera));
    return {
      ...repartidas,
      ilegibles,
      cabeOtra: repartidas.enMarcha.length < 5,
      vacia: metas.length === 0 && ilegibles === 0,
    };
  };
  const montar = (props: Partial<PropsPantallaMetas>) =>
    renderizar(
      <PantallaMetas
        metas={mias([])}
        hoy={HOY}
        alPoner={nada}
        alAbrir={nada}
        alMarcarHoy={nada}
        alSumar={nada}
        {...props}
      />,
    );

  it('sin ninguna se dice qué es y se ofrecen tres ya hechas, además de otra cosa', async () => {
    const alPoner = jest.fn();
    montar({ alPoner });
    expect(screen.getByText(textos.lista.queEs)).toBeTruthy();
    await pulsar(/Leer la Biblia 4 días por semana/);
    await pulsar(textos.invita.otra);
    expect(alPoner.mock.calls).toEqual([['leer'], [null]]);
  });

  it('si las que tenía están por llegar, se dice antes de ofrecer otras', () => {
    const { anotarPorTraer } = useEstadoSincronizacion.getState();
    act(() => anotarPorTraer('llegando'));
    const { unmount } = montar({});
    expect(screen.getByText(es.sincronizacion.porTraer.llegando)).toBeTruthy();
    unmount();

    // Con alguna ya a la vista no hace falta: lo dice Inicio.
    montar({ metas: mias([metaDePrueba()]) });
    expect(screen.queryByText(es.sincronizacion.porTraer.llegando)).toBeNull();
    act(() => anotarPorTraer(null));
  });

  it('cada una se lee entera, con lo que lleva, y se abre', async () => {
    const alAbrir = jest.fn();
    montar({
      metas: mias([
        metaDePrueba({ marcas: marcasDe(AYER) }),
        metaDePrueba({ id: 'm2', titulo: 'Descansar', creadoEn: '2026-08-02T10:00:00.000Z' }),
      ]),
      alAbrir,
    });
    expect(screen.getByText('Caminar, 3 días por semana')).toBeTruthy();
    expect(screen.getByText('1 de 3 días')).toBeTruthy();
    // La que no se ha empezado no dice ningún cero.
    expect(screen.getByText(textos.cuandoQuieras)).toBeTruthy();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
    await pulsar(/^Descansar, 3 días por semana/);
    expect(alAbrir).toHaveBeenCalledWith('m2');
  });

  it('«Hoy sí» solo en las que se apuntan con la mano, y dice si ya está', async () => {
    const alMarcarHoy = jest.fn();
    montar({
      metas: mias([
        metaDePrueba({ marcas: marcasDe(HOY) }),
        metaDePrueba({ id: 'm2', clase: 'leer', titulo: '' }),
      ]),
      alMarcarHoy,
    });
    const deHoy = screen.getAllByRole('button', { name: /^Hoy sí/ });
    expect(deHoy).toHaveLength(1);
    expect(deHoy[0]).toBeSelected();
    await act(async () => void fireEvent.press(deHoy[0]!));
    expect(alMarcarHoy.mock.calls[0][0].meta.id).toBe('m1');
  });

  it('en las que cuentan cada vez se suma una más, y no se quita la de antes', async () => {
    const alMarcarHoy = jest.fn();
    const alSumar = jest.fn();
    montar({
      metas: mias([
        metaDePrueba({ ventana: 'total', cuanto: 9, marcas: marcasDe(HOY) }),
        metaDePrueba({ id: 'm2', clase: 'personas', titulo: '', marcas: marcasDe(HOY) }),
      ]),
      alMarcarHoy,
      alSumar,
    });
    expect(hay(/^Hoy sí/)).toBe(false);
    await pulsar('Apuntar una vez: Caminar');
    await pulsar(textos.una.otroEncuentro);
    expect(alSumar.mock.calls.map(([{ meta }]) => meta.id)).toEqual(['m1', 'm2']);
    expect(alMarcarHoy).not.toHaveBeenCalled();
  });

  it('con cinco en marcha no se ofrece otra, y se dice por qué sin decir que sobra', () => {
    montar({ metas: mias(['1', '2', '3', '4', '5'].map((id) => metaDePrueba({ id }))) });
    expect(hay(textos.otra)).toBe(false);
    expect(screen.getByText(textos.lista.yaHayCinco)).toBeTruthy();
  });

  it('en pausa y cumplidas van aparte, y de las cumplidas se piden las demás', async () => {
    const cumplidas = ['1', '2', '3', '4', '5', '6'].map((n) =>
      metaDePrueba({ id: `c${n}`, titulo: `Cosa ${n}`, cumplida: `2026-07-0${n}` }),
    );
    montar({ metas: mias([metaDePrueba({ pausada: AYER }), ...cumplidas]) });
    // Sin ninguna en marcha se vuelve a ofrecer por dónde empezar.
    expect(screen.getByText(textos.lista.ningunaEnMarcha)).toBeTruthy();
    expect(screen.getByRole('header', { name: textos.lista.enPausa })).toBeTruthy();
    expect(hay(/^Cosa 6/)).toBe(true);
    expect(hay(/^Cosa 1/)).toBe(false);
    await pulsar(textos.lista.verCumplidas);
    expect(hay(/^Cosa 1/)).toBe(true);
  });

  it('las que no se abren en este teléfono no parecen no existir', () => {
    montar({ metas: mias([], { ilegibles: 2 }) });
    expect(screen.getByText(/^Hay 2 metas que no se pueden abrir/)).toBeTruthy();
    expect(screen.queryByText(textos.lista.queEs)).toBeNull();
  });

  it('si no se ha podido leer se dice, y se puede repetir', async () => {
    const alReintentar = jest.fn();
    montar({ metas: null, sinCargar: { error: 'errores.cargar', alReintentar } });
    expect(screen.getByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(textos.invita.titulo)).toBeNull();
    await pulsar(comun.reintentar);
    expect(alReintentar).toHaveBeenCalled();
  });

  it('en inglés también se lee entera', async () => {
    await usarIdioma('en');
    montar({ metas: mias([metaDePrueba({ titulo: 'Walk', marcas: marcasDe(HOY) })]) });
    expect(screen.getByText('Walk, 3 days a week')).toBeTruthy();
    expect(screen.getByText('1 of 3 days')).toBeTruthy();
    await usarIdioma('es');
  });
});

describe('poner una meta', () => {
  const sinNinguno: LoQueSeElige = { opciones: [], sinCargar: null };
  const NADA: Readonly<Record<ClaseConOrigen, LoQueSeElige>> = {
    habito: sinNinguno,
    plan: sinNinguno,
    predicacion: sinNinguno,
  };
  const alGuardar = jest.fn(async (_: unknown) => undefined);
  beforeEach(() => alGuardar.mockReset().mockResolvedValue(undefined));
  const montar = (props: Partial<PropsPantallaEscribirMeta> = {}) =>
    renderizar(
      <PantallaEscribirMeta
        loQueSeElige={NADA}
        alGuardar={alGuardar}
        alCancelar={nada}
        alIr={nada}
        {...props}
      />,
    );
  const guardado = () => alGuardar.mock.calls.at(-1)?.[0];

  it('desde una sugerencia ya está hecha: solo falta guardarla', async () => {
    montar({ sugerida: 'leer' });
    expect(screen.getByText('Leer la Biblia 4 días por semana')).toBeTruthy();
    await pulsar(textos.escribir.guardar);
    expect(guardado()).toMatchObject({ clase: 'leer', cuanto: 4, ventana: 'semana' });
  });

  it('sin sugerencia se elige qué, y no se puede guardar hasta entonces', async () => {
    montar();
    expect(hay(textos.escribir.guardar)).toBe(false);
    await pulsar(/^Escribir en el diario/);
    expect(screen.getByText('Escribir en el diario 2 días por semana')).toBeTruthy();
    expect(hay(textos.escribir.guardar)).toBe(true);
  });

  it('la frase cambia con cada cosa que se toca', async () => {
    montar({ sugerida: 'propia' });
    await pulsar(textos.ideas.caminar);
    expect(screen.getByText('Salir a caminar, 3 días por semana')).toBeTruthy();
    await pulsar(`Uno más: ${textos.escribir.cuantosDias}`);
    expect(screen.getByText('Salir a caminar, 4 días por semana')).toBeTruthy();
    await pulsar(`${textos.escribir.cadaCuanto}: ${textos.escribir.ventanas.total}`);
    expect(screen.getByText('Salir a caminar, 4 veces')).toBeTruthy();
    // Solo si es hasta un total tiene sentido un día.
    expect(screen.getByText(textos.escribir.comoVa.total)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText(/¿Por qué la quieres\?/), 'Por salud');
    await pulsar(textos.escribir.guardar);
    expect(guardado()).toMatchObject({
      titulo: 'Salir a caminar',
      cuanto: 4,
      ventana: 'total',
      porque: 'Por salud',
    });
  });

  it('se puede volver a elegir la clase, y no se pierde por qué se quiere', async () => {
    montar({ sugerida: 'leer' });
    fireEvent.changeText(screen.getByLabelText(/¿Por qué la quieres\?/), 'Por salud');
    await pulsar(textos.escribir.otraClase);
    await pulsar(/^Acompañar a alguien/);
    expect(screen.getByText('Acompañar a alguien 1 vez por semana')).toBeTruthy();
    expect(screen.getByDisplayValue('Por salud')).toBeTruthy();
  });

  it('de un hábito o un plan, se elige cuál y se cuenta con su nombre', async () => {
    montar({
      sugerida: 'plan',
      loQueSeElige: {
        ...NADA,
        plan: {
          opciones: [
            { id: 'p1', titulo: 'Los salmos', detalle: '7 lecturas', cuantos: 7 },
            { id: 'p2', titulo: 'Juan', detalle: '21 lecturas', cuantos: 21 },
          ],
          sinCargar: null,
        },
      },
    });
    const uno = screen.getByRole('radio', { name: /^Los salmos/ });
    await act(async () => void fireEvent.press(uno));
    expect(screen.getByText('Terminar «Los salmos»')).toBeTruthy();
    // Un plan ya trae cuántas lecturas son.
    expect(hay(/^Uno más/)).toBe(false);
    await pulsar(textos.escribir.guardar);
    expect(guardado()).toMatchObject({ clase: 'plan', titulo: 'Los salmos', de: { id: 'p1' } });
  });

  it('sin ninguno se dice dónde saldrán, y se puede ir a empezar uno', async () => {
    const alIr = jest.fn();
    montar({ sugerida: 'habito', alIr });
    expect(screen.getByText(textos.escribir.ninguno.habito)).toBeTruthy();
    await pulsar(textos.escribir.empezar.habito);
    expect(alIr).toHaveBeenCalledWith('habito');
  });

  it('si no se guarda, se dice por qué y lo puesto sigue ahí', async () => {
    alGuardar.mockRejectedValue(new Error('disco lleno'));
    montar({ sugerida: 'leer' });
    await pulsar(`Uno más: ${textos.escribir.cuantosPorSemana}`);
    await pulsar(textos.escribir.guardar);
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(screen.getByText('Leer la Biblia 5 días por semana')).toBeTruthy();
  });

  it('si ya hay cinco, se avisa antes de escribir y no al guardar', () => {
    montar({ cabeOtra: false });
    expect(screen.getByText(textos.errores.yaHayCinco)).toBeTruthy();
  });

  it('al cambiar una no se cambia de qué es: lo apuntado no valdría', () => {
    montar({ meta: metaDePrueba() });
    expect(screen.getByDisplayValue('Caminar')).toBeTruthy();
    expect(hay(textos.escribir.otraClase)).toBe(false);
  });
});

describe('una meta por dentro', () => {
  const acciones = {
    alApuntar: jest.fn(),
    alQuitar: jest.fn(),
    alCambiar: jest.fn(),
    alPausar: jest.fn(),
    alRetomar: jest.fn(),
    alCumplir: jest.fn(),
    alRecordar: jest.fn(),
    alEliminar: jest.fn(async () => undefined),
    alIr: jest.fn(),
  };
  beforeEach(() => Object.values(acciones).forEach((una) => una.mockReset()));
  const montar = (
    cambio: Partial<Meta>,
    deFuera: Partial<LoQueHayHecho> = {},
    props: Partial<PropsPantallaUnaMeta> = {},
  ) =>
    renderizar(
      <PantallaUnaMeta
        contada={contarMeta(metaDePrueba(cambio), loQueHay(deFuera))}
        hoy={HOY}
        cabeOtra
        alVolver={nada}
        {...acciones}
        {...props}
      />,
    );

  it('dice la meta, cuánto lleva y por qué se quiere', () => {
    montar({ marcas: marcasDe(AYER, HOY), porque: 'Para pensar menos' });
    expect(screen.getByRole('header', { name: 'Caminar, 3 días por semana' })).toBeTruthy();
    expect(screen.getByText('2 de 3 días')).toBeTruthy();
    expect(screen.getByText('Para pensar menos')).toBeTruthy();
  });

  it('por días: se pone y se quita el de hoy, y cualquiera de los siete', async () => {
    const { unmount } = montar({ marcas: marcasDe(AYER) });
    await pulsar(textos.lista.hoySi);
    expect(acciones.alApuntar).toHaveBeenLastCalledWith(HOY);
    const casillas = screen.getAllByRole('checkbox');
    expect(casillas).toHaveLength(7);
    expect(casillas.filter((una) => una.props.accessibilityState.checked)).toHaveLength(1);
    await act(async () => void fireEvent.press(casillas[5]!));
    expect(acciones.alQuitar).toHaveBeenLastCalledWith(`${AYER}-0`);
    await act(async () => void fireEvent.press(casillas[0]!));
    expect(acciones.alApuntar).toHaveBeenLastCalledWith('2026-08-09');
    unmount();

    montar({ marcas: marcasDe(HOY) });
    await pulsar(textos.una.hoyYaEsta);
    expect(acciones.alQuitar).toHaveBeenLastCalledWith(`${HOY}-0`);
  });

  it('por veces: se suma una, se ve cada una y se quita la que se toque', async () => {
    montar({ clase: 'personas', titulo: '', ventana: 'mes', marcas: marcasDe('2026-08-03', HOY) });
    expect(screen.getByText('2 de 3 encuentros')).toBeTruthy();
    await pulsar(textos.una.otroEncuentro);
    expect(acciones.alApuntar).toHaveBeenLastCalledWith(HOY);
    await pulsar('Quitar: Hoy');
    expect(acciones.alQuitar).toHaveBeenLastCalledWith(`${HOY}-1`);

    await pulsar(textos.una.otroDia);
    await pulsar(/\b8 de agosto/);
    expect(acciones.alApuntar).toHaveBeenLastCalledWith('2026-08-08');
  });

  it('de muchas veces se ven las últimas, y las demás se piden', async () => {
    const dias = Array.from({ length: 9 }, (_, i) => `2026-07-0${i + 1}`);
    montar({ ventana: 'total', cuanto: 50, marcas: marcasDe(...dias) });
    expect(screen.getAllByRole('button', { name: /^Quitar:/ })).toHaveLength(6);
    await pulsar(textos.una.verApuntado);
    expect(screen.getAllByRole('button', { name: /^Quitar:/ })).toHaveLength(9);
  });

  it('la que se cuenta sola no se apunta: se va a hacerlo', async () => {
    montar(
      { clase: 'leer', titulo: '' },
      { hechos: [AYER, HOY].map((dia) => ({ que: 'capitulos', dia, cuando: dia, de: null })) },
    );
    expect(screen.getByText('2 de 3 días')).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.getByLabelText('2 días: viernes y hoy')).toBeTruthy();
    await pulsar(textos.una.hacerlo.leer);
    expect(acciones.alIr).toHaveBeenCalledWith('leer', null);
  });

  it('el hábito que ya no está se dice, se elige otro, y no se cuenta como cero', async () => {
    montar({ clase: 'habito', titulo: 'Orar temprano', de: { tipo: 'habits', id: 'h1' } });
    expect(screen.getByRole('header', { name: 'Orar temprano, 3 días por semana' })).toBeTruthy();
    expect(screen.getByText(textos.sinOrigen.habito)).toBeTruthy();
    expect(screen.queryByText(textos.una.sieteDias)).toBeNull();
    expect(hay(textos.una.hacerlo.habito)).toBe(false);
    await pulsar(textos.una.elegirOtro.habito);
    expect(acciones.alCambiar).toHaveBeenCalled();
  });

  it('en pausa espera sin reprochar nada, y se retoma', async () => {
    montar({ pausada: AYER, marcas: marcasDe(AYER) });
    expect(screen.getByText(textos.una.enPausa)).toBeTruthy();
    expect(hay(textos.lista.hoySi)).toBe(false);
    await pulsar(textos.una.retomar);
    expect(acciones.alRetomar).toHaveBeenCalled();
  });

  it('en pausa y con cinco en marcha, se dice y no se ofrece lo que no va a salir', () => {
    montar({ pausada: AYER }, {}, { cabeOtra: false });
    expect(screen.getByText(textos.errores.yaHayCinco)).toBeTruthy();
    expect(hay(textos.una.retomar)).toBe(false);
  });

  it('cumplida: su día, y guardarla con los recuerdos, o ver el que ya hay', async () => {
    const cumplida = { ventana: 'total', cuanto: 2, marcas: marcasDe(AYER, HOY) } as const;
    const { unmount } = montar({ ...cumplida, cumplida: HOY });
    expect(screen.getByText('Cumplida el 15 de agosto de 2026')).toBeTruthy();
    expect(screen.getByText('Ya está: 2 de 2 veces')).toBeTruthy();
    // Ya no se apunta, pero un toque de más se puede quitar.
    expect(hay(textos.una.unaMas)).toBe(false);
    expect(hay('Quitar: Hoy')).toBe(true);
    await pulsar(textos.una.guardarRecuerdo);
    expect(acciones.alRecordar).toHaveBeenCalled();
    unmount();

    montar({ ...cumplida, cumplida: HOY }, {}, { conRecuerdo: true });
    expect(hay(textos.una.guardarRecuerdo)).toBe(false);
    await pulsar(textos.una.verRecuerdo);
    expect(acciones.alRecordar).toHaveBeenCalledTimes(2);
  });

  it('en su menú se cambia, se deja por ahora o se da por cumplida', async () => {
    montar({});
    await enElMenu(textos.una.cambiar);
    await enElMenu(textos.una.dejar);
    await enElMenu(textos.una.cumplir);
    expect(acciones.alCambiar).toHaveBeenCalledTimes(1);
    expect(acciones.alPausar).toHaveBeenCalledTimes(1);
    expect(acciones.alCumplir).toHaveBeenCalledTimes(1);
  });

  it('antes de eliminarla se pregunta; si no sale, se dice y sigue ahí', async () => {
    acciones.alEliminar.mockRejectedValue(new Error('disco lleno'));
    montar({});
    await enElMenu(textos.una.eliminar);
    expect(acciones.alEliminar).not.toHaveBeenCalled();
    expect(screen.getByText(textos.una.eliminarDetalle)).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getAllByRole('button', { name: textos.una.eliminar }).at(-1)!);
    });
    expect(await screen.findByText(errores.eliminar)).toBeTruthy();
    expect(screen.queryByText(textos.una.eliminarDetalle)).toBeNull();
    expect(screen.getByRole('header', { name: /^Caminar/ })).toBeTruthy();
  });
});
