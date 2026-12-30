// El bosquejo por bloques, en su pantalla y con el cifrado y la base de verdad debajo.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, FlatList, useWindowDimensions } from 'react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import es from '@shared/i18n/locales/es.json';
import en from '@shared/i18n/locales/en.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { LARGO_DEL_BOSQUEJO } from '@shared/services/contenido/predicacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { usePredicaciones } from '../hooks/usePredicaciones';
import type { Ilustracion, Predicacion } from '../models/predicacion';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { PantallaBosquejo } from '../screens/PantallaBosquejo';
import * as plantillasDelModulo from '../use-cases/plantillas';
import type { Plantilla } from '../use-cases/plantillas';
import { bloque, ilustracion, juan10, predicacion } from './predicacionDePrueba';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
}));
const mockVersiculos = jest.fn();
jest.mock('@modules/biblia/hooks/useTextoDelPasaje', () => ({
  useTextoDelPasaje: () => ({ versiculos: mockVersiculos() }),
}));

const { porBloques, ilustraciones, bloques: clases, guias } = es.predicaciones;
const USUARIO = 'usuario-1';
const ESPERA_MS = 1000;
let almacen: AlmacenLocal;
let sincronizacion: Sincronizacion;
const alLeer = jest.fn();
const alIr = jest.fn();
const alVolver = jest.fn();
const alVerIlustraciones = jest.fn();
const alAbrirOtra = jest.fn();
const anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

beforeEach(async () => {
  jest.clearAllMocks();
  mockVersiculos.mockReturnValue([]);
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
    dispositivoId: 'dispositivo-1',
  });
});
afterEach(async () => {
  jest.useRealTimers();
  await usarIdioma('es');
});

const repo = () =>
  crearRepositorioPredicaciones({
    motor: sincronizacion.motor,
    almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });

let cual = '';
function LaDeAhora({ sueltas }: { readonly sueltas: readonly Ilustracion[] | null }) {
  const { data } = usePredicaciones();
  const una = data?.todos.find(({ id }) => id === cual);
  return una === undefined ? null : (
    <PantallaBosquejo
      key={una.id}
      predicacion={una}
      ilustraciones={sueltas ?? data?.ilustraciones ?? []}
      alVerIlustraciones={alVerIlustraciones}
      alAbrirOtra={alAbrirOtra}
      alTocar={() => undefined}
      alLeer={alLeer}
      alIr={alIr}
      alVolver={alVolver}
    />
  );
}
const construir = async (): Promise<Sincronizacion> => sincronizacion;

/** Abre el bosquejo de una con esos bloques. */
async function abrir(
  cambio: Partial<Predicacion> = {},
  sueltas: readonly Ilustracion[] | null = null,
): Promise<ReturnType<typeof renderizar>> {
  const { id: _, creadoEn: __, actualizadoEn: ___, ...contenido } = predicacion(cambio);
  ({ id: cual } = await repo().guardar({ contenido }));
  const montada = renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <LaDeAhora sueltas={sueltas} />
    </ProveedorSincronizacion>,
  );
  await screen.findByText(/^(El bosquejo|The outline)$/);
  return montada;
}

const boton = (nombre: string | RegExp) => screen.getByRole('button', { name: nombre });
const tocar = (nombre: string | RegExp) => act(async () => void fireEvent.press(boton(nombre)));
const escribir = (campo: string, texto: string) =>
  act(async () => void fireEvent.changeText(screen.getByLabelText(campo), texto));
/** Los que hay, en su orden, por el nombre que dicen sus botones. */
const losDeLaPantalla = (): readonly string[] =>
  screen
    .getAllByRole('button', { name: /^(Abrir|Plegar): / })
    .map(({ props }) => String(props.accessibilityLabel).replace(/^\w+: /, ''));
const guardados = async () => (await repo().obtener(cual))!.bloques;
const alGuardarse = async (comprobar: (bloques: Predicacion['bloques']) => void) =>
  waitFor(async () => comprobar(await guardados()), { timeout: ESPERA_MS * 4 });

const TRES = [
  bloque('a', { clase: 'introduccion', titulo: 'La puerta', texto: 'Contar lo del redil' }),
  bloque('b', { titulo: 'Las llama', texto: 'Por su nombre' }),
  bloque('c', { titulo: 'Las saca', texto: 'Va delante' }),
];

