// Planes de lectura de punta a punta: catálogo, cifrado, motor y pantallas.
//
// Lo que más se vigila aquí es el tono. Un plan de lectura es donde más fácil
// resulta colar una racha, un porcentaje o un «llevas cinco días sin leer», y
// el invariante 12 no admite ninguna de las tres.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getNetworkStateAsync, NetworkStateType } from 'expo-network';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import type { PorSeguir } from '@shared/navigation/tipos';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { configuracion } from '@shared/constants/configuracion';
import { guardarCopia } from '@shared/database/copiaDeCuenta';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import es from '@shared/i18n/locales/es.json';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { llaveDePrueba } from '@shared/testing/llave';

import { crearRepositorioPlanesGuardados } from '../repositories/repositorioPlanesGuardados';
import { crearRepositorioSeguimiento } from '../repositories/repositorioSeguimiento';
import { PlanesContenedor } from '../screens/PlanesContenedor';
import { PlanesAlDia } from '../services/PlanesAlDia';
import { planPropioDePrueba } from './planesDePrueba';

const { planes } = es;
const USUARIO = 'usuario-1';
const REFLEXION = 'Me cuesta soltar lo que no puedo cambiar.';
const PLAN = {
  id: 'plan-ansiedad',
  creator_type: 'qfaith',
  title: 'Siete días sobre la ansiedad',
  description: 'Una semana para dejar de cargar solo.',
  language_code: 'es',
  duration_days: 7,
  is_premium: false,
};

const DIAS = [1, 2, 3, 4, 5, 6, 7].map((numero) => ({
  id: `dia-${numero}`,
  plan_id: PLAN.id,
  day_number: numero,
  title: `Paso ${numero}`,
  content: `Texto del día ${numero}.`,
  // El mismo capítulo dos veces: son dos lecturas.
  bible_references: [
    { libro: 'MAT', capitulo: 6 },
    { libro: 'MAT', capitulo: 6, versiculoInicial: 25, versiculoFinal: 34 },
  ],
  reflection_questions: ['¿Qué te preocupa hoy?'],
}));

// El catálogo llega por REST. Se sirve desde aquí, con contenido inventado
// (invariante 15). Se sustituye el cliente entero y no `fetch`: así la prueba
// no depende de que haya configuración de Supabase en el entorno.
const mockPeticion = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: (parametros: unknown) => mockPeticion(parametros),
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: 'a@ejemplo.invalid' }, 'd-1');

  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: servidor,
  });

  mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
    estado: 200,
    filas: ruta.startsWith('/reading_plan_days')
      ? // Los que se piden: para enseñar cómo es un plan bastan los primeros.
        DIAS.slice(0, Number(/day_number=lte\.(\d+)/.exec(ruta)?.[1] ?? DIAS.length))
      : ruta.startsWith('/reading_plans')
        ? [PLAN]
        : [],
    codigo: null,
  }));
});

afterEach(() => act(() => useEstadoSesion.getState().cerrarSesion()));

const alLeer = jest.fn();
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const montar = (porSeguir?: PorSeguir, alRegresar: () => void = () => undefined) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={avisos}>
        <PlanesContenedor porSeguir={porSeguir} alRegresar={alRegresar} alLeer={alLeer} />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

const pulsar = async (texto: string | RegExp) => {
  const boton = await screen.findByText(texto);
  await act(async () => {
    fireEvent.press(boton);
  });
};

/** Lo bastante para que hubiera empezado, o para que se vea lo que queda. */
const unRato = () => act(async () => new Promise((listo) => setTimeout(listo, 50)));

const CAMPO = planes.reflexion;
const MARCAR = planes.propio.plan.marcar;

/** Desde la tarjeta del plan. */
const leerElDia = (dia: number): string => planes.leerElDia.replace('{{dia}}', String(dia));
const abrirElDia = (dia: number): Promise<void> => pulsar(leerElDia(dia));
/** La parada del camino que hay dibujado arriba. */
const parada = (dia: number, cual: 'ahora' | 'leido') =>
  screen.findByRole('button', { name: planes.camino[cual].replace('{{dia}}', String(dia)) });

/** La flecha de arriba: no tiene texto a la vista, solo nombre. */
const volver = async () => {
  const flecha = await screen.findByRole('button', { name: 'Volver' });
  await act(async () => {
    fireEvent.press(flecha);
  });
};
/** Al marcarla se pasa al plan, que enseña cuál es la siguiente. De ahí, a la lista. */
const marcarlo = async () => {
  await pulsar(MARCAR);
  await screen.findByText(planes.propio.plan.todas);
  await volver();
};
/** Uno que ya se leyó, desde su tarjeta de la lista. */
const releer = async (numero: number) => {
  await pulsar(planes.verDiasLeidos);
  await pulsar(planes.propio.plan.todas);
  await pulsar(`Paso ${numero}`);
};

/** Desde su ficha. Se abre el primer día; de ahí se vuelve al plan, y a la lista. */
const empezar = async (titulo = PLAN.title) => {
  await pulsar(titulo);
  await pulsar(planes.empezar);
  await screen.findByText(/^Día 1( de \d+)?$/);
  await volver();
  await screen.findByText(planes.propio.plan.todas);
  await volver();
  await screen.findByText(planes.encontrar.titulo);
};

describe('al cerrar un día', () => {
  it('la lista de planes está donde se dejó', async () => {
    montar();
    await empezar();
    await screen.findByText(leerElDia(1));
    bajarHasta(500);

    await abrirElDia(1);
    await volver();

    await screen.findByText(leerElDia(1));
    expect(seAbrePor()).toBe(500);
  });
});

