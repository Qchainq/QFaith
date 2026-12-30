// La semana y las metas en Inicio, con cada cosa que puede haber.
import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { useWindowDimensions } from 'react-native';

import { contenidoDeMeta, loQueHay, marcasDe } from '@modules/metas/__tests__/metaDePrueba';
import type { Meta } from '@modules/metas/models/meta';
import { repartirMetas } from '@modules/metas/use-cases/avance';
import { COSAS_DE_LA_SEMANA, type Semana } from '@modules/progreso/models/semana';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  estiloPlano,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';

import { PantallaInicio, type PropsPantallaInicio } from '../screens/PantallaInicio';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const conLetra = (fontScale: number, width = 390): void =>
  void jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width, height: 844, scale: 3, fontScale });

// Un sábado.
const HOY = '2026-08-15';
const nada = jest.fn();
const acciones = {
  alAbrirPerfil: nada,
  alAbrirPorDecidir: nada,
  alSeguir: nada,
  alPermitirAvisos: nada,
  alAbrirPulso: nada,
  alBuscar: nada,
  alMarcar: nada,
  alAbrirDelDia: nada,
  alVerAgenda: nada,
  alLeer: nada,
  alGuardarVersiculo: nada,
  alCompartirVersiculo: nada,
  alAbrir: nada,
  alAbrirProgreso: jest.fn(),
  alAbrirCifra: jest.fn(),
  alAbrirMeta: jest.fn(),
  alMarcarMeta: jest.fn(),
  alVerMetas: jest.fn(),
  alPonerMeta: jest.fn(),
};
beforeEach(() => {
  jest.clearAllMocks();
  conLetra(1);
});

const VERSICULO = {
  texto: 'Versículo de prueba.',
  cita: 'Juan 3:16',
  atribucion: 'Traducción de prueba',
  lugar: { traduccionId: 't1', libro: 'JHN', capitulo: 3 },
  versiculo: 16,
  hasta: 16,
};
const DIAS = ['09', '10', '11', '12', '13', '14', '15'].map((dia) => `2026-08-${dia}`);
const semanaCon = (
  indicadores: Semana['indicadores'],
  conAlgo: readonly string[] = ['2026-08-11', '2026-08-14', HOY],
): Semana => ({ indicadores, dias: DIAS.map((dia) => ({ dia, conAlgo: conAlgo.includes(dia) })) });
const SEMANA = semanaCon([
  { que: 'habitos', cuantos: 6 },
  { que: 'lectura', cuantos: 1 },
  { que: 'personas', cuantos: 3 },
]);

/** Las metas ya contadas, como las da `useMetas`. */
function metasDe(...cambios: readonly Partial<Meta>[]): NonNullable<PropsPantallaInicio['metas']> {
  const metas = cambios.map((cambio, cual) => ({
    // Las que no son de algo suyo se llaman como su clase, y no llevan título.
    ...contenidoDeMeta(cambio.clase === undefined ? {} : { titulo: '' }),
    id: `m${cual}`,
    creadoEn: `2026-08-0${cual + 1}T10:00:00.000Z`,
    actualizadoEn: '2026-08-01T10:00:00.000Z',
    ...cambio,
  }));
  const repartidas = repartirMetas(metas, loQueHay());
  return {
    enInicio: repartidas.enInicio,
    enMarcha: repartidas.enMarcha,
    cabeOtra: repartidas.enMarcha.length < 5,
    vacia: metas.length === 0,
  };
}
const NINGUNA = metasDe();
const CAMINAR = { titulo: 'Caminar', marcas: marcasDe('2026-08-13', '2026-08-14') };

const pantalla = (cambio: Partial<PropsPantallaInicio> = {}): ReactElement => (
  <PantallaInicio
    nombre="Ana"
    fecha="sábado, 15 de agosto"
    hoy={HOY}
    ahora={new Date(`${HOY}T14:00:00.000Z`)}
    deHoy={[]}
    versiculo={VERSICULO}
    versiculoGuardado={false}
    semana={SEMANA}
    metas={NINGUNA}
    {...acciones}
    {...cambio}
  />
);
const pulsar = (name: string | RegExp, papel: 'button' | 'checkbox' = 'button') =>
  fireEvent.press(screen.getByRole(papel, { name }));
