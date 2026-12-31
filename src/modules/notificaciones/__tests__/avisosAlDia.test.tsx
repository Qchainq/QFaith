// El recorrido completo, montado: un hábito con recordatorio acaba siendo un
// aviso programado en el sistema.
//
// Las piezas se prueban por separado en sus archivos. Esto comprueba lo otro,
// que es lo que se rompe en silencio: que **están conectadas**. Un servicio
// impecable al que no llama nadie pasa todas sus pruebas y no programa nada,
// y eso es exactamente lo que pasaba antes de este archivo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AppState } from 'react-native';

import {
  HORARIO_SUPUESTO,
  type ContenidoDiaPreparado,
  type ContenidoHorario,
} from '@modules/agenda/models/organizacion';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioOrganizacion } from '@modules/agenda/repositories/repositorioOrganizacion';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import type { Ajustes } from '@modules/perfil/models/perfil';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import es from '@shared/i18n/locales/es.json';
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

import { SituacionDelAviso } from '../components/SituacionDelAviso';
import { useAvisosDelFormulario } from '../hooks/useAvisosDelFormulario';
import { AvisosAlDia } from '../services/AvisosAlDia';
import { ProveedorNotificaciones } from '../services/contextoNotificaciones';

const USUARIO = 'usuario-1';

/** Lo que el perfil devuelve. Solo hace falta el interruptor. */
const mockAjustes = jest.fn();
const mockGuardar = jest.fn();
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => mockAjustes(),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: mockGuardar }),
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
  | 'avisosApagados'
> = {
  notificaciones: true,
  detalleNotificacion: 'generico',
  silencioDesde: 22 * 60,
  silencioHasta: 7 * 60,
  maxEspiritualesAlDia: 3,
  maxResumenesAlDia: 1,
  maxPromocionalesALaSemana: 1,
  aceptaPromocionales: false,
  avisosApagados: [],
};

/** Un formulario cualquiera que pregunta por uno de hábitos a las ocho. */
function Formulario() {
  const { avisos } = useAvisosDelFormulario();
  const recordatorio = { minutoDelDia: 480, repeticion: { tipo: 'diaria' } } as const;
  const pedido = { entidadId: 'h1', categoria: 'habito', ruta: 'Habitos', recordatorio } as const;
  return <SituacionDelAviso situacion={avisos.situacionDe(pedido)} avisos={avisos} />;
}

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
        <Formulario />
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
  /** Qué día está ya hecho. */
  readonly hechoEl?: string;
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

  const { id: habitoId } = await repositorio.guardar({
    titulo: parametros.titulo,
    descripcion: '',
    categoria: null,
    frecuencia: 'daily',
    configuracion: { dias: [] },
    fechaInicio: '2026-01-01',
    recordatorioActivo: parametros.hora !== null,
    horaRecordatorio: parametros.hora,
  });
  if (parametros.hechoEl !== undefined) {
    await repositorio.marcarCumplido({ habitoId, fecha: parametros.hechoEl });
  }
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
      'notificaciones.visible.generico.manana',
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

  it('con los de su tipo apagados tampoco, y en su formulario se dice y se encienden', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { avisosApagados: ['habito'] },
    });
    expect(await screen.findByText(es.recordatorio.situacion.apagados_habito)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: es.recordatorio.encenderTipo }));
    expect(mockGuardar).toHaveBeenCalledWith({ avisos: { habito: true } });

    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(programados.size).toBe(0);
  });

  it('apagar los de otro tipo no toca los suyos', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer por la mañana', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { avisosApagados: ['agenda', 'oracion', 'sermon'] },
    });
    await waitFor(() => expect(programados.size).toBe(1));
    expect(screen.queryByRole('button')).toBeNull();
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

