// Accesibilidad de las pantallas, barrida de una vez.
//
// El Documento 14 pide etiquetas para lectores de pantalla, áreas táctiles
// suficientes y estados que no dependan solo del color. Comprobarlo pantalla a
// pantalla se olvida en cuanto se añade una; barrerlas todas desde un sitio no.
//
// Lo que no se puede medir aquí —contraste, orden de navegación real, cómo
// suena en VoiceOver— tiene sus propias pruebas o hay que probarlo en un
// dispositivo. Esto cubre lo que sí es medible, que es más de lo que suele
// comprobarse.
import { screen } from '@testing-library/react-native';

import { PantallaCambiarContrasena } from '@modules/autenticacion/screens/PantallaCambiarContrasena';
import { AyudaContenedor } from '@modules/ayuda/screens/AyudaContenedor';
import { BibliaContenedor } from '@modules/biblia/screens/BibliaContenedor';
import { BibliotecaContenedor } from '@modules/biblioteca-vida/screens/BibliotecaContenedor';
import { BusquedaContenedor } from '@modules/busqueda/screens/BusquedaContenedor';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { ExportarContenedor } from '@modules/exportacion/screens/ExportarContenedor';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import { IaContenedor } from '@modules/ia/screens/IaContenedor';
import { CompartirContenedor } from '@modules/iglesia/screens/CompartirContenedor';
import { IglesiaContenedor } from '@modules/iglesia/screens/IglesiaContenedor';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { PerfilContenedor } from '@modules/perfil/screens/PerfilContenedor';
import { PlanesContenedor } from '@modules/planes/screens/PlanesContenedor';
import { ProgresoContenedor } from '@modules/progreso/screens/ProgresoContenedor';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { SuscripcionContenedor } from '@modules/suscripcion/screens/SuscripcionContenedor';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { ACCIONES_DEL_PERFIL } from '@shared/testing/accionesDelPerfil';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { renderizar } from '@shared/testing/renderizar';

jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => ({ estado: 200, filas: [], codigo: null }),
    comoError: () => new Error('sin red'),
  }),
}));

/** Todas las pantallas que una persona puede abrir. */
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);

/** Con todo lo que puede llegar a haber en pantalla. */
const unaIglesia = crearIglesiaEnMemoria();
unaIglesia.entra('usuario-1', 'Marta', 'leader');
unaIglesia.entra('usuario-2', 'Ana');
unaIglesia.grupo('g1', 'Jóvenes', 'usuario-1', 'usuario-2');
unaIglesia.datos.mentorias.push({
  id: 'm1',
  mentor_user_id: 'usuario-1',
  mentee_user_id: 'usuario-2',
  status: 'pending',
});
const enUnaIglesia = () => {
  const { iglesia, comparticion } = unaIglesia.para('usuario-1');
  return { repositorio: iglesia, comparticion };
};

const PANTALLAS = [
  [
    'Inicio',
    () => (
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
      />
    ),
  ],
  ['Búsqueda', () => <BusquedaContenedor alAbrir={() => undefined} />],
  ['Diario', DiarioContenedor],
  ['Oración', OracionContenedor],
  ['Hábitos', HabitosContenedor],
  ['Biblia', BibliaContenedor],
  ['Biblioteca de vida', BibliotecaContenedor],
  ['Memorial', MemorialContenedor],
  ['Acompañante', IaContenedor],
  ['Iglesia, dentro', () => <IglesiaContenedor {...enUnaIglesia()} />],
  [
    'Compartir',
    () => (
      <CompartirContenedor
        peticion={{ id: 'p1', titulo: 'Por el viaje', detalle: 'De Ana.', personas: ['Ana'] }}
        alVolver={() => undefined}
        {...enUnaIglesia()}
      />
    ),
  ],
  ['Iglesia', IglesiaContenedor],
  ['Sermones', SermonesContenedor],
  ['Pulso', PulsoContenedor],
  ['Planes', PlanesContenedor],
  ['Perfil', () => <PerfilContenedor {...ACCIONES_DEL_PERFIL} />],
  [
    'Cambiar la contraseña',
    () => (
      <PantallaCambiarContrasena
        correo="ana@ejemplo.invalid"
        alCambiar={async () => 'hecho'}
        alVolver={() => undefined}
      />
    ),
  ],
  ['Exportar', () => <ExportarContenedor alVolver={() => undefined} />],
  ['Progreso', () => <ProgresoContenedor alVolver={() => undefined} />],
  ['Suscripción', () => <SuscripcionContenedor alVolver={() => undefined} />],
  ['Ayuda', () => <AyudaContenedor correo="ayuda@ejemplo.invalid" alVolver={() => undefined} />],
] as const;

