// Nada de lo que se pulsa falla callado.
//
// Va por todas las pantallas a la vez porque el olvido típico es de una sola:
// añadir un botón y no contar qué pasa cuando el teléfono no puede guardar. Se
// rompe el almacenamiento de verdad y se mira lo que vería la persona: que se
// dice, que nada parece hecho sin estarlo y que lo escrito sigue ahí.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';

import { BibliaContenedor } from '@modules/biblia/screens/BibliaContenedor';
import { BibliotecaContenedor } from '@modules/biblioteca-vida/screens/BibliotecaContenedor';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { claveDeSugerida } from '@modules/metas/models/clave';
import { MetasContenedor } from '@modules/metas/screens/MetasContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { claveDelGrupo } from '@modules/planes/models/clave';
import { PlanesContenedor } from '@modules/planes/screens/PlanesContenedor';
import { claveDeIlustracion } from '@modules/predicaciones/models/clave';
import { PredicacionesContenedor } from '@modules/predicaciones/screens/PredicacionesContenedor';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';

const USUARIO = 'usuario-1';
const {
  errores,
  archivos,
  biblia,
  biblioteca,
  comun,
  diario,
  habitos,
  memorial,
  metas,
  oracion,
  planes,
  predicaciones,
  pulso,
  sermones,
} = es;

const PLAN = {
  id: 'plan-1',
  creator_type: 'qfaith',
  title: 'Plan de prueba',
  description: '',
  language_code: 'es',
  duration_days: 2,
  is_premium: false,
};
const TABLAS: Readonly<Record<string, readonly unknown[]>> = {
  bible_translations: [
    {
      id: 't1',
      code: 'prueba',
      name: 'Traducción de prueba',
      language_code: 'es',
      offline_available: false,
    },
  ],
  bible_books: [
    {
      book_code: 'LBR',
      book_name: 'Libro de prueba',
      testament: 'nuevo',
      book_order: 1,
      chapter_count: 3,
    },
  ],
  bible_verses: [
    { book_code: 'LBR', chapter_number: 1, verse_number: 1, verse_text: 'Un versículo.' },
  ],
  reading_plan_days: [1, 2].map((numero) => ({
    id: `dia-${numero}`,
    plan_id: 'plan-1',
    day_number: numero,
    title: `Título del día ${numero}`,
    content: `Texto del día ${numero}.`,
    bible_references: [],
    reflection_questions: [],
  })),
  reading_plans: [PLAN],
};

const mockPeticion = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: (parametros: unknown) => mockPeticion(parametros),
    comoError: () => new Error('fallo del servidor'),
  }),
}));

jest.mock('@shared/services/storage/selectorDeArchivosExpo', () => ({
  selectorDeArchivosExpo: {
    elegir: async (
      _deDonde: unknown,
      _admite: unknown,
      alTener: (elegido: unknown) => Promise<void>,
    ) => alTener({ tipo: 'image/jpeg', nombre: '', miniatura: '', contenido: new Uint8Array([1]) }),
  },
}));

let sincronizacion: Sincronizacion;
/** Si la licencia de la traducción deja tenerla en el teléfono. */
let seDescarga = false;

beforeEach(async () => {
  seDescarga = false;
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  mockPeticion.mockImplementation(async ({ ruta }: { ruta: string }) => ({
    estado: 200,
    codigo: null,
    filas: (TABLAS[/^\/(\w+)/.exec(ruta)?.[1] ?? ''] ?? []).map((fila) =>
      ruta.startsWith('/bible_translations')
        ? { ...(fila as object), offline_available: seDescarga }
        : fila,
    ),
  }));
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
});

afterEach(() => jest.restoreAllMocks());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const montar = (pantalla: ReactElement) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        {pantalla}
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

const lleno = async (): Promise<never> => {
  throw new Error('SQLITE_FULL: database or disk is full');
};
/** El teléfono no puede guardar. Devuelve cómo arreglarlo. */
function sinSitio(): () => void {
  const espias = [
    jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockImplementation(lleno),
    jest.spyOn(sincronizacion.motor, 'registrarEliminacionLocal').mockImplementation(lleno),
    jest.spyOn(sincronizacion.almacen, 'guardarDescargas').mockImplementation(lleno),
    jest.spyOn(sincronizacion.almacen, 'quitarDescargas').mockImplementation(lleno),
  ];
  return () => espias.forEach((espia) => espia.mockRestore());
}

/** Lo mismo, pero al leer. */
function noSeLee(soloDe?: string): () => void {
  const { listar, obtener } = sincronizacion.almacen;
  const seRompe = (tipo: string): boolean => soloDe === undefined || tipo === soloDe;
  const espias = [
    jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockImplementation((tipo, opciones) => (seRompe(tipo) ? lleno() : listar(tipo, opciones))),
    jest
      .spyOn(sincronizacion.almacen, 'obtener')
      .mockImplementation((tipo, id) => (seRompe(tipo) ? lleno() : obtener(tipo, id))),
  ];
  return () => espias.forEach((espia) => espia.mockRestore());
}

type Papel = 'button' | 'checkbox' | 'radio' | 'switch' | 'tab';
const pulsar = async (name: string | RegExp, papel: Papel = 'button'): Promise<void> => {
  const uno = await screen.findByRole(papel, { name });
  await act(async () => void fireEvent.press(uno));
};
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> => {
  fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
};
const marcada = (nombre: string): boolean | undefined =>
  screen.getByRole('checkbox', { name: nombre }).props.accessibilityState?.checked;

