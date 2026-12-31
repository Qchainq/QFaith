// Lo que se ve en Inicio según lo que haya, y a dónde lleva cada cosa.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { ScrollView, Text } from 'react-native';
import type { ReactElement } from 'react';

import type { Renglon } from '@modules/agenda/models/renglon';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { configuracion } from '@shared/constants/configuracion';
import es from '@shared/i18n/locales/es.json';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaInicio, type PropsPantallaInicio } from '../screens/PantallaInicio';

const { biblia, borradores, inicio, porDecidir, pulso } = es;
const acciones = {
  alAbrirPerfil: jest.fn(),
  alAbrirPorDecidir: jest.fn(),
  alSeguir: jest.fn(),
  alPermitirAvisos: jest.fn(),
  alAbrirPulso: jest.fn(),
  alBuscar: jest.fn(),
  alMarcar: jest.fn(),
  alAbrirDelDia: jest.fn(),
  alVerAgenda: jest.fn(),
  alLeer: jest.fn(),
  alGuardarVersiculo: jest.fn(),
  alCompartirVersiculo: jest.fn(),
  alAbrir: jest.fn(),
  alAbrirProgreso: jest.fn(),
  alAbrirCifra: jest.fn(),
  alAbrirMeta: jest.fn(),
  alMarcarMeta: jest.fn(),
  alVerMetas: jest.fn(),
  alPonerMeta: jest.fn(),
};
beforeEach(() => jest.clearAllMocks());

// Un miércoles, a las nueve de la mañana en Bogotá.
const AHORA = new Date('2026-07-15T14:00:00.000Z');
const pantalla = (cambio: Partial<PropsPantallaInicio> = {}): ReactElement => (
  <PantallaInicio
    fecha="miércoles, 15 de julio"
    deHoy={[]}
    hoy="2026-07-15"
    semana={null}
    metas={null}
    versiculo={null}
    ahora={AHORA}
    {...acciones}
    {...cambio}
  />
);
const pulsar = (name: string | RegExp, papel: 'button' | 'checkbox' = 'button') =>
  fireEvent.press(screen.getByRole(papel, { name }));

const renglon = (cambio: Partial<Renglon>): Renglon => ({
  de: 'cita',
  id: 'c1',
  dia: '2026-07-15',
  titulo: 'Café con Marta',
  hora: null,
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho: null,
  tramo: null,
  deCadaDia: false,
  ...cambio,
});
const habito = (id: string, titulo: string, hecho = false): Renglon =>
  renglon({ de: 'habito', id, titulo, hecho, deCadaDia: true });
const VERSICULO = {
  texto: 'Versículo de prueba.',
  cita: 'Juan 3:16',
  atribucion: 'Traducción de prueba',
  lugar: { traduccionId: 't1', libro: 'JHN', capitulo: 3 },
  versiculo: 16,
  hasta: 16,
};

it('saluda por la hora que es, con el nombre si se sabe', () => {
  const { rerender } = renderizar(pantalla());
  expect(screen.getByRole('header', { name: inicio.saludo.manana })).toBeTruthy();
  expect(screen.getByText('miércoles, 15 de julio')).toBeTruthy();
  rerender(pantalla({ nombre: 'Ana', ahora: new Date('2026-07-16T01:00:00.000Z') }));
  expect(screen.getByRole('header', { name: 'Buenas noches, Ana' })).toBeTruthy();
});

it('con todo puesto, cada cosa se puede tocar y dice qué es', () => {
  const { UNSAFE_root } = renderizar(
    pantalla({
      versiculo: VERSICULO,
      versiculoGuardado: false,
      deHoy: [renglon({ hora: '09:50' }), habito('h1', 'Leer'), habito('h2', 'Orar', true)],
      porDecidir: 2,
    }),
  );
  const interactivos = interactivosDe(UNSAFE_root);
  expect(sinNombre(interactivos)).toEqual([]);
  expect(sinRol(interactivos)).toEqual([]);
  expect(demasiadoPequenos(interactivos)).toEqual([]);
});

describe('el versículo del día', () => {
  it('se lee en la Biblia, se guarda y se comparte', () => {
    renderizar(pantalla({ versiculo: VERSICULO, versiculoGuardado: false }));
    pulsar(/Versículo de prueba\./);
    expect(acciones.alLeer).toHaveBeenCalledWith(VERSICULO);
    pulsar(biblia.guardar.poner);
    expect(acciones.alGuardarVersiculo).toHaveBeenCalledTimes(1);
    pulsar(biblia.compartir.compartir);
    expect(acciones.alCompartirVersiculo).toHaveBeenCalledTimes(1);
  });

  it('ya guardado, ofrece quitarlo; y sin saberse, no ofrece nada', () => {
    const { rerender } = renderizar(pantalla({ versiculo: VERSICULO, versiculoGuardado: true }));
    expect(screen.getByRole('button', { name: biblia.guardar.quitar })).toBeTruthy();
    rerender(pantalla({ versiculo: VERSICULO, versiculoGuardado: null }));
    pulsar(biblia.guardar.poner);
    expect(acciones.alGuardarVersiculo).not.toHaveBeenCalled();
  });

  it('sin texto que enseñar no queda un hueco: lo primero es cómo está uno', () => {
    renderizar(pantalla());
    expect(screen.queryByRole('button', { name: /^Versículo del día/ })).toBeNull();
    expect(screen.getByRole('header', { name: pulso.pregunta })).toBeTruthy();
  });
});

