// La agenda entera, con su cifrado y su motor, y lo que ya hubiera apuntado.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { BorradorApunte } from '../../models/apunte';
import { claveDeOrganizar, type Herramienta } from '../../models/clave';
import type { ContenidoEncuentro } from '../../models/encuentro';
import type { ContenidoOrganizacion } from '../../models/organizacion';
import { crearRepositorioAgenda } from '../../repositories/repositorioAgenda';
import { crearRepositorioEncuentros } from '../../repositories/repositorioEncuentros';
import { crearRepositorioOrganizacion } from '../../repositories/repositorioOrganizacion';
import { AgendaContenedor, type PropsAgendaContenedor } from '../../screens/AgendaContenedor';
import { guardarApunte } from '../../use-cases/gestionAgenda';
import { CITA } from '../enMemoria';

const USUARIO = 'usuario-1';

export interface AgendaDePrueba {
  readonly apuntar: (borrador: Partial<BorradorApunte>) => ReturnType<typeof guardarApunte>;
  readonly encontrarse: (contenido: Partial<ContenidoEncuentro>) => Promise<string>;
  readonly organizar: <C extends ContenidoOrganizacion>(contenido: C) => Promise<unknown>;
  readonly apuntes: () => ReturnType<ReturnType<typeof crearRepositorioAgenda>['leer']>;
  readonly encuentros: () => ReturnType<ReturnType<typeof crearRepositorioEncuentros>['leer']>;
  readonly organizado: () => ReturnType<ReturnType<typeof crearRepositorioOrganizacion>['leer']>;
  /** La pantalla de la agenda, o una de sus herramientas. */
  readonly montar: (que?: Herramienta, mas?: Partial<PropsAgendaContenedor>) => void;
  /** Para dejar algo suyo de otro módulo: una predicación, un borrador. */
  readonly comunes: Pick<Sincronizacion, 'motor' | 'almacen'> & {
    readonly usuarioId: string;
    readonly claveHash: () => Uint8Array;
    readonly clave: () => ReturnType<typeof claveDeDominio>;
  };
}

const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;

/** Martes 29 de diciembre de 2026, a las diez de la mañana en Bogotá. */
export async function prepararAgenda(): Promise<AgendaDePrueba> {
  fingirHoy('2026-12-29T15:00:00.000Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  const sincronizacion: Sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
    dispositivoId: 'dispositivo-1',
  });
  const { motor, almacen } = sincronizacion;
  const comunes = {
    motor,
    almacen,
    usuarioId: USUARIO,
    claveHash: () => clavesDerivadas().claveHash,
  };
  const clave = () => claveDeDominio('agenda');
  const agenda = crearRepositorioAgenda({ ...comunes, claveAgenda: clave });
  const encuentros = crearRepositorioEncuentros({ ...comunes, clave });
  const organizacion = crearRepositorioOrganizacion({ ...comunes, clave });
  const construir = async (): Promise<Sincronizacion> => sincronizacion;
  return {
    apuntar: (borrador) => guardarApunte(agenda, { ...CITA, titulo: 'Algo', ...borrador }),
    encontrarse: async (cambios) => {
      const contenido: ContenidoEncuentro = {
        apunteId: '',
        dia: '2026-12-29',
        titulo: '',
        personas: [],
        puntos: [],
        notas: '',
        ...cambios,
      };
      const id = await encuentros.idParaCrear(contenido);
      await encuentros.guardar({ id, contenido });
      return id;
    },
    organizar: (contenido) => organizacion.cambiar(contenido, () => contenido),
    apuntes: () => agenda.leer(),
    encuentros: () => encuentros.leer(),
    organizado: () => organizacion.leer(),
    comunes: { ...comunes, clave },
    montar: (que, mas) =>
      void renderizar(
        <ProveedorSincronizacion
          usuarioId={USUARIO}
          dispositivoId="dispositivo-1"
          construir={construir}
        >
          <ProveedorNotificaciones
            servicio={crearServicioNotificaciones(puertoDePrueba('concedido').puerto)}
          >
            <AgendaContenedor
              repositorioIglesia={sinIglesia}
              porSeguir={que === undefined ? undefined : { clave: claveDeOrganizar(que) }}
              alAbrirFuera={() => undefined}
              {...mas}
            />
          </ProveedorNotificaciones>
        </ProveedorSincronizacion>,
      ),
  };
}

export const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
export const marcar = async (nombre: string): Promise<void> => {
  const casilla = await screen.findByRole('checkbox', { name: nombre });
  await act(async () => void fireEvent.press(casilla));
};
export const verComo = async (vista: string): Promise<void> => {
  const pestana = await screen.findByRole('tab', { name: vista });
  await act(async () => void fireEvent.press(pestana));
};
/** Si se lee antes una cosa que otra. */
export const vaAntes = (uno: string, otro: string): boolean => {
  const escrito = JSON.stringify(screen.toJSON());
  const [a, b] = [escrito.indexOf(`"${uno}"`), escrito.indexOf(`"${otro}"`)];
  if (a < 0 || b < 0) throw new Error(`No se ve «${a < 0 ? uno : otro}»`);
  return a < b;
};
