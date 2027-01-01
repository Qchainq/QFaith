// Un plan de lectura con la aplicación entera: del «+» a la Biblia, y todo lo que lo enseña.
import { DatabaseSync } from 'node:sqlite';

import { act, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AccessibilityInfo } from 'react-native';

import { planDeLaCasa } from '@modules/planes/contenido/planesDeLaCasa';
import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import type { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrir, crear, desbloquear, enInicio, escribir, estaEn, irA, pulsar } from './laAppEntera';

const { busqueda, camino, comun, inicio, metas, planes } = es;
const { propio, enLaBiblia } = planes;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

// Se crea al importar la aplicación, antes que nada de lo que hay aquí.
jest.mock('@shared/services/notificaciones/notificacionesExpo', () => {
  const telefono = jest
    .requireActual<typeof import('@shared/services/notificaciones/__tests__/puertoDePrueba')>(
      '@shared/services/notificaciones/__tests__/puertoDePrueba',
    )
    .puertoDePrueba();
  return { crearNotificacionesExpo: () => telefono.puerto, telefono };
});
const { telefono } = jest.requireMock<{
  readonly telefono: ReturnType<typeof puertoDePrueba>;
}>('@shared/services/notificaciones/notificacionesExpo');

const mockTablas: Record<string, readonly { readonly chapter_number?: number }[]> = {
  bible_translations: [
    {
      id: 't1',
      code: 'prueba',
      name: 'Traducción de prueba',
      language_code: 'es',
      offline_available: false,
    } as object,
  ],
  bible_books: [
    {
      book_code: 'MAT',
      book_name: 'Mateo',
      testament: 'nuevo',
      book_order: 40,
      chapter_count: 28,
    } as object,
    {
      book_code: 'PSA',
      book_name: 'Salmos',
      testament: 'antiguo',
      book_order: 19,
      chapter_count: 150,
    } as object,
  ],
  bible_verses: [1, 2, 3, 4, 5, 6, 116].map((chapter_number) => ({
    book_code: chapter_number === 116 ? 'PSA' : 'MAT',
    chapter_number,
    verse_number: 1,
    verse_text: `Texto de ejemplo del ${chapter_number}.`,
  })),
};
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async ({ ruta }: { ruta: string }) => {
      const filas = mockTablas[/^\/(\w+)/.exec(ruta)?.[1] ?? ''];
      if (filas === undefined) throw new Error('sin red');
      const capitulo = /chapter_number=eq\.(\d+)/.exec(ruta)?.[1];
      return {
        estado: 200,
        filas:
          capitulo === undefined
            ? filas
            : filas.filter((una) => una.chapter_number === Number(capitulo)),
        codigo: null,
      };
    },
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () =>
  jest.requireActual('@shared/testing/expoSqlite').expoSqliteSobre(() => mockBase),
);