/** En qué orden se leen, de arriba abajo. */
const orden = (...textos: readonly string[]) => {
  const todo = JSON.stringify(screen.toJSON());
  return textos.map((texto) => todo.indexOf(`"${texto}"`));
};

describe('la primera vez', () => {
  beforeEach(() => void renderizar(pantalla({ semana: null })));

  it('invita con tres ideas, y no hay días, ni cifras, ni ningún cero', () => {
    expect(screen.getByRole('header', { name: es.metas.invita.titulo })).toBeTruthy();
    expect(screen.queryByText(/^Tu semana/)).toBeNull();
    expect(screen.queryByText(es.progreso.hoy)).toBeNull();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
    expect(screen.queryByText(es.metas.titulo)).toBeNull();
  });

  it('cada idea abre la meta ya rellena, y «Otra cosa», una en blanco', () => {
    pulsar('Meta: Leer la Biblia');
    expect(acciones.alPonerMeta).toHaveBeenLastCalledWith('leer');
    pulsar(es.metas.invita.otra);
    expect(acciones.alPonerMeta).toHaveBeenLastCalledWith();
  });
});

describe('la semana', () => {
  afterEach(() => usarIdioma('es'));

  it('se dice cuántos días tuvieron algo, y en voz alta cuáles', () => {
    renderizar(pantalla());
    expect(screen.getByText('Tu semana: 3 días con algo tuyo\u00A0\u203A')).toBeTruthy();
    pulsar('Tu semana: 3 días con algo tuyo, martes, viernes y hoy');
    expect(acciones.alAbrirProgreso).toHaveBeenCalledTimes(1);
  });

  it('cada cifra dice qué es y lleva a lo suyo', () => {
    renderizar(pantalla());
    pulsar('6 hábitos marcados en los últimos siete días');
    expect(acciones.alAbrirCifra).toHaveBeenLastCalledWith('habitos');
    pulsar('1 día de lectura en los últimos siete días');
    expect(acciones.alAbrirCifra).toHaveBeenLastCalledWith('lectura');
  });

  // Medido en un teléfono de 320: «encuentros» salía partido, con «os» en otro renglón.
  it.each([
    [320, 1],
    [320, 1.25],
    [360, 1.3],
    [390, 1.3],
  ])(
    'a %i puntos y la letra a %s, ninguna palabra de las cifras se parte',
    async (ancho, letra) => {
      for (const idioma of ['es', 'en'] as const) {
        await usarIdioma(idioma);
        conLetra(letra, ancho);
        const { unmount } = renderizar(pantalla());
        const { que } = (idioma === 'es' ? es : en).inicio.semana;
        const minimos = [que.habitos_other, que.lectura_one, que.personas_other].map((nombre) => {
          const larga = Math.max(...nombre.split(' ').map((palabra) => anchoEscrito(palabra)));
          // Hacia fuera, hasta el sitio que tiene cada una.
          let sitio = screen.getByText(nombre).parent;
          while (sitio !== null && estiloPlano(sitio.props.style).flexBasis === undefined) {
            if (estiloPlano(sitio.props.style).alignItems === 'baseline') return 0;
            sitio = sitio.parent;
          }
          const { minWidth, paddingLeft = 0 } = estiloPlano(sitio?.props.style) as {
            minWidth: number;
            paddingLeft?: number;
          };
          expect(minWidth - paddingLeft).toBeGreaterThanOrEqual(larga * 14 * letra);
          return minWidth;
        });
        // Y las tres juntas caben: si no, van en renglones.
        expect(minimos.reduce((suma, uno) => suma + uno, 0)).toBeLessThanOrEqual(ancho - 32);
        unmount();
      }
    },
  );

  it('cada cosa tiene su palabra en los dos idiomas, y ninguna va suelta', () => {
    for (const { que } of [es.inicio.semana, en.inicio.semana]) {
      const claves = COSAS_DE_LA_SEMANA.flatMap((cosa) => [`${cosa}_one`, `${cosa}_other`]);
      expect(Object.keys(que).sort()).toEqual([...claves].sort());
    }
  });

  it('un día solo, en singular y sin cifras que no hay', () => {
    renderizar(pantalla({ semana: semanaCon([], [HOY]) }));
    expect(
      screen.getByRole('button', { name: 'Tu semana: 1 día con algo tuyo, hoy' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /en los últimos siete días/ })).toBeNull();
  });
});