beforeEach(() => {
  useEstadoSesion
    .getState()
    .abrirSesion({ id: 'usuario-1', correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

function montar(Componente: (typeof PANTALLAS)[number][1]) {
  const almacen = crearAlmacenEnMemoria();
  const sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: 'usuario-1',
    remoto: crearServidorEnMemoria(),
  });

  return renderizar(
    <ProveedorSincronizacion
      usuarioId="usuario-1"
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={avisos}>
        <Componente />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
}

/**
 * Cuántos elementos interactivos encuentra el barrido en total.
 *
 * Existe porque todo lo de abajo comprueba listas de incumplimientos, y una
 * lista vacía pasa igual cuando no hay nada que revisar que cuando está todo
 * bien. Si el detector dejara de reconocer los botones —un cambio en React
 * Native, un componente nuevo—, las sesenta pruebas seguirían en verde sin
 * mirar nada. Esta no.
 */
let encontrados = 0;

afterAll(() => {
  expect(encontrados).toBeGreaterThan(20);
});

describe.each(PANTALLAS)('%s', (_nombre, Componente) => {
  it('todo lo que se puede pulsar tiene nombre para el lector de pantalla', async () => {
    const { unmount } = montar(Componente);
    // Las pantallas montan la sincronización de forma asíncrona: sin esperar,
    // se estaría midiendo un árbol vacío y la prueba pasaría sin ver nada.
    await screen.findAllByRole('header');

    const interactivos = interactivosDe(screen.UNSAFE_root);
    encontrados += interactivos.length;
    const anonimos = sinNombre(interactivos);

    // Un botón sin nombre lo anuncia VoiceOver como «botón» y nada más: la
    // persona que no ve la pantalla no puede saber qué hace.
    expect(anonimos.map((e) => e.rol)).toEqual([]);
    unmount();
  });

  it('todo lo que se puede pulsar declara su papel', async () => {
    const { unmount } = montar(Componente);
    await screen.findAllByRole('header');

    // Sin papel, el lector no dice que sea pulsable y quien navega por
    // gestos se lo salta.
    expect(sinRol(interactivosDe(screen.UNSAFE_root)).map((e) => e.nombre)).toEqual([]);
    unmount();
  });

  it('ninguna área táctil se declara por debajo del mínimo', async () => {
    const { unmount } = montar(Componente);
    await screen.findAllByRole('header');

    // 44 puntos es el mínimo de las guías de Apple y el de WCAG 2.5.5. Por
    // debajo, quien tiene temblor o dedos grandes falla el objetivo.
    expect(demasiadoPequenos(interactivosDe(screen.UNSAFE_root)).map((e) => e.nombre)).toEqual([]);
    unmount();
  });

  it('la pantalla tiene una cabecera que la nombra', async () => {
    // Es lo primero que anuncia el lector al entrar. Sin ella, quien no ve la
    // pantalla no sabe dónde está.
    const { unmount } = montar(Componente);

    expect((await screen.findAllByRole('header'))[0]?.props.children).toBeTruthy();
    unmount();
  });
});
