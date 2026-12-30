// El recorrido completo, montado: un hábito con recordatorio acaba siendo un
// aviso programado en el sistema.
//
// Las piezas se prueban por separado en sus archivos. Esto comprueba lo otro,
// que es lo que se rompe en silencio: que **están conectadas**. Un servicio
// impecable al que no llama nadie pasa todas sus pruebas y no programa nada,
// y eso es exactamente lo que pasaba antes de este archivo.
import { act, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AppState } from 'react-native';

import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import type { Ajustes } from '@modules/perfil/models/perfil';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import type {
  AvisoProgramable,
  PuertoNotificaciones,
} from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';
import { Texto } from '@shared/components/Texto';
import { llaveDePrueba } from '@shared/testing/llave';

import { AvisosAlDia } from '../services/AvisosAlDia';
import { ProveedorNotificaciones } from '../services/contextoNotificaciones';

const USUARIO = 'usuario-1';

/** Lo que el perfil devuelve. Solo hace falta el interruptor. */
const mockAjustes = jest.fn();
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => mockAjustes(),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));

jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => ({ estado: 200, filas: [], codigo: null }),
    comoError: () => new Error('sin red'),
  }),
}));

/** Los ajustes que el perfil devolvería, con lo discreto por defecto. */
const AJUSTES: Pick<
  Ajustes,
  | 'notificaciones'
  | 'detalleNotificacion'
  | 'silencioDesde'
  | 'silencioHasta'
  | 'maxEspiritualesAlDia'
  | 'maxResumenesAlDia'
  | 'maxPromocionalesALaSemana'
  | 'aceptaPromocionales'
> = {
  notificaciones: true,
  detalleNotificacion: 'generico',
  silencioDesde: 22 * 60,
  silencioHasta: 7 * 60,
  maxEspiritualesAlDia: 3,
  maxResumenesAlDia: 1,
  maxPromocionalesALaSemana: 1,
  aceptaPromocionales: false,
};

async function montar(parametros: {
  /** `undefined`: este teléfono todavía no los ha recibido. */
  readonly notificacionesActivas: boolean | undefined;
  readonly puerto: PuertoNotificaciones;
  readonly almacen: AlmacenLocal;
  readonly ajustes?: Partial<typeof AJUSTES>;
  /** Con servidor se sincroniza al montar, como en la aplicación. */
  readonly remoto?: ServidorEnMemoria;
}) {
  const activas = parametros.notificacionesActivas;
  mockAjustes.mockReturnValue({
    data:
      activas === undefined
        ? undefined
        : { ...AJUSTES, notificaciones: activas, ...parametros.ajustes },
  });

  const sincronizacion = crearSincronizacionDePrueba({
    almacen: parametros.almacen,
    usuarioId: USUARIO,
    remoto: parametros.remoto ?? crearServidorEnMemoria(),
  });

  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={parametros.remoto !== undefined}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(parametros.puerto)}>
        <AvisosAlDia />
        <Texto nivel="texto">montado</Texto>
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
}

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

/** Guarda un hábito de verdad, pasando por su repositorio. */
async function crearHabito(parametros: {
  readonly almacen: AlmacenLocal;
  readonly titulo: string;
  readonly hora: string | null;
  /** Con servidor, además se sube: es el otro teléfono de la persona. */
  readonly remoto?: ServidorEnMemoria;
}): Promise<void> {
  const motor = crearMotorSincronizacion({
    almacen: parametros.almacen,
    remoto: parametros.remoto ?? crearServidorEnMemoria(),
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });
  const repositorio = crearRepositorioHabitos({
    motor,
    almacen: parametros.almacen,
    usuarioId: USUARIO,
    claveHabito: () => claveDeDominio('habito'),
    claveHash: () => clavesDerivadas().claveHash,
  });

  await repositorio.guardar({
    titulo: parametros.titulo,
    descripcion: '',
    categoria: null,
    frecuencia: 'daily',
    configuracion: { dias: [] },
    fechaInicio: '2026-01-01',
    recordatorioActivo: parametros.hora !== null,
    horaRecordatorio: parametros.hora,
  });
  if (parametros.remoto !== undefined) await motor.sincronizar();
}

