// Planes de lectura de punta a punta: catálogo, cifrado, motor y pantallas.
//
// Lo que más se vigila aquí es el tono. Un plan de lectura es donde más fácil
// resulta colar una racha, un porcentaje o un «llevas cinco días sin leer», y
// el invariante 12 no admite ninguna de las tres.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { PlanesContenedor } from '../screens/PlanesContenedor';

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
  title: `Día ${numero}`,
  content: `Texto del día ${numero}.`,
  bible_references: [{ libro: 'MAT', capitulo: 6 }],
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
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: servidor,
  });

  mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
    estado: 200,
    filas: ruta.startsWith('/reading_plan_days')
      ? DIAS
      : ruta.startsWith('/reading_plans')
        ? [PLAN]
        : [],
    codigo: null,
  }));
});

const montar = () =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <PlanesContenedor />
    </ProveedorSincronizacion>,
  );

const pulsar = async (texto: string | RegExp) => {
  const boton = await screen.findByText(texto);
  await act(async () => {
    fireEvent.press(boton);
  });
};

/** La flecha de arriba: no tiene texto a la vista, solo nombre. */
const volver = async () => {
  const flecha = await screen.findByRole('button', { name: 'Volver' });
  await act(async () => {
    fireEvent.press(flecha);
  });
};

describe('descubrir y empezar', () => {
  it('el catálogo se enseña con su duración', async () => {
    montar();

    expect(await screen.findByText('Siete días sobre la ansiedad')).toBeTruthy();
    expect(await screen.findByText('7 días')).toBeTruthy();
  });

  it('parte de un estado vacío que no reprocha nada', async () => {
    montar();

    expect(await screen.findByText('Cuando empieces un plan, aparecerá aquí.')).toBeTruthy();
  });

  it('empezar lo mueve a «mis planes» y lo saca de las novedades', async () => {
    montar();
    await pulsar('Empezar este plan');

    expect(await screen.findByText(/Día 1 de 7/)).toBeTruthy();
    // Un plan que ya sigues no se te vuelve a ofrecer como novedad.
    await esperarQueSeVaya(() => screen.queryByText('Empezar este plan'));
  });
});

describe('leer un día', () => {
  it('enseña el pasaje, el texto y las preguntas', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');

    expect(await screen.findByText('MAT 6')).toBeTruthy();
    expect(await screen.findByText('Texto del día 1.')).toBeTruthy();
    expect(await screen.findByText('¿Qué te preocupa hoy?')).toBeTruthy();
  });

  it('dice que la reflexión es opcional', async () => {
    // Una caja de texto sin más se lee como deber.
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');

    expect(await screen.findByText('¿Qué te ha dicho hoy? (opcional)')).toBeTruthy();
  });

  it('marcarlo leído avanza un día y cuenta lo leído', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');
    await pulsar('Marcar como leído');
    await volver();

    expect(await screen.findByText(/Día 2 de 7/)).toBeTruthy();
    // Lo leído, no lo que falta.
    expect(await screen.findByText(/· 1 día leído$/)).toBeTruthy();
  });

  it('la reflexión de un día no se queda escrita en el siguiente', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');
    fireEvent.changeText(await screen.findByLabelText(/Qué te ha dicho hoy/), REFLEXION);

    await pulsar('Marcar como leído');

    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
    expect(screen.getByLabelText(/Qué te ha dicho hoy/).props.value).toBe('');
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
    await pulsar('Empezar este plan');
    await pulsar('Continuar');
    fireEvent.changeText(await screen.findByLabelText(/Qué te ha dicho hoy/), REFLEXION);
    await pulsar('Marcar como leído');
    // Era el último: el plan se queda en él.
    await screen.findByText('Guardar lo que escribí');
    // Y ya está guardada: salir no tiene nada que preguntar.
    await volver();
    await pulsar('Volver a empezarlo');

    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
    await pulsar('Guardar lo que escribí');
    await volver();
    await pulsar('Volver a empezarlo');
    expect(await screen.findByDisplayValue(REFLEXION)).toBeTruthy();
  });

  it('salir con la reflexión a medias pregunta antes', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');
    fireEvent.changeText(await screen.findByLabelText(/Qué te ha dicho hoy/), REFLEXION);

    await volver();

    expect(await screen.findByText('¿Salir sin guardar?')).toBeTruthy();
  });

  it('la reflexión no llega en claro al servidor', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');

    const campo = await screen.findByDisplayValue('');
    await act(async () => {
      fireEvent.changeText(campo, REFLEXION);
    });
    await pulsar('Marcar como leído');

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
    await pulsar('Empezar este plan');
    await pulsar('Continuar');
    await pulsar('Marcar como leído');
    await volver();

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
    await pulsar('Empezar este plan');

    const texto = textoVisible();
    expect(texto.length).toBeGreaterThan(50);
    for (const prohibido of ['al día', 'no pierdas', 'sigue así', 'te queda']) {
      expect(texto).not.toContain(prohibido);
    }
  });
});

