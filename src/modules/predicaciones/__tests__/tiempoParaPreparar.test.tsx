// Apartar tiempo para preparar una, de punta a punta y con el cifrado real: se ofrece, se elige,
// se guarda en la agenda, se deshace, y qué pasa cuando cambia de día o se elimina.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import type { Apunte } from '@modules/agenda/models/apunte';
import {
  HORARIO_SUPUESTO,
  type ContenidoHorario,
  type Preparacion,
} from '@modules/agenda/models/organizacion';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioOrganizacion } from '@modules/agenda/repositories/repositorioOrganizacion';
import { ratoParaPreparar } from '@modules/agenda/use-cases/organizar/gestionOrganizar';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import es from '@shared/i18n/locales/es.json';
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
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { tocarDia } from '@shared/testing/calendario';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { ContenidoPredicacion } from '../models/predicacion';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { PredicacionesContenedor } from '../screens/PredicacionesContenedor';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useSoloConWifi: () => false,
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: jest.fn() }),
}));
jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { predicaciones, agenda, comun } = es;
const { preparar, empezar, camino, datos, formulario, grupos } = predicaciones;
const USUARIO = 'usuario-1';
const DOMINGO = '2027-01-10';
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;
const alAbrirCita = jest.fn();

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  alAbrirCita.mockReset();
  telefono = puertoDePrueba('sinDecidir');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
    dispositivoId: 'dispositivo-1',
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const comunes = () => ({
  motor: sincronizacion.motor,
  almacen: sincronizacion.almacen,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const claveAgenda = () => claveDeDominio('agenda');
const laAgenda = () => crearRepositorioAgenda({ ...comunes(), claveAgenda });
const lasPredicaciones = () => crearRepositorioPredicaciones({ ...comunes(), clave: claveAgenda });
const suHorario = (cambio: Partial<ContenidoHorario>) =>
  crearRepositorioOrganizacion({ ...comunes(), clave: claveAgenda }).cambiar(
    HORARIO_SUPUESTO,
    (suyo) => ({ ...suyo, ...cambio }),
  );
const preparacion = (cambio: Partial<Preparacion>): Partial<ContenidoHorario> => ({
  preparacion: { ...HORARIO_SUPUESTO.preparacion, ...cambio },
});
const una = (cambio: Partial<ContenidoPredicacion> = {}) =>
  lasPredicaciones().guardar({
    contenido: {
      titulo: 'El buen pastor',
      clase: 'predicacion',
      fecha: DOMINGO,
      hora: '11:00',
      lugar: '',
      pasajes: [],
      idea: '',
      bosquejo: '',
      pasos: [],
      aviso: null,
      ...cambio,
    },
  });
const unRato = (predicacionId: string, dia: string, hora = '10:00', horaFin = '11:00') =>
  laAgenda().guardar({
    contenido: {
      ...(ratoParaPreparar(
        { dia, hora, horaFin },
        { predicacionId, titulo: 'Preparar' },
      ) as Apunte),
      saltadas: [],
      hechas: [],
      ambito: null,
      prioridad: null,
      traslado: null,
      lleva: null,
      esperaA: [],
    },
    completadaEn: null,
  });
const ratosDe = async (predicacionId: string) =>
  (await laAgenda().leer()).apuntes
    .filter(({ preparaA }) => preparaA === predicacionId)
    .sort((a, b) => `${a.fecha}`.localeCompare(`${b.fecha}`));
const dias = async (predicacionId: string) =>
  (await ratosDe(predicacionId)).map(({ fecha }) => fecha);

let consultas: QueryClient;
function TomarConsultas() {
  const cliente = useQueryClient();
  useEffect(() => void (consultas = cliente), [cliente]);
  return null;
}
const construir = async () => sincronizacion;
const montar = (clave?: string) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <TomarConsultas />
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
        <PredicacionesContenedor
          porSeguir={clave === undefined ? undefined : { clave }}
          alAbrirCita={alAbrirCita}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name }))[0]!;
  await act(async () => void fireEvent.press(uno));
};
const enElCamino = () => screen.findByText(camino.ademas);
const abrirDatos = async () => {
  await enElCamino();
  await pulsar(datos.titulo);
  await screen.findByLabelText(formulario.titulo);
};
const ponerDia = async (dia: string, antes = grupos.sinFecha) => {
  await pulsar(`${agenda.escribir.dia}: ${antes}`);
  tocarDia(dia);
};
const con = (texto: string, valores: Record<string, string | number>): string =>
  Object.entries(valores).reduce((t, [k, v]) => t.replace(`{{${k}}}`, String(v)), texto);
const apartados = (count: number, tiempo: string) =>
  con(count === 1 ? preparar.apartados_one : preparar.apartados_other, { count, tiempo });