describe('las metas', () => {
  it('con avance y sin metas, una línea para ponerse una', () => {
    renderizar(pantalla());
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
    expect(screen.queryByText(es.metas.titulo)).toBeNull();
    pulsar(new RegExp(`^${es.metas.ponerUna.titulo}`));
    expect(acciones.alPonerMeta).toHaveBeenCalledWith();
  });

  it('con metas y sin avance se dice cuánto se quiere, y no lo que falta', () => {
    renderizar(pantalla({ semana: null, metas: metasDe({}, { clase: 'leer', cuanto: 4 }) }));
    expect(screen.getByText('3 por semana')).toBeTruthy();
    expect(screen.getByText('4 por semana')).toBeTruthy();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
  });

  it('con todo: semana, versículo, metas, y se abre la que se toca', () => {
    const metas = metasDe(CAMINAR, { clase: 'leer', cuanto: 4 }, { clase: 'diario' });
    const { UNSAFE_root } = renderizar(pantalla({ metas }));
    const sitios = orden(
      'Buenos días, Ana',
      'Versículo de prueba.',
      'Tus metas',
      'Tus hábitos de hoy',
    );
    expect(sitios).not.toContain(-1);
    expect([...sitios].sort((a, b) => a - b)).toEqual(sitios);

    fireEvent.press(screen.getByRole('button', { name: /^Caminar, 3 días por semana\. 2 de 3/ }));
    expect(acciones.alAbrirMeta).toHaveBeenCalledWith(metas.enInicio[0]);
    pulsar(es.metas.verTodas);
    expect(acciones.alVerMetas).toHaveBeenCalledTimes(1);
    // Con tres ya no queda sitio en la línea.
    expect(screen.queryByRole('button', { name: es.metas.otra })).toBeNull();

    const interactivos = interactivosDe(UNSAFE_root);
    expect(sinNombre(interactivos)).toEqual([]);
    expect(sinRol(interactivos)).toEqual([]);
    expect(demasiadoPequenos(interactivos)).toEqual([]);
  });

  it('con una o dos queda el hueco de otra', () => {
    const { rerender } = renderizar(pantalla({ metas: metasDe(CAMINAR) }));
    expect(screen.getByText('2 de 3')).toBeTruthy();
    pulsar(es.metas.otra);
    expect(acciones.alPonerMeta).toHaveBeenCalledWith();
    rerender(pantalla({ metas: metasDe(CAMINAR, { clase: 'leer' }) }));
    expect(screen.getByRole('button', { name: es.metas.otra })).toBeTruthy();
  });

  it('con cinco salen las tres primeras, y se dice que hay más', () => {
    const nombres = ['Una', 'Dos', 'Tres', 'Cuatro', 'Cinco'];
    renderizar(pantalla({ metas: metasDe(...nombres.map((titulo) => ({ titulo }))) }));
    const seVe = (nombre: string) => screen.queryByText(nombre) !== null;
    expect(nombres.map(seVe)).toEqual([true, true, true, false, false]);
    expect(screen.queryByRole('button', { name: es.metas.verTodas })).toBeNull();
    pulsar('Ver las 5');
    expect(acciones.alVerMetas).toHaveBeenCalledTimes(1);
  });

  it('la que se cumple hoy también se cuenta entre las que hay', () => {
    const metas = metasDe(
      { ventana: 'total', cuanto: 1, marcas: marcasDe(HOY) },
      {},
      { titulo: 'Orar' },
      { titulo: 'Visitar' },
    );
    renderizar(pantalla({ metas }));
    expect(metas.enMarcha).toHaveLength(3);
    pulsar('Ver las 4');
  });

  it('todas en pausa: no salen, y siguen a un toque', () => {
    renderizar(pantalla({ metas: metasDe({ pausada: '2026-08-14' }) }));
    expect(screen.queryByText('Caminar')).toBeNull();
    expect(screen.getByText(es.metas.ponerUna.titulo)).toBeTruthy();
    pulsar(es.metas.verTodas);
    expect(acciones.alVerMetas).toHaveBeenCalledTimes(1);
  });

  it('el «Hoy sí» es una casilla: dice si está puesto, y no abre la meta', () => {
    const metas = metasDe(CAMINAR, { titulo: 'Orar', marcas: marcasDe(HOY) }, { clase: 'leer' });
    renderizar(pantalla({ metas }));
    const casillas = screen.getAllByRole('checkbox');
    expect(casillas.map(({ props }) => props.accessibilityState.checked)).toEqual([false, true]);
    fireEvent.press(casillas[1]!);
    expect(acciones.alMarcarMeta).toHaveBeenCalledWith(metas.enInicio[1]);
    expect(acciones.alAbrirMeta).not.toHaveBeenCalled();
  });

  it('un título largo se dice entero en voz alta, aunque no quepa', () => {
    const titulo = 'Terminar de escribir la historia de la congregación';
    renderizar(pantalla({ metas: metasDe({ titulo }, CAMINAR, { clase: 'leer' }) }));
    expect(screen.getByRole('button', { name: new RegExp(`^${titulo}`) })).toBeTruthy();
    expect(screen.getByText(titulo).props.numberOfLines).toBe(3);
  });

  it('con la letra grande van en filas, con lo que llevan dicho entero', () => {
    conLetra(1.6);
    renderizar(pantalla({ metas: metasDe(CAMINAR, { clase: 'personas', cuanto: 1 }) }));
    expect(screen.getByText('2 de 3 días')).toBeTruthy();
  });
});

