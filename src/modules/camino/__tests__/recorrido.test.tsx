// El camino recorrido de principio a fin, con el almacén, el cifrado y la Biblia de verdad.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { ScrollView, useWindowDimensions } from 'react-native';

import type { BorradorApunte } from '@modules/agenda/models/apunte';
import { MI_INICIO_SUPUESTO, type ContenidoMiInicio } from '@modules/agenda/models/organizacion';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import {
  boton,
  conCuenta,
  cuenta,
  elTexto,
  lasLecturas,
  lasMarcas,
  noSeLee,
  pulsar,
  titulo,
  USUARIO,
} from '@modules/biblia/__tests__/pestanaBiblia';
import { fuera } from '@modules/biblia/__tests__/servidorDeBiblias';
import { formularioDe } from '@modules/metas/models/meta';
import { crearRepositorioMetas } from '@modules/metas/repositories/repositorioMetas';
import { guardarMeta } from '@modules/metas/use-cases/gestionMetas';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { crearRepositorioPersonas } from '@modules/personas/repositories/repositorioPersonas';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { idDePlanDeLaCasa } from '@modules/planes/contenido/planesDeLaCasa';
import { claveDeDia } from '@modules/planes/models/plan';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { empezarPlan } from '@modules/planes/use-cases/planGuiado';
import { acompanamientoDe } from '@modules/pulso/models/pulso';
import { crearRepositorioPulso } from '@modules/pulso/repositories/repositorioPulso';
import { lasEntradas } from '@modules/reflexion/__tests__/cuentaDeReflexion';
import { ErrorApp } from '@shared/errores/erroresApp';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import type { Andado } from '../models/andado';
import { crearRepositorioAndado } from '../repositories/repositorioAndado';
import { CaminoContenedor, type PropsCaminoContenedor } from '../screens/CaminoContenedor';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 390, height: 844, scale: 2, fontScale: 1 })),
}));
const enUnTelefono = (width: number, height: number, fontScale: number): void =>
  void jest.mocked(useWindowDimensions).mockReturnValue({ width, height, scale: 2, fontScale });

// Lo que eligió en «Personalizar». Se prueba en su sitio; aquí solo importa lo que sale de ello.
let mockInicio: ContenidoMiInicio;
jest.mock('@modules/inicio/hooks/useMiExperiencia', () => ({
  useMiExperiencia: () => ({ experiencia: 'espiritual', inicio: mockInicio }),
}));

// Un lunes: se lee Juan 3, que la Biblia de mentira tiene, y se ora para agradecer.
const HOY = '2027-01-11';
const LEIDO = 't1 JHN 3';
const { recorrido, final, oracion, pasos } = es.camino;
const { saltar, seguir, volver, yaLoLei } = recorrido;
const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;

const acciones = {
  alCerrar: jest.fn(),
  alLeerDelPlan: jest.fn(),
  alLeer: jest.fn(),
  alAbrirPersona: jest.fn(),
  alAbrirPersonas: jest.fn(),
  alAbrirMeta: jest.fn(),
  alAbrirDelDia: jest.fn(),
  alAbrirEntrada: jest.fn(),
};
beforeEach(() => {
  jest.clearAllMocks();
  enUnTelefono(390, 844, 1);
  mockInicio = { ...MI_INICIO_SUPUESTO, pasos: ['lee', 'ora', 'reflexiona'], ritmo: 'normal' };
  fingirHoy(`${HOY}T12:00:00.000Z`);
});
afterEach(() => usarIdioma('es'));

const montar = (props: Partial<PropsCaminoContenedor> = {}) =>
  renderizar(
    conCuenta(
      <CaminoContenedor
        ahora={new Date(`${HOY}T09:00:00`)}
        repositorioIglesia={sinIglesia}
        {...acciones}
        {...props}
      />,
    ),
  );
