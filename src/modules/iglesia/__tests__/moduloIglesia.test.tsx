// Recorrido del módulo Iglesia por pantalla.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type {
  FilaEvento,
  FilaIglesia,
  FilaInscripcion,
  FilaMembresia,
  FilaMentoria,
  RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';
import { ErrorApp } from '@shared/errores/erroresApp';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';

import { IglesiaContenedor } from '../screens/IglesiaContenedor';

const MARTA = 'usuario-marta';

const IGLESIA: FilaIglesia = {
  id: 'iglesia-1',
  name: 'Iglesia de prueba',
  slug: 'iglesia-de-prueba',
  description: null,
  city: 'Madrid',
  country_code: 'ES',
};

let membresias: FilaMembresia[];
let eventos: FilaEvento[];
let inscripciones: FilaInscripcion[];
let mentorias: FilaMentoria[];

function repositorio(): RepositorioIglesia {
  return {
    buscarPorCodigo: async (slug) => (slug === IGLESIA.slug ? IGLESIA : null),
    misMembresias: async () => membresias,
    iglesiasPorId: async (ids) => (ids.includes(IGLESIA.id) ? [IGLESIA] : []),
    solicitarIngreso: async ({ iglesiaId, usuarioId }) => {
      const nueva: FilaMembresia = {
        id: 'membresia-1',
        church_id: iglesiaId,
        user_id: usuarioId,
        role: 'visitor',
        membership_status: 'pending',
        joined_at: null,
      };
      membresias = [...membresias, nueva];
      return nueva;
    },
    abandonar: async ({ membresiaId }) => {
      membresias = membresias.map((fila) =>
        fila.id === membresiaId ? { ...fila, membership_status: 'left' } : fila,
      );
      return membresias.find((fila) => fila.id === membresiaId) ?? null;
    },
    grupos: async () => [],
    eventos: async () => eventos,
    misInscripciones: async () => inscripciones,
    inscribirse: async ({ eventoId, usuarioId }) => {
      const nueva: FilaInscripcion = {
        id: 'inscripcion-1',
        event_id: eventoId,
        user_id: usuarioId,
        status: 'registered',
      };
      inscripciones = [...inscripciones, nueva];
      return nueva;
    },
    anularInscripcion: async ({ eventoId }) => {
      inscripciones = inscripciones.filter((fila) => fila.event_id !== eventoId);
      return null;
    },
    mentorias: async () => mentorias,
    terminarMentoria: async ({ mentoriaId }) => {
      mentorias = mentorias.map((fila) =>
        fila.id === mentoriaId ? { ...fila, status: 'ended' } : fila,
      );
      return null;
    },
    sermones: async () => [],
    compartir: async () => {
      throw new Error('no usado en este recorrido');
    },
    comparticionesDe: async () => [],
    revocar: async () => null,
    recibidas: async () => [],
  };
}