describe('descubrir y empezar', () => {
  it('en un teléfono nuevo dice que los suyos están por llegar, y no solo ofrece empezar', async () => {
    montar();
    await screen.findByText(PLAN.title);
    expect(screen.queryByText(es.sincronizacion.porTraer.titulo)).toBeNull();

    const { anotarPorTraer } = useEstadoSincronizacion.getState();
    act(() => anotarPorTraer('fallo'));
    expect(screen.getByText(es.sincronizacion.porTraer.fallo)).toBeTruthy();
    act(() => anotarPorTraer(null));
  });

  it('los de la casa están siempre; los de otros se añaden cuando llegan', async () => {
    mockPeticion.mockImplementation(() => new Promise(() => undefined));
    montar();

    expect(await screen.findByText(planes.encontrar.titulo)).toBeTruthy();
    expect(screen.getByText(planes.colecciones.transformacion.titulo)).toBeTruthy();
    // Ni se espera a la red ni se habla de ella: no falta nada.
    await unRato();
    expect(screen.queryByText('Cargando…')).toBeNull();
    expect(screen.queryByText(planes.descubrir.deOtros)).toBeNull();
  });

  it('uno publicado se enseña con su duración, y con quien lo publica', async () => {
    montar();

    expect(await screen.findByText(PLAN.title)).toBeTruthy();
    expect(screen.getByText(planes.descubrir.deOtros)).toBeTruthy();
    expect(screen.getByText('7 días')).toBeTruthy();
  });

  it('en su ficha se ven los primeros días, y ninguno se abre todavía', async () => {
    montar();
    await pulsar(PLAN.title);
    expect(await screen.findByLabelText('Día 1, Paso 1, Mateo 6 y Mateo 6:25-34')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Día/ })).toBeNull();
    await volver();
    expect(await screen.findByText(planes.encontrar.titulo)).toBeTruthy();
  });

  it('al empezar se abre el primer día, y en la lista queda arriba y como seguido', async () => {
    montar();
    await pulsar(PLAN.title);
    await pulsar(planes.empezar);
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    await volver();
    expect(await screen.findByText(planes.propio.plan.todas)).toBeTruthy();
    await volver();

    expect(await screen.findByText(/Día 1 de 7/)).toBeTruthy();
    expect(screen.getByText(`${planes.descubrir.sigue} · 7 días`)).toBeTruthy();
    // Su ficha ya no ofrece empezarlo: lleva a donde se va.
    await act(
      async () => void fireEvent.press(await screen.findByRole('button', { name: PLAN.title })),
    );
    expect(await screen.findByText(planes.seguirConElDia.replace('{{dia}}', '1'))).toBeTruthy();
    expect(screen.queryByText(planes.empezar)).toBeNull();
  });
});

describe('leer un día', () => {
  it('enseña el pasaje, el texto y las preguntas', async () => {
    montar();
    await empezar();
    await abrirElDia(1);

    expect(await screen.findByText('Mateo 6')).toBeTruthy();
    expect(screen.getByText('Mateo 6:25-34')).toBeTruthy();
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    // Cada pregunta con su sitio para contestarla, y al final, hablarlo con Dios y vivirlo.
    expect(await screen.findByLabelText('¿Qué te preocupa hoy?')).toBeTruthy();
    expect(screen.getByText(planes.paraTerminar.ora)).toBeTruthy();
    expect(screen.getByText(planes.paraTerminar.vive)).toBeTruthy();
  });

  it('lo que se contesta a una pregunta queda debajo de ella, y vuelve a su sitio', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText('¿Qué te preocupa hoy?'), 'El trabajo');
    fireEvent.changeText(screen.getByLabelText(CAMPO), REFLEXION);
    await marcarlo();
    await act(async () => void fireEvent.press(await parada(1, 'leido')));

    expect((await screen.findByLabelText('¿Qué te preocupa hoy?')).props.value).toBe('El trabajo');
    expect(screen.getByLabelText(CAMPO).props.value).toBe(REFLEXION);
  });

  it('sus pasajes se pueden leer en la Biblia, sin perder lo escrito', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText(CAMPO), 'A medias');
    await pulsar('Mateo 6:25-34');

    // Con de qué lectura es, para que al final del capítulo se pueda acabar.
    expect(alLeer).toHaveBeenLastCalledWith(
      { libro: 'MAT', capitulo: 6, versiculoInicio: 25, versiculoFin: 34 },
      expect.stringMatching(/:1$/),
    );
    expect(screen.getByLabelText(CAMPO).props.value).toBe('A medias');
  });

  it('dice que la reflexión es opcional', async () => {
    // Una caja de texto sin más se lee como deber.
    montar();
    await empezar();
    await abrirElDia(1);

    await screen.findByLabelText(CAMPO);
    expect(screen.getByText(planes.preguntasDetalle)).toBeTruthy();
    expect(screen.getByText(planes.soloTu)).toBeTruthy();
  });

  it('marcarlo leído avanza un día, y el camino lleva a los que ya se leyeron', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    await marcarlo();

    // De vuelta en la lista, con el día andado: el siguiente está ahí, sin prisa.
    expect(await screen.findByText(leerElDia(2))).toBeTruthy();
    expect(screen.getByText(/^Día 2 de 7 · Mateo 6 y Mateo 6:25-34$/)).toBeTruthy();
    await act(async () => void fireEvent.press(await parada(1, 'leido')));
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    await volver();
    await act(async () => void fireEvent.press(await parada(2, 'ahora')));
    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
  });

  it('la reflexión de un día no se queda escrita en el siguiente', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText(CAMPO), REFLEXION);

    await marcarlo();
    await abrirElDia(2);

    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
    expect(screen.getByLabelText(CAMPO).props.value).toBe('');
  });

  it('un día ya leído enseña lo que se escribió, y no lo borra al volver a guardar', async () => {
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days')
        ? DIAS.slice(0, 1)
        : [{ ...PLAN, duration_days: 1 }],
      codigo: null,
    }));
    montar();
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText(CAMPO), REFLEXION);
    await marcarlo();
    // Era el último: el plan está terminado, y se cuenta lo leído.
    expect(await screen.findByText('Lo terminaste · 1 día leído')).toBeTruthy();
    await releer(1);

    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText(CAMPO), `${REFLEXION} Y más.`);
    await pulsar('Guardar lo que escribí');
    await esperarQueSeVaya(() => screen.queryByText('Guardar lo que escribí'));
    await volver();
    await pulsar('Paso 1');
    expect(await screen.findByDisplayValue(`${REFLEXION} Y más.`)).toBeTruthy();
  });

  it('salir con la reflexión a medias pregunta antes', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText(CAMPO), REFLEXION);

    await volver();

    expect(await screen.findByText('¿Salir sin guardar?')).toBeTruthy();
  });

  it('la reflexión no llega en claro al servidor', async () => {
    montar();
    await empezar();
    await abrirElDia(1);

    const campo = await screen.findByLabelText(CAMPO);
    await act(async () => {
      fireEvent.changeText(campo, REFLEXION);
    });
    await marcarlo();

    await act(async () => {
      await sincronizacion.motor.sincronizar();
    });

    const enElServidor = JSON.stringify(servidor.filas());
    expect(enElServidor).not.toContain(REFLEXION);
    expect(enElServidor).not.toContain('soltar');
  });
});

/**
 * Solo lo que una persona llega a leer.
 *
 * Serializar el árbol entero metía en la comparación los estilos y los
 * nombres de las propiedades, y eso da falsos positivos: un `width: '100%'`
 * hacía fallar la prueba de que la pantalla no habla de porcentajes. Mirar el
 * texto es lo que la prueba dice que hace, y además es más estricto, porque
 * ya no puede pasar por casualidad gracias a un nombre de propiedad.
 */