describe('vacío', () => {
  it('ofrece las seis formas, y ninguna dice que falte nada', async () => {
    await abrir();
    expect(screen.getByText(porBloques.vacio.titulo)).toBeTruthy();
    for (const { nombre, detalle } of Object.values(porBloques.formas)) {
      expect(boton(nombre)).toBeTruthy();
      expect(screen.getByText(detalle)).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: porBloques.ordenar })).toBeNull();
  });

  it.each([
    ['tresPuntos', 7],
    ['historia', 6],
    ['grupo', 6],
    ['devocional', 4],
    ['enBlanco', 1],
  ] satisfies [Plantilla, number][])(
    '«%s» pone sus bloques, con su ayuda y el tiempo repartido',
    async (forma, cuantos) => {
      await abrir({ minutos: 30 });
      await tocar(porBloques.formas[forma].nombre);
      await alGuardarse((suyos) => {
        expect(suyos).toHaveLength(cuantos);
        if (forma !== 'enBlanco') {
          expect(suyos.reduce((suma, { minutos }) => suma + (minutos ?? 0), 0)).toBe(30);
        }
        expect(suyos.every(({ guia, texto }) => guia !== '' && texto === '')).toBe(true);
      });
      // El primero está abierto, con su ayuda a la vista.
      expect(screen.getAllByRole('button', { name: /^Plegar: / })).toHaveLength(1);
      const [primero] = await guardados();
      expect(screen.getByText(guias[primero!.guia as keyof typeof guias])).toBeTruthy();
    },
  );

  it('versículo a versículo parte el pasaje, y cada parte lleva el suyo', async () => {
    await abrir();
    await tocar(porBloques.formas.versiculo.nombre);
    await alGuardarse((suyos) =>
      expect(
        suyos.flatMap(({ clase, pasajes }) => (clase === 'explicacion' ? pasajes : [])),
      ).toEqual([
        { ...juan10, versiculoInicio: 11, versiculoFin: 13 },
        { ...juan10, versiculoInicio: 14, versiculoFin: 16 },
      ]),
    );
  });

  it('de un capítulo entero, sabe dónde acaba por su texto', async () => {
    mockVersiculos.mockReturnValue([{ numero: 1 }, { numero: 6 }]);
    await abrir({ pasajes: [{ ...juan10, versiculoInicio: null, versiculoFin: null }] });
    await tocar(porBloques.formas.versiculo.nombre);
    await alGuardarse((suyos) =>
      expect(
        suyos.flatMap(({ clase, pasajes }) => (clase === 'explicacion' ? pasajes : [])),
      ).toEqual([
        { ...juan10, versiculoInicio: 1, versiculoFin: 3 },
        { ...juan10, versiculoInicio: 4, versiculoFin: 6 },
      ]),
    );
  });

  it('mientras no se escriba nada, se puede elegir otra; después ya no se ofrece', async () => {
    await abrir();
    await tocar(porBloques.formas.devocional.nombre);
    await tocar(es.comun.masOpciones);
    await tocar(porBloques.otraForma);
    expect(screen.getByText(porBloques.vacio.titulo)).toBeTruthy();

    await tocar(porBloques.formas.enBlanco.nombre);
    await escribir('Texto: Texto libre', 'Lo que me salga');
    await tocar(es.comun.masOpciones);
    expect(screen.queryByRole('button', { name: porBloques.otraForma })).toBeNull();
  });
});