const HUECO = /^(?!.* en total).+ \d+:\d\d – \d+:\d\d$/;

describe('apartarlo', () => {
  it('se ofrece, se elige cuánto, se ven los ratos y se guardan en la agenda; y se deshace', async () => {
    const { id } = await una();
    montar(id);
    await pulsar(preparar.ofrecer);

    // De entrada, lo suyo de siempre: cuatro horas, de una en una.
    expect(await screen.findByRole('button', { name: '4 h' })).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ selected: true }),
    );
    expect(screen.getAllByText(HUECO)).toHaveLength(4);
    await pulsar('2 h');
    expect(screen.getAllByText(HUECO)).toHaveLength(2);
    expect(await ratosDe(id)).toEqual([]);

    await pulsar(preparar.apartar);
    await enElCamino();
    expect(await screen.findByText(apartados(2, '2 h'))).toBeTruthy();
    expect(await ratosDe(id)).toMatchObject([
      { clase: 'cita', titulo: 'Preparar «El buen pastor»', bloque: 'preparacion', aviso: 10 },
      { fecha: '2027-01-09', bloque: 'preparacion' },
    ]);
    // Y desde ahora se sabe cuánto hay, y ya no se ofrece.
    expect(boton(preparar.titulo)?.props.accessibilityHint).toMatch(/^2 h en total\. /);
    expect(boton(preparar.ofrecer)).toBeNull();
    expect(telefono.telefono.preguntas).toBe(1);

    await pulsar(preparar.deshacer);
    await waitFor(async () => expect(await ratosDe(id)).toEqual([]));
    expect(await screen.findByRole('button', { name: preparar.ofrecer })).toBeTruthy();
    expect(screen.queryByText(apartados(2, '2 h'))).toBeNull();
  });

  it('cada rato se puede llevar a otro día, a otra hora, o quitar', async () => {
    const { id } = await una();
    await suHorario(preparacion({ minutos: 120 }));
    montar(id);
    await pulsar(preparar.ofrecer);
    await waitFor(() => expect(screen.getAllByText(HUECO)).toHaveLength(2));

    await pulsar(/^Rato: .*9 de enero/);
    await pulsar(`${preparar.queDia}: Miércoles 6`);
    await pulsar(`${preparar.aQueHora}: 16:00`);
    expect(screen.getByText('Miércoles, 6 de enero 16:00 – 17:00')).toBeTruthy();
    await pulsar(/^Rato: Hoy/);
    await pulsar(/^Quitar el rato: Hoy/);
    expect(screen.getAllByText(HUECO)).toHaveLength(1);

    await pulsar(preparar.apartar);
    await enElCamino();
    expect(await ratosDe(id)).toMatchObject([
      { fecha: '2027-01-06', hora: '16:00', horaFin: '17:00' },
    ]);
  });

  it('cuenta con lo que ya hay, y si no cabe todo dice cuánto falta', async () => {
    const { id } = await una({ fecha: '2026-12-31' });
    await suHorario({
      jornadas: HORARIO_SUPUESTO.jornadas.map(() => ({ desde: '09:00', hasta: '12:00' })),
      descanso: null,
      respiro: 0,
    });
    await unRato('otra', '2026-12-30', '09:00', '11:00');
    montar(id);
    await pulsar(preparar.ofrecer);
    // Hoy de diez a doce, y mañana de once a doce.
    expect(await screen.findByText(con(preparar.faltan, { tiempo: '1 h' }))).toBeTruthy();
    expect(screen.getAllByText(HUECO)).toHaveLength(3);

    await pulsar('1 h');
    expect(screen.queryByText(con(preparar.faltan, { tiempo: '1 h' }))).toBeNull();
  });

  it('sin ningún hueco lo dice, y no deja guardar nada', async () => {
    const { id } = await una({ fecha: '2026-12-30' });
    await suHorario({ jornadas: HORARIO_SUPUESTO.jornadas.map(() => null) });
    montar(id);
    await pulsar(preparar.ofrecer);
    expect(await screen.findByText(preparar.sinSitio)).toBeTruthy();
    expect(boton(preparar.apartar)?.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('si se corta a la mitad se dice, y al repetir no sale ninguno dos veces', async () => {
    const { id } = await una();
    montar(id);
    await pulsar(preparar.ofrecer);
    await waitFor(() => expect(screen.getAllByText(HUECO)).toHaveLength(4));
    const guardar = sincronizacion.motor.registrarCambioLocal;
    let cuantas = 0;
    jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockImplementation((...que) => {
      cuantas += 1;
      return cuantas === 3 ? Promise.reject(new Error('SQLITE_FULL')) : guardar(...que);
    });
    await pulsar(preparar.apartar);
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(await ratosDe(id)).toHaveLength(2);
    await pulsar(preparar.apartar);
    await enElCamino();
    expect(await ratosDe(id)).toHaveLength(4);
  });

  it('sin día, pasada o ya hoy, no se ofrece nada', async () => {
    for (const fecha of [null, '2026-12-13', '2026-12-29']) {
      const { id } = await una({ fecha, hora: null });
      const vista = montar(id);
      await enElCamino();
      expect(boton(preparar.ofrecer)).toBeNull();
      expect(boton(preparar.titulo)).toBeNull();
      vista.unmount();
    }
  });
});

describe('solo, a quien lo tiene así en su horario', () => {
  beforeEach(() => suHorario(preparacion({ minutos: 120, sola: true })));

  it('al empezarla con día se aparta, se dice cuáles, y deshacerlo no lo repite', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await act(async () =>
      fireEvent.changeText(await screen.findByLabelText(empezar.campo), 'El buen pastor'),
    );
    await ponerDia(DOMINGO);
    await pulsar(empezar.accion);
    await enElCamino();

    expect(await screen.findByText(apartados(2, '2 h'))).toBeTruthy();
    expect(screen.getAllByText(HUECO)).toHaveLength(2);
    const id = (await lasPredicaciones().leer()).todos[0]?.id ?? '';
    expect(await ratosDe(id)).toHaveLength(2);

    await pulsar(preparar.deshacer);
    expect(await screen.findByRole('button', { name: preparar.ofrecer })).toBeTruthy();
    await act(async () => void (await consultas.invalidateQueries()));
    expect(await ratosDe(id)).toEqual([]);
  });

  it('y al darle día a una que no tenía', async () => {
    const { id } = await una({ fecha: null, hora: null });
    montar(id);
    await abrirDatos();
    await ponerDia(DOMINGO);
    await pulsar(comun.volver);
    await enElCamino();
    expect(await screen.findByText(apartados(2, '2 h'))).toBeTruthy();
    expect(await ratosDe(id)).toHaveLength(2);

    // Mirarla otra vez, o cambiarle otra cosa, no aparta más.
    await abrirDatos();
    await act(async () =>
      fireEvent.changeText(screen.getByLabelText(formulario.titulo), 'Un buen pastor'),
    );
    await pulsar(comun.volver);
    await enElCamino();
    expect(await ratosDe(id)).toHaveLength(2);
  });

  it('no si el día ya lo tenía, si ha llegado de otro teléfono o si ya había algo apartado', async () => {
    const conDia = await una();
    const primera = montar(conDia.id);
    await abrirDatos();
    await ponerDia('2027-01-17', 'Domingo, 10 de enero');
    await pulsar(comun.volver);
    await enElCamino();
    expect(await screen.findByRole('button', { name: preparar.ofrecer })).toBeTruthy();
    expect(await ratosDe(conDia.id)).toEqual([]);
    primera.unmount();

    const sinDia = await una({ fecha: null, hora: null });
    const segunda = montar(sinDia.id);
    await abrirDatos();
    const { id: _, creadoEn: __, actualizadoEn: ___, ...contenido } = sinDia;
    await lasPredicaciones().guardar({
      id: sinDia.id,
      contenido: { ...contenido, fecha: DOMINGO },
    });
    await act(async () => void (await consultas.invalidateQueries()));
    await pulsar(comun.volver);
    await enElCamino();
    expect(await screen.findByRole('button', { name: preparar.ofrecer })).toBeTruthy();
    expect(await ratosDe(sinDia.id)).toEqual([]);
    segunda.unmount();

    const conRato = await una({ fecha: null, hora: null });
    await unRato(conRato.id, '2027-01-05');
    montar(conRato.id);
    await abrirDatos();
    await ponerDia(DOMINGO);
    await pulsar(comun.volver);
    await enElCamino();
    expect(await screen.findByRole('button', { name: preparar.titulo })).toBeTruthy();
    expect(await ratosDe(conRato.id)).toHaveLength(1);
  });
});