function textoVisible(): string {
  const partes: string[] = [];
  const recorrer = (nodo: unknown): void => {
    if (typeof nodo === 'string') {
      partes.push(nodo);
      return;
    }
    if (Array.isArray(nodo)) {
      nodo.forEach(recorrer);
      return;
    }
    if (typeof nodo !== 'object' || nodo === null) return;
    const elemento = nodo as { children?: unknown; props?: Record<string, unknown> };
    // La etiqueta de accesibilidad también la «lee» quien usa un lector de
    // pantalla, así que cuenta como algo que la pantalla dice.
    const etiqueta = elemento.props?.accessibilityLabel;
    if (typeof etiqueta === 'string') partes.push(etiqueta);
    recorrer(elemento.children);
  };
  recorrer(screen.toJSON());
  return partes.join(' ').toLowerCase();
}

describe('lo que la pantalla nunca dice', () => {
  it('no habla de rachas, de días perdidos ni de porcentajes', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    await marcarlo();
    await screen.findByText(leerElDia(2));

    // Un plan es un acompañamiento, no un marcador (invariante 12).
    const texto = textoVisible();
    // Y que haya texto, o esto pasaría en una pantalla en blanco.
    expect(texto.length).toBeGreaterThan(50);
    for (const prohibido of ['racha', 'seguidos', 'perdid', 'pendientes', '%', 'faltan']) {
      expect(texto).not.toContain(prohibido);
    }
  });

  it('no urge a nadie a ponerse al día', async () => {
    montar();
    await empezar();

    const texto = textoVisible();
    expect(texto.length).toBeGreaterThan(50);
    for (const prohibido of [
      'ponte al día',
      'ponerte al día',
      'no pierdas',
      'sigue así',
      'te queda',
    ]) {
      expect(texto).not.toContain(prohibido);
    }
  });
});

describe('dejar un plan a un lado', () => {
  it('pausar y dejarlo están a la vista, no escondidos', async () => {
    // Que cueste encontrarlos empuja a seguir por inercia, y eso es lo
    // contrario de acompañar.
    montar();
    await empezar();

    expect(await screen.findByText('Pausar')).toBeTruthy();
    expect(await screen.findByText(planes.abandonar)).toBeTruthy();
  });

  it('dejarlo no reprocha nada y se puede retomar', async () => {
    montar();
    await empezar();
    await pulsar(planes.abandonar);

    // El vocabulario no lo trata como un fracaso, y el plan sigue esperando.
    expect(await screen.findByText(planes.parado.abandoned)).toBeTruthy();
    expect(screen.queryByText(planes.abandonar)).toBeNull();
    await pulsar('Retomar');
    expect(await screen.findByText(leerElDia(1))).toBeTruthy();
  });

  it('seguir leyéndolo ya es retomarlo', async () => {
    montar();
    await empezar();
    await pulsar('Pausar');
    await screen.findByText(planes.parado.paused);
    await act(async () => void fireEvent.press(await parada(1, 'ahora')));
    await marcarlo();

    expect(await screen.findByText('Pausar')).toBeTruthy();
    expect(screen.queryByText(planes.parado.paused)).toBeNull();
  });

  it('retomarlo lo devuelve al día donde estaba', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    await marcarlo();
    await pulsar('Pausar');
    await pulsar('Retomar');

    // Ni se pierde el sitio ni se penaliza la pausa.
    expect(await screen.findByText(leerElDia(2))).toBeTruthy();
    expect(screen.getByText(/^Día 2 de 7/)).toBeTruthy();
    expect(await parada(1, 'leido')).toBeTruthy();
  });

  it('uno que se dejó se puede empezar de nuevo, y lo escrito antes sigue ahí', async () => {
    montar();
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText(CAMPO), REFLEXION);
    await marcarlo();
    await pulsar(planes.abandonar);

    // Las dos cosas: seguir donde se dejó, o desde el principio.
    expect(await screen.findByText('Retomar')).toBeTruthy();
    await pulsar('Volver a empezarlo');
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect((await screen.findByLabelText(CAMPO)).props.value).toBe('');
    await volver();

    expect(await screen.findByText(/^Día 1 de 7/)).toBeTruthy();
    // La de antes ya no se retoma: hay otra en marcha. Se relee.
    expect(screen.getByText(planes.parado.deOtraVez)).toBeTruthy();
    expect(screen.queryByText('Retomar')).toBeNull();
    await releer(1);
    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
  });

  it('de uno que se dejó sin leer nada basta con retomarlo', async () => {
    montar();
    await empezar();
    await pulsar(planes.abandonar);

    expect(await screen.findByText('Retomar')).toBeTruthy();
    expect(screen.queryByText('Volver a empezarlo')).toBeNull();
  });

  it('un plan pausado no ofrece pausarlo otra vez', async () => {
    montar();
    await empezar();
    await pulsar('Pausar');

    await esperarQueSeVaya(() => screen.queryByText('Pausar'));
  });
});