describe('escribir', () => {
  it('entra plegado; al abrir uno se escribe en él, y se guarda solo', async () => {
    await abrir({ bloques: TRES });
    expect(losDeLaPantalla()).toEqual([
      'Introducción, La puerta',
      'Punto 1, Las llama',
      'Punto 2, Las saca',
    ]);
    expect(screen.queryByLabelText('Texto: Punto 1')).toBeNull();
    await tocar('Abrir: Punto 1, Las llama');
    await escribir('Texto: Punto 1', 'Y una a una');
    // Un título es de un solo renglón, aunque se pegue de otro sitio.
    await escribir('Título: Punto 1', 'Las llama\npor su nombre');
    expect(losDeLaPantalla()[1]).toBe('Punto 1, Las llama por su nombre');
    await alGuardarse((suyos) =>
      expect(suyos).toEqual([
        TRES[0],
        { ...TRES[1], titulo: 'Las llama por su nombre', texto: 'Y una a una' },
        TRES[2],
      ]),
    );
    expect(await screen.findByText(es.predicaciones.taller.guardado)).toBeTruthy();
    await tocar('Plegar: Punto 1, Las llama por su nombre');
    expect(screen.queryByLabelText('Texto: Punto 1')).toBeNull();
    expect(screen.getByText('Y una a una')).toBeTruthy();
  });

  it('se abren y se pliegan todos a la vez', async () => {
    await abrir({ bloques: TRES });
    await tocar(es.comun.masOpciones);
    await tocar(porBloques.abrirTodos);
    expect(screen.getAllByLabelText(/^Texto: /)).toHaveLength(3);
    await tocar(es.comun.masOpciones);
    await tocar(porBloques.plegarTodos);
    expect(screen.queryAllByLabelText(/^Texto: /)).toHaveLength(0);
  });

  it('si el teléfono no deja guardar, lo escrito se queda y se dice', async () => {
    await abrir({ bloques: TRES });
    jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockRejectedValue(new Error('lleno'));
    await tocar('Abrir: Punto 1, Las llama');
    await escribir('Texto: Punto 1', 'Lo que costó escribir');
    expect(
      await screen.findByText(es.errores.guardar, undefined, { timeout: ESPERA_MS * 3 }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Texto: Punto 1').props.value).toBe('Lo que costó escribir');
    // Y ha quedado cifrado en el teléfono.
    const aMedias = JSON.stringify(await almacen.listarBorradores());
    expect(aMedias).toContain('teachings');
    expect(aMedias).not.toContain('costó');
  });
});

describe('añadir', () => {
  it('al principio, entre dos y al final; y se abre listo para escribir', async () => {
    await abrir({ bloques: TRES });
    await tocar(porBloques.anadirAlPrincipio);
    await tocar(clases.lectura.nombre);
    expect(screen.getByLabelText('Texto: Lectura').props.autoFocus).toBe(true);
    await tocar('Añadir un bloque después de: Punto 1, Las llama');
    await tocar(clases.ilustracion.nombre);
    await tocar(porBloques.anadir);
    await tocar(clases.conclusion.nombre);
    expect(losDeLaPantalla()).toEqual([
      'Lectura',
      'Introducción, La puerta',
      'Punto 1, Las llama',
      'Ilustración',
      'Punto 2, Las saca',
      'Conclusión',
    ]);
    await alGuardarse((suyos) => expect(suyos).toHaveLength(6));
  });

  it('cerrar la hoja sin elegir no añade nada', async () => {
    await abrir({ bloques: TRES });
    await tocar(porBloques.anadir);
    await tocar(es.comun.cerrar);
    expect(losDeLaPantalla()).toHaveLength(3);
  });

  it('cuando no caben más, deja de ofrecerse', async () => {
    await abrir({ bloques: Array.from({ length: 60 }, (_, i) => bloque(`b${i}`)) });
    expect(screen.queryByRole('button', { name: /^Añadir/ })).toBeNull();
  });
});

describe('mover, duplicar y quitar', () => {
  it('con sus flechas, y dice dónde ha quedado', async () => {
    await abrir({ bloques: TRES });
    await tocar('Abrir: Punto 2, Las saca');
    expect(boton('Bajar: Punto 2, Las saca').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await tocar('Subir: Punto 2, Las saca');
    expect(losDeLaPantalla()).toEqual([
      'Introducción, La puerta',
      'Punto 1, Las saca',
      'Punto 2, Las llama',
    ]);
    expect(anunciar).toHaveBeenLastCalledWith('Punto 2, Las saca. Ahora es el 2 de 3.');
    // Sigue abierto, y con lo suyo.
    expect(screen.getByLabelText('Texto: Punto 1').props.value).toBe('Va delante');
    await alGuardarse((suyos) => expect(suyos.map(({ id }) => id)).toEqual(['a', 'c', 'b']));
  });

  it('todos juntos, con dos flechas en cada uno', async () => {
    await abrir({ bloques: TRES });
    await tocar(porBloques.ordenar);
    expect(screen.queryByRole('button', { name: /^(Abrir|Añadir)/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Subir: / })).toHaveLength(3);
    expect(boton('Subir: Introducción, La puerta').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await tocar('Bajar: Introducción, La puerta');
    await tocar('Bajar: Introducción, La puerta');
    await tocar(porBloques.ordenado);
    expect(losDeLaPantalla()).toEqual([
      'Punto 1, Las llama',
      'Punto 2, Las saca',
      'Introducción, La puerta',
    ]);
  });

  it('duplicar pone otro igual debajo, que se cambia sin tocar el primero', async () => {
    await abrir({ bloques: TRES });
    await tocar('Abrir: Punto 1, Las llama');
    await tocar('Duplicar: Punto 1, Las llama');
    expect(losDeLaPantalla()).toEqual([
      'Introducción, La puerta',
      'Punto 1, Las llama',
      'Punto 2, Las llama',
      'Punto 3, Las saca',
    ]);
    expect(anunciar).toHaveBeenLastCalledWith(porBloques.duplicado);
    await escribir('Texto: Punto 1', 'Otra cosa');
    expect(screen.getByText('Por su nombre')).toBeTruthy();
  });

  it('quitar deja la vuelta atrás en su sitio, y deshacer lo devuelve con todo', async () => {
    await abrir({ bloques: TRES });
    await tocar('Abrir: Punto 1, Las llama');
    await tocar('Quitar: Punto 1, Las llama');
    expect(losDeLaPantalla()).toEqual(['Introducción, La puerta', 'Punto, Las saca']);
    expect(screen.getByText('Has quitado: Punto 1, Las llama')).toBeTruthy();
    expect(anunciar).toHaveBeenLastCalledWith('Has quitado: Punto 1, Las llama');
    await alGuardarse((suyos) => expect(suyos).toHaveLength(2));

    await tocar('Deshacer: Punto 1, Las llama');
    expect(losDeLaPantalla()[1]).toBe('Punto 1, Las llama');
    expect(screen.queryByText(/^Has quitado/)).toBeNull();
    await alGuardarse((suyos) => expect(suyos).toEqual(TRES));
  });

  it('al quitar uno largo, la vuelta atrás se trae a la vista', async () => {
    const irA = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockReturnValue(undefined);
    const mide = (que: ReturnType<typeof boton>, height: number) =>
      act(async () => void fireEvent(que, 'layout', { nativeEvent: { layout: { height } } }));
    await abrir({ bloques: TRES });
    await mide(boton('Abrir: Introducción, La puerta'), 100);
    await tocar('Abrir: Punto 1, Las llama');
    await mide(boton('Plegar: Punto 1, Las llama'), 2000);
    // Abajo del todo, que es donde está el botón de quitar.
    fireEvent.scroll(boton('Quitar: Punto 1, Las llama'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 1500 },
        contentSize: { width: 390, height: 2600 },
        layoutMeasurement: { width: 390, height: 600 },
      },
    });
    irA.mockClear();
    await tocar('Quitar: Punto 1, Las llama');
    await mide(screen.getByText('Has quitado: Punto 1, Las llama'), 60);
    expect(irA).toHaveBeenCalledTimes(1);
    expect(irA.mock.calls[0]?.[0].offset).toBeLessThan(150);
    irA.mockRestore();
  });

  it('se puede quitar todo y volver, o dar uno por quitado', async () => {
    await abrir({ bloques: TRES.slice(0, 2) });
    await tocar('Abrir: Introducción, La puerta');
    await tocar('Quitar: Introducción, La puerta');
    await tocar('Abrir: Punto, Las llama');
    await tocar('Quitar: Punto, Las llama');
    expect(screen.getByText(porBloques.vacio.titulo)).toBeTruthy();
    await tocar('Dejarlo quitado: Introducción, La puerta');
    expect(screen.queryByText('Has quitado: Introducción, La puerta')).toBeNull();
    await tocar('Deshacer: Punto, Las llama');
    expect(losDeLaPantalla()).toEqual(['Punto, Las llama']);
  });
});

describe('partir', () => {
  const { partir } = porBloques;
  const UNA_PIEZA =
    'Cuántas voces hay.\n\nConoce a cada una\nLas llama por su nombre.\n\nVuelve a casa.';
  const enCuantos = partir.partirlo_other.replace('{{count}}', '3');

  it('el que viene de una pieza se ofrece partido por sus párrafos, y se puede volver atrás', async () => {
    await abrir({ bosquejo: UNA_PIEZA, bloques: [] });
    expect(await screen.findByText(partir.ofrecer)).toBeOnTheScreen();
    await tocar(enCuantos);
    expect(losDeLaPantalla()).toHaveLength(3);
    expect(anunciar).toHaveBeenCalledWith(partir.hecho_other.replace('{{count}}', '3'));
    await alGuardarse((bloques) =>
      expect(bloques.map(({ titulo, texto }) => [titulo, texto])).toEqual([
        ['', 'Cuántas voces hay.'],
        ['Conoce a cada una', 'Las llama por su nombre.'],
        ['', 'Vuelve a casa.'],
      ]),
    );

    await tocar(partir.juntar);
    expect(losDeLaPantalla()).toHaveLength(1);
    await alGuardarse((bloques) => expect(bloques.map(({ texto }) => texto)).toEqual([UNA_PIEZA]));
  });

  it('la vuelta atrás se trae a la vista con lo que mide lo de arriba, y no con lo que medía', async () => {
    const irA = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockReturnValue(undefined);
    const mide = (que: ReturnType<typeof boton>, height: number) =>
      act(async () => void fireEvent(que, 'layout', { nativeEvent: { layout: { height } } }));
    await abrir({ bosquejo: UNA_PIEZA, bloques: [] });
    // Con la letra grande, el aviso llena la pantalla.
    await mide(await screen.findByText(partir.ofrecer), 500);
    fireEvent.scroll(boton(enCuantos), {
      nativeEvent: {
        contentOffset: { x: 0, y: 300 },
        contentSize: { width: 320, height: 900 },
        layoutMeasurement: { width: 320, height: 300 },
      },
    });
    irA.mockClear();
    await tocar(enCuantos);
    await mide(screen.getByText(partir.hecho_other.replace('{{count}}', '3')), 60);
    expect(irA).not.toHaveBeenCalled();
    await mide(boton(porBloques.anadirAlPrincipio), 40);
    expect(irA).toHaveBeenCalledTimes(1);
    expect(irA.mock.calls[0]?.[0].offset).toBeLessThan(60);
    irA.mockRestore();
  });

  it('por donde se estaba escribiendo', async () => {
    await abrir({ bloques: [bloque('a', { texto: 'Oyen su voz y le siguen' })] });
    await tocar(/^Abrir: /);
    await act(
      async () =>
        void fireEvent(screen.getByLabelText('Texto: Punto'), 'selectionChange', {
          nativeEvent: { selection: { start: 12, end: 12 } },
        }),
    );
    await tocar(/^Partir: /);
    await tocar(new RegExp(partir.porElCursor));
    await alGuardarse((bloques) =>
      expect(bloques.map(({ texto }) => texto)).toEqual(['Oyen su voz', 'y le siguen']),
    );
  });

  it('si no hay por dónde, dice cómo; y el primero no se lleva entero a otra', async () => {
    await abrir({ bloques: [bloque('a', { texto: 'Una sola frase' }), bloque('b')] });
    await tocar(/^Abrir: Punto 1/);
    await tocar(/^Partir: /);
    expect(screen.getByText(partir.nada)).toBeOnTheScreen();
    expect(screen.queryByText(partir.aOtra)).toBeNull();
  });

  it('lleva lo que sigue a otra de la misma serie, y no se pierde nada', async () => {
    await abrir({ bloques: TRES, serie: 'Yo soy' });
    await tocar(new RegExp(`^Abrir: .*${TRES[1]!.titulo}`));
    await tocar(/^Partir: /);
    await tocar(new RegExp(partir.aOtra));
    expect(
      await screen.findByText(partir.aparte.replace('{{titulo}}', 'El buen pastor (2)')),
    ).toBeOnTheScreen();
    await alGuardarse((bloques) => expect(bloques.map(({ id }) => id)).toEqual([TRES[0]!.id]));

    const otra = (await repo().leer()).todos.find(({ id }) => id !== cual)!;
    expect(otra).toMatchObject({ serie: 'Yo soy', fecha: null });
    expect(otra.bloques.map(({ id }) => id)).toEqual(TRES.slice(1).map(({ id }) => id));
    await tocar(partir.abrirla);
    expect(alAbrirOtra).toHaveBeenCalledWith(otra.id);
  });

  it('avisa cuando queda poco sitio; y si no cabe, lo de las demás partes se guarda igual', async () => {
    await abrir({ bloques: [bloque('a'), bloque('b', { titulo: 'Segundo' })] });
    expect(screen.queryByText(partir.casiLleno)).toBeNull();
    await tocar(/^Abrir: .*Segundo/);
    await escribir('Texto: Punto 2', 'a'.repeat(LARGO_DEL_BOSQUEJO));
    expect(await screen.findByText(partir.casiLleno)).toBeOnTheScreen();
    expect(
      await screen.findByText(es.predicaciones.errores.bosquejoLargo, {}, { timeout: 4000 }),
    ).toBeOnTheScreen();

    await tocar(/^Abrir: Punto 1/);
    await escribir('Título: Punto 1', 'Esto sí');
    await alGuardarse((bloques) => expect(bloques[0]!.titulo).toBe('Esto sí'));
    await escribir('Título: Punto 1', 'Esto sí, y más');
    await alGuardarse((bloques) => expect(bloques[0]!.titulo).toBe('Esto sí, y más'));
    expect(screen.getByText(es.predicaciones.errores.bosquejoLargo)).toBeOnTheScreen();

    // Quitando lo que sobra, se guarda todo y no hay nada que decidir.
    await escribir('Texto: Punto 2', 'corto');
    await alGuardarse((bloques) => expect(bloques[1]!.texto).toBe('corto'));
    expect(await sincronizacion.motor.conflictosPendientes()).toEqual([]);
  });
});

describe('donde hay poco sitio', () => {
  const medidas = jest.mocked(useWindowDimensions);
  const DE_SIEMPRE = { width: 390, height: 844, scale: 3, fontScale: 1 };
  afterEach(() => void medidas.mockReturnValue(DE_SIEMPRE));

  it('con la letra grande en uno pequeño, cambiar el orden pasa al menú', async () => {
    medidas.mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1.6 });
    await abrir({ bloques: TRES });
    expect(screen.queryByRole('button', { name: porBloques.ordenar })).toBeNull();
    await tocar(es.comun.masOpciones);
    await tocar(porBloques.ordenar);
    expect(boton('Subir: Punto 2, Las saca')).toBeTruthy();
    await tocar(porBloques.ordenado);
    expect(screen.queryByRole('button', { name: 'Subir: Punto 2, Las saca' })).toBeNull();
  });

  it('sin alto más que para escribir, el tiempo sigue estando, encima del primero', async () => {
    await abrir({ bloques: TRES, minutos: 35 });
    const tiempo = () => boton(/ de 35 min$/);
    const cabe = (height: number) =>
      act(async () => void fireEvent(tiempo(), 'layout', { nativeEvent: { layout: { height } } }));
    const vaConLaLista = () =>
      within(screen.UNSAFE_getByType(FlatList)).queryByText(/ de 35 min$/) !== null;
    await cabe(400);
    expect(vaConLaLista()).toBe(false);
    await cabe(120);
    expect(tiempo()).toBeTruthy();
    expect(vaConLaLista()).toBe(true);
  });
});

