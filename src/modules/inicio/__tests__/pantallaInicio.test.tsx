// Lo que se ve en Inicio según lo que haya, y a dónde lleva cada cosa.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { ReactElement } from 'react';

import type { Renglon } from '@modules/agenda/models/renglon';
import type { Pendiente } from '@modules/borradores/models/borrador';
import type { CaminoDeHoy, Paso } from '@modules/camino/models/camino';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import es from '@shared/i18n/locales/es.json';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { persona } from '@modules/personas/__tests__/deEjemplo';
import { predicacion } from '@modules/predicaciones/__tests__/predicacionDePrueba';

import { PantallaInicio, type PropsPantallaInicio } from '../screens/PantallaInicio';

const { biblia, borradores, camino, inicio, metas, miInicio, porDecidir, pulso } = es;
const acciones = {
  alAbrirPerfil: jest.fn(),
  alAbrirPorDecidir: jest.fn(),
  alElegirExperiencia: jest.fn(),
  alComenzar: jest.fn(),
  alPersonalizar: jest.fn(),
  alSeguir: jest.fn(),
  alPermitirAvisos: jest.fn(),
  alAbrirPulso: jest.fn(),
  alBuscar: jest.fn(),
  alMarcar: jest.fn(),
  alAbrirDelDia: jest.fn(),
  alAbrirPersona: jest.fn(),
  alVerAgenda: jest.fn(),
  alLeer: jest.fn(),
  alReflexionar: jest.fn(),
  alGuardarVersiculo: jest.fn(),
  alCompartirVersiculo: jest.fn(),
  alAbrir: jest.fn(),
  alExplorar: jest.fn(),
  alApuntar: jest.fn(),
  alCambiarAccesos: jest.fn(),
  alVerSemana: jest.fn(),
  alReflexionarSobreLaSemana: jest.fn(),
  alAbrirCifra: jest.fn(),
  alAbrirMeta: jest.fn(),
  alMarcarMeta: jest.fn(),
  alCuidar: jest.fn(),
  alPonerMeta: jest.fn(),
};
beforeEach(() => jest.clearAllMocks());

