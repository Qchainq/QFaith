// Lo que ve quien participa, con la aplicación de quien acompaña abierta: la agenda, el cifrado,
// el motor y el servidor de verdad, y el otro teléfono de la misma persona al otro lado.
//
// Aquí el reloj anda: lo que se vuelve a leer se distingue por cuándo.
import { act } from '@testing-library/react-native';

import {
  useAcompanamientos,
  useFuentesEntreDos,
  useHacerEntreDos,
} from '@modules/acompanamiento/hooks/useEntreDos';
import { useHacerConRegistros } from '@modules/acompanamiento/hooks/useRegistros';
import type { HojaDeQuienAcompana } from '@modules/acompanamiento/models/hojas';
import { sinVinculo } from '@modules/acompanamiento/models/registros';
import { crearRepositorioRegistros } from '@modules/acompanamiento/repositories/repositorioRegistros';
import { elegirQueComparto, invitar } from '@modules/acompanamiento/use-cases/entreDos';
import { abrirAcompanamientos } from '@modules/acompanamiento/use-cases/hojas';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { crearAcompanamientosEnMemoria } from '@shared/testing/acompanamientosEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { useEliminarPersona } from '../hooks/usePersonas';
import { crearRepositorioPersonas } from '../repositories/repositorioPersonas';
import { AcompanamientosAlDia } from '../services/AcompanamientosAlDia';
import { cita, persona } from './deEjemplo';

const YO = 'usuario-1';
const FICHA = 'ficha-de-marta';
const EN = (dias: number) => moverDia(diaDe(new Date().toISOString()), dias);

const mockCopia = { encendida: true, soloConWifi: false, seSabe: true };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({ useCopiaEnLaNube: () => mockCopia }));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  tokenAcceso: async () => 'usuario-1',
}));
jest.mock('@shared/services/red/wifi', () => ({ useHayWifi: () => false }));

const { fetch } = globalThis;
afterEach(() => void (globalThis.fetch = fetch));

const contenidoDe = <T extends { id: string; creadoEn: string; actualizadoEn: string }>({
  id: _id,
  creadoEn: _creadoEn,
  actualizadoEn: _actualizadoEn,
  ...contenido
}: T) => contenido;

/** Lo que haría una pantalla. */
function useMano() {
  return {
    ...useHacerEntreDos(),
    conRegistros: useHacerConRegistros().hacer,
    eliminar: useEliminarPersona(),
    fuentes: useFuentesEntreDos(),
  };
}
let mano: ReturnType<typeof useMano>;
function Mano() {
  mano = useMano();
  return null;
}
/** Una pantalla que enseña quién participa: lo pregunta al abrirse. */
function QuienParticipa() {
  useAcompanamientos();
  return null;
}