describe('cuando los que hay ya no sirven', () => {
  it('se cambia de día: se ofrece repartirlos, y se mueven los mismos', async () => {
    const { id } = await una({ fecha: '2027-01-05' });
    const bueno = await unRato(id, '2026-12-30');
    const tarde = await unRato(id, '2027-01-07');
    montar(id);
    expect(await screen.findByText(con(preparar.fuera_one, { count: 1 }))).toBeTruthy();
    // Solos no se tocan.
    expect(await dias(id)).toEqual(['2026-12-30', '2027-01-07']);

    await pulsar(preparar.repartir);
    expect(await screen.findByText(new RegExp(preparar.seMueven_one))).toBeTruthy();
    await pulsar(preparar.apartar);
    await enElCamino();
    const quedan = await ratosDe(id);
    expect(quedan.map((rato) => rato.id).sort()).toEqual([bueno.id, tarde.id].sort());
    expect(quedan.every(({ fecha }) => (fecha ?? '') < '2027-01-05')).toBe(true);
    expect(screen.queryByText(con(preparar.fuera_one, { count: 1 }))).toBeNull();

    await pulsar(preparar.deshacer);
    await waitFor(async () => expect(await dias(id)).toEqual(['2026-12-30', '2027-01-07']));
  });

  it('se queda sin fecha: se pueden quitar, y devolverlos', async () => {
    const { id } = await una({ fecha: null, hora: null });
    await unRato(id, '2027-01-07');
    await unRato(id, '2027-01-08');
    montar(id);
    expect(await screen.findByText(con(preparar.sinDia_other, { count: 2 }))).toBeTruthy();
    expect(boton(preparar.repartir)).toBeNull();
    await pulsar(preparar.quitarlos_other);
    expect(await screen.findByText(con(preparar.quitados_other, { count: 2 }))).toBeTruthy();
    expect(await ratosDe(id)).toEqual([]);

    await pulsar(preparar.deshacer);
    await waitFor(async () => expect(await dias(id)).toEqual(['2027-01-07', '2027-01-08']));
  });

  it('al eliminarla se pregunta por ellos: con los dos, o solo ella', async () => {
    const eliminarla = async (como: string) => {
      const { id } = await una();
      await unRato(id, '2027-01-07');
      const vista = montar(id);
      await screen.findByRole('button', { name: preparar.titulo });
      await pulsar(comun.masOpciones);
      await pulsar(predicaciones.eliminar.accion);
      expect(await screen.findByText(con(preparar.alEliminar_one, { count: 1 }))).toBeTruthy();
      await pulsar(como);
      await screen.findByRole('header', { name: predicaciones.titulo });
      const quedan = await ratosDe(id);
      vista.unmount();
      return quedan;
    };
    expect(await eliminarla(preparar.eliminarCon_one)).toEqual([]);
    expect(await eliminarla(preparar.eliminarSolo)).toHaveLength(1);
  });
});