beforeEach(() => {
  membresias = [];
  eventos = [];
  inscripciones = [];
  mentorias = [];
  useEstadoSesion
    .getState()
    .abrirSesion({ id: MARTA, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

const montar = (cambios: Partial<RepositorioIglesia> = {}) =>
  renderizar(<IglesiaContenedor repositorio={{ ...repositorio(), ...cambios }} />);

const conMembresiaActiva = () => {
  membresias = [
    {
      id: 'membresia-1',
      church_id: IGLESIA.id,
      user_id: MARTA,
      role: 'member',
      membership_status: 'active',
      joined_at: '2026-01-01T00:00:00.000Z',
    },
  ];
};

describe('la garantía', () => {
  it('se lee antes de decidir nada, no en un aviso legal', async () => {
    montar();

    expect(
      await screen.findByText(/nunca puede ver tu diario, tus oraciones privadas/),
    ).toBeTruthy();
  });

  it('el estado vacío no presiona para unirse a nada', async () => {
    montar();

    // «nada de lo tuyo depende de esto» es la frase que importa: sin iglesia
    // la aplicación sigue siendo entera.
    expect(await screen.findByText(/nada de lo tuyo depende de esto/)).toBeTruthy();
  });
});

describe('unirse', () => {
  it('un código que no existe lo dice, y no deja nada a medias', async () => {
    montar();

    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), 'no-existe');
    fireEvent.press(screen.getByRole('button', { name: 'Buscar por código' }));

    expect(await screen.findByText('No hay ninguna iglesia con ese código.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Solicitar unirme' })).toBeNull();
  });

  it('la solicitud queda pendiente: unirse no es un acto unilateral', async () => {
    montar();

    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), 'iglesia-de-prueba');
    fireEvent.press(screen.getByRole('button', { name: 'Buscar por código' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Solicitar unirme' }));

    expect(await screen.findByText(/Tu solicitud está pendiente/)).toBeTruthy();
  });

  it('escribir otro código descarta el resultado anterior', async () => {
    // Sin esto se podría acabar solicitando entrar en una iglesia distinta de
    // la que se acaba de teclear.
    montar();

    const campo = await screen.findByLabelText('Código de la iglesia');
    fireEvent.changeText(campo, 'iglesia-de-prueba');
    fireEvent.press(screen.getByRole('button', { name: 'Buscar por código' }));
    await screen.findByRole('button', { name: 'Solicitar unirme' });

    fireEvent.changeText(campo, 'otra-cosa');

    expect(screen.queryByRole('button', { name: 'Solicitar unirme' })).toBeNull();
  });

  it('salir de la iglesia no necesita el permiso de nadie', async () => {
    conMembresiaActiva();
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Salir de esta iglesia' }));

    await waitFor(() => expect(membresias[0]?.membership_status).toBe('left'));
  });
});

describe('eventos', () => {
  beforeEach(() => {
    conMembresiaActiva();
    eventos = [
      {
        id: 'evento-1',
        church_id: IGLESIA.id,
        title: 'Vigilia de oración',
        description: null,
        location: 'Salón principal',
        starts_at: '2026-09-01T19:00:00.000Z',
        ends_at: null,
        capacity: null,
        registration_required: true,
        status: 'scheduled',
      },
    ];
  });

  it('apuntarse y desapuntarse funciona en los dos sentidos', async () => {
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Apuntarme' }));
    await waitFor(() => expect(inscripciones).toHaveLength(1));

    fireEvent.press(await screen.findByRole('button', { name: 'Ya no puedo ir' }));
    await waitFor(() => expect(inscripciones).toHaveLength(0));
  });
});

describe('acompañamiento', () => {
  it('dice exactamente qué ve el mentor, y «nada» cuando no ve nada', async () => {
    conMembresiaActiva();
    mentorias = [
      {
        id: 'mentoria-1',
        mentor_user_id: 'elisa',
        mentee_user_id: MARTA,
        status: 'active',
        // Permisos inventados que nadie respalda con una política.
        permissions: { diario: true, todo: true },
      },
    ];
    montar();

    expect(await screen.findByText('Alguien te acompaña')).toBeTruthy();
    expect(screen.getByText('No ve nada tuyo.')).toBeTruthy();
  });

  it('terminar el acompañamiento es cosa de una sola persona', async () => {
    conMembresiaActiva();
    mentorias = [
      {
        id: 'mentoria-1',
        mentor_user_id: 'elisa',
        mentee_user_id: MARTA,
        status: 'active',
        permissions: { oracionesCompartidas: true },
      },
    ];
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Terminar' }));

    await waitFor(() => expect(mentorias[0]?.status).toBe('ended'));
  });
});

describe('cuando no hay conexión', () => {
  const SIN_CONEXION = /^Parece que no hay conexión/;
  /** Falla mientras no se diga lo contrario. */
  const red = { caida: true };
  const conRed =
    <P extends readonly unknown[], R>(de: (...args: P) => Promise<R>) =>
    async (...args: P): Promise<R> => {
      if (red.caida) {
        throw new ErrorApp({
          codigo: 'RED_NO_DISPONIBLE',
          categoria: 'conectividad',
          claveMensaje: 'errores.sinConexion',
          puedeReintentarse: true,
        });
      }
      return de(...args);
    };
  const pulsar = async (nombre: string): Promise<void> =>
    void fireEvent.press(await screen.findByRole('button', { name: nombre }));

  beforeEach(() => {
    red.caida = true;
    eventos = [
      {
        id: 'evento-1',
        church_id: IGLESIA.id,
        title: 'Vigilia de oración',
        description: null,
        location: null,
        starts_at: '2026-09-01T19:00:00.000Z',
        ends_at: null,
        capacity: null,
        registration_required: true,
        status: 'scheduled',
      },
    ];
    mentorias = [
      {
        id: 'mentoria-1',
        mentor_user_id: 'elisa',
        mentee_user_id: MARTA,
        status: 'active',
        permissions: { oracionesCompartidas: true },
      },
    ];
  });

  it('no poder buscar no es que no exista', async () => {
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    const campo = await screen.findByLabelText('Código de la iglesia');
    fireEvent.changeText(campo, IGLESIA.slug);
    await pulsar('Buscar por código');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText('No hay ninguna iglesia con ese código.')).toBeNull();

    red.caida = false;
    await pulsar('Buscar por código');
    expect(await screen.findByRole('button', { name: 'Solicitar unirme' })).toBeTruthy();
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('una búsqueda que falla no deja en pantalla lo que dio la anterior', async () => {
    red.caida = false;
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), 'no-existe');
    await pulsar('Buscar por código');
    await screen.findByText('No hay ninguna iglesia con ese código.');

    red.caida = true;
    await pulsar('Buscar por código');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText('No hay ninguna iglesia con ese código.')).toBeNull();
  });

  it('escribir otro código quita el aviso', async () => {
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    const campo = await screen.findByLabelText('Código de la iglesia');
    fireEvent.changeText(campo, IGLESIA.slug);
    await pulsar('Buscar por código');
    await screen.findByText(SIN_CONEXION);

    fireEvent.changeText(campo, 'otra');

    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('un código mal escrito dice qué le pasa', async () => {
    montar();
    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), 'con espacios !');
    await pulsar('Buscar por código');

    expect(await screen.findByText('Ese código no tiene la forma correcta.')).toBeTruthy();
    expect(screen.queryByText('No hay ninguna iglesia con ese código.')).toBeNull();
  });

  it('pedir unirse conserva la iglesia encontrada para repetirlo', async () => {
    montar({ solicitarIngreso: conRed(repositorio().solicitarIngreso) });
    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), IGLESIA.slug);
    await pulsar('Buscar por código');
    await pulsar('Solicitar unirme');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    red.caida = false;
    await pulsar('Solicitar unirme');
    expect(await screen.findByText(/Tu solicitud está pendiente/)).toBeTruthy();
  });

  it.each([
    { boton: 'Salir de esta iglesia', metodo: 'abandonar' },
    { boton: 'Apuntarme', metodo: 'inscribirse' },
    { boton: 'Terminar', metodo: 'terminarMentoria' },
  ] as const)('«$boton» se avisa y no parece hecho', async ({ boton, metodo }) => {
    conMembresiaActiva();
    montar({ [metodo]: conRed(repositorio()[metodo] as () => Promise<never>) });
    await pulsar(boton);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.getByRole('button', { name: boton })).toBeTruthy();

    red.caida = false;
    await pulsar(boton);
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: boton }));
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('no se le dice «no perteneces a ninguna» a quien no se ha podido preguntar', async () => {
    conMembresiaActiva();
    montar({ misMembresias: conRed(repositorio().misMembresias) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(/Todavía no perteneces/)).toBeNull();

    red.caida = false;
    await pulsar('Reintentar');
    expect(await screen.findByText('Iglesia de prueba')).toBeTruthy();
  });

  it.each([
    { que: 'los eventos', metodo: 'eventos', vacio: 'No hay eventos anunciados.' },
    {
      que: 'los acompañamientos',
      metodo: 'mentorias',
      vacio: 'No tienes ningún acompañamiento activo.',
    },
  ] as const)('$que sin traer no son que no haya', async ({ metodo, vacio }) => {
    conMembresiaActiva();
    montar({ [metodo]: conRed(repositorio()[metodo] as () => Promise<never>) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(vacio)).toBeNull();
    // Lo demás sigue sirviendo.
    expect(screen.getByText('Iglesia de prueba')).toBeTruthy();

    red.caida = false;
    await pulsar('Reintentar');
    await esperarQueSeVaya(() => screen.queryByText(SIN_CONEXION));
  });

  it('los grupos sin traer también se dicen', async () => {
    conMembresiaActiva();
    montar({ grupos: conRed(repositorio().grupos) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
  });
});
