// Nada de lo que se pulsa falla callado.
//
// Va por todas las pantallas a la vez porque el olvido típico es de una sola:
// añadir un botón y no contar qué pasa cuando el teléfono no puede guardar. Se
// rompe el almacenamiento de verdad y se mira lo que vería la persona: que se
// dice, que nada parece hecho sin estarlo y que lo escrito sigue ahí.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { BibliaContenedor } from '@modules/biblia/screens/BibliaContenedor';
import { BibliotecaContenedor } from '@modules/biblioteca-vida/screens/BibliotecaContenedor';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { PlanesContenedor } from '@modules/planes/screens/PlanesContenedor';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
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
  oracion,
  planes,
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
  await olvidarDispositivo();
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
  const { listar } = sincronizacion.almacen;
  const espias = [
    jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockImplementation((tipo, opciones) =>
        soloDe === undefined || tipo === soloDe ? lleno() : listar(tipo, opciones),
      ),
    ...(soloDe === undefined
      ? [jest.spyOn(sincronizacion.almacen, 'obtener').mockImplementation(lleno)]
      : []),
  ];
  return () => espias.forEach((espia) => espia.mockRestore());
}

const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const escribir = async (etiqueta: string, texto: string): Promise<void> => {
  fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
};
const casilla = async (nombre: string): Promise<void> => {
  const control = await screen.findByRole('checkbox', { name: nombre });
  await act(async () => void fireEvent.press(control));
};
const marcada = (nombre: string): boolean | undefined =>
  screen.getByRole('checkbox', { name: nombre }).props.accessibilityState?.checked;

async function conUnHabito(): Promise<void> {
  const { unmount } = montar(<HabitosContenedor />);
  await pulsar(habitos.nuevo);
  await escribir(habitos.campoTitulo, 'Leer un salmo');
  await pulsar(habitos.guardar);
  await screen.findByText('Leer un salmo');
  unmount();
}

async function abrirPeticion(): Promise<void> {
  montar(<OracionContenedor />);
  await pulsar(oracion.nueva);
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pulsar(oracion.guardar);
  await pulsar(/^Por el viaje/);
  await screen.findByLabelText(oracion.campoAvance);
}

async function abrirCapitulo(): Promise<void> {
  montar(<BibliaContenedor />);
  await pulsar('Traducción de prueba');
  await pulsar('Libro de prueba');
  await pulsar('Capítulo 1');
  await screen.findByText(/Un versículo/);
}
async function abrirUnaNotaDeLaBiblia(): Promise<void> {
  await abrirCapitulo();
  await escribir(biblia.campoNota, 'Volver a leerlo');
  await pulsar(biblia.guardarNota);
  await pulsar('Volver a leerlo');
  await screen.findByRole('button', { name: biblia.eliminarNota });
}
const abrirPaleta = async (): Promise<void> =>
  void (await act(async () => void fireEvent.press(screen.getByText(/Un versículo/))));

async function conUnaNotaDeSermon(): Promise<void> {
  montar(<SermonesContenedor />);
  await pulsar(sermones.nuevaNota);
  await escribir(sermones.campoTexto, 'Perdonar cuesta');
  await pulsar(sermones.guardar);
  await screen.findByText('Perdonar cuesta');
}

async function empezarPlan(): Promise<void> {
  montar(<PlanesContenedor />);
  await pulsar(planes.empezar);
  await screen.findByText(planes.estado.active);
}