async function preparar() {
  Object.assign(mockCopia, { encendida: true, soloConWifi: false });
  bloquear();
  await olvidarDispositivo(YO);
  await inicializarCuenta({ usuarioId: YO, llave: llaveDePrueba() });
  useEstadoSincronizacion.getState().reiniciar();
  useEstadoSesion.getState().abrirSesion({ id: YO, correo: 'yo@ejemplo.invalid' }, 'dispositivo-1');

  const remoto = crearServidorEnMemoria();
  const telefono = (dispositivoId: string) => {
    const sincronizacion = crearSincronizacionDePrueba({ usuarioId: YO, remoto, dispositivoId });
    const { motor, almacen } = sincronizacion;
    const clave = () => claveDeDominio('agenda');
    const deSesion = {
      motor,
      almacen,
      usuarioId: YO,
      claveHash: () => clavesDerivadas().claveHash,
    };
    const personas = crearRepositorioPersonas({ ...deSesion, clave });
    const agenda = crearRepositorioAgenda({ ...deSesion, claveAgenda: clave });
    return {
      sincronizacion,
      motor,
      registros: crearRepositorioRegistros({ ...deSesion, clave }),
      conocer: (id: string, nombre: string) =>
        personas.guardar({ id, contenido: contenidoDe(persona(nombre)), marca: null }),
      quedar: (titulo: string, con: string, fecha: string) =>
        agenda.guardar({
          contenido: contenidoDe(cita(titulo, [con], { fecha })),
          completadaEn: null,
          marca: null,
        }),
    };
  };
  const mio = telefono('dispositivo-1');

  const entreDos = crearAcompanamientosEnMemoria();
  entreDos.datos.claves.set(YO, parDeCompartir().publicaBase64);
  const deMarta = entreDos.persona('marta');
  globalThis.fetch = entreDos.transporte as typeof globalThis.fetch;
  const acompanamientoId = entreDos.porLaIglesia(YO, 'marta', 'iglesia');
  const vinculo = {
    ...sinVinculo(FICHA),
    acompanamientoId,
    miNombre: 'Elisa',
    comparto: { etapa: false, proxima: true, encargos: true },
  };
  await mio.conocer(FICHA, 'Marta');
  await mio.registros.guardar({ id: mio.registros.idDe(vinculo), contenido: vinculo, marca: null });

  const construir = async (): Promise<Sincronizacion> => mio.sincronizacion;
  const con = (pantalla: React.ReactNode = null) => (
    <ProveedorSincronizacion
      usuarioId={YO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <AcompanamientosAlDia />
      <Mano />
      {pantalla}
    </ProveedorSincronizacion>
  );
  return {
    entreDos,
    deMarta,
    mio,
    tableta: telefono('tableta'),
    con,
    montar: () => renderizar(con()),
    loQueVe: async (): Promise<HojaDeQuienAcompana | null> => {
      const [uno] = abrirAcompanamientos(await deMarta.servidor.mios(), deMarta.par);
      return uno?.soyMentor === false ? uno.hoja : null;
    },
    veces: (que: string) => entreDos.datos.pedido.filter((cual) => cual === que).length,
  };
}

const esperar = (ms: number) => act(() => new Promise<void>((listo) => setTimeout(listo, ms)));
/** Lo justo para que, si fuera a hacer algo, ya lo hubiera hecho. */
const unRato = () => esperar(300);
/** Hasta que se cumpla. Lo que pasa mientras no lo mira ninguna pantalla. */
async function hasta(que: () => Promise<void> | void): Promise<void> {
  for (let quedan = 100; quedan > 0; quedan -= 1) {
    try {
      return await act(async () => que());
    } catch {
      await esperar(30);
    }
  }
  return que();
}

it('ve cuándo os veis, y sin cambiar nada no se publica otra vez', async () => {
  const { mio, loQueVe, veces, montar } = await preparar();
  await mio.quedar('Hablar de su recaída', 'Marta', EN(3));
  montar();
  await hasta(async () =>
    expect(await loQueVe()).toMatchObject({
      nombre: 'Elisa',
      proxima: { dia: EN(3), hora: null },
      encargos: [],
    }),
  );
  await unRato();
  expect(veces('publicar_hoja')).toBe(1);
});

it('si en la tableta conociste a otra Marta, no se le enseña lo que podría ser de la otra', async () => {
  const { mio, tableta, loQueVe, montar } = await preparar();
  await tableta.conocer('la-otra', 'Marta');
  await tableta.quedar('Con la otra', 'Marta', EN(2));
  await tableta.motor.sincronizar();
  await mio.quedar('Con ella', 'Marta', EN(3));
  montar();
  await hasta(async () => expect((await loQueVe())?.nombre).toBe('Elisa'));
  expect((await loQueVe())?.proxima).toBeNull();
  await unRato();
  expect((await loQueVe())?.proxima).toBeNull();
});

it('lo que se apaga se quita sin esperar a la ronda, y queda subido', async () => {
  const { mio, loQueVe, montar } = await preparar();
  await mio.quedar('Café', 'Marta', EN(3));
  montar();
  await hasta(async () => expect((await loQueVe())?.proxima?.dia).toBe(EN(3)));
  await act(() =>
    mano.conRegistros((registros) => elegirQueComparto({ registros }, FICHA, { proxima: false })),
  );
  // Aquí nadie sincroniza por detrás: lo sube y lo cambia la propia vuelta.
  await hasta(async () => expect((await loQueVe())?.proxima).toBeNull());
  expect(await mio.motor.quedaPorSubir()).toBe(false);
});

it('al quitar a la persona de la lista deja de verlo en el momento, y no vuelve', async () => {
  const { mio, loQueVe, montar, entreDos } = await preparar();
  montar();
  await hasta(async () => expect((await loQueVe())?.nombre).toBe('Elisa'));
  await act(() => mano.eliminar.mutateAsync(FICHA));
  await hasta(async () => expect(await loQueVe()).toBeNull());
  await unRato();
  expect(await loQueVe()).toBeNull();
  expect(entreDos.datos.relaciones[0]?.status).toBe('active');
  expect(await mio.motor.quedaPorSubir()).toBe(false);
});

it('si acepta con la aplicación abierta, le llega al abrir una pantalla y no a los cinco minutos', async () => {
  const { entreDos, mio, deMarta, con, loQueVe, montar } = await preparar();
  entreDos.datos.relaciones = [];
  await mio.registros.cambiar(mio.registros.idDe(sinVinculo(FICHA)), null, () => sinVinculo(FICHA));
  const { rerender } = montar();
  await unRato();
  const { codigo } = await act(() =>
    mano.hacer((fuentes) => invitar(fuentes, { personaId: FICHA, nombre: 'Elisa' }, new Date())),
  );
  await unRato();
  expect(await deMarta.acepta(codigo)).not.toBeNull();
  await unRato();
  expect(await loQueVe()).toBeNull();

  rerender(con(<QuienParticipa />));
  await hasta(async () => expect((await loQueVe())?.nombre).toBe('Elisa'));
  // Y no se quedan llamándose la una a la otra.
  await unRato();
  const { length } = entreDos.datos.pedido;
  await unRato();
  expect(entreDos.datos.pedido).toHaveLength(length);
});

it('con algo de las personas que no se abre, no se publica que ya no hay nada', async () => {
  const { mio, entreDos, veces, montar } = await preparar();
  await mio.motor.registrarCambioLocal({
    id: '99999999-9999-4999-8999-999999999999',
    tipoEntidad: 'people',
    sobre: {
      encryptedPayload: 'no se abre',
      encryptionVersion: 1,
      keyId: 'otra',
      nonce: 'n',
      contentHash: 'h',
    },
    metadatos: {},
  });
  montar();
  await hasta(() => expect(entreDos.datos.pedido).toContain('mis_acompanamientos'));
  await unRato();
  expect(veces('publicar_hoja')).toBe(0);
});

it('con la copia apagada se comparte igual, y lo demás no se sube', async () => {
  const { mio, loQueVe, montar } = await preparar();
  mockCopia.encendida = false;
  montar();
  await hasta(async () => expect((await loQueVe())?.nombre).toBe('Elisa'));
  await act(() => mano.eliminar.mutateAsync(FICHA));
  await hasta(async () => expect(await loQueVe()).toBeNull());
  await unRato();
  expect(await mio.motor.quedaPorSubir()).toBe(true);
});

it.each([
  ['esperando a una wifi', () => void (mockCopia.soloConWifi = true)],
  ['con la aplicación bloqueada', () => useEstadoSesion.getState().bloquear()],
])('%s no pregunta nada', async (_como, poner) => {
  const { entreDos, montar } = await preparar();
  poner();
  montar();
  await unRato();
  expect(entreDos.datos.pedido).toEqual([]);
});

it('esperando a una wifi, quitarla de la lista retira la hoja y no sube nada', async () => {
  const { mio, loQueVe, montar, veces } = await preparar();
  const { unmount } = montar();
  await hasta(async () => expect((await loQueVe())?.nombre).toBe('Elisa'));
  unmount();
  await mio.quedar('Café', 'Marta', EN(3));
  mockCopia.soloConWifi = true;
  montar();
  await unRato();
  await act(() => mano.eliminar.mutateAsync(FICHA));
  await hasta(async () => expect(await loQueVe()).toBeNull());
  await unRato();
  expect(veces('retirar_hoja')).toBe(1);
  expect(await mio.motor.quedaPorSubir()).toBe(true);
});

it('sin nadie con quien compartir no pregunta nada', async () => {
  const { mio, entreDos, montar } = await preparar();
  await mio.registros.cambiar(mio.registros.idDe(sinVinculo(FICHA)), null, () => sinVinculo(FICHA));
  montar();
  await unRato();
  expect(entreDos.datos.pedido).toEqual([]);
});

it('si el servidor todavía no sabe de esto, no falla ni insiste', async () => {
  const { entreDos, montar } = await preparar();
  entreDos.datos.red = 'sinMigracion';
  const pide = jest.fn(entreDos.transporte);
  globalThis.fetch = pide as typeof globalThis.fetch;
  montar();
  await hasta(() => expect(pide).toHaveBeenCalled());
  await unRato();
  expect(pide.mock.calls.length).toBeLessThan(4);
});