// Un miércoles, a las nueve de la mañana en Bogotá.
const AHORA = new Date('2026-07-15T14:00:00.000Z');
const PASAJE = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: 16 };
const LEE: Paso = {
  que: 'lee',
  clave: 'lee',
  hecho: false,
  saltado: false,
  minutos: 3,
  origen: 'pasaje',
  pasaje: PASAJE,
};
const ORA: Paso = {
  que: 'ora',
  clave: 'ora',
  hecho: false,
  saltado: false,
  minutos: 4,
  tema: 'agradecer',
  momentos: ['mira', 'habla', 'quedate'],
  estado: null,
};
const REFLEXIONA: Paso = {
  que: 'reflexiona',
  clave: 'reflexiona',
  hecho: false,
  saltado: false,
  minutos: 3,
  pasaje: PASAJE,
  esElQueSeLee: true,
  soloUna: false,
};
const ver = (de: Renglon, quien: { readonly id: string; readonly nombre: string }): Paso => ({
  que: 'acompana',
  clave: 'acompana',
  hecho: false,
  saltado: false,
  persona: quien,
  seNombra: true,
  hora: de.hora,
  renglon: de,
});
const caminoCon = (...pasos: readonly Paso[]): CaminoDeHoy => ({
  pasos,
  corre: false,
  minutos: 10,
  quedan: 10,
  empezado: false,
  acabado: false,
});
const SIN_METAS = { enInicio: [], enMarcha: [], cabeOtra: true, vacia: true };
const pantalla = (cambio: Partial<PropsPantallaInicio> = {}): ReactElement => (
  <PantallaInicio
    fecha="miércoles, 15 de julio"
    deHoy={[]}
    hoy="2026-07-15"
    experiencia="discipulado"
    camino={caminoCon(LEE, ORA, REFLEXIONA)}
    semana={null}
    metas={null}
    accesos={['diario', 'planes']}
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

/** Dónde sale cada texto, de arriba abajo. */
const dondeSalen = (...textos: readonly string[]): readonly number[] => {
  const todo = JSON.stringify(screen.toJSON());
  return textos.map((texto) => todo.indexOf(`"${texto}"`));
};
const vanEnEseOrden = (...textos: readonly string[]): void => {
  const donde = dondeSalen(...textos);
  expect(donde.every((sitio) => sitio >= 0)).toBe(true);
  expect([...donde].sort((a, b) => a - b)).toEqual(donde);
};

describe('el orden', () => {
  it('primero Dios y su camino; a mano, lo suyo; y después el corazón, el día y la semana', () => {
    renderizar(
      pantalla({ versiculo: VERSICULO, deHoy: [renglon({ hora: '09:50' })], metas: SIN_METAS }),
    );
    vanEnEseOrden(
      VERSICULO.texto,
      camino.titulo,
      inicio.accesos.titulo,
      pulso.pregunta,
      inicio.tuDia,
      es.semana.titulo,
    );
  });

  it('a quien lidera le va antes lo que le espera hoy', () => {
    renderizar(pantalla({ deHoy: [renglon({ hora: '09:50' })], experiencia: 'liderazgo' }));
    vanEnEseOrden(camino.titulo, inicio.tuDia, pulso.pregunta, es.semana.titulo);
  });

  it('el versículo invita a reflexionar sobre él', () => {
    renderizar(pantalla({ versiculo: VERSICULO }));
    pulsar(biblia.delDia.reflexionar);
    expect(acciones.alReflexionar).toHaveBeenCalledTimes(1);
  });
});

describe('el camino de hoy', () => {
  it('se comienza, y se puede poner a la manera de cada quien', () => {
    renderizar(pantalla());
    pulsar(camino.comenzar);
    expect(acciones.alComenzar).toHaveBeenCalledWith();
    pulsar(camino.personalizarNombre);
    expect(acciones.alPersonalizar).toHaveBeenCalledTimes(1);
  });

  it('una sola pregunta cada vez: primero para qué, y después qué cuidar', () => {
    const { rerender } = renderizar(pantalla({ porElegir: true, metas: SIN_METAS }));
    expect(screen.getByText(miInicio.pregunta.titulo)).toBeTruthy();
    expect(screen.queryByText(metas.invita.titulo)).toBeNull();
    pulsar(new RegExp(`^${miInicio.experiencias.liderazgo.nombre}`));
    expect(acciones.alElegirExperiencia).toHaveBeenLastCalledWith('liderazgo');

    rerender(pantalla({ porElegir: false, metas: SIN_METAS }));
    expect(screen.queryByText(miInicio.pregunta.titulo)).toBeNull();
    pulsar('Meta: Leer la Biblia');
    expect(acciones.alCuidar).toHaveBeenLastCalledWith('leer');
    expect(acciones.alPonerMeta).not.toHaveBeenCalled();
    pulsar(metas.invita.otra);
    expect(acciones.alPonerMeta).toHaveBeenCalledTimes(1);
  });

  it('dejarlo como está también es contestar: se guarda la que se le propone', () => {
    renderizar(pantalla({ porElegir: true }));
    pulsar(miInicio.pregunta.dejarlo);
    expect(acciones.alElegirExperiencia).toHaveBeenCalledWith('discipulado');
  });

  it('mientras no se sepa si ya contestó, no se le pregunta nada', () => {
    renderizar(pantalla({ porElegir: null, metas: SIN_METAS }));
    expect(screen.queryByText(miInicio.pregunta.titulo)).toBeNull();
    expect(screen.queryByText(metas.invita.titulo)).toBeNull();
  });
});

describe('el día en orden', () => {
  it('sin nada no ocupa sitio, y sin saberse tampoco se dice que no hay', () => {
    const { rerender } = renderizar(pantalla());
    expect(screen.queryByText(inicio.tuDia)).toBeNull();
    rerender(pantalla({ deHoy: null }));
    expect(screen.queryByText(inicio.tuDia)).toBeNull();
  });

  it('lo próximo va delante, con lo que falta, dónde es y cuánto queda por tratar', () => {
    const cafe = renglon({ hora: '09:50', lugar: 'La Esquina', porTratar: 3 });
    const tarea = renglon({ de: 'tarea', id: 't1', titulo: 'Llamar a Luis', hecho: false });
    renderizar(pantalla({ deHoy: [cafe, tarea] }));
    expect(screen.getByText('En 50 minutos · La Esquina · 3 puntos por tratar')).toBeTruthy();
    pulsar('Café con Marta');
    expect(acciones.alAbrirDelDia).toHaveBeenCalledWith(cafe);
    pulsar(/Llamar a Luis/, 'checkbox');
    expect(acciones.alMarcar).toHaveBeenCalledWith(tarea);
    pulsar(inicio.verAgenda);
    expect(acciones.alVerAgenda).toHaveBeenCalledTimes(1);
  });

  it('lo que ya está en el camino no se dice otra vez', () => {
    const cafe = renglon({ hora: '09:50' });
    const recibo = renglon({ de: 'tarea', id: 'r1', titulo: 'Mandar el recibo', hecho: false });
    const lectura = renglon({ de: 'lectura', id: 'i1:4', titulo: 'Rut 4', hecho: false });
    const conCafe = ver(cafe, { id: 'p1', nombre: 'Marta' });
    const conRut: Paso = {
      que: 'lee',
      clave: 'lee',
      hecho: false,
      saltado: false,
      minutos: 4,
      origen: 'plan',
      lecturaId: 'i1:4',
      titulo: 'Rut 4',
      plan: 'Rut despacio',
      pasaje: null,
      aMedias: false,
      guiada: false,
      renglon: lectura,
    };
    const { rerender } = renderizar(
      pantalla({ deHoy: [cafe, recibo, lectura], camino: caminoCon(conRut, ORA, conCafe) }),
    );
    expect(screen.getByRole('checkbox', { name: /Mandar el recibo/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Café con Marta' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /Rut 4/ })).toBeNull();

    rerender(
      pantalla({
        deHoy: [recibo],
        camino: caminoCon(LEE, {
          que: 'atiende',
          clave: 'atiende',
          hecho: false,
          saltado: false,
          renglon: recibo,
        }),
      }),
    );
    expect(screen.queryByText(inicio.tuDia)).toBeNull();
  });

  it('a quien viene a cuidar su relación con Dios se le dice lo próximo, y poco más', () => {
    const deHoy = ['10:00', '11:00', '12:00', '13:00'].map((hora) =>
      renglon({ hora, id: hora, titulo: `A las ${hora}` }),
    );
    const { rerender } = renderizar(pantalla({ deHoy, experiencia: 'espiritual' }));
    expect(screen.getByText('A las 11:00')).toBeTruthy();
    expect(screen.queryByText('A las 12:00')).toBeNull();
    pulsar('Y 2 cosas más');
    expect(acciones.alVerAgenda).toHaveBeenCalledTimes(1);

    rerender(pantalla({ deHoy, experiencia: 'liderazgo' }));
    expect(screen.getByText('A las 13:00')).toBeTruthy();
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
});

describe('las personas', () => {
  const quien = (nombre: string, dice: EnInicio['dice']): EnInicio => ({
    persona: persona(nombre),
    dice,
  });
  const fila = (nombre: string) => inicio.personas.abrir.replace('{{nombre}}', nombre);
  const TRES = [
    quien('Ana', { que: 'seVen', dia: 'hoy', hora: '17:00' }),
    quien('Luz', { que: 'cumple', dia: 'manana' }),
    quien('Teo', { que: 'escribirle' }),
  ];

  it('con quien se ve hoy ya está su cita; las demás, a su ficha', () => {
    renderizar(pantalla({ personas: TRES }));
    expect(screen.queryByRole('button', { name: fila('Ana') })).toBeNull();
    expect(screen.getByRole('button', { name: fila('Teo') })).toBeTruthy();
    pulsar(fila('Luz'));
    expect(acciones.alAbrirPersona).toHaveBeenCalledWith(TRES[1]!.persona.id);
  });

  it('quien ya está en el camino no sale dos veces', () => {
    const paso = ver(renglon({ id: 'c9', hora: '17:00' }), TRES[1]!.persona);
    renderizar(pantalla({ personas: TRES, camino: caminoCon(LEE, ORA, paso) }));
    expect(screen.queryByRole('button', { name: fila('Luz') })).toBeNull();
    expect(screen.getByRole('button', { name: fila('Teo') })).toBeTruthy();
  });
});

describe('lo que se predica', () => {
  // Hoy es miércoles 15.
  const domingo = predicacion({ id: 'domingo', fecha: '2026-07-19', idea: '' });
  const despues = predicacion({ id: 'otra', titulo: 'La viña', fecha: '2026-07-22' });

  it('a quien lidera se le dice lo de esta semana, cuándo es y por dónde va', () => {
    renderizar(pantalla({ experiencia: 'liderazgo', predicaciones: [despues, domingo] }));
    const fila = screen.getByRole('button', { name: /El buen pastor/ });
    expect(screen.getByText('Domingo · Vas por: El estudio')).toBeTruthy();
    expect(screen.queryByText('La viña')).toBeNull();
    fireEvent.press(fila);
    expect(acciones.alAbrirDelDia).toHaveBeenCalledWith(
      expect.objectContaining({ de: 'predicacion', id: 'domingo' }),
    );
  });

  it('a los demás no, que la tienen en su sitio', () => {
    renderizar(pantalla({ experiencia: 'espiritual', predicaciones: [domingo] }));
    expect(screen.queryByText('El buen pastor')).toBeNull();
  });
});

describe('los accesos', () => {
  it('pocos, los suyos, y detrás está todo lo demás', () => {
    renderizar(pantalla());
    pulsar(inicio.accesos.diario);
    expect(acciones.alAbrir).toHaveBeenCalledWith('diario');
    expect(screen.queryByText(inicio.accesos.memorial)).toBeNull();
    pulsar(inicio.accesos.verTodosNombre);
    expect(acciones.alExplorar).toHaveBeenCalledTimes(1);
  });

  it('lo que se apunta de un toque se abre derecho, y se cambia desde ahí', () => {
    renderizar(pantalla({ rapidos: ['gasto', 'ingreso'] }));
    pulsar(es.crear.gasto.titulo);
    pulsar(es.crear.ingreso.titulo);
    expect(acciones.alApuntar.mock.calls).toEqual([['gasto'], ['ingreso']]);
    pulsar(inicio.accesos.cambiarNombre);
    expect(acciones.alCambiarAccesos).toHaveBeenCalledTimes(1);
  });

  it('a quien no lleva cuentas no se le habla de dinero', () => {
    renderizar(pantalla());
    expect(screen.queryByText(es.crear.gasto.corto)).toBeNull();
    expect(screen.queryByText(es.crear.ingreso.corto)).toBeNull();
    // Y puede poner lo que quiera.
    expect(screen.getByText(inicio.accesos.cambiar)).toBeTruthy();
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
    ['para qué usa Inicio por elegir', { porElegir: true }],
  ] as const)('espera su turno si hay %s', (_que, cambio) => {
    renderizar(pantalla({ ofrecimiento, ...cambio }));
    expect(screen.queryByText('Lo que toca')).toBeNull();
  });
});

it('buscar y el retrato están arriba, y lo que falla se dice', () => {
  renderizar(pantalla({ fallo: 'errores.cambio' }));
  pulsar(inicio.buscar);
  pulsar(inicio.abrirPerfil);
  expect(acciones.alBuscar).toHaveBeenCalledTimes(1);
  expect(acciones.alAbrirPerfil).toHaveBeenCalledTimes(1);
  expect(screen.getByText(es.errores.cambio)).toBeTruthy();
});