let atras: ReturnType<typeof simularBotonAtras>;
beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  // Con la hora quieta, el anillo de una meta no acabaría nunca de llenarse.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  atras = simularBotonAtras();
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
  await enInicio();
});
afterEach(() => {
  // Con un solo teléfono no hay entre qué elegir: nada de esto puede acabar en una pregunta.
  expect(mockBase.prepare('select tipo_entidad from conflictos').all()).toEqual([]);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const elGuardado = (): string =>
  (
    mockBase
      .prepare("select id from registros where tipo_entidad = 'user_reading_plans'")
      .get() as {
      id: string;
    }
  ).id;

/** Los cuatro Evangelios en treinta días: Mateo 1–5 es lo primero. Se acaba en Inicio. */
async function crearUnPlan(): Promise<void> {
  await crear('plan');
  await pulsar(new RegExp(`^${planes.queLeer.evangelios}`));
  await pulsar(/^30 días/, 'radio');
  await pulsar(propio.crear.continuar);
  await pulsar(propio.crear.empezar);
  await screen.findByRole('header', { name: elPlan });
}
const elPlan = 'Los cuatro Evangelios en 30 días';
const LECTURA = /^Mateo 1–5/;
/** El paso de leer, en la tarjeta del camino. */
const enElCamino = (queDice: string): RegExp =>
  new RegExp(`^${camino.pasos.lee}\\. ${queDice} · \\d+ min`);
const LEE = enElCamino('Mateo 1–5');
const yaLeida = async (): Promise<void> =>
  waitFor(() =>
    expect(
      (
        screen.getByRole('button', { name: new RegExp(`^${camino.pasos.lee}\\. `) }).props as {
          accessibilityValue?: { text?: string };
        }
      ).accessibilityValue?.text,
    ).toBe(camino.hecho),
  );
const leer = (capitulo: string) => pulsar(propio.lectura.leer.replace('{{capitulo}}', capitulo));

const hasta = (cual: number) => `Lectura de hoy · ${cual} de 5`;
/** Lo que hay debajo del texto, con la lectura por ese capítulo. */
const vaPor = async (cual: number): Promise<void> => {
  expect(await screen.findByText(`Texto de ejemplo del ${cual}.`)).toBeTruthy();
  expect(await screen.findByText(hasta(cual))).toBeTruthy();
};
const seguirCon = (capitulo: string) =>
  pulsar(enLaBiblia.leidoYSeguir.replace('{{capitulo}}', capitulo));
const enElPlan = () => screen.findByRole('header', { name: elPlan });
const enLaLectura = () => screen.findByText(/^Lectura 1 de 30/);

/** Los cinco capítulos, sin salir de la Biblia. */
async function leerDeUnTiron(): Promise<void> {
  for (const cual of [1, 2, 3, 4]) {
    await vaPor(cual);
    await seguirCon(`Mateo ${cual + 1}`);
  }
  await vaPor(5);
  await pulsar(enLaBiblia.terminarHoy);
}

describe('de principio a fin', () => {
  it('se crea con el «+», se lee desde el camino de un tirón, y se sigue el camino', async () => {
    await crearUnPlan();
    await atras.pulsar();
    await atras.pulsar();
    await enInicio();

    await pulsar(LEE);
    await leer('Mateo 1');
    await leerDeUnTiron();

    // El camino estaba debajo, y lo leído ya cuenta: lo siguiente es orar.
    expect(await screen.findByText(camino.recorrido.leida)).toBeTruthy();
    await pulsar(camino.recorrido.seguir);
    expect(
      await screen.findByLabelText(
        camino.recorrido.paso.replace('{{numero}}', '2').replace('{{total}}', '3'),
      ),
    ).toBeTruthy();
    await pulsar(comun.cerrar);
    await enInicio();
    await yaLeida();
    expect(await screen.findByRole('button', { name: camino.seguir })).toBeTruthy();
  });

  it('desde el plan, «Leer» abre la Biblia de un toque, y al dejarla dice por dónde se va', async () => {
    await crearUnPlan();
    await pulsar(propio.tarjeta.leer);
    await vaPor(1);
    await seguirCon('Mateo 2');
    await vaPor(2);
    await pulsar(comun.volver);
    await enElPlan();
    expect(await screen.findByText(/^Vas por Mateo 2 · Unos \d+ minutos$/)).toBeTruthy();
    await atras.pulsar();
    await atras.pulsar();
    await enInicio();
    expect(
      await screen.findByRole('button', { name: enElCamino('Sigue en Mateo 2') }),
    ).toBeTruthy();
  });

  it('desde la propia lectura también se acaba en el plan, que dice lo que viene', async () => {
    await crearUnPlan();
    await pulsar(LECTURA);
    await enLaLectura();
    await pulsar('Mateo 1');
    await leerDeUnTiron();
    await enElPlan();
    expect(await screen.findByText(/^La siguiente es Mateo 6–8, mañana/)).toBeTruthy();
  });

  it('lo que se estaba escribiendo sigue ahí al volver de leer, y se puede guardar', async () => {
    const NOTA = 'Buscar primero, y lo demás después.';
    await crearUnPlan();
    await pulsar(LECTURA);
    await enLaLectura();
    await escribir(planes.preguntasDeSiempre.recordar, NOTA);
    await pulsar('Mateo 1');
    await leerDeUnTiron();

    // Leerla hizo avanzar el plan, pero lo escrito es de esta: no se pasa a la de mañana.
    await enLaLectura();
    expect(await screen.findByDisplayValue(NOTA)).toBeTruthy();
    await pulsar(planes.guardarReflexion);
    await atras.pulsar();
    await enElPlan();
    expect(await screen.findByText(/^La siguiente es Mateo 6–8, mañana/)).toBeTruthy();
    await pulsar(/^Mateo 1–5, leída/);
    expect(await screen.findByDisplayValue(NOTA)).toBeTruthy();
  });

  it('a medias, se sigue por donde se iba', async () => {
    await crearUnPlan();
    await atras.pulsar();
    await atras.pulsar();
    await enInicio();
    await pulsar(LEE);
    await leer('Mateo 1');
    await vaPor(1);
    await seguirCon('Mateo 2');
    await vaPor(2);
    // Se deja la Biblia y se vuelve a empezar desde Inicio.
    await pulsar(comun.volver);
    await screen.findByText(camino.detalle.sigueEn.replace('{{capitulo}}', 'Mateo 2'));
    await pulsar(comun.cerrar);
    await enInicio();
    await pulsar(enElCamino('Sigue en Mateo 2'));
    await leer('Mateo 2');
    await vaPor(2);
  });
});

describe('lo que lleva a él', () => {
  beforeEach(async () => {
    await crearUnPlan();
    await atras.pulsar();
    await atras.pulsar();
    await enInicio();
  });

  it('la agenda: se marca ahí, y tocarlo abre esa lectura', async () => {
    await irA('agenda');
    await pulsar(LECTURA);
    await enLaLectura();
    await atras.pulsar();
    // Se vuelve a la agenda, que es de donde se venía.
    await estaEn('agenda');

    await pulsar(LECTURA, 'checkbox');
    await irA('inicio');
    await yaLeida();
  });

  it('buscarlo por su nombre', async () => {
    await pulsar(inicio.buscar);
    await escribir(busqueda.campo, 'evangelios');
    await pulsar(new RegExp(`^${elPlan}`));
    await enElPlan();
    await atras.pulsar();
    expect(await screen.findByLabelText(busqueda.campo)).toBeTruthy();
  });

  it('su aviso, esté donde esté la persona', async () => {
    await irA('oracion');
    await act(async () =>
      telefono.tocar({ ruta: 'Planes', categoria: 'lectura', entidadId: elGuardado() }),
    );
    await enElPlan();
    expect(screen.getAllByText(LECTURA).length).toBeGreaterThan(0);
  });

  it('su aviso, con la aplicación cerrada con llave: primero se abre, y después el plan', async () => {
    const suyo = elGuardado();
    screen.unmount();
    await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
    bloquear();
    useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
    renderizar(<Arranque />);
    await screen.findByRole('button', { name: /^Abrir/ });
    await act(async () =>
      telefono.tocar({ ruta: 'Planes', categoria: 'lectura', entidadId: suyo }),
    );
    // Con la llave puesta no se enseña nada, ni de qué plan es.
    expect(screen.queryByText(elPlan)).toBeNull();
    expect(screen.queryByText(/Mateo/)).toBeNull();
    await desbloquear();
    await enElPlan();
  });

  it('una meta de terminarlo, que cuenta lo que se lee', async () => {
    await crear('meta');
    await pulsar(new RegExp(`^${metas.clases.plan}`));
    await pulsar(new RegExp(`^${elPlan}`), 'radio');
    await pulsar(metas.escribir.guardar);
    await estaEn('inicio');
    await pulsar(new RegExp(`^Terminar «${elPlan}»`));
    await pulsar(metas.una.hacerlo.plan);
    await enElPlan();
    await pulsar(propio.plan.marcar);
    await screen.findByText(/^La siguiente es Mateo 6–8, mañana/);
    // Se vuelve a la meta, que ya lo sabe.
    await atras.pulsar();
    expect(await screen.findByText('1 de 30 lecturas')).toBeTruthy();
  });
});

// «Una vida de oración»: el primer día lee dos pasajes, y lleva qué pensar, qué orar y qué hacer.
describe('un plan guiado', () => {
  const ORACION = planDeLaCasa(19, 'es')!;
  const { titulo } = ORACION.plan;
  const uno = ORACION.dias[0]!;
  const { guiado } = planes;
  const RESPUESTA = 'Hablarle como a quien me conoce de siempre.';
  const con = (texto: string, valores: Record<string, string | number>): string =>
    Object.entries(valores).reduce((va, [k, v]) => va.replace(`{{${k}}}`, String(v)), texto);
  const enElDia = (dia = uno) => screen.findByText(dia.guia!.oracion);
  const elDelCamino = (dia = uno): RegExp =>
    new RegExp(`^${camino.pasos.lee}\\. ${dia.titulo.replace(/[¿?]/g, '\\$&')} · 10 min`);

  beforeEach(async () => {
    await abrir('planes');
    await pulsar(new RegExp(`^${planes.colecciones.transformacion.titulo}`));
    await pulsar(new RegExp(`^${titulo}`));
    await screen.findByText(ORACION.plan.descripcion);
    await pulsar(planes.empezar);
    await enElDia();
    await atras.pulsar();
    await screen.findByRole('header', { name: titulo });
    await atras.pulsar();
    await atras.pulsar();
    await enInicio();
  });

  it('desde el camino: se lee en la Biblia, se vuelve a su día, se termina y se sigue', async () => {
    await pulsar(elDelCamino());
    await screen.findByText(camino.recorrido.diaGuiado);
    await pulsar(con(guiado.hoy.abrir, { dia: 1 }));
    await enElDia();
    await escribir(uno.preguntas[0]!, RESPUESTA);

    await pulsar(/^Mateo 6:5-8/);
    await screen.findByText('Texto de ejemplo del 6.');
    await pulsar(con(enLaBiblia.leidoYSeguir, { capitulo: 'Salmo 116' }));
    await screen.findByText('Texto de ejemplo del 116.');
    await pulsar(enLaBiblia.leidoYVolver);

    // El mismo día, con lo que se estaba escribiendo. Leer no lo da por hecho.
    await enElDia();
    expect(await screen.findByDisplayValue(RESPUESTA)).toBeTruthy();
    await pulsar(guiado.terminar);
    await screen.findByText(guiado.hoy.leido);

    // Al cerrarlo, el camino, que ya lo sabe: también se ha orado.
    await atras.pulsar();
    expect(await screen.findByText(camino.recorrido.diaHecho)).toBeTruthy();
    await pulsar(comun.cerrar);
    await enInicio();
    await yaLeida();
    expect(
      (
        screen.getByRole('button', { name: new RegExp(`^${camino.pasos.ora}\\. `) }).props as {
          accessibilityValue?: { text?: string };
        }
      ).accessibilityValue?.text,
    ).toBe(camino.hecho);
  });

  it('en la agenda sale con el nombre de su día, y tocarlo lo abre', async () => {
    await irA('agenda');
    await pulsar(new RegExp(`^${uno.titulo.replace(/[¿?]/g, '\\$&')}`));
    await enElDia();
    await atras.pulsar();
    await estaEn('agenda');
  });

  it('lo que propone hacer se lleva a la agenda, como una tarea', async () => {
    await pulsar(elDelCamino());
    await pulsar(con(guiado.hoy.abrir, { dia: 1 }));
    await enElDia();
    await pulsar(guiado.practica.agenda);
    expect(await screen.findByDisplayValue(uno.guia!.accion)).toBeTruthy();
    // Al cerrarla se vuelve al día.
    await atras.pulsar();
    await enElDia();
  });

  it('hecha en la agenda, el plan ya lo sabe; y lo que se dice en el plan, la agenda', async () => {
    const enElPlan = (cual: 'hecha' | 'propuesta') =>
      waitFor(() =>
        expect(
          screen.getAllByRole('button', { name: guiado.practica[cual] }).at(-1)!.props
            .accessibilityState,
        ).toMatchObject({ selected: true }),
      );
    const enLaAgenda = (hecha: boolean) =>
      waitFor(() =>
        expect(
          screen.getAllByRole('checkbox', { name: laTarea }).at(-1)!.props.accessibilityState,
        ).toMatchObject({ checked: hecha }),
      );
    const laTarea = new RegExp(`^${uno.guia!.accion.slice(0, 30)}`);
    const alDia = async () => {
      await pulsar(elDelCamino());
      await pulsar(con(guiado.hoy.abrir, { dia: 1 }));
      await enElDia();
    };
    const aInicio = async () => {
      await atras.pulsar();
      await pulsar(comun.cerrar);
      await enInicio();
    };

    await alDia();
    await pulsar(guiado.practica.agenda);
    await screen.findByDisplayValue(uno.guia!.accion);
    await pulsar(comun.guardar);
    await enElDia();
    await enElPlan('propuesta');
    await aInicio();

    await irA('agenda');
    await pulsar(laTarea, 'checkbox');
    await enLaAgenda(true);
    await irA('inicio');
    await alDia();
    await enElPlan('hecha');

    // Tocarlo otra vez lo deja sin decir, y la tarea vuelve a estar por hacer.
    await pulsar(guiado.practica.hecha);
    await aInicio();
    await irA('agenda');
    await enLaAgenda(false);
  });

  it('una meta de terminarlo cuenta sus días', async () => {
    await crear('meta');
    await pulsar(new RegExp(`^${metas.clases.plan}`));
    await pulsar(new RegExp(`^${titulo}`), 'radio');
    await pulsar(metas.escribir.guardar);
    await estaEn('inicio');
    await pulsar(new RegExp(`^Terminar «${titulo}»`));
    await pulsar(metas.una.hacerlo.plan);
    await screen.findByRole('header', { name: titulo });
    await pulsar(con(guiado.hoy.empezar, { dia: 1 }));
    await enElDia();
    await pulsar(guiado.terminar);
    await screen.findByText(guiado.hoy.leido);
    await atras.pulsar();
    expect(await screen.findByText(/^1 de 21 /)).toBeTruthy();
  });

  it('su aviso lo abre, y buscarlo también', async () => {
    await irA('oracion');
    await act(async () =>
      telefono.tocar({ ruta: 'Planes', categoria: 'lectura', entidadId: elGuardado() }),
    );
    await screen.findByRole('header', { name: titulo });
    await atras.pulsar();

    await irA('inicio');
    await pulsar(inicio.buscar);
    await escribir(busqueda.campo, 'vida de oración');
    // El que sigue, y no su ficha: ya lo tiene empezado.
    await pulsar(new RegExp(`^${titulo}`));
    expect(await screen.findByText(con(guiado.hoy.empezar, { dia: 1 }))).toBeTruthy();
    expect(screen.queryByText(planes.empezar)).toBeNull();
  });
});