describe('dejar un plan a un lado', () => {
  it('pausar y dejarlo están a la vista, no escondidos', async () => {
    // Que cueste encontrarlos empuja a seguir por inercia, y eso es lo
    // contrario de acompañar.
    montar();
    await pulsar('Empezar este plan');

    expect(await screen.findByText('Pausar')).toBeTruthy();
    expect(await screen.findByText('Dejarlo por ahora')).toBeTruthy();
  });

  it('dejarlo no reprocha nada y se puede retomar', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Dejarlo por ahora');

    // El vocabulario no lo trata como un fracaso, y el plan sigue esperando.
    expect(await screen.findByText(/Lo dejaste/)).toBeTruthy();
    expect(await screen.findByText('Tu plan te espera donde lo dejaste.')).toBeTruthy();
    expect(await screen.findByText('Retomar')).toBeTruthy();
  });

  it('retomarlo lo devuelve al día donde estaba', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Continuar');
    await pulsar('Marcar como leído');
    await volver();
    await pulsar('Pausar');
    await pulsar('Retomar');

    // Ni se pierde el sitio ni se penaliza la pausa.
    expect(await screen.findByText('En curso')).toBeTruthy();
    expect(screen.getByText(/Día 2 de 7/)).toBeTruthy();
    expect(await screen.findByText(/· 1 día leído$/)).toBeTruthy();
  });

  it('un plan pausado no ofrece pausarlo otra vez', async () => {
    montar();
    await pulsar('Empezar este plan');
    await pulsar('Pausar');

    await esperarQueSeVaya(() => screen.queryByText('Pausar'));
  });
});

describe('sin conexión', () => {
  const caida = () => mockPeticion.mockImplementation(async () => Promise.reject(new Error('red')));

  it('no se dice que no haya planes en tu idioma', async () => {
    caida();
    montar();

    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
    expect(screen.queryByText(/Todavía no hay planes disponibles/)).toBeNull();
    // Los propios están en el teléfono.
    expect(screen.getByText('Mis planes')).toBeTruthy();
  });

  it('un plan empezado sigue ahí, y dice por qué no tiene título', async () => {
    const { unmount } = montar();
    await pulsar('Empezar este plan');
    await screen.findByText('Continuar');
    unmount();
    caida();
    montar();

    expect(await screen.findByText(/^El título de este plan todavía no está/)).toBeTruthy();
    // Sin el catálogo no se sabe de cuántos días es: decía «Día 1 de 0».
    expect(screen.getByText('Día 1 · 0 días leídos')).toBeTruthy();
    expect(screen.getByText('Continuar')).toBeTruthy();
  });

  it('mientras llega el catálogo no se da por perdido', async () => {
    const { unmount } = montar();
    await pulsar('Empezar este plan');
    await screen.findByText('Continuar');
    unmount();
    mockPeticion.mockImplementation(() => new Promise(() => undefined));
    montar();

    expect(await screen.findByText('Continuar')).toBeTruthy();
    expect(screen.queryByText(/^El título de este plan/)).toBeNull();
  });

  it('el día que no se puede traer deja volver', async () => {
    montar();
    await pulsar('Empezar este plan');
    await screen.findByText('Continuar');
    caida();

    await pulsar('Continuar');
    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();

    await volver();
    expect(await screen.findByText('Mis planes')).toBeTruthy();
  });

  it('sin el catálogo, el plan termina en su último día y no antes', async () => {
    const { unmount } = montar();
    await pulsar('Empezar este plan');
    await screen.findByText('Continuar');
    unmount();
    // Pasa sin conexión, y también al cambiar de idioma: el catálogo que llega
    // es el del nuevo, y el plan que se estaba leyendo no está en él.
    mockPeticion.mockImplementation(({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/reading_plan_days') ? DIAS.slice(0, 2) : [],
      codigo: null,
    }));
    montar();
    await pulsar('Continuar');
    await pulsar('Marcar como leído');

    expect(await screen.findByText('Texto del día 2.')).toBeTruthy();
    await pulsar('Marcar como leído');
    await volver();
    expect(await screen.findByText(/^Lo terminaste/)).toBeTruthy();
  });

  it('un día que ya no está en el plan no se queda cargando para siempre', async () => {
    montar();
    await pulsar('Empezar este plan');
    await screen.findByText('Continuar');
    mockPeticion.mockImplementation(async () => ({ estado: 200, filas: [], codigo: null }));

    await pulsar('Continuar');

    expect(await screen.findByText(/^Este día ya no está en el plan/)).toBeTruthy();
  });
});