describe('un plan terminado', () => {
  afterEach(() => jest.restoreAllMocks());

  const deUnDia = (publicados: readonly unknown[] = DIAS.slice(0, 1)) =>
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days') ? publicados : [{ ...PLAN, duration_days: 1 }],
      codigo: null,
    }));
  const terminarlo = async () => {
    await empezar();
    await abrirElDia(1);
    fireEvent.changeText(await screen.findByLabelText(CAMPO), REFLEXION);
    await marcarlo();
    await screen.findByText(/^Lo terminaste · .* leídos?$/);
  };
  const campo = () => screen.getByLabelText(CAMPO).props.value as string;

  it('se vuelve a empezar desde el primer día, sin red, y lo de antes sigue ahí', async () => {
    deUnDia();
    montar();
    await terminarlo();
    mockPeticion.mockImplementation(async () => Promise.reject(new Error('red')));

    await pulsar('Volver a empezarlo');

    // Se abre directamente, y en blanco.
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect(await screen.findByText(MARCAR)).toBeTruthy();
    expect(campo()).toBe('');
    await volver();

    // Dos vueltas: la de ahora y la que ya se hizo.
    expect(await screen.findByText(/^Día 1 de 1/)).toBeTruthy();
    expect(screen.getByText('Lo terminaste · 1 día leído')).toBeTruthy();
    // Con una en curso no se ofrece empezar otra.
    expect(screen.queryByText('Volver a empezarlo')).toBeNull();

    await releer(1);
    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
  });

  it('se puede repetir más de una vez, siempre desde la última', async () => {
    deUnDia();
    montar();
    await terminarlo();
    await pulsar('Volver a empezarlo');
    await marcarlo();

    await waitFor(() => expect(screen.getAllByText('Lo terminaste · 1 día leído')).toHaveLength(2));
    expect(screen.getAllByText('Volver a empezarlo')).toHaveLength(1);

    await pulsar('Volver a empezarlo');
    await screen.findByText(MARCAR);
    await volver();
    expect(await screen.findByText(/^Día 1 de 1/)).toBeTruthy();
    expect(screen.getAllByText('Lo terminaste · 1 día leído')).toHaveLength(2);
  });

  it('si la segunda vuelta se dejó, se retoma esa en vez de empezar otra', async () => {
    deUnDia();
    montar();
    await terminarlo();
    await pulsar('Volver a empezarlo');
    await screen.findByText(MARCAR);
    await volver();
    await pulsar(planes.abandonar);

    expect(await screen.findByText('Retomar')).toBeTruthy();
    expect(screen.queryByText('Volver a empezarlo')).toBeNull();
  });

  it('se puede repetir aunque se esté leyendo otro, y uno que aún no ha bajado', async () => {
    const seguimiento = crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
    const { id } = await seguimiento.empezar(PLAN.id);
    await seguimiento.completarDia({ inscripcionId: id, numero: 1, totalDias: 1 });
    await seguimiento.empezar('otro-plan');
    mockPeticion.mockImplementation(async () => Promise.reject(new Error('red')));
    montar();

    expect(await screen.findByText(leerElDia(1))).toBeTruthy();
    expect(screen.getByText('Volver a empezarlo')).toBeTruthy();
  });

  it('mientras se guarda no se puede pulsar otra vez', async () => {
    deUnDia();
    montar();
    await terminarlo();
    let soltar = (): void => undefined;
    const espera = new Promise<void>((listo) => (soltar = listo));
    const deVerdad = sincronizacion.almacen.guardar;
    jest.spyOn(sincronizacion.almacen, 'guardar').mockImplementation(async (registro) => {
      await espera;
      return deVerdad(registro);
    });
    await pulsar('Volver a empezarlo');

    const boton = await screen.findByRole('button', { name: 'Empezando…' });
    expect(boton.props.accessibilityState).toMatchObject({ disabled: true });

    // Se deja terminar: una acción a medias mantendría vivo el proceso.
    soltar();
    expect(await screen.findByText(MARCAR)).toBeTruthy();
  });

  it('de uno que ya no se publica no se ofrece repetir lo que no se puede leer', async () => {
    deUnDia();
    montar();
    await terminarlo();
    expect(screen.getByText('Volver a empezarlo')).toBeTruthy();
    screen.unmount();
    // Retirado: el título se queda y los días se van.
    await crearRepositorioPlanesGuardados({
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    }).guardar({
      plan: {
        id: PLAN.id,
        autor: 'qfaith',
        titulo: PLAN.title,
        descripcion: '',
        idioma: 'es',
        dias: 1,
        esDePago: false,
      },
      dias: [],
      descargadoEn: new Date().toISOString(),
    });
    montar();

    expect(await screen.findByText('Ver los días leídos')).toBeTruthy();
    expect(screen.queryByText('Volver a empezarlo')).toBeNull();
  });
});

describe('un plan que cambia mientras se lee', () => {
  const publicar = (dias: readonly unknown[], duracion: number) =>
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days') ? dias : [{ ...PLAN, duration_days: duracion }],
      codigo: null,
    }));
  /** En otro teléfono se leyó el primero, y aquí llega lo que haya publicado ahora. */
  const conElPrimeroLeido = async () => {
    const seguimiento = crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
    const { id } = await seguimiento.empezar(PLAN.id);
    await seguimiento.completarDia({
      inscripcionId: id,
      numero: 1,
      totalDias: 7,
      reflexion: REFLEXION,
    });
  };

  it('acortado, se puede terminar', async () => {
    publicar(DIAS.slice(0, 1), 1);
    await conElPrimeroLeido();
    montar();
    await abrirElDia(2);

    expect(await screen.findByText(planes.sinMasDias)).toBeTruthy();
    await pulsar(planes.terminarElPlan);
    expect(await screen.findByText(planes.propio.fin.mensaje)).toBeTruthy();
    await volver();

    // Con lo que se leyó de verdad.
    expect(await screen.findByText('Lo terminaste · 1 día leído')).toBeTruthy();
  });

  it('retirado sin haber llegado a este teléfono, también', async () => {
    mockPeticion.mockImplementation(async () => ({ estado: 200, filas: [], codigo: null }));
    await conElPrimeroLeido();
    montar();
    await abrirElDia(2);
    await pulsar(planes.terminarElPlan);

    expect(await screen.findByText('Lo terminaste · 1 día leído')).toBeTruthy();
  });

  it('si solo falta ese día, se sigue por el siguiente que haya', async () => {
    publicar([DIAS[0], ...DIAS.slice(3)], 7);
    await conElPrimeroLeido();
    montar();
    await abrirElDia(2);
    await pulsar(planes.seguirConElDia.replace('{{dia}}', '4'));

    expect(await screen.findByText('Texto del día 4.')).toBeTruthy();
    await volver();
    expect(await screen.findByText(leerElDia(4))).toBeTruthy();
  });

  it('si no se pudo guardar, se dice y se puede volver a intentar', async () => {
    publicar(DIAS.slice(0, 1), 1);
    await conElPrimeroLeido();
    montar();
    await abrirElDia(2);
    await screen.findByText(planes.terminarElPlan);
    const guardar = jest
      .spyOn(sincronizacion.almacen, 'guardar')
      .mockRejectedValue(new Error('sin sitio'));
    await pulsar(planes.terminarElPlan);

    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    guardar.mockRestore();
    await pulsar(planes.terminarElPlan);
    expect(await screen.findByText(planes.propio.fin.mensaje)).toBeTruthy();
  });
});