async function terminarPlan(): Promise<void> {
  await empezarPlan();
  await pulsar(planes.continuar);
  await pulsar(planes.marcarLeido);
  await screen.findByText('Texto del día 2.');
  await pulsar(planes.marcarLeido);
  await screen.findByText(planes.leido);
  await pulsar(comun.volver);
  await screen.findByText(planes.estado.completed);
}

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
      montar(<PulsoContenedor />);
      await pulsar(pulso.estados.enPaz);
      await escribir(pulso.campoNota, 'Un día tranquilo');
    },
    hacer: () => pulsar(pulso.guardar),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Un día tranquilo')).toBeTruthy(),
    hecho: () => screen.getByText(pulso.hoyRespondiste),
  },
  {
    que: 'marcar un hábito desde el inicio',
    llegar: async () => {
      await conUnHabito();
      montar(
        <InicioContenedor
          alAbrir={() => undefined}
          alAbrirPulso={() => undefined}
          alBuscar={() => undefined}
          alAbrirPorDecidir={() => undefined}
          alAbrirDelDia={() => undefined}
          alVerAgenda={() => undefined}
          alApuntar={() => undefined}
          alSeguir={() => undefined}
          alLeer={() => undefined}
        />,
      );
    },
    hacer: () => casilla('Leer un salmo'),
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
    hacer: () => pulsar(habitos.marcarHoy),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: habitos.marcarHoy })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: habitos.hechoHoy }),
  },
  {
    que: 'eliminar un hábito',
    llegar: async () => {
      await conUnHabito();
      montar(<HabitosContenedor />);
      await pulsar(/^Leer un salmo/);
      await pulsar(habitos.editar);
    },
    hacer: () => pulsar(habitos.eliminar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Leer un salmo')).toBeTruthy(),
    hecho: () => screen.getByText(habitos.sinHabitos),
  },
  {
    que: 'empezar un plan',
    llegar: async () => void montar(<PlanesContenedor />),
    hacer: () => pulsar(planes.empezar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText(planes.sinPlanes)).toBeTruthy(),
    hecho: () => screen.getByText(planes.estado.active),
  },
  {
    que: 'pausar un plan',
    llegar: empezarPlan,
    hacer: () => pulsar(planes.pausar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText(planes.estado.active)).toBeTruthy(),
    hecho: () => screen.getByText(planes.estado.paused),
  },
  {
    que: 'marcar un día de un plan',
    llegar: async () => {
      await empezarPlan();
      await pulsar(planes.continuar);
      await escribir(planes.reflexion, 'Me quedo con la calma');
    },
    hacer: () => pulsar(planes.marcarLeido),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Me quedo con la calma')).toBeTruthy(),
    hecho: () => screen.getByText('Texto del día 2.'),
  },
  {
    que: 'corregir lo escrito en un día ya leído',
    llegar: async () => {
      await terminarPlan();
      await pulsar(planes.verDiasLeidos);
      await escribir(planes.loQueEscribiste, 'Lo entiendo mejor ahora');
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
    intacto: () => expect(screen.getByText(planes.estado.completed)).toBeTruthy(),
    hecho: () => screen.getByText('Texto del día 1.'),
  },
  {
    que: 'marcar una petición como respondida',
    llegar: abrirPeticion,
    hacer: () => pulsar(oracion.marcarRespondida),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByDisplayValue('Por el viaje')).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: oracion.reactivar }),
  },
  {
    que: 'archivar una petición',
    llegar: abrirPeticion,
    hacer: () => pulsar(oracion.archivar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByDisplayValue('Por el viaje')).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: oracion.nueva }),
  },
  {
    que: 'eliminar una petición',
    llegar: abrirPeticion,
    hacer: () => pulsar(oracion.eliminar),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Por el viaje')).toBeTruthy(),
    hecho: () => screen.getByText(oracion.sinPeticiones),
  },
  {
    que: 'anotar un avance',
    llegar: async () => {
      await abrirPeticion();
      await escribir(oracion.campoAvance, 'Salieron ayer');
    },
    hacer: () => pulsar(oracion.guardarAvance),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Salieron ayer')).toBeTruthy(),
    hecho: () => screen.getByText('Salieron ayer'),
  },
  {
    que: 'añadir una foto',
    llegar: async () => {
      montar(<DiarioContenedor />);
      await pulsar(diario.nueva);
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
      montar(<DiarioContenedor />);
      await pulsar(diario.nueva);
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
      montar(<DiarioContenedor />);
      await pulsar(diario.nueva);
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
      montar(<MemorialContenedor />);
      await pulsar(memorial.nuevo);
      await escribir(memorial.campoTitulo, 'Encontró trabajo');
      await escribir(memorial.campoRelato, 'Después de meses');
      await pulsar(memorial.guardar);
      if (eliminar) await pulsar('Encontró trabajo');
    },
    hacer: () => pulsar(eliminar ? memorial.eliminar : memorial.marcarFavorito),
    aviso: eliminar ? errores.eliminar : errores.cambio,
    intacto: () =>
      void expect(
        eliminar
          ? screen.getByDisplayValue('Encontró trabajo')
          : screen.getByRole('button', { name: memorial.marcarFavorito }),
      ).toBeTruthy(),
    hecho: () =>
      eliminar
        ? screen.getByText(memorial.sinMemoriales)
        : screen.getByRole('button', { name: memorial.quitarFavorito }),
  })),
  {
    que: 'marcar algo que se propuso',
    llegar: async () => {
      montar(<SermonesContenedor />);
      await pulsar(sermones.acciones.nueva);
      await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermana');
      await pulsar(sermones.guardar);
    },
    hacer: () => casilla('Llamar a mi hermana'),
    aviso: errores.cambio,
    intacto: () => expect(marcada('Llamar a mi hermana')).toBe(false),
    // Lo hecho sale de la lista: no acumula deudas.
    hecho: () => screen.getByText(sermones.acciones.sinAcciones),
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
    llegar: async () => {
      seDescarga = true;
      montar(<BibliaContenedor />);
      await pulsar('Traducción de prueba');
      await screen.findByRole('button', { name: biblia.descarga.descargar });
    },
    hacer: () => pulsar(biblia.descarga.descargar),
    aviso: errores.cambio,
    intacto: () =>
      expect(screen.getByRole('button', { name: biblia.descarga.descargar })).toBeTruthy(),
    hecho: () => screen.getByText('0 de 1 libro'),
  },
  {
    que: 'dejar de descargarla',
    llegar: async () => {
      seDescarga = true;
      montar(<BibliaContenedor />);
      await pulsar('Traducción de prueba');
      await pulsar(biblia.descarga.descargar);
      await screen.findByText('0 de 1 libro');
    },
    hacer: async () => {
      await pulsar(biblia.descarga.cancelar);
      await pulsar(biblia.descarga.cancelarSi);
    },
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText('0 de 1 libro')).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.descarga.descargar }),
  },
  {
    que: 'guardar dónde va en la Biblia',
    llegar: abrirCapitulo,
    hacer: () => pulsar(biblia.marcas.marcar),
    aviso: errores.cambio,
    intacto: () => expect(screen.getByRole('button', { name: biblia.marcas.marcar })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.marcas.quitarMarcador }),
  },
  {
    que: 'quitar el marcador',
    llegar: async () => {
      await abrirCapitulo();
      await pulsar(biblia.marcas.marcar);
    },
    hacer: () => pulsar(biblia.marcas.quitarMarcador),
    aviso: errores.cambio,
    intacto: () =>
      expect(screen.getByRole('button', { name: biblia.marcas.quitarMarcador })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.marcas.marcar }),
  },
  {
    que: 'subrayar',
    llegar: abrirCapitulo,
    hacer: async () => {
      await abrirPaleta();
      await pulsar(biblia.marcas.estilos.verde);
    },
    aviso: errores.cambio,
    intacto: () => expect(screen.getByText(/Un versículo/)).toBeTruthy(),
    hecho: () =>
      expect(screen.getByText(/Un versículo/)).toHaveStyle({ backgroundColor: expect.anything() }),
  },
  {
    que: 'quitar un subrayado',
    llegar: async () => {
      await abrirCapitulo();
      await abrirPaleta();
      await pulsar(biblia.marcas.estilos.verde);
      await waitFor(() =>
        expect(screen.getByText(/Un versículo/)).toHaveStyle({
          backgroundColor: expect.anything(),
        }),
      );
    },
    hacer: async () => {
      await abrirPaleta();
      await pulsar('Quitar el subrayado: Verde');
    },
    aviso: errores.cambio,
    intacto: () =>
      expect(screen.getByText(/Un versículo/)).toHaveStyle({ backgroundColor: expect.anything() }),
    hecho: () =>
      expect(screen.getByText(/Un versículo/)).not.toHaveStyle({
        backgroundColor: expect.anything(),
      }),
  },
  {
    que: 'añadir un versículo a los favoritos',
    llegar: async () => {
      await abrirCapitulo();
      await abrirPaleta();
    },
    hacer: () => pulsar(biblia.favoritos.anadir),
    aviso: errores.cambio,
    intacto: () =>
      expect(screen.getByRole('button', { name: biblia.favoritos.anadir })).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: biblia.favoritos.quitar }),
  },
  {
    que: 'cambiar una nota de la Biblia',
    llegar: async () => {
      await abrirUnaNotaDeLaBiblia();
      await escribir(biblia.campoNota, 'Volver a leerlo despacio');
    },
    hacer: () => pulsar(biblia.guardarNota),
    aviso: errores.guardar,
    intacto: () => expect(screen.getByDisplayValue('Volver a leerlo despacio')).toBeTruthy(),
    hecho: () => screen.getByRole('button', { name: 'Volver a leerlo despacio' }),
  },
  {
    que: 'eliminar una nota de la Biblia',
    llegar: async () => abrirUnaNotaDeLaBiblia(),
    hacer: () => pulsar(biblia.eliminarNota),
    aviso: errores.eliminar,
    intacto: () => expect(screen.getByDisplayValue('Volver a leerlo')).toBeTruthy(),
    hecho: () => screen.getByText(biblia.sinNotas),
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

  it('organizar la biblioteca', async () => {
    montar(<BibliotecaContenedor />);
    await screen.findByText(biblioteca.sinElementos);

    const espia = jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(lleno);
    await pulsar(biblioteca.organizar);
    expect(await screen.findByText(biblioteca.sinOrganizar)).toBeTruthy();

    espia.mockRestore();
    await pulsar(biblioteca.organizar);
    await esperarQueSeVaya(() => screen.queryByText(biblioteca.sinOrganizar));
  });

  it('el detalle técnico no se enseña nunca', async () => {
    montar(<PlanesContenedor />);
    await screen.findByText(planes.sinPlanes);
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
      fallar: () => pulsar(habitos.marcarHoy),
      ir: () => pulsar(/^Leer un salmo/),
    },
    {
      donde: 'inicio',
      llegar: async () => {
        await conUnHabito();
        montar(
          <InicioContenedor
            alAbrir={() => undefined}
            alAbrirPulso={() => undefined}
            alBuscar={() => undefined}
            alAbrirPorDecidir={() => undefined}
            alAbrirDelDia={() => undefined}
            alVerAgenda={() => undefined}
            alApuntar={() => undefined}
            alSeguir={() => undefined}
            alLeer={() => undefined}
          />,
        );
      },
      fallar: () => casilla('Leer un salmo'),
      ir: () => pulsar(diario.titulo),
      volver: async () => undefined,
    },
    {
      donde: 'memorial',
      llegar: async () => {
        montar(<MemorialContenedor />);
        await pulsar(memorial.nuevo);
        await escribir(memorial.campoTitulo, 'Encontró trabajo');
        await escribir(memorial.campoRelato, 'Después de meses');
        await pulsar(memorial.guardar);
      },
      fallar: () => pulsar(memorial.marcarFavorito),
      ir: () => pulsar('Encontró trabajo'),
    },
    {
      donde: 'sermones',
      llegar: async () => {
        montar(<SermonesContenedor />);
        await pulsar(sermones.acciones.nueva);
        await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermana');
        await pulsar(sermones.guardar);
      },
      fallar: () => casilla('Llamar a mi hermana'),
      ir: () => pulsar(sermones.acciones.nueva),
    },
    {
      donde: 'planes, al abrir un día',
      llegar: empezarPlan,
      fallar: () => pulsar(planes.pausar),
      ir: () => pulsar(planes.continuar),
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
      fallar: () => pulsar(biblia.marcas.marcar),
      ir: () => pulsar(comun.volver),
      volver: async () => {
        await pulsar('Capítulo 1');
        // Mientras carga no hay sitio para el aviso, y parecería que se fue.
        await screen.findByText(/Un versículo/);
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

  it('un día de un plan que no se pudo marcar', async () => {
    await empezarPlan();
    await pulsar(planes.continuar);
    await screen.findByText('Texto del día 1.');
    const arreglar = sinSitio();
    await pulsar(planes.marcarLeido);
    await screen.findByText(errores.guardar);
    arreglar();

    await pulsar(comun.volver);
    await pulsar(planes.continuar);

    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect(screen.queryByText(errores.guardar)).toBeNull();
  });

  it('un cambio del pulso que se dejó como estaba', async () => {
    montar(<PulsoContenedor />);
    await pulsar(pulso.estados.enPaz);
    await pulsar(pulso.guardar);
    await pulsar(pulso.cambiar);
    sinSitio();
    await pulsar(pulso.guardar);
    await screen.findByText(errores.guardar);

    await pulsar(comun.volver);

    expect(await screen.findByText(pulso.hoyRespondiste)).toBeTruthy();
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
    await screen.findByText('Otro plan');
    sinSitio();
    await pulsar(planes.empezar);
    await screen.findByText(errores.cambio);

    await pulsar(planes.continuar);
    await screen.findByText('Texto del día 1.');
    await pulsar(comun.volver);

    expect(await screen.findByText(planes.mios)).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });
});

describe('lo que no se puede abrir no parece vacío', () => {
  it.each([
    { donde: 'diario', pantalla: <DiarioContenedor />, vacio: diario.sinEntradas },
    { donde: 'oración', pantalla: <OracionContenedor />, vacio: oracion.sinPeticiones },
    { donde: 'hábitos', pantalla: <HabitosContenedor />, vacio: habitos.sinHabitos },
    { donde: 'pulso', pantalla: <PulsoContenedor />, vacio: pulso.pregunta },
    { donde: 'planes', pantalla: <PlanesContenedor />, vacio: planes.sinPlanes },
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
  it('un hábito que quizá ya esté hecho no se ofrece para marcar', async () => {
    await conUnHabito();
    const leer = noSeLee('habit_logs');
    montar(<HabitosContenedor />);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByRole('button', { name: habitos.marcarHoy })).toBeNull();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: habitos.marcarHoy })).toBeTruthy();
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
    expect(screen.queryByText(planes.sinPlanes)).toBeNull();
  });

  it('un día cuya reflexión no se puede leer no se abre en blanco', async () => {
    await empezarPlan();
    noSeLee('reading_progress');
    await pulsar(planes.continuar);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByLabelText(planes.reflexion)).toBeNull();

    await pulsar(comun.volver);
    expect(await screen.findByText(planes.mios)).toBeTruthy();
  });

  it('los avances de una petición', async () => {
    montar(<OracionContenedor />);
    await pulsar(oracion.nueva);
    await escribir(oracion.campoTitulo, 'Por el viaje');
    await pulsar(oracion.guardar);
    const leer = noSeLee('prayer_updates');
    await pulsar(/^Por el viaje/);

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(oracion.sinAvances)).toBeNull();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(oracion.sinAvances)).toBeTruthy();
  });

  it('las notas de un capítulo: el texto se sigue leyendo', async () => {
    const leer = noSeLee('bible_notes');
    await abrirCapitulo();

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(biblia.sinNotas)).toBeNull();
    expect(screen.getByText(/Un versículo/)).toBeTruthy();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(biblia.sinNotas)).toBeTruthy();
  });

  it.each([
    ['los subrayados', 'bible_highlights'],
    ['los marcadores', 'bible_bookmarks'],
  ])('%s de un capítulo: el texto se sigue leyendo', async (_que, tabla) => {
    noSeLee(tabla);
    await abrirCapitulo();

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.getByText(/Un versículo/)).toBeTruthy();
  });

  it.each([
    ['lo subrayado', 'bible_highlights', biblia.subrayados.titulo, biblia.subrayados.ninguno],
    ['los favoritos', 'bible_bookmarks', biblia.favoritos.titulo, biblia.favoritos.ninguno],
    ['las notas', 'bible_notes', biblia.misNotas, biblia.notas.ninguna],
  ])('repasar %s', async (_que, tabla, titulo, ninguno) => {
    const leer = noSeLee(tabla);
    montar(<BibliaContenedor />);
    // No se sabe si hay, y callarlo sería decir que no.
    await pulsar(titulo);
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(ninguno)).toBeNull();

    leer();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(ninguno)).toBeTruthy();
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
  it('un avance de oración', async () => {
    await abrirPeticion();
    await escribir(oracion.campoAvance, 'Salieron ayer');
    await pulsar(oracion.guardar);

    await pulsar(/^Por el viaje/);

    expect(await screen.findByText('Salieron ayer')).toBeTruthy();
  });

  it('un avance que ya se guardó no se guarda otra vez al reintentar', async () => {
    await abrirPeticion();
    await escribir(oracion.campoAvance, 'Salieron ayer');
    const registrar = sincronizacion.motor.registrarCambioLocal.bind(sincronizacion.motor);
    const espia = jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockImplementation((cambio) =>
        cambio.tipoEntidad === 'prayers' ? lleno() : registrar(cambio),
      );
    await pulsar(oracion.guardar);
    await screen.findByText(errores.guardar);
    espia.mockRestore();
    await pulsar(oracion.guardar);

    await pulsar(/^Por el viaje/);

    expect(await screen.findAllByText('Salieron ayer')).toHaveLength(1);
  });

  it('una frase destacada de un sermón', async () => {
    montar(<SermonesContenedor />);
    await pulsar(sermones.nuevaNota);
    await escribir(sermones.campoTexto, 'Perdonar cuesta');
    await escribir(sermones.campoDestacado, ' Setenta veces siete ');
    await pulsar(sermones.guardar);

    await pulsar('Perdonar cuesta');

    expect(await screen.findByText('Setenta veces siete')).toBeTruthy();
  });
});