describe('el tiempo', () => {
  const palabras = (cuantas: number) => Array.from({ length: cuantas }, () => 'voz').join(' ');

  it('suma lo puesto, y calcula por las palabras lo que no', async () => {
    await abrir({
      minutos: 35,
      bloques: [
        bloque('a', { minutos: 20 }),
        bloque('b', { texto: palabras(130 * 8) }),
        bloque('c', { texto: '' }),
      ],
    });
    expect(boton('Unos 28 de 35 min')).toBeTruthy();
    await tocar('Abrir: Punto 3');
    await tocar('Minutos: Punto 3');
    await tocar('5 min');
    await tocar(es.comun.cerrar);
    expect(await screen.findByRole('button', { name: 'Unos 33 de 35 min' })).toBeTruthy();
    expect(boton('Minutos: Punto 3. 5 min')).toBeTruthy();
  });

  it('se pueden escribir otros, y volver a lo que salga de lo escrito', async () => {
    await abrir({ minutos: 30, bloques: [bloque('a', { texto: palabras(260) }), bloque('b')] });
    await tocar('Abrir: Punto 1');
    await tocar('Minutos: Punto 1. unos 2 min');
    expect(
      screen.getByText('Leído en voz alta y con calma, lo que has escrito dura unos 2 min.'),
    ).toBeTruthy();
    await escribir(porBloques.tiempo.otros, '7x');
    await alGuardarse(([uno]) => expect(uno?.minutos).toBe(7));
    await tocar(porBloques.porLoEscrito);
    expect(screen.getByLabelText(porBloques.tiempo.otros).props.value).toBe('');
    await alGuardarse(([uno]) => expect(uno?.minutos).toBeNull());
  });

  it('lo que se quiere que dure se cambia desde arriba, y se reparte entre los bloques', async () => {
    await abrir({
      minutos: null,
      bloques: [bloque('a', { minutos: 5 }), bloque('b', { minutos: 15 })],
    });
    await tocar('20 min');
    expect(screen.queryByRole('button', { name: porBloques.tiempo.repartir })).toBeNull();
    await tocar('40 min');
    await tocar(porBloques.tiempo.repartir);
    expect(anunciar).toHaveBeenLastCalledWith(porBloques.tiempo.repartidos);
    expect(await screen.findByRole('button', { name: '40 de 40 min' })).toBeTruthy();
    await alGuardarse((suyos) => expect(suyos.map(({ minutos }) => minutos)).toEqual([11, 29]));
    expect((await repo().obtener(cual))?.minutos).toBe(40);
  });

  it('sin nada escrito ni decidido, pregunta', async () => {
    await abrir({ minutos: null, bloques: [bloque('a', { texto: '' })] });
    expect(boton(porBloques.tiempo.pregunta)).toBeTruthy();
  });
});