/** Lo que se pide al abrir una pantalla para escribir algo nuevo: lo hace el «+». */
const NUEVO: PorSeguir = { clave: 'nuevo' };

const HECHO_HOY = habitos.hechoHoyDe.replace('{{titulo}}', 'Leer un salmo');
async function conUnHabito(): Promise<void> {
  const { unmount } = montar(<HabitosContenedor porSeguir={NUEVO} />);
  await escribir(habitos.campoTitulo, 'Leer un salmo');
  await pulsar(habitos.guardar);
  await screen.findByText('Leer un salmo');
  unmount();
}
const inicio = (
  <InicioContenedor
    alAbrirPerfil={() => undefined}
    alAbrir={() => undefined}
    alAbrirPulso={() => undefined}
    alBuscar={() => undefined}
    alAbrirPorDecidir={() => undefined}
    alAbrirDelDia={() => undefined}
    alVerAgenda={() => undefined}
    alAbrirPersona={() => undefined}
    alOrganizar={() => undefined}
    alSeguir={() => undefined}
    alLeer={() => undefined}
    alIrA={() => undefined}
    alAbrirProgreso={() => undefined}
    alAbrirMetas={() => undefined}
    alExplorar={() => undefined}
    alApuntar={() => undefined}
    alCambiarAccesos={() => undefined}
    alPersonalizar={() => undefined}
    alComenzar={() => undefined}
    alReflexionar={() => undefined}
  />
);
const elPulso = <PulsoContenedor alLeer={() => undefined} />;

async function conUnaPeticion(): Promise<void> {
  montar(<OracionContenedor porSeguir={NUEVO} />);
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pulsar(oracion.guardar);
  await screen.findByRole('button', { name: 'Por el viaje' });
}
async function abrirPeticion(): Promise<void> {
  await conUnaPeticion();
  await pulsar('Por el viaje');
  await screen.findByText(oracion.sinAvances);
}
async function anotarAvance(texto: string): Promise<void> {
  await pulsar(oracion.anotarAvance);
  await escribir(oracion.campoAvance, texto);
}

const lasMetas = (porSeguir?: PorSeguir) => (
  <MetasContenedor porSeguir={porSeguir} alIrA={() => undefined} />
);
/** Una que se marca, abierta. */
async function abrirUnaMeta(): Promise<void> {
  montar(lasMetas({ clave: claveDeSugerida('propia') }));
  await pulsar(metas.ideas.caminar);
  await pulsar(metas.escribir.guardar);
  await pulsar(/^Salir a caminar/);
  await screen.findByRole('button', { name: metas.lista.hoySi });
}

/** Recién empezada, con su camino delante. */
async function empezarUnaPredicacion(): Promise<void> {
  montar(<PredicacionesContenedor porSeguir={NUEVO} />);
  await escribir(predicaciones.empezar.campo, 'La paciencia');
  await pulsar(predicaciones.empezar.accion);
  await screen.findByText(predicaciones.camino.ademas);
}
/** Con algo que decir, y ya empezada a dar. */
async function enElPulpito(): Promise<void> {
  await empezarUnaPredicacion();
  await pulsar(new RegExp(`^${predicaciones.paradas.idea.nombre}\\.`));
  await escribir(predicaciones.laIdea.titulo, 'Esperar también es hacer');
  await pulsar(comun.volver);
  await pulsar(predicaciones.pulpito.darla.predicacion);
  await pulsar(predicaciones.pulpito.antes.empezar);
  await pulsar(predicaciones.pulpito.encendida.no);
  await pulsar(predicaciones.pulpito.terminar.accion);
}

async function conUnMemorial(): Promise<void> {
  montar(<MemorialContenedor porSeguir={NUEVO} />);
  await escribir(memorial.campoTitulo, 'Encontró trabajo');
  await escribir(memorial.campoRelato, 'Después de meses');
  await pulsar(memorial.guardar);
}
const FAVORITO = memorial.favorito.replace('{{titulo}}', 'Encontró trabajo');
const esFavorito = (): boolean | undefined =>
  screen.getByRole('switch', { name: FAVORITO }).props.accessibilityState?.checked;

async function abrirTraducciones(): Promise<void> {
  seDescarga = true;
  montar(<BibliaContenedor />);
  await pulsar(biblia.traducciones.cambiar.replace('{{nombre}}', 'Traducción de prueba'));
}
const DESCARGAR = `${biblia.descarga.descargar}: Traducción de prueba`;
const CAPITULO_1 = biblia.capitulos.uno.replace('{{numero}}', '1');
async function abrirCapitulo(): Promise<void> {
  montar(<BibliaContenedor />);
  await pulsar(biblia.nuevoTestamento);
  await pulsar('Libro de prueba');
  await pulsar(CAPITULO_1);
  await screen.findByText('Un versículo.');
}
const tocarVersiculo = (): Promise<void> => pulsar('1. Un versículo.');
const subrayado = (): boolean =>
  StyleSheet.flatten(screen.getByText('Un versículo.').props.style).backgroundColor !== undefined;
const QUITAR_VERDE = biblia.marcas.quitarSubrayado.replace(
  '{{estilo}}',
  biblia.marcas.estilos.verde,
);
async function abrirUnaNotaDeLaBiblia(): Promise<void> {
  await abrirCapitulo();
  await tocarVersiculo();
  await pulsar(biblia.nota.escribir);
  await escribir(biblia.nota.campo, 'Volver a leerlo');
  await pulsar(comun.guardar);
  await tocarVersiculo();
  await pulsar(biblia.nota.abrir);
  await screen.findByRole('button', { name: biblia.nota.eliminar });
}