describe('verlo', () => {
  it('cuándo es cada rato, abrirlo en la agenda, quitar uno y apartar más', async () => {
    const { id } = await una();
    const primero = await unRato(id, '2026-12-28');
    const jueves = await unRato(id, '2027-01-07');
    montar(id);
    await pulsar(preparar.titulo);
    expect(await screen.findByText(con(preparar.tenidos, { tiempo: '1 h' }))).toBeTruthy();
    await pulsar(/^Jueves, 7 de enero · 10:00/);
    expect(alAbrirCita).toHaveBeenCalledWith(jueves.id);

    await pulsar(/^Quitar el rato: Jueves/);
    expect(await screen.findByText(preparar.ninguno)).toBeTruthy();
    expect((await ratosDe(id)).map((rato) => rato.id)).toEqual([primero.id]);
    await pulsar(preparar.deshacer);
    expect(await screen.findByText(/^Jueves, 7 de enero/)).toBeTruthy();

    await pulsar(preparar.mas);
    // De cuatro horas que quiere, dos ya están: se parte de las otras dos.
    expect(await screen.findByRole('button', { name: new RegExp('2 h$') })).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ selected: true }),
    );
    await pulsar(preparar.apartar);
    expect(await screen.findByText(apartados(2, '2 h'))).toBeTruthy();
    expect(await ratosDe(id)).toHaveLength(4);
  });

  it('en la lista, arriba, cuánto hay para la que toca', async () => {
    const { id } = await una();
    await unRato(id, '2027-01-07', '10:00', '11:30');
    await unRato('otra', '2027-01-07', '15:00', '16:00');
    montar();
    const primera = await screen.findByRole('button', {
      name: `${predicaciones.lista.seguir}: El buen pastor`,
    });
    await waitFor(() =>
      expect(primera.props.accessibilityHint).toMatch(/\nPara prepararla: 1 h 30 min$/),
    );
  });

  it('todo lo que se toca tiene nombre, papel y sitio para el dedo', async () => {
    const { id } = await una();
    await unRato(id, '2027-01-07');
    montar(id);
    const revisar = () => {
      const todos = interactivosDe(screen.root);
      expect(sinNombre(todos)).toEqual([]);
      expect(sinRol(todos)).toEqual([]);
      expect(demasiadoPequenos(todos)).toEqual([]);
    };
    await pulsar(preparar.titulo);
    await screen.findByText(preparar.porVenir);
    revisar();
    await pulsar(preparar.mas);
    await screen.findByText(preparar.serian);
    await pulsar(/^Rato: /);
    revisar();
  });
});