describe('los pasajes y lo que es cada bloque', () => {
  it('se le pone un pasaje, y tocarlo lo abre en la Biblia', async () => {
    await abrir({ bloques: TRES });
    await tocar('Abrir: Punto 1, Las llama');
    await tocar('Pasajes: Punto 1, Las llama');
    await escribir(es.biblia.enlazar.campo, 'Juan 10:3');
    await tocar('Añadir Juan 10:3');
    await tocar(es.comun.cerrar);
    await alGuardarse((suyos) =>
      expect(suyos[1]?.pasajes).toMatchObject([{ libro: 'JHN', capitulo: 10, versiculoInicio: 3 }]),
    );
    await tocar('Juan 10:3');
    expect(alLeer).toHaveBeenCalledWith(
      expect.objectContaining({ libro: 'JHN', capitulo: 10, versiculoInicio: 3 }),
    );
  });

  it('escribirlo y cerrar también es ponerlo', async () => {
    await abrir({ bloques: TRES });
    await tocar('Abrir: Punto 1, Las llama');
    await tocar('Pasajes: Punto 1, Las llama');
    await escribir(es.biblia.enlazar.campo, 'Salmo 23');
    await tocar(es.comun.cerrar);
    expect(boton(/^Salmos? 23$/)).toBeTruthy();
  });

  it('cambiar qué es deja lo escrito, y la ayuda pasa a ser la suya', async () => {
    await abrir({ bloques: [bloque('a', { guia: 'primerPunto' }), bloque('b')] });
    await tocar('Abrir: Punto 1');
    expect(screen.getByText(guias.primerPunto)).toBeTruthy();
    await tocar('Cambiar qué es: Punto 1');
    await tocar(clases.aplicacion.nombre);
    expect(screen.getByText(clases.aplicacion.ayuda)).toBeTruthy();
    expect(screen.getByLabelText('Texto: Aplicación').props.value).toBe('a');
    await alGuardarse(([uno]) => expect(uno).toMatchObject({ clase: 'aplicacion', guia: '' }));
  });
});

