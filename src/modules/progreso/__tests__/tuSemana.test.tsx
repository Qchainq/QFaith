// «Tu semana» en Inicio: lo que se cuida, lo que queda por marcar y la pregunta de la semana.
import { NavigationContext, type NavigationProp } from '@react-navigation/native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { HOY, loQueHay, marcasDe, metaDePrueba } from '@modules/metas/__tests__/metaDePrueba';
import type { Meta } from '@modules/metas/models/meta';
import { contarMeta, type MetaContada } from '@modules/metas/use-cases/avance';
import es from '@shared/i18n/locales/es.json';
import en from '@shared/i18n/locales/en.json';
import { demasiadoPequenos, interactivosDe, sinNombre } from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { TuSemana, type PropsTuSemana } from '../components/TuSemana';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const conLetra = (fontScale: number, width = 390): void =>
  void jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width, height: 844, scale: 3, fontScale });

const { semana } = es;
const habito = (titulo: string, hecho = false): Renglon => ({
  de: 'habito',
  id: titulo,
  dia: HOY,
  titulo,
  hora: null,
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho,
  tramo: null,
  deCadaDia: true,
});
const contada = (meta: Partial<Meta>): MetaContada => contarMeta(metaDePrueba(meta), loQueHay());
const conMetas = (...enInicio: MetaContada[]): PropsTuSemana['metas'] => ({
  enInicio,
  enMarcha: enInicio,
  cabeOtra: true,
  vacia: enInicio.length === 0,
});
const CIFRAS: PropsTuSemana['semana'] = {
  indicadores: [
    { que: 'habitos', cuantos: 5 },
    { que: 'lectura', cuantos: 1 },
    { que: 'personas', cuantos: 2 },
  ],
};

const acciones = {
  alMarcar: jest.fn(),
  alMarcarMeta: jest.fn(),
  alAbrirMeta: jest.fn(),
  alAbrirCifra: jest.fn(),
  alVerSemana: jest.fn(),
  alReflexionar: jest.fn(),
  alPonerMeta: jest.fn(),
};
const elemento = (cambio: Partial<PropsTuSemana> = {}) => (
  <TuSemana
    semana={CIFRAS}
    metas={conMetas()}
    habitos={null}
    hoy={HOY}
    reflexion="porHacer"
    {...acciones}
    {...cambio}
  />
);
const boton = (name: string | RegExp) => screen.getByRole('button', { name });
const casilla = (name: string) => screen.getByRole('checkbox', { name });

beforeEach(() => {
  jest.clearAllMocks();
  conLetra(1);
});
afterEach(async () => {
  await act(async () => void (await usarIdioma('es')));
});

describe('las columnas', () => {
  it('lo que se cuida dice cuánto de cuánto, y lo demás su número', () => {
    const caminar = contada({ cuanto: 4, marcas: marcasDe('2026-08-13', '2026-08-14', HOY) });
    renderizar(elemento({ metas: conMetas(caminar) }));
    fireEvent.press(boton(/^Caminar, 4 días por semana\. 3 de 4 días/));
    expect(acciones.alAbrirMeta).toHaveBeenCalledWith(caminar);
    expect(screen.getByText('3 de 4')).toBeTruthy();

    fireEvent.press(boton('5 hábitos marcados en los últimos siete días'));
    expect(acciones.alAbrirCifra).toHaveBeenCalledWith('habitos');
    expect(screen.getByText('día de lectura')).toBeTruthy();
    // Solo tiene barra la que tiene un «de cuántos».
    expect(screen.getAllByRole('progressbar', { includeHiddenElements: true })).toHaveLength(1);
  });

  it('la que está por empezar no enseña un cero ni una barra vacía', () => {
    renderizar(elemento({ semana: null, metas: conMetas(contada({ cuanto: 4 })) }));
    expect(screen.getByText('4 por semana')).toBeTruthy();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
    expect(screen.queryByRole('progressbar', { includeHiddenElements: true })).toBeNull();
  });

  it('«Ver mi semana» lleva a ella, y sale una sola vez', () => {
    renderizar(elemento());
    fireEvent.press(boton(semana.verMiSemana));
    expect(acciones.alVerSemana).toHaveBeenCalledTimes(1);
  });

  it('sin metas pero con cosas hechas, se puede elegir algo que cuidar', () => {
    renderizar(elemento());
    fireEvent.press(boton(semana.elegirQueCuidar));
    expect(acciones.alPonerMeta).toHaveBeenCalled();
  });
});

describe('cuando no hay nada que contar', () => {
  it('invita, sin ceros ni nada que ver', () => {
    renderizar(elemento({ semana: null }));
    expect(screen.getByText(semana.vacia)).toBeTruthy();
    expect(screen.queryByRole('button', { name: semana.verMiSemana })).toBeNull();
    // La primera meta ya se ofrece más arriba, en el camino.
    expect(screen.queryByRole('button', { name: semana.elegirQueCuidar })).toBeNull();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
  });

  it('con todas las metas en pausa, se puede elegir otra', () => {
    renderizar(
      elemento({
        semana: null,
        metas: { enInicio: [], enMarcha: [], cabeOtra: true, vacia: false },
      }),
    );
    expect(boton(semana.elegirQueCuidar)).toBeTruthy();
  });

  it.each([
    ['mientras se cuenta', { semana: undefined }],
    ['mientras se leen las metas', { metas: undefined, semana: null }],
    ['si no se han podido leer', { metas: null, semana: null }],
  ])('%s no se dice que no hay nada, y la pregunta sigue ahí', (_cuando, cambio) => {
    renderizar(elemento(cambio));
    expect(screen.queryByText(semana.vacia)).toBeNull();
    expect(screen.getByText(semana.reflexion.pregunta)).toBeTruthy();
  });
});