describe('releer los días anteriores', () => {
  afterEach(() => jest.restoreAllMocks());

  const seguimiento = () =>
    crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  /** Leídos los dos primeros, y abierto el tercero. */
  const enElTercero = async () => {
    const { id } = await seguimiento().empezar(PLAN.id);
    for (const numero of [1, 2]) {
      await seguimiento().completarDia({
        inscripcionId: id,
        numero,
        totalDias: 7,
        reflexion: `Lo del día ${numero}`,
      });
    }
    montar();
    await abrirElDia(3);
    await screen.findByText('Texto del día 3.');
    return id;
  };
  const corregir = (texto: string) => fireEvent.changeText(screen.getByLabelText(CAMPO), texto);

  it('se va hacia atrás y se vuelve, y cada día enseña lo suyo', async () => {
    await enElTercero();
    expect(screen.getByText('Día 3 de 7')).toBeTruthy();
    expect(screen.queryByText(/Leído$/)).toBeNull();
    // Lo que viene se abre leyendo, no pasando páginas.
    expect(screen.queryByText('Día siguiente')).toBeNull();

    await pulsar('Día anterior');
    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
    expect(screen.getByText('Día 2 de 7 · Leído')).toBeTruthy();
    expect(screen.getByDisplayValue('Lo del día 2')).toBeTruthy();
    // Releer no pide nada.
    expect(screen.queryByText(MARCAR)).toBeNull();
    expect(screen.queryByText('Guardar lo que escribí')).toBeNull();

    await pulsar('Día anterior');
    expect(await screen.findByDisplayValue('Lo del día 1')).toBeTruthy();
    expect(screen.queryByText('Día anterior')).toBeNull();

    await pulsar('Día siguiente');
    await pulsar('Día siguiente');
    expect(await screen.findByText('Texto del día 3.')).toBeTruthy();
    // De vuelta en el suyo, marcarlo sigue llevando al siguiente.
    await marcarlo();
    expect(await screen.findByText(leerElDia(4))).toBeTruthy();
  });

  it('corregir lo escrito no mueve el plan ni cambia cuándo se leyó', async () => {
    const id = await enElTercero();
    const [antes] = await seguimiento().diasDe(id);
    await pulsar('Día anterior');
    await pulsar('Día anterior');
    await screen.findByDisplayValue('Lo del día 1');

    corregir('Lo entiendo mejor ahora');
    await pulsar('Guardar lo que escribí');

    // Se guarda y uno se queda donde estaba.
    await esperarQueSeVaya(() => screen.queryByText('Guardar lo que escribí'));
    expect(screen.getByText('Día 1 de 7 · Leído')).toBeTruthy();
    expect((await seguimiento().diasDe(id))[0]).toEqual({
      ...antes,
      reflexion: 'Lo entiendo mejor ahora',
    });
    await volver();
    expect(await screen.findByText(leerElDia(3))).toBeTruthy();
  });

  it('corregirlo dos veces seguidas no pregunta por lo que se acaba de guardar', async () => {
    const id = await enElTercero();
    await pulsar('Día anterior');
    await pulsar('Día anterior');
    await screen.findByDisplayValue('Lo del día 1');

    for (const texto of ['Lo entiendo mejor ahora', 'Y ahora, mejor todavía']) {
      corregir(texto);
      await pulsar('Guardar lo que escribí');
      await esperarQueSeVaya(() => screen.queryByText('Guardar lo que escribí'));
    }

    expect((await seguimiento().diasDe(id))[0]?.reflexion).toBe('Y ahora, mejor todavía');
    expect(await sincronizacion.motor.conflictosPendientes()).toEqual([]);
  });

  it('mientras se guarda la corrección, el botón lo dice y espera', async () => {
    await enElTercero();
    await pulsar('Día anterior');
    await screen.findByText('Texto del día 2.');
    let soltar = (): void => undefined;
    const espera = new Promise<void>((listo) => (soltar = listo));
    const deVerdad = sincronizacion.almacen.guardar;
    jest.spyOn(sincronizacion.almacen, 'guardar').mockImplementation(async (registro) => {
      await espera;
      return deVerdad(registro);
    });
    corregir('Otra cosa');
    await pulsar('Guardar lo que escribí');

    const boton = () => screen.queryByRole('button', { name: planes.guardarReflexion });
    await waitFor(() =>
      expect(boton()?.props.accessibilityState).toMatchObject({ disabled: true, busy: true }),
    );

    // Se deja terminar: una acción a medias mantendría vivo el proceso.
    soltar();
    await esperarQueSeVaya(boton);
  });

  it('cambiar de día con algo a medias pregunta antes', async () => {
    await enElTercero();
    fireEvent.changeText(screen.getByLabelText(CAMPO), REFLEXION);

    await pulsar('Día anterior');
    expect(await screen.findByText('¿Salir sin guardar?')).toBeTruthy();
    await pulsar('Seguir editando');
    expect(screen.getByDisplayValue(REFLEXION)).toBeTruthy();

    await pulsar('Día anterior');
    await pulsar('Salir sin guardar');
    expect(await screen.findByDisplayValue('Lo del día 2')).toBeTruthy();

    corregir('A medias');
    await pulsar('Día siguiente');
    expect(await screen.findByText('¿Salir sin guardar?')).toBeTruthy();
  });

  it('un aviso de un día no se queda puesto en otro', async () => {
    await enElTercero();
    const lleno = jest
      .spyOn(sincronizacion.almacen, 'guardar')
      .mockRejectedValue(new Error('disk is full'));
    const alDia2 = async () => {
      await pulsar('Día anterior');
      await screen.findByText('Texto del día 2.');
      expect(screen.queryByText(/^No pudimos guardar/)).toBeNull();
    };

    await pulsar(MARCAR);
    expect(await screen.findByText(/^No pudimos guardar/)).toBeTruthy();
    await alDia2();

    corregir('Otra cosa');
    await pulsar('Guardar lo que escribí');
    expect(await screen.findByText(/^No pudimos guardar/)).toBeTruthy();
    await pulsar('Día siguiente');
    await pulsar('Salir sin guardar');
    await screen.findByText('Texto del día 3.');
    expect(screen.queryByText(/^No pudimos guardar/)).toBeNull();
    expect(lleno).toHaveBeenCalledTimes(2);
  });

  it('un plan terminado se relee desde el primer día hasta el último', async () => {
    const { id } = await seguimiento().empezar(PLAN.id);
    for (const { day_number: numero } of DIAS) {
      await seguimiento().completarDia({ inscripcionId: id, numero, totalDias: 7 });
    }
    montar();
    await releer(1);

    for (const { content } of DIAS.slice(0, -1)) {
      expect(await screen.findByText(content)).toBeTruthy();
      await pulsar('Día siguiente');
    }
    expect(await screen.findByText('Texto del día 7.')).toBeTruthy();
    expect(screen.queryByText('Día siguiente')).toBeNull();
  });

  it('un hueco se puede leer después, sin que el plan se mueva', async () => {
    // El teléfono va por el tercero porque se leyó en otro, y el segundo no ha llegado.
    const id = await enElTercero();
    screen.unmount();
    await sincronizacion.motor.registrarEliminacionLocal(
      'reading_progress',
      seguimiento().idDelDia(id, 2),
    );
    montar();
    await abrirElDia(3);
    await pulsar('Día anterior');
    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();

    await marcarlo();

    expect(await screen.findByText(leerElDia(3))).toBeTruthy();
    await act(async () => void fireEvent.press(await parada(2, 'leido')));
    expect(await screen.findByText('Día 2 de 7 · Leído')).toBeTruthy();
  });

  it('lo que no se puede abrir se dice, y no se puede escribir encima', async () => {
    const id = await enElTercero();
    screen.unmount();
    const dia = await sincronizacion.almacen.obtener(
      'reading_progress',
      seguimiento().idDelDia(id, 2),
    );
    if (dia === null) throw new Error('No se guardó');
    await sincronizacion.almacen.guardar({
      ...dia,
      sobre: { ...dia.sobre, keyId: 'una-clave-de-antes' },
    });
    montar();
    await abrirElDia(3);
    await pulsar('Día anterior');

    expect(await screen.findByText(/^Lo que escribiste este día no se puede abrir/)).toBeTruthy();
    expect(screen.getByText('Texto del día 2.')).toBeTruthy();
    expect(screen.queryByLabelText(CAMPO)).toBeNull();
  });

  it('de un día retirado del plan queda lo que se escribió', async () => {
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days') ? DIAS.slice(2) : [PLAN],
      codigo: null,
    }));
    const id = await enElTercero();
    await pulsar('Día anterior');

    expect(await screen.findByText(/^Este día ya no está en el plan/)).toBeTruthy();
    expect(screen.getByText('Lo del día 2')).toBeTruthy();
    // Y no corta el paso a los demás.
    await pulsar('Día anterior');
    expect(await screen.findByText('Lo del día 1')).toBeTruthy();
    screen.unmount();

    // Donde no se escribió nada no queda un título sin nada debajo.
    await seguimiento().reescribirReflexion({ inscripcionId: id, numero: 2, reflexion: '' });
    montar();
    await abrirElDia(3);
    await pulsar('Día anterior');
    expect(await screen.findByText(/^Este día ya no está en el plan/)).toBeTruthy();
    expect(screen.queryByText('Lo que escribiste')).toBeNull();
  });
});