describe('las ilustraciones, desde un bloque', () => {
  const faro = ilustracion({ pasajes: [juan10] });
  const CON_UNA = [
    bloque('a', { titulo: 'Las llama' }),
    bloque('b', { clase: 'ilustracion', texto: '' }),
  ];

  it('«Traer una mía» llena el bloque con su copia', async () => {
    await abrir({ bloques: CON_UNA }, [
      faro,
      ilustracion({ id: 'i2', titulo: 'El pozo', texto: 'Se secó en agosto.' }),
    ]);
    await tocar('Abrir: Ilustración');
    await tocar(porBloques.traerUnaMia);
    await escribir(ilustraciones.buscar, 'farero');
    expect(screen.queryByText('El pozo')).toBeNull();
    await tocar(/^La lámpara del faro/);
    expect(screen.getByLabelText('Texto: Ilustración').props.value).toBe(faro.texto);
    expect(screen.getByText(porBloques.yaEstaConLasMias)).toBeTruthy();
    await alGuardarse((suyos) =>
      expect(suyos[1]).toMatchObject({
        id: 'b',
        titulo: faro.titulo,
        pasajes: [juan10],
        deIlustracion: 'i1',
      }),
    );
  });

  it('al añadir, también se puede empezar por una de las apuntadas', async () => {
    await abrir({ bloques: TRES }, [faro]);
    await tocar('Añadir un bloque después de: Introducción, La puerta');
    await tocar(new RegExp(porBloques.unaMia.nombre));
    await tocar(/^La lámpara del faro/);
    expect(losDeLaPantalla()[1]).toBe('Ilustración, La lámpara del faro');
  });

  it('si no hay ninguna, lo dice y lleva a apuntarlas', async () => {
    await abrir({ bloques: CON_UNA });
    await tocar('Abrir: Ilustración');
    await tocar(porBloques.traerUnaMia);
    expect(screen.getByText(ilustraciones.traerVacio)).toBeTruthy();
    await tocar(ilustraciones.irAEllas);
    expect(alVerIlustraciones).toHaveBeenCalledTimes(1);
  });

  it('la de un bloque se guarda con las tuyas, y ya no se vuelve a ofrecer', async () => {
    await abrir({ bloques: CON_UNA });
    await tocar('Abrir: Ilustración');
    await escribir('Texto: Ilustración', 'El pozo del pueblo se secó en agosto.');
    await tocar(porBloques.guardarConLasMias);
    expect(await screen.findByText(porBloques.yaEstaConLasMias)).toBeTruthy();
    expect(screen.queryByRole('button', { name: porBloques.guardarConLasMias })).toBeNull();
    const { ilustraciones: apuntadas } = await repo().leer();
    expect(apuntadas).toMatchObject([{ texto: 'El pozo del pueblo se secó en agosto.' }]);
    await alGuardarse((suyos) => expect(suyos[1]?.deIlustracion).toBe(apuntadas[0]?.id));
  });

  it('si no se puede guardar, se dice, y se puede volver a probar', async () => {
    await abrir({ bloques: [bloque('a', { clase: 'ilustracion' })] });
    await tocar('Abrir: Ilustración');
    const sinSitio = jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('lleno'));
    await tocar(porBloques.guardarConLasMias);
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    sinSitio.mockRestore();
    await tocar(porBloques.guardarConLasMias);
    expect(await screen.findByText(porBloques.yaEstaConLasMias)).toBeTruthy();
    expect(screen.queryByText(es.errores.guardar)).toBeNull();
  });
});