async function conUnaNotaDeSermon(): Promise<void> {
  montar(<SermonesContenedor porSeguir={NUEVO} />);
  await escribir(sermones.campoTexto, 'Perdonar cuesta');
  await pulsar(sermones.guardar);
  await screen.findByText('Perdonar cuesta');
}
async function conUnProposito(): Promise<void> {
  montar(<SermonesContenedor />);
  await pulsar(sermones.acciones.nueva);
  await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermana');
  await pulsar(sermones.guardar);
  await screen.findByRole('checkbox', { name: 'Llamar a mi hermana' });
}

const leerElDia = (dia: number): string => planes.leerElDia.replace('{{dia}}', String(dia));
/** Antes de empezarlo se mira de qué va. */
async function anteLaFicha(): Promise<void> {
  montar(<PlanesContenedor />);
  await pulsar(new RegExp(`^${PLAN.title}`));
  await screen.findByRole('button', { name: planes.empezar });
}
/** Al empezarlo se abre su primer día. De ahí se vuelve al plan, y a la lista. */
async function empezarPlan(): Promise<void> {
  await anteLaFicha();
  await pulsar(planes.empezar);
  await screen.findByText('Texto del día 1.');
  await pulsar(comun.volver);
  await screen.findByText(planes.propio.plan.todas);
  await pulsar(comun.volver);
  await screen.findByRole('button', { name: leerElDia(1) });
}
async function terminarPlan(): Promise<void> {
  await empezarPlan();
  await pulsar(leerElDia(1));
  await pulsar(planes.propio.plan.marcar);
  await pulsar(planes.propio.plan.seguirLeyendo);
  await pulsar(planes.propio.plan.marcar);
  await screen.findByText(planes.propio.fin.mensaje);
  await pulsar(comun.volver);
  await screen.findByText(planes.terminados);
}

/**
 * Una lectura en grupo que hoy va por Rut 3, delante. El servidor contesta como el de verdad:
 * lo que se rompe es el teléfono.
 */
async function anteLaLecturaDelGrupo({ comparto = false } = {}): Promise<void> {
  let participo = false;
  const iglesia = { church_id: 'iglesia-1', user_id: USUARIO, role: 'member' };
  const responde: Readonly<Record<string, () => readonly unknown[]>> = {
    church_memberships: () => [
      { ...iglesia, id: 'm1', membership_status: 'active', joined_at: null, display_name: 'Ana' },
    ],
    churches: () => [{ id: 'iglesia-1', name: 'El Olivo', slug: 'el-olivo' }],
    group_memberships: () => [{ id: 'g1', group_id: 'jueves', user_id: USUARIO, status: 'active' }],
    church_groups: () => [{ id: 'jueves', church_id: 'iglesia-1', name: 'Los jueves en casa' }],
    unirse_a_lectura: () => {
      participo = true;
      return [];
    },
    lecturas_en_grupo: () => [
      {
        id: 'lectura-1',
        church_id: 'iglesia-1',
        group_id: 'jueves',
        audience: 'group',
        organizer_user_id: null,
        title: 'Rut, entre amigos',
        readings: ['RUT 1', 'RUT 2', 'RUT 3', 'RUT 4'],
        starts_on: moverDia(diaDe(new Date().toISOString()), -2),
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        pauses: [],
        status: 'active',
        created_at: new Date().toISOString(),
        finished_at: null,
        join_code: null,
        people: 3,
        participates: participo,
        shares_progress: participo && comparto,
        can_remove: false,
      },
    ],
  };
  mockPeticion.mockImplementation(async ({ ruta }: { ruta: string }) => ({
    estado: 200,
    codigo: null,
    filas: responde[/^\/(?:rpc\/)?(\w+)/.exec(ruta)?.[1] ?? '']?.() ?? [],
  }));
  montar(<PlanesContenedor porSeguir={{ clave: claveDelGrupo('lectura:lectura-1') }} />);
  await screen.findByText(planes.grupo.queVeran.titulo);
}
const UNIRME = planes.grupo.ficha.unirme;
const animoElegido = (): boolean | undefined =>
  screen.getByRole('button', { name: planes.grupo.animo.amen }).props.accessibilityState?.selected;

/**
 * Cada acción: cómo se llega a ella, qué se pulsa, qué se dice si no sale, cómo
 * se sabe que no se ha perdido nada y cómo se ve cuando al fin sale.
 */