describe('lo que se deja a medias', () => {
  afterEach(() => jest.restoreAllMocks());

  const { borradores, salida } = es;
  const seguimiento = () =>
    crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  const aMedias = () => sincronizacion.almacen.listarBorradores();
  const sinNadaAMedias = () => waitFor(async () => expect(await aMedias()).toEqual([]));
  const campo = () => screen.findByLabelText(CAMPO);
  const escribir = async (texto: string) => void fireEvent.changeText(await campo(), texto);
  const escrito = async (): Promise<string> => (await campo()).props.value;
  /** El sistema cierra la aplicación con algo escrito y sin guardar. */
  const dejar = async (): Promise<void> => {
    screen.unmount();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
  };
  /** Leído el primero, y abierto el segundo. */
  const enElSegundo = async (): Promise<string> => {
    const { id } = await seguimiento().empezar(PLAN.id);
    await seguimiento().completarDia({
      inscripcionId: id,
      numero: 1,
      totalDias: 7,
      reflexion: 'Lo del día 1',
    });
    montar();
    await abrirElDia(2);
    await screen.findByText('Texto del día 2.');
    return id;
  };

  it('vuelve en su día y en ningún otro, y al guardarlo deja de estar a medias', async () => {
    await enElSegundo();
    await escribir(REFLEXION);
    await dejar();
    expect(JSON.stringify(await aMedias())).not.toContain('soltar');

    montar();
    await abrirElDia(2);
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe(REFLEXION);
    await marcarlo();
    await abrirElDia(3);

    expect(await screen.findByText('Texto del día 3.')).toBeTruthy();
    expect(await escrito()).toBe('');
    expect(screen.queryByText(borradores.recuperado)).toBeNull();
    await sinNadaAMedias();
    await pulsar('Día anterior');
    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
  });

  it('salir sin guardar lo suelta', async () => {
    await enElSegundo();
    await escribir(REFLEXION);
    await dejar();
    montar();
    await abrirElDia(2);
    await screen.findByText(borradores.recuperado);

    await pulsar('Día anterior');
    await pulsar(salida.salir);

    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    await sinNadaAMedias();
    await pulsar('Día siguiente');
    await screen.findByText('Texto del día 2.');
    expect(await escrito()).toBe('');
  });

  it('una corrección a medias vuelve, y guardada ya no pregunta al salir', async () => {
    await enElSegundo();
    await pulsar('Día anterior');
    await screen.findByText('Texto del día 1.');
    await escribir('Lo del día 1, con más');
    await dejar();

    montar();
    await abrirElDia(2);
    await pulsar('Día anterior');
    expect(await screen.findByDisplayValue('Lo del día 1, con más')).toBeTruthy();
    await pulsar('Guardar lo que escribí');
    await esperarQueSeVaya(() => screen.queryByText('Guardar lo que escribí'));
    await sinNadaAMedias();

    // Se sigue en el mismo día: lo que se añada después también cuenta.
    await escribir('Lo del día 1, con más todavía');
    expect(await screen.findByText('Guardar lo que escribí')).toBeTruthy();
    await escribir('Lo del día 1, con más');
    await volver();
    expect(screen.queryByText(salida.titulo)).toBeNull();
    expect(await screen.findByText(leerElDia(2))).toBeTruthy();
  });

  it('se va derecho al día que era, y si es el de ahora se avanza al marcarlo', async () => {
    const id = await enElSegundo();
    await pulsar('Día anterior');
    await screen.findByText('Texto del día 1.');
    await escribir('Lo del día 1, con más');
    await dejar();
    montar({ clave: `${id}:1` });
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect(await escrito()).toBe('Lo del día 1, con más');
    await pulsar('Guardar lo que escribí');
    await sinNadaAMedias();
    expect(screen.getByText('Texto del día 1.')).toBeTruthy();
    screen.unmount();

    montar({ clave: `${id}:2` });
    await screen.findByText('Texto del día 2.');
    await escribir(REFLEXION);
    await dejar();
    montar({ clave: `${id}:2` });
    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
    await marcarlo();
    expect(await screen.findByText(leerElDia(3))).toBeTruthy();
  });

  it('un día encontrado al buscar vuelve a la búsqueda al cerrarlo', async () => {
    const id = await enElSegundo();
    screen.unmount();
    const alRegresar = jest.fn();
    montar({ clave: `${id}:1`, regresar: true }, alRegresar);
    await screen.findByText('Texto del día 1.');
    expect(alRegresar).not.toHaveBeenCalled();
    await volver();
    expect(alRegresar).toHaveBeenCalledTimes(1);
  });

  it('si no se pudo guardar, la copia se queda', async () => {
    const id = await enElSegundo();
    await escribir(REFLEXION);
    await dejar();
    montar({ clave: `${id}:2` });
    await screen.findByText(borradores.recuperado);
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));

    await pulsar(MARCAR);

    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(await escrito()).toBe(REFLEXION);
    expect(await aMedias()).toHaveLength(1);
  });

  it('si el plan ya no está, se puede leer lo escrito y quitarlo', async () => {
    // Quien lo quitó fue otro teléfono, con esto todavía sin guardar en este.
    const id = await enElSegundo();
    await escribir(REFLEXION);
    await dejar();
    await seguimiento().retirar(id);

    montar({ clave: `${id}:2` });
    expect(await screen.findByText(REFLEXION)).toBeTruthy();
    expect(screen.getByText(/^Este día ya no está en el plan/)).toBeTruthy();
    expect(screen.queryByText('Día anterior')).toBeNull();
    expect(screen.queryByText(MARCAR)).toBeNull();

    await pulsar(borradores.descartar);
    await sinNadaAMedias();
    await esperarQueSeVaya(() => screen.queryByText(REFLEXION));
    await volver();
    expect(await screen.findByText(planes.encontrar.titulo)).toBeTruthy();
  });

  it('en un día que ya no se abre se ve lo de a medias, sin poder pisar lo otro', async () => {
    const id = await enElSegundo();
    await pulsar('Día anterior');
    await screen.findByText('Texto del día 1.');
    await escribir('Lo del día 1, con más');
    await dejar();
    const dia = await sincronizacion.almacen.obtener(
      'reading_progress',
      seguimiento().idDelDia(id, 1),
    );
    if (dia === null) throw new Error('No se guardó');
    await sincronizacion.almacen.guardar({
      ...dia,
      sobre: { ...dia.sobre, keyId: 'una-clave-de-antes' },
    });

    montar({ clave: `${id}:1` });

    expect(await screen.findByText('Lo del día 1, con más')).toBeTruthy();
    expect(screen.getByText(/^Lo que escribiste este día no se puede abrir/)).toBeTruthy();
    expect(screen.queryByText('Guardar lo que escribí')).toBeNull();
    // Y salir no pregunta por algo que no se puede guardar.
    await volver();
    expect(await screen.findByText(leerElDia(2))).toBeTruthy();
    expect(await aMedias()).toHaveLength(1);
  });
});