describe('lo que queda por marcar hoy', () => {
  it('solo lo pendiente, y se marca de un toque', () => {
    const orar = habito('Orar');
    renderizar(elemento({ habitos: [orar, habito('Leer un salmo', true)] }));
    expect(screen.queryByRole('checkbox', { name: 'Leer un salmo' })).toBeNull();
    fireEvent.press(casilla('Orar'));
    expect(acciones.alMarcar).toHaveBeenCalledWith(orar);
  });

  it('lo recién marcado se queda para deshacerlo, y al volver a Inicio ya no está', () => {
    let alVolver = (): void => undefined;
    const navegacion = {
      addListener: (_evento: string, avisar: () => void) => {
        alVolver = avisar;
        return () => undefined;
      },
    } as unknown as NavigationProp<Record<string, undefined>>;
    const en = (hecho: boolean) => (
      <NavigationContext.Provider value={navegacion}>
        {elemento({ habitos: [habito('Orar', hecho)] })}
      </NavigationContext.Provider>
    );
    const { rerender } = renderizar(en(false));
    fireEvent.press(casilla('Orar'));
    rerender(en(true));
    expect(casilla('Orar').props.accessibilityState.checked).toBe(true);
    fireEvent.press(casilla('Orar'));
    expect(acciones.alMarcar).toHaveBeenLastCalledWith(habito('Orar', true));

    act(() => alVolver());
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText(semana.porMarcar.yaEsta)).toBeTruthy();
  });

  it('las metas que se apuntan a mano dicen qué se apunta', () => {
    const caminar = contada({});
    renderizar(elemento({ metas: conMetas(caminar) }));
    fireEvent.press(casilla('Hoy sí: Caminar'));
    expect(acciones.alMarcarMeta).toHaveBeenCalledWith(caminar);
    expect(acciones.alMarcar).not.toHaveBeenCalled();
  });

  it('con muchos salen dos, y los demás a un toque', () => {
    const todos = ['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco'].map((n) => habito(n));
    const { rerender } = renderizar(elemento({ habitos: todos.slice(0, 3) }));
    // Decir que queda uno ocupa lo mismo que enseñarlo.
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    rerender(elemento({ habitos: todos }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.press(boton('Ver 3 más'));
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  });

  it('lo que hoy es un paso del camino no se pide otra vez, ni se dice que ya está', () => {
    const orar = habito('Orar');
    const caminar = contada({});
    const enElCamino = { claves: new Set([claveDe(orar)]), metas: new Set([caminar.meta.id]) };
    const habitos = [orar, habito('Leer un salmo')];
    const { rerender } = renderizar(elemento({ habitos, metas: conMetas(caminar), enElCamino }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(casilla('Leer un salmo')).toBeTruthy();
    rerender(elemento({ habitos: [orar, habito('Leer un salmo', true)], enElCamino }));
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText(semana.porMarcar.yaEsta)).toBeNull();
    // Dado por hecho en el camino, sí.
    rerender(elemento({ habitos: [habito('Orar', true)], enElCamino }));
    expect(screen.getByText(semana.porMarcar.yaEsta)).toBeTruthy();
  });

  it('si hoy no tocaba ninguno, o no se sabe, no se dice nada', () => {
    const { rerender } = renderizar(elemento({ habitos: [] }));
    expect(screen.queryByText(semana.porMarcar.yaEsta)).toBeNull();
    rerender(elemento({ habitos: null }));
    expect(screen.queryByText(semana.porMarcar.yaEsta)).toBeNull();
    expect(screen.queryByText(semana.porMarcar.titulo)).toBeNull();
  });
});

describe('la reflexión de la semana', () => {
  it('pregunta qué se ha aprendido, y se puede escribir', () => {
    renderizar(elemento());
    const suya = boton(`${semana.reflexion.titulo}. ${semana.reflexion.pregunta}`);
    expect(suya.props.accessibilityHint).toBe(semana.reflexion.detalle);
    fireEvent.press(suya);
    expect(acciones.alReflexionar).toHaveBeenCalled();
  });

  it('ya escrita, se dice que está y se puede volver a ella', () => {
    renderizar(elemento({ reflexion: 'hecha' }));
    expect(screen.queryByText(semana.reflexion.pregunta)).toBeNull();
    const suya = boton(`${semana.reflexion.titulo}. ${semana.reflexion.escrita}`);
    expect(suya.props.accessibilityHint).toBe(semana.reflexion.volver);
    fireEvent.press(suya);
    expect(acciones.alReflexionar).toHaveBeenCalled();
  });
});

describe('se lee y se toca bien', () => {
  const llena = () =>
    elemento({
      metas: conMetas(contada({ cuanto: 4, marcas: marcasDe(HOY) }), contada({ id: 'm2' })),
      habitos: [habito('Orar'), habito('Leer un salmo')],
    });

  it.each([
    [1, 390],
    [1.6, 320],
  ])('con la letra a %s y %s de ancho', (letra, ancho) => {
    conLetra(letra, ancho);
    const { UNSAFE_root: raiz } = renderizar(llena());
    const interactivos = interactivosDe(raiz);
    expect(interactivos.length).toBeGreaterThan(6);
    expect(sinNombre(interactivos)).toEqual([]);
    expect(demasiadoPequenos(interactivos)).toEqual([]);
  });

  it('en inglés', async () => {
    await act(async () => void (await usarIdioma('en')));
    renderizar(llena());
    expect(screen.getByText(en.semana.titulo)).toBeTruthy();
    expect(screen.getByText(en.semana.reflexion.pregunta)).toBeTruthy();
    expect(boton('1 day of reading in the last seven days')).toBeTruthy();
  });
});