const ACCIONES: readonly {
  readonly que: string;
  readonly llegar: () => Promise<void>;
  readonly hacer: () => Promise<void>;
  readonly aviso: string;
  readonly intacto: () => void;
  readonly hecho: () => unknown;
}[] = [
  {
    que: 'guardar el pulso',
    llegar: async () => {
      montar(elPulso);
      await pulsar(pulso.estados.enPaz, 'radio');
      await escribir(pulso.campoNota, 'Un día tranquilo');
    },
    hacer: () => pulsar(pulso.guardar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Un día tranquilo')).toBeTruthy(),
    hecho: () => screen.getByText(pulso.hoy.enPaz),
  },
  {
    que: 'marcar un hábito desde el inicio',
    llegar: async () => {
      await conUnHabito();
      montar(inicio);
    },
    hacer: () => pulsar('Leer un salmo', 'checkbox'),
    aviso: errores.cambio,
    intacto: () => expect(marcada('Leer un salmo')).toBe(false),
    hecho: () => expect(marcada('Leer un salmo')).toBe(true),
  },
  {
    que: 'marcar un hábito desde su lista',
    llegar: async () => {
      await conUnHabito();
      montar(<HabitosContenedor />);
    },
    hacer: () => pulsar(HECHO_HOY, 'checkbox'),
    aviso: errores.cambio,
    intacto: () => expect(marcada(HECHO_HOY)).toBe(false),
    hecho: () => expect(marcada(HECHO_HOY)).toBe(true),
  },
  {
    que: 'ponerse una meta',
    llegar: async () => {
      montar(lasMetas({ clave: claveDeSugerida('leer') }));
      await escribir(metas.escribir.porque, 'Por empezar bien el día');
    },
    hacer: () => pulsar(metas.escribir.guardar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Por empezar bien el día')).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: /^Leer la Biblia 4 días por semana/ }),
  },
  {
    que: 'apuntar que hoy sí',
    llegar: abrirUnaMeta,
    hacer: () => pulsar(metas.lista.hoySi),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: metas.lista.hoySi })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: metas.una.hoyYaEsta }),
  },
  {
    que: 'eliminar un hábito',
    llegar: async () => {
      await conUnHabito();
      montar(<HabitosContenedor />);
      await pulsar('Leer un salmo');
      await pulsar(habitos.editar);
    },
    hacer: () => pulsar(habitos.eliminar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Leer un salmo')).toBeTruthy(),
    hecho: () => screen.getByText(habitos.sinHabitos),
  },
  {
    que: 'empezar una predicación',
    llegar: async () => {
      montar(<PredicacionesContenedor porSeguir={NUEVO} />);
      await escribir(predicaciones.empezar.campo, 'La paciencia');
    },
    hacer: () => pulsar(predicaciones.empezar.accion),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('La paciencia')).toBeTruthy(),
    hecho: () => screen.getByText(predicaciones.camino.ademas),
  },
  {
    que: 'dejar lo escrito en una predicación, que se guarda solo',
    llegar: async () => {
      await empezarUnaPredicacion();
      await pulsar(new RegExp(`^${predicaciones.paradas.idea.nombre}\\.`));
      await escribir(predicaciones.laIdea.titulo, 'Esperar también es hacer');
    },
    hacer: async () => {
      // La segunda vez se pide ahí mismo: volver preguntaría si se quiere salir sin guardar.
      if (screen.queryByRole('button', { name: comun.reintentar }) !== null) {
        await pulsar(comun.reintentar);
        await screen.findByText(predicaciones.taller.guardado);
      }
      await pulsar(comun.volver);
    },
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Esperar también es hacer')).toBeTruthy(),
    hecho: () =>
      screen.getByRole('button', {
        name: `${predicaciones.paradas.idea.nombre}. Esperar también es hacer`,
      }),
  },
  {
    que: 'terminar en el púlpito',
    llegar: enElPulpito,
    hacer: () => pulsar(predicaciones.pulpito.terminar.si.pulpito),
    aviso: errores.guardar,
    // Sigue ahí, con el tiempo que lleva.
    intacto: () => expect(screen.getByText(/^Llevas /)).toBeTruthy(),
    hecho: () => screen.getByLabelText(new RegExp(`^${predicaciones.despues.comoFue}`)),
  },
  {
    que: 'contar cómo fue una predicación',
    llegar: async () => {
      await enElPulpito();
      await pulsar(predicaciones.pulpito.terminar.si.pulpito);
      await escribir(new RegExp(`^${predicaciones.despues.comoFue}`), 'Se quedaron a hablar');
    },
    hacer: () => pulsar(predicaciones.despues.listo),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Se quedaron a hablar')).toBeTruthy(),
    hecho: () => screen.getByText(predicaciones.camino.ademas),
  },
  {
    que: 'apuntar una ilustración',
    llegar: async () => {
      montar(<PredicacionesContenedor porSeguir={{ clave: claveDeIlustracion(NUEVO.clave) }} />);
      await escribir(predicaciones.ilustraciones.texto, 'El farero la encendía igual');
    },
    hacer: () => pulsar(comun.guardar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('El farero la encendía igual')).toBeTruthy(),
    // Se vuelve a donde se estaba: a la lista de lo que se prepara.
    hecho: () => screen.getByRole('header', { name: predicaciones.titulo }),
  },
  {
    que: 'empezar un plan',
    llegar: anteLaFicha,
    hacer: () => pulsar(planes.empezar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: planes.empezar })).toBeTruthy(),
    hecho: () => screen.getByText('Texto del día 1.'),
  },
  {
    que: 'pausar un plan',
    llegar: empezarPlan,
    hacer: () => pulsar(planes.pausar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: planes.pausar })).toBeTruthy(),
    hecho: () => screen.getByText(planes.parado.paused),
  },
  {
    que: 'marcar un día de un plan',
    llegar: async () => {
      await empezarPlan();
      await pulsar(leerElDia(1));
      await escribir(planes.reflexion, 'Me quedo con la calma');
    },
    hacer: () => pulsar(planes.propio.plan.marcar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Me quedo con la calma')).toBeTruthy(),
    // Al plan, que dice cuál es la siguiente.
    hecho: () => screen.getByRole('button', { name: planes.propio.plan.seguirLeyendo }),
  },
  {
    que: 'corregir lo escrito en un día ya leído',
    llegar: async () => {
      await terminarPlan();
      await pulsar(planes.verDiasLeidos);
      await pulsar(planes.propio.plan.todas);
      await pulsar(/^Título del día 1/);
      // Se marcó sin escribir nada: se le pregunta lo mismo que al leerlo.
      await escribir(planes.reflexion, 'Lo entiendo mejor ahora');
    },
    hacer: () => pulsar(planes.guardarReflexion),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Lo entiendo mejor ahora')).toBeTruthy(),
    hecho: () => expect(screen.queryByText(planes.guardarReflexion)).toBeNull(),
  },
  {
    que: 'volver a empezar un plan terminado',
    llegar: terminarPlan,
    hacer: () => pulsar(planes.volverAEmpezar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText(planes.terminados)).toBeTruthy(),
    hecho: () => screen.getByText('Texto del día 1.'),
  },
  {
    que: 'ir por la misma lectura que el grupo',
    llegar: async () => {
      await anteLaLecturaDelGrupo();
      await pulsar(new RegExp(`^${planes.grupo.ficha.principio}`), 'radio');
      await pulsar(UNIRME);
      await screen.findByText(planes.grupo.ficha.hecha);
    },
    hacer: () => pulsar(planes.grupo.miSitio.conElGrupo),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText('Tú vas por Rut 1')).toBeTruthy(),
    hecho: () => screen.getByText(planes.grupo.miSitio.yaVas),
  },
  {
    que: 'dejarle un ánimo al grupo',
    llegar: async () => {
      await anteLaLecturaDelGrupo({ comparto: true });
      await pulsar(UNIRME);
      await pulsar(/^Hoy el grupo lee: Rut 3/);
      await pulsar(planes.propio.plan.marcar);
      await pulsar(/^Hoy el grupo lee: Rut 3/);
      await screen.findByText(planes.grupo.animo.titulo);
    },
    hacer: () => pulsar(planes.grupo.animo.amen),
    aviso: errores.cambio,
    intacto: () => expect(animoElegido()).toBe(false),
    hecho: () => expect(animoElegido()).toBe(true),
  },
  {
    que: 'marcar una petición como respondida',
    llegar: abrirPeticion,
    hacer: () => pulsar(oracion.marcarRespondida),
    aviso: errores.cambio,
    intacto: () =>
      expect(screen.getByRole('button', { name: oracion.marcarRespondida })).toBeTruthy(),
    hecho: () => screen.getByText(/^Respondida el /),
  },
  {
    que: 'archivar una petición',
    llegar: abrirPeticion,
    hacer: async () => {
      await pulsar(comun.masOpciones);
      await pulsar(oracion.archivar);
    },
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('header', { name: 'Por el viaje' })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: oracion.reactivar }),
  },
  {
    que: 'eliminar una petición',
    llegar: abrirPeticion,
    hacer: async () => {
      await pulsar(comun.masOpciones);
      await pulsar(oracion.eliminar);
    },
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByRole('header', { name: 'Por el viaje' })).toBeTruthy(),
    hecho: () => screen.getByText(oracion.sinPeticiones),
  },
  {
    que: 'anotar un avance',
    llegar: async () => {
      await abrirPeticion();
      await anotarAvance('Salieron ayer');
    },
    hacer: () => pulsar(comun.guardar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Salieron ayer')).toBeTruthy(),
    // Ya se ha cerrado, y está entre los avances.
    hecho: () => {
      expect(screen.queryByDisplayValue('Salieron ayer')).toBeNull();
      return screen.getByText('Salieron ayer');
    },
  },
  {
    que: 'añadir una foto',
    llegar: async () => {
      montar(<DiarioContenedor porSeguir={NUEVO} />);
      await escribir(diario.campoTitulo, 'Un martes');
    },
    hacer: () => pulsar(archivos.origen.fotos),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Un martes')).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: 'Foto 1 de 1' }),
  },
  {
    que: 'quitar una foto',
    llegar: async () => {
      montar(<DiarioContenedor porSeguir={NUEVO} />);
      await pulsar(archivos.origen.fotos);
      await pulsar('Foto 1 de 1');
      await screen.findByRole('header', { name: 'Foto 1 de 1' });
    },
    hacer: () => pulsar(archivos.retirar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByRole('header', { name: 'Foto 1 de 1' })).toBeTruthy(),
    hecho: () => expect(screen.queryByRole('button', { name: 'Foto 1 de 1' })).toBeNull(),
  },
  {
    que: 'eliminar una entrada del diario',
    llegar: async () => {
      montar(<DiarioContenedor porSeguir={NUEVO} />);
      await escribir(diario.campoTitulo, 'Un martes');
      await escribir(diario.campoCuerpo, 'Hoy ha ido bien');
      await pulsar(diario.guardar);
      await pulsar('Un martes');
      await screen.findByDisplayValue('Hoy ha ido bien');
    },
    hacer: () => pulsar(diario.eliminar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Hoy ha ido bien')).toBeTruthy(),
    hecho: () => screen.getByText(diario.sinEntradas),
  },
  ...[
    { que: 'marcar un memorial como favorito', eliminar: false },
    { que: 'eliminar un memorial', eliminar: true },
  ].map(({ que, eliminar }) => ({
    que,
    llegar: async () => {
      await conUnMemorial();
      if (eliminar) await pulsar('Encontró trabajo');
    },
    hacer: () => (eliminar ? pulsar(memorial.eliminar) : pulsar(FAVORITO, 'switch')),
    aviso: eliminar ? errores.eliminar : errores.cambio,
    intacto: () =>
      eliminar
        ? expect(screen.getByDisplayValue('Encontró trabajo')).toBeTruthy()
        : expect(esFavorito()).toBe(false),
    hecho: () =>
      eliminar ? screen.getByText(memorial.sinMemoriales) : expect(esFavorito()).toBe(true),
  })),
  {
    que: 'marcar algo que se propuso',
    llegar: conUnProposito,
    hacer: () => pulsar('Llamar a mi hermana', 'checkbox'),
    aviso: errores.cambio,
    intacto: () => expect(marcada('Llamar a mi hermana')).toBe(false),
    hecho: () => expect(marcada('Llamar a mi hermana')).toBe(true),
  },
  {
    que: 'eliminar una nota de sermón',
    llegar: async () => {
      await conUnaNotaDeSermon();
      await pulsar('Perdonar cuesta');
    },
    hacer: () => pulsar(sermones.eliminar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Perdonar cuesta')).toBeTruthy(),
    hecho: () => screen.getByText(sermones.sinNotas),
  },
  {
    que: 'descargar la Biblia',
    llegar: abrirTraducciones,
    hacer: () => pulsar(DESCARGAR),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: DESCARGAR })).toBeTruthy(),
    hecho: () => screen.getByText(/ 0 de 1 libro$/),
  },
  {
    que: 'dejar de descargarla',
    llegar: async () => {
      await abrirTraducciones();
      await pulsar(DESCARGAR);
      await screen.findByText(/ 0 de 1 libro$/);
    },
    hacer: async () => {
      await pulsar(biblia.descarga.cancelar);
      await pulsar(biblia.descarga.cancelarSi);
    },
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText(/ 0 de 1 libro$/)).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: DESCARGAR }),
  },
  {
    que: 'marcar un capítulo como leído',
    llegar: abrirCapitulo,
    hacer: () => pulsar(biblia.lectura.marcar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: biblia.lectura.marcar })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.lectura.quitarLeido }),
  },
  {
    que: 'quitar esa marca',
    llegar: async () => {
      await abrirCapitulo();
      await pulsar(biblia.lectura.marcar);
    },
    hacer: () => pulsar(biblia.lectura.quitarLeido),
    aviso: errores.cambio,
    intacto: () =>
      expect(screen.getByRole('button', { name: biblia.lectura.quitarLeido })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.lectura.marcar }),
  },
  {
    que: 'subrayar',
    llegar: async () => {
      await abrirCapitulo();
      await tocarVersiculo();
    },
    hacer: () => pulsar(biblia.marcas.estilos.verde),
    aviso: errores.cambio,
    intacto: () => expect(subrayado()).toBe(false),
    hecho: () => expect(subrayado()).toBe(true),
  },
  {
    que: 'quitar un subrayado',
    llegar: async () => {
      await abrirCapitulo();
      await tocarVersiculo();
      await pulsar(biblia.marcas.estilos.verde);
      await waitFor(() => expect(subrayado()).toBe(true));
    },
    hacer: () => pulsar(QUITAR_VERDE),
    aviso: errores.cambio,
    intacto: () => expect(subrayado()).toBe(true),
    hecho: () => expect(subrayado()).toBe(false),
  },
  {
    que: 'guardar un versículo en los favoritos',
    llegar: async () => {
      await abrirCapitulo();
      await tocarVersiculo();
    },
    hacer: () => pulsar(biblia.guardar.poner),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: biblia.guardar.poner })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.guardar.quitar }),
  },
  {
    que: 'cambiar una nota de la Biblia',
    llegar: async () => {
      await abrirUnaNotaDeLaBiblia();
      await escribir(biblia.nota.campo, 'Volver a leerlo despacio');
    },
    hacer: () => pulsar(comun.guardar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Volver a leerlo despacio')).toBeTruthy(),
    hecho: () => {
      expect(screen.queryByLabelText(biblia.nota.campo)).toBeNull();
      return screen.getByText('Un versículo.');
    },
  },
  {
    que: 'eliminar una nota de la Biblia',
    llegar: abrirUnaNotaDeLaBiblia,
    hacer: () => pulsar(biblia.nota.eliminar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Volver a leerlo')).toBeTruthy(),
    hecho: () => {
      expect(screen.queryByLabelText(biblia.nota.campo)).toBeNull();
      return screen.getByText('Un versículo.');
    },
  },
];

describe('lo que se pulsa y no sale', () => {
  it.each(ACCIONES)(
    '$que: se avisa, nada se pierde y se puede repetir',
    async ({ llegar, hacer, aviso, intacto, hecho }) => {
      await llegar();
      expect(screen.queryByText(aviso)).toBeNull();

      const arreglar = sinSitio();
      await hacer();
      expect(await screen.findByText(aviso)).toBeTruthy();
      intacto();

      arreglar();
      await hacer();
      await waitFor(() => void hecho());
      expect(screen.queryByText(aviso)).toBeNull();
    },
  );

  it('el detalle técnico no se enseña nunca', async () => {
    await anteLaFicha();
    sinSitio();
    await pulsar(planes.empezar);
    await screen.findByText(errores.cambio);

    expect(JSON.stringify(screen.toJSON())).not.toMatch(/SQLITE|disk is full/);
  });
});

describe('lo que se dejó atrás', () => {
  it.each([
    {
      donde: 'hábitos',
      llegar: async () => {
        await conUnHabito();
        montar(<HabitosContenedor />);
      },
      fallar: () => pulsar(HECHO_HOY, 'checkbox'),
      ir: () => pulsar(/^Leer un salmo/),
    },
    {
      donde: 'inicio',
      llegar: async () => {
        await conUnHabito();
        montar(inicio);
      },
      fallar: () => pulsar('Leer un salmo', 'checkbox'),
      ir: () => pulsar(diario.titulo),
      volver: async () => undefined,
    },
    {
      donde: 'memorial',
      llegar: conUnMemorial,
      fallar: () => pulsar(FAVORITO, 'switch'),
      ir: () => pulsar('Encontró trabajo'),
      volver: () => pulsar(comun.cerrar),
    },
    {
      donde: 'sermones',
      llegar: conUnProposito,
      fallar: () => pulsar('Llamar a mi hermana', 'checkbox'),
      ir: () => pulsar(sermones.acciones.nueva),
      volver: () => pulsar(comun.cerrar),
    },
    {
      donde: 'planes, al abrir un día',
      llegar: empezarPlan,
      fallar: () => pulsar(planes.pausar),
      ir: () => pulsar(leerElDia(1)),
    },
    {
      donde: 'planes, al mirar uno terminado',
      llegar: terminarPlan,
      fallar: () => pulsar(planes.volverAEmpezar),
      ir: () => pulsar(planes.verDiasLeidos),
    },
    {
      donde: 'la Biblia',
      llegar: abrirCapitulo,
      fallar: () => pulsar(biblia.lectura.marcar),
      ir: () => pulsar(comun.volver),
      volver: async () => {
        await pulsar(CAPITULO_1);
        // Mientras carga no hay sitio para el aviso, y parecería que se fue.
        await screen.findByText('Un versículo.');
      },
    },
  ])('$donde: al volver, el aviso ya no está', async ({ llegar, fallar, ir, volver }) => {
    await llegar();
    sinSitio();
    await fallar();
    await screen.findByText(errores.cambio);

    await ir();
    await (volver ?? (() => pulsar(comun.volver)))();

    await esperarQueSeVaya(() => screen.queryByText(errores.cambio));
  });

  it('una lectura en grupo a la que se entró sin sitio para su plan se pone en marcha después', async () => {
    await anteLaLecturaDelGrupo();
    const arreglar = sinSitio();
    await pulsar(UNIRME);
    // En el grupo ya se está: lo que falta es el plan, y se dice.
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    await pulsar(planes.grupo.sinPlan.poner);
    expect(await screen.findByText(planes.grupo.ficha.yaEstas)).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();

    arreglar();
    await pulsar(planes.grupo.ficha.ponerlaEnMarcha);
    expect(await screen.findByText(planes.grupo.ficha.hecha)).toBeTruthy();
    expect(screen.queryByText(planes.grupo.sinPlan.texto)).toBeNull();
  });

  it('un día de un plan que no se pudo marcar', async () => {
    await empezarPlan();
    await pulsar(leerElDia(1));
    await screen.findByText('Texto del día 1.');
    const arreglar = sinSitio();
    await pulsar(planes.propio.plan.marcar);
    await screen.findByText(errores.guardar);
    arreglar();

    await pulsar(comun.volver);
    await pulsar(leerElDia(1));

    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect(screen.queryByText(errores.guardar)).toBeNull();
  });

  it('un cambio del pulso que se dejó como estaba', async () => {
    montar(elPulso);
    await pulsar(pulso.estados.enPaz, 'radio');
    await pulsar(pulso.guardar);
    await pulsar(pulso.cambiar);
    sinSitio();
    await pulsar(pulso.guardar);
    await screen.findByText(errores.guardar);

    await pulsar(comun.cerrar);

    expect(await screen.findByText(pulso.hoy.enPaz)).toBeTruthy();
    // Al volver a cambiarlo tampoco: es otro intento.
    await pulsar(pulso.cambiar);
    expect(await screen.findByRole('button', { name: pulso.guardar })).toBeTruthy();
    expect(screen.queryByText(errores.guardar)).toBeNull();
  });

  it('un plan que no se pudo empezar, al abrir otro', async () => {
    await empezarPlan();
    screen.unmount();
    mockPeticion.mockImplementation(async ({ ruta }: { ruta: string }) => ({
      estado: 200,
      codigo: null,
      filas: ruta.startsWith('/reading_plans')
        ? [PLAN, { ...PLAN, id: 'plan-2', title: 'Otro plan' }]
        : TABLAS['reading_plan_days'],
    }));
    montar(<PlanesContenedor />);
    await pulsar(/^Otro plan/);
    sinSitio();
    await pulsar(planes.empezar);
    await screen.findByText(errores.cambio);
    await pulsar(comun.volver);

    expect(await screen.findByRole('button', { name: leerElDia(1) })).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();
    await pulsar(leerElDia(1));
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });
});

describe('lo que no se puede abrir no parece vacío', () => {
  it.each([
    { donde: 'diario', pantalla: <DiarioContenedor />, vacio: diario.sinEntradas },
    { donde: 'oración', pantalla: <OracionContenedor />, vacio: oracion.sinPeticiones },
    { donde: 'hábitos', pantalla: <HabitosContenedor />, vacio: habitos.sinHabitos },
    { donde: 'metas', pantalla: lasMetas(), vacio: metas.lista.queEs },
    { donde: 'pulso', pantalla: elPulso, vacio: pulso.pregunta },
    { donde: 'planes', pantalla: <PlanesContenedor />, vacio: planes.encontrar.titulo },
    { donde: 'memorial', pantalla: <MemorialContenedor />, vacio: memorial.sinMemoriales },
    { donde: 'biblioteca', pantalla: <BibliotecaContenedor />, vacio: biblioteca.sinElementos },
    { donde: 'sermones', pantalla: <SermonesContenedor />, vacio: sermones.sinNotas },
  ])('$donde', async ({ pantalla, vacio }) => {
    const leer = noSeLee();
    montar(pantalla);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(vacio)).toBeNull();

    leer();
    await pulsar(comun.reintentar);

    expect(await screen.findByText(vacio)).toBeTruthy();
    expect(screen.queryByText(errores.cargar)).toBeNull();
  });
});

