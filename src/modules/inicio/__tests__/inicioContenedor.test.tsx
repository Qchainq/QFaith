// Lo que Inicio toma de la agenda, con el cifrado de verdad.
import { act, screen } from '@testing-library/react-native';

import type { BorradorApunte } from '@modules/agenda/models/apunte';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { InicioContenedor } from '../screens/InicioContenedor';

const USUARIO = 'usuario-1';
const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const nada = () => undefined;

let sincronizacion: Sincronizacion;
beforeEach(async () => {
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => useEstadoSesion.getState().cerrarSesion());

const apuntar = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(
    crearRepositorioAgenda({
      ...sincronizacion,
      claveAgenda: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    }),
    {
      clase: 'cita',
      titulo: '',
      fecha: null,
      hora: null,
      fechaFin: null,
      horaFin: null,
      lugar: '',
      personas: [],
      notas: '',
      aviso: null,
      repeticion: null,
      acuerdoDe: '',
      encargadaA: '',
      ...borrador,
    },
  );

// Siempre la misma: con una función nueva en cada render, la sincronización vuelve a empezar y
// por un momento no hay nada en la lista, tampoco la vigilia.
const construir = async (): Promise<Sincronizacion> => sincronizacion;

const inicioA = (cuando: string) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={avisos}>
      <InicioContenedor
        ahora={new Date(`${cuando}:00`)}
        repositorioIglesia={sinIglesia}
        alAbrir={nada}
        alAbrirPerfil={nada}
        alAbrirPulso={nada}
        alBuscar={nada}
        alAbrirPorDecidir={nada}
        alAbrirDelDia={nada}
        alVerAgenda={nada}
        alSeguir={nada}
        alLeer={nada}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

it('la vigilia que empezó anoche sigue a la vista hasta que acaba', async () => {
  const vigilia = { fecha: '2026-12-29', hora: '22:00', horaFin: '02:00' };
  await apuntar({ ...vigilia, titulo: 'Vigilia' });
  await apuntar({ titulo: 'Ensayo', fecha: '2026-12-29', hora: '19:00', horaFin: '20:00' });
  await apuntar({ titulo: 'Café', fecha: '2026-12-30', hora: '17:00' });

  const { rerender } = renderizar(inicioA('2026-12-30T00:30'));
  expect(await screen.findByText('Café')).toBeTruthy();
  expect(screen.getByText('Vigilia')).toBeTruthy();
  expect(screen.queryByText('Ensayo')).toBeNull();

  await act(async () => rerender(inicioA('2026-12-30T02:01')));
  expect(await screen.findByText('Café')).toBeTruthy();
  expect(screen.queryByText('Vigilia')).toBeNull();
});