const andado = (): Promise<Andado> =>
  crearRepositorioAndado({
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  }).leer(HOY);
const deps = () => ({
  ...cuenta.sincronizacion,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const apuntar = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(
    crearRepositorioAgenda({ ...deps(), claveAgenda: () => claveDeDominio('agenda') }),
    {
      clase: 'cita',
      titulo: '',
      fecha: HOY,
      hora: null,
      fechaFin: null,
      horaFin: null,
      lugar: '',
      personas: [],
      notas: '',
      aviso: null,
      repeticion: null,
      acuerdoDe: '',
      encargadaA: '',
      ...borrador,
    },
  );
const enElPaso = (numero: number, total = 3) =>
  screen.findByLabelText(
    recorrido.paso.replace('{{numero}}', String(numero)).replace('{{total}}', String(total)),
  );

it('se lee, se ora, se escribe y se vuelve al día', async () => {
  await apuntar({ titulo: 'Ensayo del coro', hora: '19:00', lugar: 'Sala dos' });
  montar();
  await enElPaso(1);
  expect(await titulo('Juan 3')).toBeOnTheScreen();
  await elTexto(LEIDO, 12);
  await pulsar(yaLoLei);

  // Un momento cada vez, y el siguiente cuando se quiera.
  await enElPaso(2);
  for (const momento of ['pausa', 'habla'] as const) {
    expect(await titulo(oracion.agradecer[momento].titulo)).toBeOnTheScreen();
    expect(screen.getByText(oracion.agradecer[momento].texto)).toBeOnTheScreen();
    await pulsar(seguir);
  }
  expect(await titulo(oracion.agradecer.sigue.titulo)).toBeOnTheScreen();
  await pulsar(es.oracion.momento.amen);

  await enElPaso(3);
  const campo = await screen.findByLabelText(es.reflexion.pasaje.preguntas.aplica);
  await act(async () => void fireEvent.changeText(campo, 'Hoy pregunto yo.'));
  await pulsar(es.reflexion.seguir.guardando);

  expect(await titulo(final.acabado)).toBeOnTheScreen();
  expect(screen.getByText(final.llevate)).toBeOnTheScreen();
  expect(boton(/^Seguir con/)).toBeNull();
  await pulsar(/Ensayo del coro/);
  expect(acciones.alAbrirDelDia).toHaveBeenCalledWith(
    expect.objectContaining({ titulo: 'Ensayo del coro' }),
  );
  await pulsar(final.inicio);
  expect(acciones.alCerrar).toHaveBeenCalledTimes(1);

  expect(await lasEntradas()).toHaveLength(1);
  // Leído aquí consta igual que leído en la Biblia.
  expect((await lasMarcas().marcadores()).map(({ libro, capitulo }) => [libro, capitulo])).toEqual([
    ['JHN', 3],
  ]);
  await waitFor(async () =>
    expect(await andado()).toMatchObject({
      pasados: ['lee', 'ora', 'reflexiona'],
      saltados: [],
      acabado: true,
    }),
  );
});

it('se puede dejar todo, y se despide sin reproches ni apuntar nada', async () => {
  montar();
  await enElPaso(1);
  await pulsar(saltar);
  await enElPaso(2);
  await pulsar(saltar);
  await enElPaso(3);
  await pulsar(es.reflexion.seguir.enBlanco);
  expect(await titulo(final.suficiente)).toBeOnTheScreen();
  // No ha hecho nada de lo que llevarse algo.
  expect(screen.queryByText(final.llevate)).toBeNull();
  expect(boton(/^Seguir con/)).toBeNull();

  expect(await lasMarcas().marcadores()).toEqual([]);
  expect(await lasEntradas()).toEqual([]);
  await waitFor(async () =>
    expect((await andado()).saltados).toEqual(['lee', 'ora', 'reflexiona']),
  );
});

it('quien lo cierra a medias sigue luego por donde iba', async () => {
  const { unmount } = montar();
  await pulsar(yaLoLei);
  await enElPaso(2);
  await pulsar(es.comun.cerrar);
  expect(acciones.alCerrar).toHaveBeenCalledTimes(1);
  await waitFor(async () => expect((await andado()).pasados).toEqual(['lee']));
  unmount();
  montar();
  expect(await enElPaso(2)).toBeOnTheScreen();
});

it('se empieza por el que se toca, y lo que queda se ofrece una vez', async () => {
  montar({ desde: 2 });
  await enElPaso(3);
  await pulsar(es.reflexion.seguir.enBlanco);
  expect(await titulo(final.suficiente)).toBeOnTheScreen();
  await waitFor(async () => expect((await andado()).saltados).toEqual(['reflexiona']));
  expect((await andado()).acabado).toBe(false);
  await pulsar(final.queda.replace('{{paso}}', pasos.lee));
  expect(await enElPaso(1)).toBeOnTheScreen();
});

it('con un paso que ya no existe se empieza por el que toque', async () => {
  montar({ desde: 7 });
  expect(await enElPaso(1)).toBeOnTheScreen();
});

it('atrás vuelve a lo que se acaba de ver, momento a momento', async () => {
  montar();
  await pulsar(yaLoLei);
  expect(await titulo(oracion.agradecer.pausa.titulo)).toBeOnTheScreen();
  await pulsar(seguir);
  expect(await titulo(oracion.agradecer.habla.titulo)).toBeOnTheScreen();
  await pulsar(volver);
  expect(await titulo(oracion.agradecer.pausa.titulo)).toBeOnTheScreen();
  await pulsar(volver);
  expect(await titulo('Juan 3')).toBeOnTheScreen();
  expect(acciones.alCerrar).not.toHaveBeenCalled();
});

describe('leer', () => {
  it('se puede abrir en la Biblia, y el camino sigue donde estaba', async () => {
    montar();
    await pulsar(recorrido.enLaBiblia);
    expect(acciones.alLeer).toHaveBeenCalledWith(
      expect.objectContaining({ libro: 'JHN', capitulo: 3, versiculoInicio: null }),
    );
    expect(await enElPaso(1)).toBeOnTheScreen();
  });

  it('sin conexión se sigue igual, y no se apunta lo que no se vio aquí', async () => {
    fuera.hayRed = false;
    montar();
    await enElPaso(1);
    expect(noSeLee(LEIDO)).toBe(true);
    await pulsar(yaLoLei);
    expect(await enElPaso(2)).toBeOnTheScreen();
    expect(await lasMarcas().marcadores()).toEqual([]);
    expect(await lasLecturas().listar()).toEqual([]);
  });

  it('volver a leerlo el mismo día no lo apunta dos veces', async () => {
    await lasMarcas().marcar({ traduccionId: 't1', libro: 'JHN', capitulo: 3, versiculo: null });
    montar();
    await elTexto(LEIDO);
    await pulsar(yaLoLei);
    await enElPaso(2);
    expect(await lasMarcas().marcadores()).toHaveLength(1);
  });

  it('si no se puede guardar lo dice, y no pasa al siguiente', async () => {
    montar();
    await elTexto(LEIDO);
    jest.spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal').mockRejectedValue(
      new ErrorApp({
        codigo: 'SIN_SITIO',
        categoria: 'sincronizacion',
        claveMensaje: 'errores.cambio',
        puedeReintentarse: true,
      }),
    );
    await pulsar(yaLoLei);
    expect(await screen.findByText(es.errores.cambio)).toBeOnTheScreen();
    expect(await enElPaso(1)).toBeOnTheScreen();
  });

  it('lo del plan se abre en su plan, o se dice que ya se leyó', async () => {
    const planes = crearRepositorioSeguimiento({
      ...deps(),
      clavePlanes: () => claveDeDominio('planes'),
    });
    const { id } = await planes.crearPropio(
      planPropioDePrueba({ lecturas: ['RUT 1', 'RUT 2'], empieza: HOY }),
    );
    montar();
    expect(await titulo('Rut 1')).toBeOnTheScreen();
    await pulsar(es.planes.propio.lectura.leer.replace('{{capitulo}}', 'Rut 1'));
    expect(acciones.alLeerDelPlan).toHaveBeenCalledWith(
      `${id}:1`,
      expect.objectContaining({ libro: 'RUT', capitulo: 1 }),
    );
    await pulsar(recorrido.yaLaLei);
    expect(await screen.findByText(recorrido.leida)).toBeOnTheScreen();
    expect(boton(saltar)).toBeNull();
    await pulsar(seguir);
    expect(await enElPaso(2)).toBeOnTheScreen();
  });
});

it('un día guiado se abre en su plan, y al volver hecho el camino ya lo sabe', async () => {
  const planes = crearRepositorioSeguimiento({
    ...deps(),
    clavePlanes: () => claveDeDominio('planes'),
  });
  const { id } = await empezarPlan(planes, {
    planId: idDePlanDeLaCasa(19, 'es'),
    idioma: 'es',
    hoy: HOY,
  });
  const { unmount } = montar();
  expect(await titulo('¿Qué significa orar?')).toBeOnTheScreen();
  expect(screen.getByText(recorrido.diaGuiado)).toBeOnTheScreen();
  // Aquí no se da por hecho: hay que verlo, y se ve en su plan.
  expect(boton(recorrido.yaLaLei)).toBeNull();
  await pulsar('Abrir el día 1');
  expect(acciones.alLeerDelPlan).toHaveBeenCalledWith(claveDeDia(id, 1), null);
  unmount();

  await planes.completarDia({ inscripcionId: id, numero: 1, totalDias: 21 });
  montar();
  expect(await screen.findByText(recorrido.diaHecho)).toBeOnTheScreen();
  expect(boton(saltar)).toBeNull();
});

describe('orar', () => {
  beforeEach(() => {
    mockInicio = { ...mockInicio, pasos: ['ora'], ritmo: 'breve' };
  });

  it('acaba con algunas de sus peticiones', async () => {
    const suyas = crearRepositorioOracion({
      ...deps(),
      claveOracion: () => claveDeDominio('oracion'),
    });
    await suyas.guardar({ titulo: 'Por la salud de mi abuela', detalle: '', personas: [] });
    montar();
    expect(await titulo(oracion.agradecer.habla.titulo)).toBeOnTheScreen();
    await pulsar(seguir);
    expect(await titulo(es.camino.peticiones.titulo)).toBeOnTheScreen();
    expect(screen.getByText('Por la salud de mi abuela')).toBeOnTheScreen();
    await pulsar(es.oracion.momento.amen);
    expect(await titulo(final.acabado)).toBeOnTheScreen();
  });

  it('a quien ha dicho cómo está le propone unas palabras', async () => {
    await crearRepositorioPulso({
      ...deps(),
      clavePulso: () => claveDeDominio('pulso'),
    }).guardar({ fecha: HOY, estado: 'ansioso' });
    montar();
    expect(await titulo(oracion.comoEstas.habla.titulo)).toBeOnTheScreen();
    const clave = acompanamientoDe('ansioso').claveOracion;
    const palabras = clave
      .split('.')
      .reduce<unknown>((en, parte) => (en as Record<string, unknown>)[parte], es);
    expect(typeof palabras).toBe('string');
    expect(screen.getByText(palabras as string)).toBeOnTheScreen();
  });
});

describe('atender', () => {
  beforeEach(() => {
    mockInicio = { ...mockInicio, pasos: ['atiende'] };
  });

  it('a quien se ve hoy: pedir por ella, su ficha y la cita', async () => {
    const { id } = await crearRepositorioPersonas({
      ...deps(),
      clave: () => claveDeDominio('agenda'),
    }).guardar({
      contenido: {
        nombre: 'Marta Ruiz',
        nombresDeAntes: [],
        cumple: null,
        avisoDeCumple: false,
        cadaCuanto: null,
        notas: '',
      },
    });
    await apuntar({ titulo: 'Café', hora: '17:00', lugar: 'La plaza', personas: ['Marta Ruiz'] });
    montar();
    expect(await titulo('Hoy te ves con Marta Ruiz')).toBeOnTheScreen();
    expect(screen.getByText('Café · 17:00 · La plaza')).toBeOnTheScreen();
    await pulsar(recorrido.suFicha);
    expect(acciones.alAbrirPersona).toHaveBeenCalledWith(id);
    await pulsar(recorrido.abrir);
    expect(acciones.alAbrirDelDia).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: 'Café' }),
    );
    await pulsar(seguir);
    expect(await titulo(final.acabado)).toBeOnTheScreen();
  });

  it('una tarea que corre se marca aquí, y deja de ofrecerse marcarla', async () => {
    await apuntar({ clase: 'tarea', titulo: 'Llamar al pastor', prioridad: 'urgente' });
    montar();
    expect(await titulo('Llamar al pastor')).toBeOnTheScreen();
    expect(screen.getByText(es.camino.atiende.tarea)).toBeOnTheScreen();
    await pulsar(recorrido.yaEsta);
    await waitFor(() => expect(boton(recorrido.yaEsta)).toBeNull());
    expect(boton(saltar)).toBeNull();
    await pulsar(seguir);
    expect(await titulo(final.acabado)).toBeOnTheScreen();
  });
});