describe('un hábito con recordatorio acaba programado', () => {
  it('con las notificaciones activas', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');

    await waitFor(() => expect(programados.size).toBe(1));
  });

  it('y con el interruptor apagado no se programa nada', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({ notificacionesActivas: false, puerto, almacen });
    await screen.findByText('montado');

    // Se espera un poco para no confundir «no programa» con «todavía no ha
    // llegado»: sin esto la prueba pasaría aunque el efecto no hubiera corrido.
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(programados.size).toBe(0);
  });

  it('la vista previa del perfil decide qué se ve', async () => {
    // La cadena entera: alguien enciende un interruptor en Configuración y lo
    // que cambia es el texto que aparecerá en la pantalla bloqueada. Cada
    // pieza estaba probada; que estén enganchadas es otra cosa.
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { detalleNotificacion: 'area' },
    });
    await screen.findByText('montado');
    await waitFor(() => expect(programados.size).toBe(1));

    expect([...programados.values()][0]?.claveTitulo).toBe('notificaciones.visible.habito.titulo');
  });

  it('y sin ella, ni siquiera se dice de qué módulo es', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');
    await waitFor(() => expect(programados.size).toBe(1));

    expect([...programados.values()][0]?.claveTitulo).toBe(
      'notificaciones.visible.generico.titulo',
    );
  });

  it('el techo diario del perfil corta de verdad', async () => {
    // Poner el techo a cero significa «no quiero ninguno de estos», y tiene
    // que notarse: un ajuste que no hace nada es peor que no ofrecerlo.
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { maxEspiritualesAlDia: 0 },
    });
    await screen.findByText('montado');

    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(programados.size).toBe(0);
  });

  it('el horario de silencio del perfil también', async () => {
    // Con el silencio abarcando la hora del recordatorio, no se programa.
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { silencioDesde: 7 * 60, silencioHasta: 9 * 60 },
    });
    await screen.findByText('montado');

    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(programados.size).toBe(0);
  });

  it('y el título del hábito no llega al sistema', async () => {
    // La comprobación que importa del recorrido entero: por muchas capas que
    // haya, lo que acaba en el sistema operativo no lleva lo que la persona
    // escribió.
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Dejar de beber', hora: '08:00' });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');
    await waitFor(() => expect(programados.size).toBe(1));

    expect(JSON.stringify([...programados.values()])).not.toContain('beber');
  });
});

/** Se regresa a la aplicación después de haberla dejado. */
const volver = () =>
  act(() =>
    jest.mocked(AppState.addEventListener).mock.calls.forEach(([, avisar]) => avisar('active')),
  );

describe('lo de la agenda también', () => {
  afterEach(() => {
    jest.useRealTimers();
  });
  const citaSemanal = {
    clase: 'cita',
    titulo: 'Reunión con Marta',
    fecha: '2026-12-29',
    fechaFin: null,
    hora: '17:00',
    horaFin: null,
    lugar: 'Calle Mayor',
    personas: ['Marta'],
    notas: '',
    aviso: 30,
    repeticion: { cada: 'semana', intervalo: 1, dias: [2], orden: null, hasta: '2027-01-12' },
    acuerdoDe: '',
    encargadaA: '',
  } as const;

  it('cada vez de una cita, sin nada de lo escrito; y al volver otro día, las que quedan', async () => {
    fingirHoy('2026-12-29T15:00:00.000Z');
    jest.mocked(AppState.addEventListener).mockClear();
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    const repositorio = crearRepositorioAgenda({
      motor: crearMotorSincronizacion({
        almacen,
        remoto: crearServidorEnMemoria(),
        usuarioId: USUARIO,
        dispositivoId: 'dispositivo-1',
      }),
      almacen,
      usuarioId: USUARIO,
      claveAgenda: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    });
    const { id } = await guardarApunte(repositorio, {
      ...citaSemanal,
      personas: [...citaSemanal.personas],
      repeticion: { ...citaSemanal.repeticion, dias: [2] },
    });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await waitFor(() => expect(programados.size).toBe(3));

    const fechas = () =>
      [...programados.values()].map(({ cadencia }) =>
        cadencia.tipo === 'unica' ? cadencia.fecha : cadencia.tipo,
      );
    expect(fechas()).toEqual(['2026-12-29', '2027-01-05', '2027-01-12']);
    expect([...programados.values()][0]).toMatchObject({
      entidadId: id,
      ruta: 'Agenda',
      minutoDelDia: 16 * 60 + 30,
    });
    expect(JSON.stringify([...programados.values()])).not.toMatch(/Marta|Mayor|Reuni/);

    fingirHoy('2027-01-06T15:00:00.000Z');
    volver();
    await waitFor(() => expect(fechas()).toEqual(['2027-01-12']));
  });
});

