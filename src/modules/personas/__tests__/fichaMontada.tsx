// Las personas enteras, con su cifrado y su motor, y lo que ya hubiera de alguien en la agenda, en
// la oración y en su proceso. No es una suite.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import type { ReactElement } from 'react';

import type { HojaDeQuienEsAcompanado } from '@modules/acompanamiento/models/hojas';
import { sinVinculo, type ContenidoAcompanamiento } from '@modules/acompanamiento/models/registros';
import { crearRepositorioRegistros } from '@modules/acompanamiento/repositories/repositorioRegistros';
import { CITA } from '@modules/agenda/__tests__/enMemoria';
import type { ContenidoEncuentro } from '@modules/agenda/models/encuentro';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioEncuentros } from '@modules/agenda/repositories/repositorioEncuentros';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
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

import type { ContenidoPersona } from '../models/persona';
import { crearRepositorioPersonas } from '../repositories/repositorioPersonas';
import { PersonasContenedor } from '../screens/PersonasContenedor';
import { hoja } from './deAcompanar';

/** También lo que hay que devolver en `tokenAcceso`: el servidor de mentira sabe así quién es. */
export const USUARIO = 'usuario-1';
/** Un martes. */
export const HOY = '2026-12-29';

export type PersonasDePrueba = Awaited<ReturnType<typeof prepararPersonas>>;

export async function prepararPersonas() {
  // Las 9:41 en Bogotá.
  fingirHoy('2026-12-29T14:41:00.000Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  const sincronizacion: Sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  const { motor, almacen } = sincronizacion;
  const deSesion = {
    motor,
    almacen,
    usuarioId: USUARIO,
    claveHash: () => clavesDerivadas().claveHash,
  };
  const conClave = { ...deSesion, clave: () => claveDeDominio('agenda') };
  const agenda = crearRepositorioAgenda({ ...deSesion, claveAgenda: conClave.clave });
  const encuentros = crearRepositorioEncuentros(conClave);
  const personas = crearRepositorioPersonas(conClave);
  const registros = crearRepositorioRegistros(conClave);
  const oracion = crearRepositorioOracion({
    ...deSesion,
    claveOracion: () => claveDeDominio('oracion'),
  });
  const entreDos = crearAcompanamientosEnMemoria();
  entreDos.datos.claves.set(USUARIO, parDeCompartir().publicaBase64);
  let conRed = true;
  global.fetch = (async (...pedido: Parameters<typeof entreDos.transporte>) => {
    if (!conRed) throw new TypeError('Network request failed');
    return entreDos.transporte(...pedido);
  }) as typeof global.fetch;

  const alSalir = {
    alLeer: jest.fn(),
    alAbrirMiProceso: jest.fn(),
    alAbrirDeLaAgenda: jest.fn(),
    alAbrirOracion: jest.fn(),
    alProponerCita: jest.fn(),
    alAnotarCharla: jest.fn(),
    alPedirOracion: jest.fn(),
    alRegresar: jest.fn(),
    alBuscar: jest.fn(),
  };
  const anotar = (contenido: ContenidoAcompanamiento) =>
    registros.guardar({
      // De cada persona hay uno: con otro identificador, al cambiarlo desde la pantalla habría dos.
      ...(contenido.clase === 'atencion' || contenido.clase === 'vinculo'
        ? { id: registros.idDe(contenido) }
        : {}),
      contenido,
      marca: null,
    });
  const construir = async (): Promise<Sincronizacion> => sincronizacion;
  let consultas: QueryClient | null = null;
  function TomarConsultas() {
    const cliente = useQueryClient();
    useEffect(() => void (consultas = cliente), [cliente]);
    return null;
  }
  /** Otra pantalla, con lo mismo guardado. */
  const montarOtra = (pantalla: ReactElement) =>
    renderizar(
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={construir}
        sincronizarEnSegundoPlano={false}
      >
        <TomarConsultas />
        <ProveedorNotificaciones
          servicio={crearServicioNotificaciones(puertoDePrueba('concedido').puerto)}
        >
          {pantalla}
        </ProveedorNotificaciones>
      </ProveedorSincronizacion>,
    );

  return {
    alSalir,
    entreDos,
    almacen,
    motor,
    ponerPersona: async (nombre: string, mas: Partial<ContenidoPersona> = {}): Promise<string> =>
      (
        await personas.guardar({
          contenido: {
            nombre,
            nombresDeAntes: [],
            cumple: null,
            avisoDeCumple: false,
            cadaCuanto: null,
            notas: '',
            ...mas,
          },
        })
      ).id,
    ponerApunte: (mas: Partial<typeof CITA>, de = CITA, completadaEn: string | null = null) => {
      const { id: _, ...contenido } = { ...de, ...mas };
      return agenda.guardar({
        contenido: { ...contenido, saltadas: [], hechas: [] },
        completadaEn,
      });
    },
    ponerCharla: (dia: string, mas: Partial<ContenidoEncuentro> = {}) =>
      encuentros.guardar({
        contenido: {
          apunteId: '',
          dia,
          titulo: '',
          personas: ['Marta'],
          puntos: [],
          notas: '',
          ...mas,
        },
      }),
    ponerPeticion: (titulo: string, nombres = ['Marta']) =>
      oracion.guardar({ titulo, detalle: '', personas: nombres }),
    responder: (id: string) => oracion.cambiarEstado(id, 'answered'),
    /** Algo de su acompañamiento, tal cual. */
    anotar,
    /** Participa, y enseña esto. */
    participa: async (personaId: string, ensena: Partial<HojaDeQuienEsAcompanado> = {}) => {
      const ella = entreDos.persona('marta');
      const id = entreDos.porLaIglesia(USUARIO, ella.usuarioId, 'iglesia');
      await ella.ensena(id, hoja(ensena));
      await anotar({ ...sinVinculo(personaId), acompanamientoId: id });
      return { id, ella };
    },
    sinRed: () => void (conRed = false),
    noCabeMas: () =>
      void jest.spyOn(motor, 'registrarCambioLocal').mockImplementation(async () => {
        throw new Error('SQLITE_FULL: database or disk is full');
      }),
    /** Lo que ha llegado mientras tanto, como tras una ronda. */
    releer: () => act(async () => consultas?.invalidateQueries()),
    registros: async () => (await registros.leer()).todos,
    apuntes: async () => (await agenda.leer()).apuntes,
    encuentros: async () => (await encuentros.leer()).todos,
    personas: async () => (await personas.leer()).todos,
    montar: () => montarOtra(<PersonasContenedor {...alSalir} />),
    montarOtra,
  };
}

export const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
export const pulsar = async (name: string | RegExp, role = 'button'): Promise<void> => {
  const uno = await screen.findByRole(role as 'button', { name });
  await act(async () => void fireEvent.press(uno));
};
export const marcar = (nombre: string | RegExp): Promise<void> => pulsar(nombre, 'checkbox');
export const verParte = (nombre: string | RegExp): Promise<void> => pulsar(nombre, 'tab');
export const cabecera = (name: string | RegExp) => screen.findByRole('header', { name });