describe('mientras se cuenta, y si no se puede', () => {
  /** Lo que ocupa su sitio está ahí, y el lector de pantalla no lo lee. */
  const alturaQueSeGuarda = () =>
    screen.queryByText(es.metas.ponerUna.titulo, { includeHiddenElements: true }) === null
      ? 'los anillos'
      : 'la línea';

  it('cargando se guarda el sitio de cada cosa, y no se invita a nada todavía', () => {
    renderizar(pantalla({ semana: undefined, metas: undefined, versiculo: undefined }));
    expect(screen.getByRole('header', { name: 'Buenos días, Ana' })).toBeTruthy();
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
    expect(screen.queryByText(es.metas.titulo)).toBeNull();
    expect(screen.queryByText(/^Tu semana/)).toBeNull();
    // Con el versículo por llegar, el corazón ya está en su sitio de siempre.
    expect(screen.getByRole('header', { name: es.pulso.pregunta })).toBeTruthy();
  });

  it('sin saber aún si hay avance, no se sabe qué ofrecer', () => {
    renderizar(pantalla({ semana: undefined }));
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
    // Se guarda el sitio de la línea, sin que se vea, se lea ni se pueda tocar.
    expect(screen.queryByRole('button', { name: /Ponerte una meta/ })).toBeNull();
    expect(alturaQueSeGuarda()).toBe('la línea');
  });

  it('mientras no se sabe si hay metas, se guarda el sitio de los anillos', () => {
    renderizar(pantalla({ semana: undefined, metas: undefined }));
    expect(alturaQueSeGuarda()).toBe('los anillos');
  });

  it('de los hábitos no se dice que no toca ninguno hasta saberlo', () => {
    const { rerender } = renderizar(pantalla({ conHabitos: false }));
    expect(screen.queryByText(es.inicio.habitosDeHoy)).toBeNull();
    expect(screen.queryByText(es.inicio.sinHabitos.titulo)).toBeNull();
    rerender(pantalla());
    expect(screen.getByText(es.inicio.sinHabitos.titulo)).toBeTruthy();
  });

  it('si no se pueden leer, no sale esa parte y lo demás sigue', () => {
    renderizar(pantalla({ semana: null, metas: null }));
    expect(screen.queryByText(es.metas.titulo)).toBeNull();
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
    expect(screen.getByText('Versículo de prueba.')).toBeTruthy();
    expect(screen.getByText(es.inicio.sinHabitos.titulo)).toBeTruthy();
  });
});

describe('en inglés', () => {
  beforeEach(() => usarIdioma('en'));
  afterEach(() => usarIdioma('es'));

  it('la semana, las cifras y las metas, con sus palabras', () => {
    renderizar(pantalla({ metas: metasDe(CAMINAR, { clase: 'leer', cuanto: 4 }) }));
    expect(
      screen.getByRole('button', {
        name: 'Your week: 3 days with something of yours, Tuesday, Friday and today',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '6 habit check-ins in the last seven days' }),
    ).toBeTruthy();
    expect(screen.getByText('2 of 3')).toBeTruthy();
    expect(screen.getByText('4 a week')).toBeTruthy();
    expect(screen.getByRole('button', { name: en.metas.otra })).toBeTruthy();
  });
});