describe('cómo está el corazón', () => {
  it('se responde de un toque, o se va a ver más respuestas', () => {
    renderizar(pantalla());
    pulsar(pulso.estados.enPaz);
    expect(acciones.alAbrirPulso).toHaveBeenLastCalledWith('enPaz');
    pulsar(pulso.masRespuestas);
    expect(acciones.alAbrirPulso).toHaveBeenLastCalledWith();
  });

  it('ya respondido no vuelve a preguntar: lleva a lo de hoy', () => {
    renderizar(pantalla({ pulso: 'enPaz' }));
    expect(screen.queryByText(pulso.pregunta)).toBeNull();
    pulsar(pulso.hoy.enPaz);
    expect(acciones.alAbrirPulso).toHaveBeenCalledWith();
  });
});

describe('la agenda de hoy', () => {
  it('sin nada no ocupa sitio, y sin saberse tampoco se dice que no hay', () => {
    const { rerender } = renderizar(pantalla());
    expect(screen.queryByText(inicio.tuAgenda)).toBeNull();
    rerender(pantalla({ deHoy: null }));
    expect(screen.queryByText(inicio.tuAgenda)).toBeNull();
    expect(screen.queryByText(inicio.sinHabitos.titulo)).toBeNull();
  });

  it('y si queda algo por tratar en ella, cuánto', () => {
    const cafe = renglon({ hora: '09:50', lugar: 'La Esquina', porTratar: 3 });
    renderizar(pantalla({ deHoy: [cafe] }));
    expect(screen.getByText('En 50 minutos · La Esquina · 3 puntos por tratar')).toBeTruthy();
  });

  it('lo que no cabe se dice, y lleva a la agenda', () => {
    const horas = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00'];
    renderizar(pantalla({ deHoy: horas.map((hora) => renglon({ hora, id: hora })) }));
    pulsar('Y 2 cosas más');
    expect(acciones.alVerAgenda).toHaveBeenCalledTimes(1);
  });

  it('lo próximo va delante, con lo que falta y dónde es', () => {
    const cafe = renglon({ hora: '09:50', lugar: 'La Esquina' });
    const tarea = renglon({ de: 'tarea', id: 't1', titulo: 'Llamar a Luis', hecho: false });
    renderizar(pantalla({ deHoy: [cafe, tarea] }));
    expect(screen.getByText('En 50 minutos · La Esquina')).toBeTruthy();
    pulsar('Café con Marta');
    expect(acciones.alAbrirDelDia).toHaveBeenCalledWith(cafe);
    fireEvent.press(screen.getByRole('checkbox', { name: /Llamar a Luis/ }));
    expect(acciones.alMarcar).toHaveBeenCalledWith(tarea);
    pulsar(inicio.verAgenda);
    expect(acciones.alVerAgenda).toHaveBeenCalledTimes(1);
  });
});