describe('lo que falla a medias no se da por sabido', () => {
  it('unas lecturas en grupo que no llegan no son que no haya ninguna', async () => {
    mockPeticion.mockImplementation(async () => ({ estado: 500, codigo: null, filas: [] }));
    montar(<PlanesContenedor porSeguir={{ clave: claveDelGrupo() }} />);
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(planes.grupo.vacia.titulo)).toBeNull();
    expect(screen.queryByText(planes.grupo.sinIglesia.titulo)).toBeNull();

    mockPeticion.mockImplementation(async () => ({ estado: 200, codigo: null, filas: [] }));
    await pulsar(comun.reintentar);
    expect(await screen.findByText(planes.grupo.sinIglesia.titulo)).toBeTruthy();
  });

  it('un hábito que quizá ya esté hecho no se ofrece para marcar', async () => {
    await conUnHabito();
    const leer = noSeLee('habit_logs');
    montar(<HabitosContenedor />);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: HECHO_HOY })).toBeNull();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('checkbox', { name: HECHO_HOY })).toBeTruthy();
  });

  it('un plan sin sus días leídos no dice que no se ha leído nada', async () => {
    await empezarPlan();
    screen.unmount();
    noSeLee('reading_progress');
    montar(<PlanesContenedor />);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(/días leídos/)).toBeNull();
  });

  it('unos planes que no se pueden leer no son que no haya ninguno', async () => {
    await empezarPlan();
    screen.unmount();
    noSeLee('user_reading_plans');
    montar(<PlanesContenedor />);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(planes.encontrar.titulo)).toBeNull();
  });

  it('un día cuya reflexión no se puede leer no se abre en blanco', async () => {
    await empezarPlan();
    noSeLee('reading_progress');
    await pulsar(leerElDia(1));

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByLabelText(planes.reflexion)).toBeNull();

    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: leerElDia(1) })).toBeTruthy();
  });

  it('los avances de una petición', async () => {
    await conUnaPeticion();
    const leer = noSeLee('prayer_updates');
    await pulsar('Por el viaje');

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(oracion.sinAvances)).toBeNull();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(oracion.sinAvances)).toBeTruthy();
  });

  it.each([
    ['las notas', 'bible_notes'],
    ['los subrayados', 'bible_highlights'],
    ['los favoritos y lo leído', 'bible_bookmarks'],
  ])('%s de un capítulo: el texto se sigue leyendo', async (_que, tabla) => {
    const leer = noSeLee(tabla);
    await abrirCapitulo();

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.getByText('Un versículo.')).toBeTruthy();

    leer();
    await pulsar(comun.reintentar);
    await esperarQueSeVaya(() => screen.queryByText(errores.cargar));
  });

  it.each([
    ['lo subrayado', 'bible_highlights', 'subrayados'],
    ['los favoritos', 'bible_bookmarks', 'favoritos'],
    ['las notas', 'bible_notes', 'notas'],
  ] as const)('repasar %s', async (_que, tabla, filtro) => {
    await abrirCapitulo();
    await tocarVersiculo();
    // Algo tiene que haber para que se pueda ir a verlo.
    if (filtro === 'favoritos') await pulsar(biblia.marcas.estilos.verde);
    else await pulsar(biblia.guardar.poner);
    screen.unmount();

    const leer = noSeLee(tabla);
    montar(<BibliaContenedor />);
    // No se sabe si hay más, y callarlo sería decir que no.
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    await pulsar(biblia.guardado.titulo);
    await pulsar(biblia.guardado.filtros[filtro], 'tab');
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(biblia.guardado.vacio[filtro])).toBeNull();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(biblia.guardado.vacio[filtro])).toBeTruthy();
  });

  it('lo que se propuso en un sermón: las notas se siguen viendo', async () => {
    noSeLee('sermon_actions');
    montar(<SermonesContenedor />);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(sermones.acciones.sinAcciones)).toBeNull();
    expect(screen.getByText(sermones.sinNotas)).toBeTruthy();
  });
});

describe('lo escrito y sin añadir también se guarda', () => {
  it('una frase destacada de un sermón', async () => {
    montar(<SermonesContenedor porSeguir={NUEVO} />);
    await escribir(sermones.campoTexto, 'Perdonar cuesta');
    await escribir(sermones.campoDestacado, ' Setenta veces siete ');
    await pulsar(sermones.guardar);

    await pulsar('Perdonar cuesta');

    expect(await screen.findByDisplayValue('Setenta veces siete')).toBeTruthy();
  });
});