describe('una oración y un propósito también', () => {
  const AVISO = { hora: '09:00', dias: [1, 4], fecha: null };
  const dependencias = (almacen: AlmacenLocal) => ({
    motor: crearMotorSincronizacion({
      almacen,
      remoto: crearServidorEnMemoria(),
      usuarioId: USUARIO,
      dispositivoId: 'dispositivo-1',
    }),
    almacen,
    usuarioId: USUARIO,
    claveHash: () => clavesDerivadas().claveHash,
  });
  const oracionDe = (almacen: AlmacenLocal) =>
    crearRepositorioOracion({
      ...dependencias(almacen),
      claveOracion: () => claveDeDominio('oracion'),
    });
  const sermonesDe = (almacen: AlmacenLocal) =>
    crearRepositorioSermones({
      ...dependencias(almacen),
      claveSermon: () => claveDeDominio('notaSermon'),
    });

  it('cada uno con su día, su hora y a dónde lleva, y nada de lo escrito', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });
    const { id: peticionId } = await oracionDe(almacen).guardar({
      titulo: 'Por la salud de Marta',
      detalle: '',
      personas: ['Marta'],
      aviso: AVISO,
    });
    const { id: accionId } = await sermonesDe(almacen).guardarAccion({
      texto: 'Llamar a mi hermano',
      aviso: { hora: '18:45', dias: [], fecha: '2999-01-02' },
    });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { detalleNotificacion: 'area' },
    });
    await screen.findByText('montado');
    await waitFor(() => expect(programados.size).toBe(4));

    const avisos = [...programados.values()];
    const jueves = { tipo: 'semanal', dia: 4 };
    expect(avisos.filter(({ entidadId }) => entidadId === peticionId)).toEqual([
      expect.objectContaining({ minutoDelDia: 540, cadencia: { tipo: 'semanal', dia: 1 } }),
      expect.objectContaining({ minutoDelDia: 540, cadencia: jueves, ruta: 'Oracion' }),
    ]);
    expect(avisos.find(({ entidadId }) => entidadId === accionId)).toMatchObject({
      minutoDelDia: 18 * 60 + 45,
      cadencia: { tipo: 'unica', fecha: '2999-01-02' },
      ruta: 'Sermones',
      claveTitulo: 'notificaciones.visible.sermon.titulo',
    });
    expect(JSON.stringify(avisos)).not.toMatch(/Marta|hermano/);
  });

  it('de la respondida y de lo ya hecho no se avisa', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });
    const oracion = oracionDe(almacen);
    const { id } = await oracion.guardar({
      titulo: 'Uno',
      detalle: '',
      personas: [],
      aviso: AVISO,
    });
    await oracion.cambiarEstado(id, 'answered');
    const sermones = sermonesDe(almacen);
    const accion = await sermones.guardarAccion({ texto: 'Dos', aviso: AVISO });
    await sermones.alternarHecha(accion.id, '2026-09-01T10:00:00.000Z');

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');
    await waitFor(() => expect(programados.size).toBe(1));
  });

  it('si no caben todos, los hábitos van antes', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await sermonesDe(almacen).guardarAccion({ texto: 'Llamar', aviso: AVISO });
    await oracionDe(almacen).guardar({ titulo: 'Uno', detalle: '', personas: [], aviso: AVISO });
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { maxEspiritualesAlDia: 2 },
    });
    await screen.findByText('montado');
    await waitFor(() => expect(programados.size).toBe(3));
    expect([...new Set([...programados.values()].map(({ ruta }) => ruta))]).toEqual([
      'Habitos',
      'Oracion',
    ]);
  });
});