describe('los hábitos de hoy', () => {
  it('se marcan ahí mismo, y se dice cuál está hecho', () => {
    const leer = habito('h1', 'Leer');
    renderizar(pantalla({ deHoy: [leer, habito('h2', 'Orar', true)] }));
    expect(screen.getByRole('checkbox', { name: 'Orar' }).props.accessibilityState.checked).toBe(
      true,
    );
    pulsar('Leer', 'checkbox');
    expect(acciones.alMarcar).toHaveBeenCalledWith(leer);
    // Los hábitos no salen además en la agenda de hoy.
    expect(screen.queryByText(inicio.tuAgenda)).toBeNull();
  });

  it('con más de tres se deslizan, y están todos', () => {
    const nombres = ['Leer', 'Orar', 'Caminar', 'Agradecer', 'Servir'];
    renderizar(pantalla({ deHoy: nombres.map((nombre, i) => habito(`h${i}`, nombre)) }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(nombres.length);
    const deLado = screen.UNSAFE_getAllByType(ScrollView).filter((uno) => uno.props.horizontal);
    expect(deLado).toHaveLength(1);
  });

  it('sin ninguno se ofrece empezar, sin reproches', () => {
    renderizar(pantalla());
    pulsar(inicio.sinHabitos.titulo);
    expect(acciones.alAbrir).toHaveBeenCalledWith('habitos');
  });
});

describe('los accesos', () => {
  const { ia, ...losDemas } = inicio.accesos;
  const acompanante = (encendido: boolean) =>
    jest.replaceProperty(configuracion, 'acompanante', encendido);
  afterEach(() => jest.restoreAllMocks());

  it('con el Acompañante encendido, está y lleva a él', () => {
    acompanante(true);
    renderizar(pantalla());
    pulsar(ia);
    expect(acciones.alAbrir).toHaveBeenCalledWith('ia');
  });

  it('apagado no se nombra, y los demás siguen todos', () => {
    acompanante(false);
    renderizar(pantalla());
    expect(screen.queryByText(ia)).toBeNull();
    for (const nombre of [losDemas.personas, losDemas.diario, losDemas.biblioteca]) {
      expect(screen.getByRole('button', { name: nombre })).toBeTruthy();
    }
  });
});

it('en un teléfono nuevo dice dónde está lo suyo, y lleva a donde se arregla', () => {
  const { porTraer } = es.sincronizacion;
  const alAbrirPerfil = jest.fn();
  const { anotarPorTraer } = useEstadoSincronizacion.getState();
  renderizar(pantalla({ alAbrirPerfil }));
  expect(screen.queryByText(porTraer.titulo)).toBeNull();

  act(() => anotarPorTraer('apagada'));
  expect(screen.getByText(porTraer.apagada)).toBeTruthy();
  pulsar(porTraer.irAlPerfil);
  expect(alAbrirPerfil).toHaveBeenCalledTimes(1);

  // Si solo se cortó, no hay nada que tocar: se vuelve a intentar solo.
  act(() => anotarPorTraer('fallo'));
  expect(screen.getByText(porTraer.fallo)).toBeTruthy();
  expect(screen.queryByRole('button', { name: porTraer.irAlPerfil })).toBeNull();

  act(() => anotarPorTraer(null));
  expect(screen.queryByText(porTraer.titulo)).toBeNull();
});

it('lo que se dejó a medias y lo que está por decidir se dice, y lleva a ello', () => {
  const pendiente: Pendiente = {
    tipo: 'journal_entries',
    clave: 'nuevo',
    actualizadoEn: AHORA.toISOString(),
  } as unknown as Pendiente;
  renderizar(pantalla({ aMedias: [pendiente], porDecidir: 1 }));
  pulsar(porDecidir.breve_one.replace('{{count}}', '1'));
  expect(acciones.alAbrirPorDecidir).toHaveBeenCalledTimes(1);
  pulsar(borradores.seguir.journal_entries);
  expect(acciones.alSeguir).toHaveBeenCalledWith(pendiente);
});

it('a quien lleva una iglesia se le dice que alguien espera, y lleva a ella', () => {
  const { rerender } = renderizar(pantalla({ esperanRespuesta: 2 }));
  pulsar(inicio.esperanRespuesta_other.replace('{{count}}', '2'));
  expect(acciones.alAbrir).toHaveBeenCalledWith('iglesia');
  rerender(pantalla());
  expect(screen.queryByText(/espera/)).toBeNull();
});

describe('lo que se ofrece organizar', () => {
  const ofrecimiento = <Text>Lo que toca</Text>;

  it('sale si nada más pide algo', () => {
    renderizar(pantalla({ ofrecimiento }));
    expect(screen.getByText('Lo que toca')).toBeTruthy();
  });

  it.each([
    ['algo por decidir', { porDecidir: 1 }],
    ['quien espera en la iglesia', { esperanRespuesta: 1 }],
    ['los avisos sin permiso', { faltaPermiso: true }],
  ] as const)('espera su turno si hay %s', (_que, cambio) => {
    renderizar(pantalla({ ofrecimiento, ...cambio }));
    expect(screen.queryByText('Lo que toca')).toBeNull();
  });
});

it('lo que más importa hoy se dice, y se marca ahí mismo', () => {
  const recibo = renglon({ de: 'tarea', id: 'r1', titulo: 'Mandar el recibo', hecho: false });
  const pan = renglon({ de: 'tarea', id: 'r2', titulo: 'Comprar pan', hecho: false });
  renderizar(pantalla({ deHoy: [recibo, pan], importantes: [recibo] }));
  expect(screen.getByText(es.agenda.ver.importa.hoy)).toBeTruthy();
  pulsar('Mandar el recibo', 'checkbox');
  expect(acciones.alMarcar).toHaveBeenCalledWith(recibo);
  expect(screen.queryByText('Comprar pan')).toBeNull();
  pulsar('Y 1 cosa más');
  expect(acciones.alVerAgenda).toHaveBeenCalledTimes(1);
});

it('buscar y el retrato están arriba, y lo que falla se dice', () => {
  renderizar(pantalla({ fallo: 'errores.cambio' }));
  pulsar(inicio.buscar);
  pulsar(inicio.abrirPerfil);
  expect(acciones.alBuscar).toHaveBeenCalledTimes(1);
  expect(acciones.alAbrirPerfil).toHaveBeenCalledTimes(1);
  expect(screen.getByText(es.errores.cambio)).toBeTruthy();
});