describe('sin conexión', () => {
  afterEach(() => jest.restoreAllMocks());

  const caida = () => mockPeticion.mockImplementation(async () => Promise.reject(new Error('red')));
  /** Lo empieza con red y no vuelve a abrir la pantalla hasta perderla. */
  const empezarYSalir = async () => {
    const { unmount } = montar();
    await empezar();
    await screen.findByText(leerElDia(1));
    await waitFor(async () => expect(await descargas()).toHaveLength(1));
    unmount();
  };
  const descargas = () => sincronizacion.almacen.listarDescargas('reading_plans');

  it('están todos los de la casa, y no se dice que falle nada', async () => {
    caida();
    montar();

    expect(await screen.findByText(planes.colecciones.transformacion.titulo)).toBeTruthy();
    await unRato();
    expect(screen.queryByText(/^No pudimos abrir esta parte/)).toBeNull();
  });

  it('un plan empezado se lee entero, con su título, sin haber abierto ningún día', async () => {
    await empezarYSalir();
    caida();
    montar();

    expect(await screen.findByText(PLAN.title)).toBeTruthy();
    expect(screen.getByText(/^Día 1 de 7/)).toBeTruthy();
    expect(screen.queryByText(/^Este plan todavía no está/)).toBeNull();

    for (const { day_number: numero, content } of DIAS.slice(0, 3)) {
      await abrirElDia(numero);
      expect(await screen.findByText(content)).toBeTruthy();
      expect(screen.getByText('¿Qué te preocupa hoy?')).toBeTruthy();
      await marcarlo();
    }
    expect(await screen.findByText(leerElDia(4))).toBeTruthy();
  });

  it('uno a medida se lee como los demás, y al recordarlo está lo escrito', async () => {
    caida();
    const seguimiento = crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
    await seguimiento.crearPropio(
      planPropioDePrueba({ nombre: 'Rut con mi madre', lecturas: ['RUT 1-2', 'RUT 3-4'] }),
    );
    montar();
    const abrir = async (cual: RegExp) =>
      act(async () => void fireEvent.press(await screen.findByRole('button', { name: cual })));

    // El suyo está entero aunque el catálogo no haya llegado.
    expect(await screen.findByText('Rut con mi madre')).toBeTruthy();
    expect(screen.getByText('Rut 1–2')).toBeTruthy();
    expect(screen.getByText(/^Hoy · Unos \d+ minutos$/)).toBeTruthy();

    // «Leer» abre la Biblia por donde se va; la lectura, por dentro, está en el plan.
    await pulsar(planes.propio.tarjeta.leer);
    expect(alLeer).toHaveBeenLastCalledWith(
      expect.objectContaining({ libro: 'RUT', capitulo: 1 }),
      expect.stringMatching(/:1$/),
    );
    await pulsar(planes.propio.tarjeta.verPlan);
    await abrir(/^Rut 1–2/);
    await pulsar('Rut 2');
    expect(alLeer).toHaveBeenLastCalledWith(
      expect.objectContaining({ libro: 'RUT', capitulo: 2 }),
      expect.stringMatching(/:1$/),
    );
    fireEvent.changeText(screen.getByLabelText(planes.preguntasDeSiempre.recordar), REFLEXION);
    await pulsar(MARCAR);
    await abrir(/^Rut 3–4/);
    await pulsar(MARCAR);

    // Al terminarlo, lo escrito está a la vista.
    expect(await screen.findByText(planes.propio.fin.mensaje)).toBeTruthy();
    expect(screen.getByText(REFLEXION)).toBeTruthy();
  });

  it('al cambiar de idioma el plan conserva su título y no se da por terminado', async () => {
    await empezarYSalir();
    // El catálogo es el del idioma nuevo, y este plan no está en él.
    mockPeticion.mockImplementation(async () => ({ estado: 200, filas: [], codigo: null }));
    montar();

    expect(await screen.findByText(PLAN.title)).toBeTruthy();
    await abrirElDia(1);
    await marcarlo();
    await abrirElDia(2);
    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
  });

  it('el plan termina en su último día', async () => {
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days')
        ? DIAS.slice(0, 2)
        : [{ ...PLAN, duration_days: 2 }],
      codigo: null,
    }));
    montar();
    await empezar();
    await abrirElDia(1);
    await marcarlo();
    await abrirElDia(2);
    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
    await marcarlo();

    expect(await screen.findByText(/^Lo terminaste · .* leídos?$/)).toBeTruthy();
  });

  it('si no llegó a bajar, se dice, y se baja al volver la red', async () => {
    const { unmount } = montar();
    await pulsar(PLAN.title);
    await screen.findByLabelText(/^Día 1, Paso 1/);
    const conRed = mockPeticion.getMockImplementation();
    caida();
    await pulsar(planes.empezar);
    // Empezado queda, aunque no haya llegado nada que leer.
    await screen.findByText(/^No pudimos abrir esta parte/);
    unmount();
    montar();

    expect(await screen.findByText(/^Este plan todavía no está en este dispositivo/)).toBeTruthy();
    // Sin el plan no se sabe de cuántos días es: decía «Día 1 de 0».
    expect(screen.getByText('Día 1')).toBeTruthy();

    await abrirElDia(1);
    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
    await volver();
    await abrirElDia(1);

    mockPeticion.mockImplementation(conRed);
    await pulsar('Reintentar');
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
  });

  it('mientras está bajando no se da por perdido', async () => {
    montar();
    await pulsar(PLAN.title);
    await screen.findByLabelText(/^Día 1, Paso 1/);
    mockPeticion.mockImplementation(() => new Promise(() => undefined));
    await pulsar(planes.empezar);
    await screen.findByText('Cargando…');
    await volver();

    // El título ya se conocía por el catálogo.
    expect(await screen.findByText(leerElDia(1))).toBeTruthy();
    expect(screen.getAllByText(PLAN.title).length).toBeGreaterThan(0);
    screen.unmount();
    montar();
    expect(await screen.findByText(leerElDia(1))).toBeTruthy();
    expect(screen.queryByText(/^Este plan todavía no está/)).toBeNull();

    await abrirElDia(1);
    await unRato();
    expect(screen.getByText('Cargando…')).toBeTruthy();
    expect(screen.queryByText(/^Este día ya no está/)).toBeNull();
  });

  it('un día que ya no está en el plan no se queda cargando para siempre', async () => {
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days') ? [] : [PLAN],
      codigo: null,
    }));
    montar();
    await empezar();
    await abrirElDia(1);

    expect(await screen.findByText(planes.sinMasDias)).toBeTruthy();
  });

  it('lo que ya está se lee aunque ponerlo al día tarde o no salga', async () => {
    await empezarYSalir();
    // Toda copia es vieja: siempre se intenta poner al día.
    jest.replaceProperty(configuracion.descargas, 'vigenciaMs', -1);
    const leerlo = async () => {
      montar();
      await abrirElDia(1);
      expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
      await unRato();
      expect(screen.getByText('Texto del día 1.')).toBeTruthy();
      expect(screen.queryByText(/^No pudimos abrir esta parte/)).toBeNull();
      screen.unmount();
    };

    mockPeticion.mockImplementation(() => new Promise(() => undefined));
    await leerlo();
    caida();
    await leerlo();
  });

  it('empezar otro plan también lo baja', async () => {
    const otro = { ...PLAN, id: 'plan-perdon', title: 'Aprender a perdonar' };
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days') ? DIAS : [PLAN, otro],
      codigo: null,
    }));
    montar();
    await empezar();
    await waitFor(async () => expect(await descargas()).toHaveLength(1));
    await empezar(otro.title);

    await waitFor(async () => expect(await descargas()).toHaveLength(2));
  });

  it('si el teléfono no deja leer la copia, no se dice que el día no exista', async () => {
    await empezarYSalir();
    // Quien baja los planes la encuentra; quien los enseña, no.
    const deVerdad = sincronizacion.almacen.listarDescargas;
    const listar = jest
      .spyOn(sincronizacion.almacen, 'listarDescargas')
      .mockRejectedValueOnce(new Error('disco'))
      .mockImplementationOnce(deVerdad)
      .mockRejectedValue(new Error('disco'));
    montar();
    await abrirElDia(1);

    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
    listar.mockImplementation(deVerdad);
    await pulsar('Reintentar');
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
  });

  it('en el teléfono no queda escrito qué plan es', async () => {
    await empezarYSalir();

    const [copia] = await descargas();
    expect(JSON.stringify(copia)).not.toContain(PLAN.title);
    expect(JSON.stringify(copia)).not.toContain('Texto del día');
    expect(copia?.sobre.encryptedPayload.length).toBeGreaterThan(100);
  });
});

