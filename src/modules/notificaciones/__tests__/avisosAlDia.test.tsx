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

import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import type { Ajustes } from '@modules/perfil/models/perfil';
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
import {
  guardarPreferencias,
  leerPreferencias,
} from '@shared/services/notificaciones/copiaPreferencias';
import type {
  AvisoProgramable,
  PuertoNotificaciones,
} from '@shared/services/notificaciones/puertoNotificaciones';
import {
  crearServicioNotificaciones,
  PREFERENCIAS_POR_DEFECTO,
} from '@shared/services/notificaciones/servicioNotificaciones';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { renderizar } from '@shared/testing/renderizar';
import { Texto } from '@shared/components/Texto';

import { AvisosAlDia } from '../services/AvisosAlDia';
import { ProveedorNotificaciones } from '../services/contextoNotificaciones';

const USUARIO = 'usuario-1';

// Argon2id de verdad con parámetros mínimos: lo que importa aquí no es el
// coste del derivado sino que el hábito se cifre con **la misma clave** que
// después usará el hook para leerlo.
const KDF_RAPIDO = {
  algoritmo: 'argon2id',
  memoriaKiB: 256,
  iteraciones: 1,
  paralelismo: 1,
} as const;

/** Lo que el perfil devuelve. Solo hace falta el interruptor. */
const mockAjustes = jest.fn();
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => mockAjustes(),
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
  /** `undefined`: los ajustes aún no han llegado, o no hay red. */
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
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, ajustesKdf: KDF_RAPIDO });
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
    // Sin red los ajustes no llegan, y eso apagaba todos los avisos.
    const { puerto, almacen, programados } = await conUnoPuesto();

    await montar({ notificacionesActivas: undefined, puerto, almacen });
    await screen.findByText('montado');
    await esperar();

    expect([...programados.keys()]).toEqual(['de-antes']);
  });

  it('pero si se conocen los de la última vez, se programa con ellos', async () => {
    const { puerto, almacen, programados } = await conUnoPuesto();
    await guardarPreferencias(USUARIO, { ...PREFERENCIAS_POR_DEFECTO, activas: true });

    await montar({ notificacionesActivas: undefined, puerto, almacen });

    await waitFor(() => expect(programados.has('de-antes')).toBe(false));
    expect(programados.size).toBe(1);
  });

  it('y los de ahora se recuerdan para entonces', async () => {
    const { puerto, almacen } = await conUnoPuesto();

    await montar({ notificacionesActivas: true, puerto, almacen });

    await waitFor(async () =>
      expect(await leerPreferencias(USUARIO)).toMatchObject({
        activas: true,
        silencio: { desdeMinuto: 1320, hastaMinuto: 420 },
      }),
    );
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
  const volver = () =>
    act(() =>
      jest.mocked(AppState.addEventListener).mock.calls.forEach(([, avisar]) => avisar('active')),
    );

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