describe('no saber no es lo mismo que «ninguno»', () => {
  /** Tiempo de sobra para que un efecto que no debía correr haya corrido. */
  const esperar = () => act(async () => new Promise((resolver) => setTimeout(resolver, 50)));

  /** Un teléfono donde ya había un aviso puesto de antes. */
  async function conUnoPuesto() {
    const telefono = puertoDePrueba();
    await telefono.puerto.programar({ id: 'de-antes' } as AvisoProgramable);
    const almacen = crearAlmacenEnMemoria();
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });
    return { ...telefono, almacen };
  }

  it('sin conocer los ajustes no se toca nada', async () => {
    // Un teléfono que aún no los ha recibido no sabe si están encendidos.
    const { puerto, almacen, programados } = await conUnoPuesto();

    await montar({ notificacionesActivas: undefined, puerto, almacen });
    await screen.findByText('montado');
    await esperar();

    expect([...programados.keys()]).toEqual(['de-antes']);
  });

  it.each(['prayers', 'sermon_actions'])('si falta por leer %s, no se toca nada', async (tipo) => {
    const { puerto, almacen, programados } = await conUnoPuesto();
    const listar = almacen.listar.bind(almacen);
    jest
      .spyOn(almacen, 'listar')
      .mockImplementation((cual, ...resto) =>
        cual === tipo ? new Promise(() => undefined) : listar(cual, ...resto),
      );

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');
    await esperar();

    expect([...programados.keys()]).toEqual(['de-antes']);
  });

  it('con la aplicación bloqueada tampoco: sin claves no se leen los hábitos', async () => {
    const { puerto, almacen, programados } = await conUnoPuesto();
    useEstadoSesion.getState().bloquear();

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');
    await esperar();

    expect([...programados.keys()]).toEqual(['de-antes']);
  });
});

describe('al volver a la aplicación', () => {
  async function conHabito(permiso: 'concedido' | 'denegado') {
    jest.mocked(AppState.addEventListener).mockClear();
    const almacen = crearAlmacenEnMemoria();
    const telefono = puertoDePrueba(permiso);
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });
    await montar({ notificacionesActivas: true, puerto: telefono.puerto, almacen });
    await screen.findByText('montado');
    return telefono;
  }

  it('vale el permiso que se haya dado en los ajustes del teléfono', async () => {
    const { telefono, programados } = await conHabito('denegado');
    expect(programados.size).toBe(0);

    telefono.permiso = 'concedido';
    volver();

    await waitFor(() => expect(programados.size).toBe(1));
  });

  it('se programa otra vez, por si se ha cambiado de zona horaria', async () => {
    const { puerto, programados } = await conHabito('concedido');
    await waitFor(() => expect(programados.size).toBe(1));
    const programar = jest.spyOn(puerto, 'programar');

    volver();

    await waitFor(() => expect(programar).toHaveBeenCalledTimes(1));
  });
});

it('un recordatorio puesto en otro teléfono suena también en este', async () => {
  const remoto = crearServidorEnMemoria();
  await crearHabito({
    almacen: crearAlmacenEnMemoria(),
    titulo: 'Leer por la mañana',
    hora: '08:00',
    remoto,
  });
  const { puerto, programados } = puertoDePrueba();

  await montar({ notificacionesActivas: true, puerto, almacen: crearAlmacenEnMemoria(), remoto });

  await waitFor(() => expect(programados.size).toBe(1));
});