describe('con lector de pantalla y en inglés', () => {
  it('cada botón dice de qué bloque es, y se puede tocar', async () => {
    const { root } = await abrir({ bloques: TRES });
    await tocar(es.comun.masOpciones);
    await tocar(porBloques.abrirTodos);
    const todos = interactivosDe(root);
    expect(sinNombre(todos)).toEqual([]);
    expect(sinRol(todos)).toEqual([]);
    expect(demasiadoPequenos(todos)).toEqual([]);
    const nombres = todos.map(({ nombre }) => nombre);
    for (const que of ['Subir', 'Bajar', 'Duplicar', 'Quitar', 'Pasajes', 'Cambiar qué es']) {
      expect(nombres).toContain(`${que}: Punto 2, Las saca`);
    }
    // Ninguno se llama igual que otro: no se sabría a cuál se va a dar.
    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it('dice si está abierto y cuánto dura', async () => {
    await abrir({ bloques: [bloque('a', { minutos: 6 }), bloque('b')] });
    expect(boton('Abrir: Punto 1').props).toMatchObject({
      accessibilityState: { expanded: false },
      accessibilityValue: { text: '6 min' },
    });
    await tocar('Abrir: Punto 1');
    expect(boton('Plegar: Punto 1').props.accessibilityState).toMatchObject({ expanded: true });
  });

  it('todo lo que ofrece y dice está en inglés', async () => {
    await usarIdioma('en');
    await abrir({ bloques: TRES, minutos: 30 });
    const { porBloques: suyos } = en.predicaciones;
    await tocar(suyos.ordenar);
    await tocar(/^Move up: Point 2, Las saca$/);
    expect(anunciar).toHaveBeenLastCalledWith(expect.stringContaining('2 of 3'));
    await tocar(suyos.ordenado);
    await tocar(suyos.anadir);
    expect(screen.getByText(suyos.queAnadir)).toBeTruthy();
  });
});

describe('con mucho escrito', () => {
  // Diez mil palabras entre todos.
  const FRASE = ['las', 'llama', 'por', 'su', 'nombre', 'y', 'va', 'delante'];
  const PARRAFO = Array.from({ length: 334 }, (_, i) => FRASE[i % FRASE.length]).join(' ');
  const TREINTA = Array.from({ length: 30 }, (_, i) =>
    bloque(`b${i}`, { titulo: `Parte ${i + 1}`, texto: PARRAFO }),
  );

  it('escribir en uno no vuelve a pintar los demás, ni guardar tampoco', async () => {
    const contadas = jest.spyOn(plantillasDelModulo, 'ayudaDelBloque');
    await abrir({ bloques: TREINTA, minutos: 60 });
    await tocar('Abrir: Punto 1, Parte 1');
    contadas.mockClear();
    await escribir('Texto: Punto 1', `${PARRAFO} y una más`);
    const alEscribir = contadas.mock.calls.length;
    expect(alEscribir).toBeGreaterThan(0);
    expect(new Set(contadas.mock.calls.map(([, { id }]) => id))).toEqual(new Set(['b0']));

    contadas.mockClear();
    await alGuardarse(([uno]) => expect(uno?.texto).toMatch(/y una más$/));
    await screen.findByText(es.predicaciones.taller.guardado);
    expect(new Set(contadas.mock.calls.map(([, { id }]) => id)).size).toBeLessThanOrEqual(1);
  });
});