describe('el que ya está hecho hoy', () => {
  afterEach(() => jest.useRealTimers());

  it('no vuelve a avisar hoy, y al volver otro día suena como siempre', async () => {
    // Martes, a las siete de la mañana en Bogotá.
    fingirHoy('2026-09-01T12:00:00.000Z');
    jest.mocked(AppState.addEventListener).mockClear();
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await crearHabito({ almacen, titulo: 'Leer', hora: '20:00', hechoEl: '2026-09-01' });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await waitFor(() => expect(programados.size).toBeGreaterThan(1));
    const cadencias = () => [...programados.values()].map(({ cadencia }) => cadencia);
    // Los otros seis días siguen repitiéndose, y los martes van sueltos desde el que viene.
    expect(cadencias().filter(({ tipo }) => tipo === 'semanal')).toHaveLength(6);
    expect(cadencias()).toContainEqual({ tipo: 'unica', fecha: '2026-09-08' });
    expect(cadencias()).not.toContainEqual({ tipo: 'unica', fecha: '2026-09-01' });

    fingirHoy('2026-09-02T12:00:00.000Z');
    volver();
    await waitFor(() => expect(cadencias()).toEqual([{ tipo: 'diaria' }]));
  });
});

describe('un plan de lectura', () => {
  afterEach(() => jest.useRealTimers());

  const seguimientoDe = (almacen: AlmacenLocal) =>
    crearRepositorioSeguimiento({
      motor: crearMotorSincronizacion({
        almacen,
        remoto: crearServidorEnMemoria(),
        usuarioId: USUARIO,
        dispositivoId: 'dispositivo-1',
      }),
      almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  const RUT = planPropioDePrueba({ aviso: '20:00', empieza: '2026-08-01' });
  const cadencias = (programados: ReadonlyMap<string, AvisoProgramable>) =>
    [...programados.values()].map(({ cadencia }) => cadencia);

  it('en marcha avisa a su hora, sin decir ni el plan ni el pasaje', async () => {
    fingirHoy('2026-09-01T12:00:00.000Z');
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    const { id } = await seguimientoDe(almacen).crearPropio(RUT);

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { detalleNotificacion: 'area' },
    });
    await waitFor(() => expect(programados.size).toBe(1));
    expect([...programados.values()][0]).toMatchObject({
      entidadId: id,
      ruta: 'Planes',
      categoria: 'lectura',
      claveCuerpo: 'notificaciones.visible.lectura.cuerpo',
      minutoDelDia: 20 * 60,
      cadencia: { tipo: 'diaria' },
    });
    expect(JSON.stringify([...programados.values()])).not.toMatch(/Rut|RUT|Judas/);
  });

  it('leída la de hoy, hoy ya no avisa; y mañana sí', async () => {
    fingirHoy('2026-09-01T12:00:00.000Z');
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    const repositorio = seguimientoDe(almacen);
    const { id: inscripcionId } = await repositorio.crearPropio(RUT);
    await repositorio.completarDia({ inscripcionId, numero: 1, totalDias: 5 });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await waitFor(() => expect(programados.size).toBeGreaterThan(1));
    expect(cadencias(programados)).not.toContainEqual({ tipo: 'diaria' });
    expect(cadencias(programados)).not.toContainEqual({ tipo: 'semanal', dia: 2 });
    expect(cadencias(programados)).not.toContainEqual({ tipo: 'unica', fecha: '2026-09-01' });
    expect(cadencias(programados)).toContainEqual({ tipo: 'semanal', dia: 3 });
  });

  it.each([
    ['en pausa', 'pausar'],
    ['aparcado', 'abandonar'],
    ['en la papelera', 'retirar'],
  ] as const)('%s no avisa', async (_como, accion) => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    const repositorio = seguimientoDe(almacen);
    const { id } = await repositorio.crearPropio(RUT);
    await repositorio[accion](id);

    await montar({ notificacionesActivas: true, puerto, almacen });
    await screen.findByText('montado');
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(programados.size).toBe(0);
  });
});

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