describe('cuidar lo que eligió', () => {
  const metas = () =>
    crearRepositorioMetas({
      ...cuenta.sincronizacion,
      clave: () => claveDeDominio('habito'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  const poner = (cambio: Parameters<typeof formularioDe>[0]) =>
    guardarMeta(metas(), formularioDe(cambio), HOY);
  beforeEach(() => {
    mockInicio = { ...mockInicio, pasos: ['atiende'] };
  });

  it('su meta, con para qué la quiso, y se da por hecha ahí mismo', async () => {
    const { id } = await poner({ clase: 'propia', titulo: 'Caminar', porque: 'Tener paz' });
    montar();
    expect(await titulo('Caminar')).toBeOnTheScreen();
    expect(
      screen.getByText(es.camino.cuida.porque.replace('{{porque}}', 'Tener paz')),
    ).toBeOnTheScreen();
    await pulsar(recorrido.miMeta);
    expect(acciones.alAbrirMeta).toHaveBeenCalledWith(id);

    await pulsar(recorrido.yaEsta);
    await waitFor(() => expect(boton(recorrido.yaEsta)).toBeNull());
    const { todos } = await metas().leer();
    expect(todos[0]?.marcas).toHaveLength(1);
    await pulsar(seguir);
    expect(await titulo(final.acabado)).toBeOnTheScreen();
  });

  it('acercarse a alguien, sin decir a quién si no se sabe, lleva a sus personas', async () => {
    await poner({ clase: 'personas', titulo: '' });
    montar();
    expect(await titulo(es.camino.cuida.alguien.titulo)).toBeOnTheScreen();
    await pulsar(recorrido.misPersonas);
    expect(acciones.alAbrirPersonas).toHaveBeenCalledTimes(1);
  });
});

it.each([
  ['con la letra grande en un teléfono pequeño', 320, 568, 1.6],
  ['tumbado', 844, 390, 1],
])('%s, los botones se mueven con lo escrito y no lo tapan', async (_cual, ...medidas) => {
  enUnTelefono(...medidas);
  const { UNSAFE_getByType } = montar({ desde: 1 });
  await enElPaso(2);
  const dentro = within(UNSAFE_getByType(ScrollView));
  expect(dentro.getByRole('button', { name: seguir })).toBeOnTheScreen();
  expect(dentro.getByRole('button', { name: saltar })).toBeOnTheScreen();
});

it('todo lo que se toca tiene nombre, papel y sitio para el dedo', async () => {
  const { UNSAFE_root } = montar({ desde: 1 });
  await enElPaso(2);
  const todos = interactivosDe(UNSAFE_root);
  expect(todos.length).toBeGreaterThan(2);
  expect([sinNombre(todos), sinRol(todos), demasiadoPequenos(todos)]).toEqual([[], [], []]);
});

it('sin nada que recorrer se despide, y no se queda en blanco', async () => {
  mockInicio = { ...mockInicio, pasos: ['atiende'] };
  montar();
  expect(await titulo(final.suficiente)).toBeOnTheScreen();
  await pulsar(final.inicio);
  expect(acciones.alCerrar).toHaveBeenCalledTimes(1);
  expect((await andado()).acabado).toBe(false);
});

it('en inglés', async () => {
  await usarIdioma('en');
  montar({ desde: 1 });
  expect(await titulo(en.camino.oracion.agradecer.pausa.titulo)).toBeOnTheScreen();
  expect(await screen.findByLabelText('Step 2 of 3')).toBeOnTheScreen();
  expect(boton(en.camino.recorrido.saltar)).toBeOnTheScreen();
});