describe('bajarlos sin entrar en su pantalla', () => {
  const ajustes = (cambio: Record<string, unknown> = {}) =>
    guardarCopia('ajustes', USUARIO, {
      fila: { cloud_backup_enabled: true, wifi_only_downloads: false, ...cambio },
      cambios: {},
    });
  const alDia = () =>
    renderizar(
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={async () => sincronizacion}
        sincronizarEnSegundoPlano={false}
      >
        <PlanesAlDia />
      </ProveedorSincronizacion>,
    );
  /** Una inscripción que ha llegado de otro teléfono: aquí no hay copia. */
  const deOtroTelefono = () =>
    crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    }).empezar(PLAN.id);
  const bajados = async () =>
    (await sincronizacion.almacen.listarDescargas('reading_plans')).length;
  beforeEach(async () => {
    await deOtroTelefono();
  });
  afterEach(() => jest.restoreAllMocks());

  it('en un teléfono recién estrenado llegan solos', async () => {
    await ajustes();
    alDia();

    await waitFor(async () => expect(await bajados()).toBe(1));
  });

  it('si no pudo, lo vuelve a intentar sin que nadie lo pida', async () => {
    jest.replaceProperty(configuracion.sincronizacion, 'intervaloMs', 40);
    await ajustes();
    mockPeticion.mockRejectedValueOnce(new Error('red'));
    alDia();

    await waitFor(async () => expect(await bajados()).toBe(1));
    // Y con todo ya aquí, deja de pedir.
    const pedidas = mockPeticion.mock.calls.length;
    await act(async () => new Promise((listo) => setTimeout(listo, 150)));
    expect(mockPeticion).toHaveBeenCalledTimes(pedidas);
  });

  it('con «solo con wifi», si la hay', async () => {
    await ajustes({ wifi_only_downloads: true });
    alDia();

    await waitFor(async () => expect(await bajados()).toBe(1));
  });

  it('con «solo con wifi» y datos móviles, espera', async () => {
    jest
      .mocked(getNetworkStateAsync)
      .mockResolvedValueOnce({ type: NetworkStateType.CELLULAR, isConnected: true });
    await ajustes({ wifi_only_downloads: true });
    alDia();
    await unRato();

    expect(mockPeticion).not.toHaveBeenCalled();
  });

  it('con la copia en la nube apagada no se pide nada', async () => {
    await ajustes({ cloud_backup_enabled: false });
    alDia();
    await unRato();

    expect(mockPeticion).not.toHaveBeenCalled();
  });

  it('bloqueada no se pide nada', async () => {
    await ajustes();
    useEstadoSesion.getState().bloquear();
    alDia();
    await unRato();

    expect(mockPeticion).not.toHaveBeenCalled();
  });
});
