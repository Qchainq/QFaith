// Recorrido del módulo de Sermones con el almacén, el motor y el cifrado
// reales, y un repositorio de Iglesia inyectado para los sermones publicados.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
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
import type {
  FilaMembresia,
  FilaSermon,
  RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { diaDe, fechaLegible } from '@shared/i18n/fechas';
import { elegirDia } from '@shared/testing/calendario';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import type { PorSeguir } from '@shared/navigation/tipos';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { claveDeAccion } from '../models/sermon';
import { SermonesContenedor } from '../screens/SermonesContenedor';

/** El interruptor de avisos del Perfil, y su silencio. */
const mockPerfil = { ajustes: {} as object };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));
const AJUSTES = {
  notificaciones: true,
  detalleNotificacion: 'generico',
  silencioDesde: 22 * 60,
  silencioHasta: 7 * 60,
  maxEspiritualesAlDia: 3,
  maxResumenesAlDia: 1,
  maxPromocionalesALaSemana: 1,
  aceptaPromocionales: false,
};

const USUARIO = 'usuario-1';
const SERMON: FilaSermon = {
  id: 'sermon-1',
  church_id: 'iglesia-1',
  title: 'Sobre el perdón',
  speaker_name: 'Pablo',
  sermon_date: '2026-08-30',
  public_summary: 'Un recorrido por Mateo 18.',
  bible_references: ['Mateo 18:21-35'],
  audio_path: null,
  video_url: null,
  publication_status: 'published',
};

const MEMBRESIA: FilaMembresia = {
  id: 'membresia-1',
  church_id: 'iglesia-1',
  user_id: USUARIO,
  role: 'member',
  membership_status: 'active',
  joined_at: '2026-01-01T00:00:00.000Z',
  display_name: 'Marta',
};

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;

const repositorioIglesia = (): RepositorioIglesia => {
  const iglesia = crearIglesiaEnMemoria();
  iglesia.datos.membresias.push(MEMBRESIA);
  iglesia.datos.sermones.push(SERMON);
  return iglesia.para(USUARIO).iglesia;
};

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  mockPerfil.ajustes = AJUSTES;
  telefono = puertoDePrueba('sinDecidir');
  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });

  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;

