// Las pantallas de un acompañamiento entre dos, con el cifrado y el motor de verdad y la otra
// persona al otro lado. No es una suite.
import { useQueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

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
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { crearAcompanamientosEnMemoria } from '@shared/testing/acompanamientosEnMemoria';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { useEntreDosAlDia } from '../hooks/useEntreDos';
import { clavesDeAcompanamiento, useRegistros } from '../hooks/useRegistros';
import type { ConIdentidad } from '../models/registros';
import { crearRepositorioRegistros } from '../repositories/repositorioRegistros';
import type { LoDeLaAgenda } from '../use-cases/hojas';
import { AHORA, SIN_AGENDA } from './dosPersonas';

/** También lo que hay que devolver en `tokenAcceso`: el servidor sabe así quién pregunta. */
export const YO = 'usuario-1';

/** Lo que hace la aplicación por debajo mientras está abierta. */
function AlDia({ agenda }: { readonly agenda: LoDeLaAgenda }) {
  const cliente = useQueryClient();
  // En las pruebas el reloj está parado, y la hora a la que se leyó no dice que haya cambiado.
  const { isFetching } = useRegistros();
  const veces = cliente.getQueryState(clavesDeAcompanamiento.lista(YO))?.dataUpdateCount ?? 0;
  const version = `${isFetching}/${veces}`;
  useEntreDosAlDia({ agendaDe: () => agenda, completa: true, version, activo: true });
  return null;
}

export async function prepararDeDos() {
  fingirHoy(AHORA.toISOString());
  bloquear();
  await olvidarDispositivo(YO);
  await inicializarCuenta({ usuarioId: YO, llave: llaveDePrueba() });
  useEstadoSesion.getState().abrirSesion({ id: YO, correo: 'yo@ejemplo.invalid' }, 'dispositivo-1');
  const sincronizacion: Sincronizacion = crearSincronizacionDePrueba({
    usuarioId: YO,
    remoto: crearServidorEnMemoria(),
  });
  const { motor, almacen } = sincronizacion;
  const registros = crearRepositorioRegistros({
    motor,
    almacen,
    usuarioId: YO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  const servidor = crearAcompanamientosEnMemoria();
  servidor.datos.claves.set(YO, parDeCompartir().publicaBase64);
  global.fetch = servidor.transporte as typeof global.fetch;
  const construir = async (): Promise<Sincronizacion> => sincronizacion;

  return {
    servidor,
    registros,
    leer: async () => (await registros.leer()).todos,
    /** Con su identificador de siempre: el mismo que le daría la aplicación. */
    guardar: (contenido: ConIdentidad) =>
      registros.guardar({ id: registros.idDe(contenido), contenido, marca: null }),
    montar: (pantalla: ReactElement, agenda: LoDeLaAgenda = SIN_AGENDA) =>
      renderizar(
        <ProveedorSincronizacion
          usuarioId={YO}
          dispositivoId="dispositivo-1"
          construir={construir}
          sincronizarEnSegundoPlano={false}
        >
          <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
            <AlDia agenda={agenda} />
            {pantalla}
          </ProveedorNotificaciones>
        </ProveedorSincronizacion>,
      ),
  };
}

export type DeDos = Awaited<ReturnType<typeof prepararDeDos>>;

export const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
export const pulsar = async (name: string | RegExp, role = 'button'): Promise<void> => {
  const uno = await screen.findByRole(role as 'button', { name });
  // Mientras se guarda lo anterior no contesta.
  await waitFor(() => expect(uno).toBeEnabled());
  await act(async () => void fireEvent.press(uno));
};
export const cambiarInterruptor = async (name: string | RegExp, valor: boolean): Promise<void> => {
  const uno = await screen.findByRole('switch', { name });
  await act(async () => void fireEvent(uno, 'valueChange', valor));
};
export const escribirEn = async (etiqueta: string | RegExp, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
/** Lo que se ve, con sus huecos rellenos. */
export const dicho = (texto: string, con: Readonly<Record<string, string>>): string =>
  Object.entries(con).reduce((va, [hueco, valor]) => va.replaceAll(`{{${hueco}}}`, valor), texto);