describe('los de organizarse', () => {
  afterEach(() => jest.useRealTimers());

  const organizacionDe = (almacen: AlmacenLocal) =>
    crearRepositorioOrganizacion({
      motor: crearMotorSincronizacion({
        almacen,
        remoto: crearServidorEnMemoria(),
        usuarioId: USUARIO,
        dispositivoId: 'dispositivo-1',
      }),
      almacen,
      usuarioId: USUARIO,
      clave: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  const conHorario = (almacen: AlmacenLocal, cambio: Partial<ContenidoHorario>) =>
    organizacionDe(almacen).cambiar(HORARIO_SUPUESTO, (suyo) => ({ ...suyo, ...cambio }));
  const vistos = (programados: ReadonlyMap<string, AvisoProgramable>) =>
    [...programados.values()].map(({ minutoDelDia, cadencia }) => [minutoDelDia / 60, cadencia]);

  it('los que están en el horario se programan, y se van al cerrar sesión', async () => {
    fingirHoy('2026-12-29T15:00:00.000Z');
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await conHorario(almacen, { avisoDeSemana: '18:00', avisoDeManana: '21:00' });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await waitFor(() => expect(programados.size).toBe(2));
    expect(vistos(programados)).toEqual([
      [18, { tipo: 'semanal', dia: 7 }],
      [21, { tipo: 'diaria' }],
    ]);

    await crearServicioNotificaciones(puerto).olvidarTodo();
    expect(programados.size).toBe(0);
  });

  it('con mañana ya preparado, esta noche no suena', async () => {
    fingirHoy('2026-12-29T15:00:00.000Z');
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await conHorario(almacen, { avisoDeManana: '21:00' });
    await organizacionDe(almacen).cambiar<ContenidoDiaPreparado>(
      { clase: 'dia', dia: '2026-12-30', importantes: [], preparado: false, repasado: false },
      (suyo) => ({ ...suyo, preparado: true }),
    );

    await montar({ notificacionesActivas: true, puerto, almacen });
    await waitFor(() => expect(programados.size).toBeGreaterThan(6));
    const cuando = vistos(programados).map(([, cadencia]) => cadencia);
    expect(cuando).not.toContainEqual({ tipo: 'diaria' });
    expect(cuando).not.toContainEqual({ tipo: 'unica', fecha: '2026-12-29' });
    expect(cuando).toContainEqual({ tipo: 'unica', fecha: '2027-01-05' });
  });

  it('apagados los de la agenda, tampoco suenan', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    await conHorario(almacen, { avisoDeSemana: '18:00' });
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });

    await montar({
      notificacionesActivas: true,
      puerto,
      almacen,
      ajustes: { avisosApagados: ['agenda'] },
    });
    await waitFor(() => expect(programados.size).toBe(1));
    expect(vistos(programados)).toEqual([[8, { tipo: 'diaria' }]]);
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

  it('si no caben todos, los hábitos van antes y después las oraciones', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    const texto = 'Llamar';
    await sermonesDe(almacen).guardarAccion({ texto, aviso: { ...AVISO, hora: '10:00' } });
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
    expect([...programados.values()].map(({ ruta }) => ruta)).toEqual([
      'Habitos',
      'Oracion',
      'Oracion',
    ]);
  });

  it('los de la misma hora llegan en un solo aviso, que lleva a los dos', async () => {
    const almacen = crearAlmacenEnMemoria();
    const { puerto, programados } = puertoDePrueba();
    const cadaDia = { hora: '08:00', dias: [], fecha: null };
    await oracionDe(almacen).guardar({ titulo: 'Uno', detalle: '', personas: [], aviso: cadaDia });
    await crearHabito({ almacen, titulo: 'Leer', hora: '08:00' });

    await montar({ notificacionesActivas: true, puerto, almacen });
    await waitFor(() => expect(programados.size).toBe(1));
    const [aviso] = [...programados.values()];
    expect(aviso?.junto?.map(({ ruta }) => ruta)).toEqual(['Habitos', 'Oracion']);
    expect(aviso?.claveCuerpo).toBe('notificaciones.visible.generico.varios');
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

  it.each(['prayers', 'sermon_actions', 'agenda_plans'])(
    'si falta por leer %s, no se toca nada',
    async (tipo) => {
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
    },
  );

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