const alLeer = jest.fn();
const modulo = (cambios: Partial<RepositorioIglesia> = {}, porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      <SermonesContenedor
        repositorioIglesia={{ ...repositorioIglesia(), ...cambios }}
        porSeguir={porSeguir}
        alLeer={alLeer}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

const montar = (cambios: Partial<RepositorioIglesia> = {}) => renderizar(modulo(cambios));

describe('la promesa del módulo', () => {
  it('dice que la nota es privada antes de que nadie escriba', async () => {
    montar();

    // Es lo que permite tomar notas con libertad durante una predicación.
    expect(
      await screen.findByText('Lo que anotes aquí es tuyo. Ni el pastor que predicó puede leerlo.'),
    ).toBeTruthy();
  });
});

describe('sermones publicados', () => {
  it('muestra el que publicó la iglesia', async () => {
    montar();

    expect(await screen.findByText('Sobre el perdón')).toBeTruthy();
    expect(screen.getByText(/Pablo/)).toBeTruthy();
  });

  it('se puede escribir una nota sobre él, y queda atada al sermón', async () => {
    montar();
    await screen.findByText('Sobre el perdón');

    // El primer botón de escribir es el del sermón; el segundo, el de notas
    // sueltas.
    fireEvent.press(screen.getAllByRole('button', { name: 'Escribir una nota' })[0]!);
    fireEvent.changeText(
      await screen.findByLabelText('¿Qué te llevas de aquí?'),
      'Tengo que hablar con mi hermano.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(async () =>
      expect((await sincronizacion.almacen.listar('sermon_notes'))[0]?.metadatos.sermon_id).toBe(
        'sermon-1',
      ),
    );
  });
});

describe('los pasajes de un sermón', () => {
  it('el que se entiende se puede leer, y el que no se enseña como lo escribieron', async () => {
    const sermon = { ...SERMON, bible_references: ['Mateo 18:21-35', 'Todo el libro de Rut'] };
    montar({ sermones: async () => [sermon] });

    fireEvent.press(await screen.findByRole('button', { name: 'Mateo 18:21-35' }));
    expect(alLeer).toHaveBeenCalledWith({
      libro: 'MAT',
      capitulo: 18,
      versiculoInicio: 21,
      versiculoFin: 35,
    });
    expect(screen.getByText('Todo el libro de Rut')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Todo el libro de Rut' })).toBeNull();
  });
});

describe('notas sueltas', () => {
  it('se puede escribir sin que haya ningún sermón detrás', async () => {
    montar();
    await screen.findByText('Sobre el perdón');

    fireEvent.press(screen.getAllByRole('button', { name: 'Escribir una nota' })[1]!);
    fireEvent.changeText(await screen.findByLabelText('¿Qué te llevas de aquí?'), 'Un apunte');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Un apunte')).toBeTruthy();
  });

  it('una nota vacía no guarda nada y lo dice sin reprochar', async () => {
    montar();
    await screen.findByText('Sobre el perdón');

    fireEvent.press(screen.getAllByRole('button', { name: 'Escribir una nota' })[1]!);
    fireEvent.changeText(await screen.findByLabelText('¿Qué te llevas de aquí?'), '   ');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Escribe algo antes de guardar.')).toBeTruthy();
  });
});

describe('lo que te propusiste', () => {
  it('se añade, se marca y se puede desmarcar', async () => {
    montar();
    await screen.findByText('Sobre el perdón');

    fireEvent.press(screen.getByRole('button', { name: 'Añadir algo que quieras hacer' }));
    fireEvent.changeText(await screen.findByLabelText('¿Qué vas a hacer?'), 'Llamar a mi hermano');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Llamar a mi hermano')).toBeTruthy();

    fireEvent.press(screen.getByRole('checkbox', { name: 'Llamar a mi hermano' }));
    // Al marcarla desaparece de las pendientes: la lista no acumula deudas.
    await esperarQueSeVaya(() => screen.queryByText('Llamar a mi hermano'));

    // Pero está donde lo que ya se hizo, por si se marcó sin querer.
    fireEvent.press(await screen.findByRole('button', { name: 'Ver lo que ya hiciste (1)' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Llamar a mi hermano', checked: true }));
    expect(
      await screen.findByRole('checkbox', { name: 'Llamar a mi hermano', checked: false }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /lo que ya hiciste/ })).toBeNull();
  });

  /** Se propone algo para mañana y lo deja sin guardar. */
  const proponerse = async (manana: string): Promise<void> => {
    fireEvent.press(await screen.findByRole('button', { name: 'Añadir algo que quieras hacer' }));
    fireEvent.changeText(await screen.findByLabelText('¿Qué vas a hacer?'), 'Llamar a mi hermano');
    elegirDia('¿Para cuándo?', manana);
  };
  const enUnosDias = (dias: number): string =>
    diaDe(new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString());

  it('se recuerda ese mismo día, y si se cambia el día cambia el aviso', async () => {
    montar();
    await proponerse(enUnosDias(1));
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
    const cuando = (dias: number): string =>
      `Te avisaremos una sola vez: el ${fechaLegible(enUnosDias(dias), 'es')} a las 08:00.`;
    expect(await screen.findByText(cuando(1))).toBeTruthy();
    elegirDia('¿Para cuándo?', enUnosDias(2));
    expect(await screen.findByText(cuando(2))).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Llamar a mi hermano' }));
    expect(telefono.telefono.preguntas).toBe(1);
    expect(await screen.findByText(cuando(2))).toBeTruthy();
    expect((await screen.findByLabelText('Recordármelo')).props.value).toBe(true);
  });

  it('se puede corregir y eliminar', async () => {
    montar();
    await proponerse(enUnosDias(1));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Llamar a mi hermano' }));
    fireEvent.changeText(await screen.findByDisplayValue('Llamar a mi hermano'), 'Visitarle');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    // La misma, y no otra al lado.
    fireEvent.press(await screen.findByRole('button', { name: 'Visitarle' }));
    expect(screen.queryByText('Llamar a mi hermano')).toBeNull();
    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));
    expect(await screen.findByText('No tienes nada pendiente.')).toBeTruthy();
    // Va a la papelera: no se borra.
    await expect(sincronizacion.almacen.listarEliminados()).resolves.toMatchObject([
      { tipoEntidad: 'sermon_actions' },
    ]);
  });

  it('de lo ya hecho no se ofrece recordar nada', async () => {
    montar();
    await proponerse(enUnosDias(1));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    fireEvent.press(await screen.findByRole('checkbox', { name: 'Llamar a mi hermano' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Ver lo que ya hiciste (1)' }));
    fireEvent.press(screen.getByRole('button', { name: 'Llamar a mi hermano' }));
    expect(await screen.findByDisplayValue('Llamar a mi hermano')).toBeTruthy();
    expect(screen.queryByLabelText('Recordármelo')).toBeNull();
  });

  it('tocar el aviso la abre; si ya no existe, lo dice', async () => {
    const vista = montar();
    await proponerse(enUnosDias(1));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: 'Llamar a mi hermano' });
    const [guardada] = await sincronizacion.almacen.listar('sermon_actions');

    vista.rerender(modulo({}, { clave: claveDeAccion(guardada!.id) }));
    expect(await screen.findByDisplayValue('Llamar a mi hermano')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    vista.rerender(modulo({}, { clave: claveDeAccion('borrada') }));
    expect(await screen.findByText('Eso ya no está disponible.')).toBeTruthy();
    expect(screen.queryByLabelText('¿Qué vas a hacer?')).toBeNull();
  });

  it('se le puede poner un día, elegido en el calendario', async () => {
    const manana = diaDe(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
    montar();
    await screen.findByText('Sobre el perdón');
    fireEvent.press(screen.getByRole('button', { name: 'Añadir algo que quieras hacer' }));
    fireEvent.changeText(await screen.findByLabelText('¿Qué vas a hacer?'), 'Llamar a mi hermano');
    elegirDia('¿Para cuándo?', manana);
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText(fechaLegible(manana, 'es'))).toBeTruthy();
  });

  it('el estado vacío no reprocha nada', async () => {
    montar();

    expect(await screen.findByText('No tienes nada pendiente.')).toBeTruthy();
  });
});

describe('lo que ve el servidor', () => {
  it('nada de la nota viaja legible', async () => {
    montar();
    await screen.findByText('Sobre el perdón');

    fireEvent.press(screen.getAllByRole('button', { name: 'Escribir una nota' })[1]!);
    fireEvent.changeText(
      await screen.findByLabelText('¿Qué te llevas de aquí?'),
      'Me sentí señalado y creo que con razón.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Me sentí señalado y creo que con razón.');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('señalado');
    expect(crudo).not.toContain('razón');
    expect(crudo).toContain('sermon_notes');
  });
});

describe('sin conexión', () => {
  const sinRed = async (): Promise<never> => Promise.reject(new Error('sin red'));

  it.each([{ misMembresias: sinRed }, { sermones: sinRed }])(
    'no se dice que la iglesia no haya publicado nada (%#)',
    async (cambios) => {
      montar(cambios);

      expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
      expect(screen.queryByText(/todavía no ha publicado/)).toBeNull();
    },
  );

  it('la nota de un sermón que no se ha podido traer sigue a la vista', async () => {
    const { unmount } = montar();
    await screen.findByText('Sobre el perdón');
    fireEvent.press(screen.getAllByRole('button', { name: 'Escribir una nota' })[0]!);
    fireEvent.changeText(await screen.findByLabelText('¿Qué te llevas de aquí?'), 'Setenta veces');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Setenta veces');
    unmount();

    montar({ sermones: sinRed });

    expect(await screen.findByText('Setenta veces')).toBeTruthy();
  });
});
