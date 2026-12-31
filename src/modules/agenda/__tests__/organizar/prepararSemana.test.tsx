// Preparar la semana en pantalla, con el cifrado de verdad: contestar, ver lo que se propone,
// guardarla, verla en la agenda y deshacerla. Y con qué horas se cuenta.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearRepositorioPersonas } from '@modules/personas/repositories/repositorioPersonas';
import { crearRepositorioPredicaciones } from '@modules/predicaciones/repositories/repositorioPredicaciones';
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
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { BorradorApunte } from '../../models/apunte';
import { claveDeOrganizar, claveDeSemana } from '../../models/clave';
import type { ContenidoHorario, ContenidoSemana } from '../../models/organizacion';
import {
  crearRepositorioOrganizacion,
  TIPO_ORGANIZACION,
} from '../../repositories/repositorioOrganizacion';
import { crearRepositorioAgenda } from '../../repositories/repositorioAgenda';
import { AgendaContenedor } from '../../screens/AgendaContenedor';
import { guardarApunte } from '../../use-cases/gestionAgenda';
import { CITA, TAREA } from '../enMemoria';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: jest.fn() }),
}));

const { semana, horario } = es.agenda.organizar;
const { preguntas, propuesta, cierre } = semana;
const USUARIO = 'usuario-1';
const LUNES = '2026-12-28';
const HOY = '2026-12-29';
const JUEVES = '2026-12-31';
const VIERNES = '2027-01-01';
const DOMINGO = '2027-01-03';
const EL_LUNES_QUE_VIENE = '2027-01-04';
let sincronizacion: Sincronizacion;
const alRegresar = jest.fn();

beforeEach(async () => {
  // Martes, a las siete y media de la mañana en Bogotá.
  fingirHoy('2026-12-29T12:30:00.000Z');
  jest.clearAllMocks();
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
  });
});
afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const enElAlmacen = () => ({
  motor: sincronizacion.motor,
  almacen: sincronizacion.almacen,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const laAgenda = () =>
  crearRepositorioAgenda({ ...enElAlmacen(), claveAgenda: () => claveDeDominio('agenda') });
const apuntar = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(laAgenda(), { ...CITA, ...borrador });
const apuntes = async () => (await laAgenda().leer()).apuntes;
const elApunte = async (titulo: string) => (await apuntes()).find((uno) => uno.titulo === titulo);
const organizado = async () =>
  (
    await crearRepositorioOrganizacion({
      ...enElAlmacen(),
      clave: () => claveDeDominio('agenda'),
    }).leer()
  ).todos;
const laSemana = async (lunes = LUNES): Promise<ContenidoSemana | undefined> =>
  (await organizado()).find((una): una is typeof una & ContenidoSemana => {
    return una.clase === 'semana' && una.lunes === lunes;
  });
const elHorario = async (): Promise<ContenidoHorario | undefined> =>
  (await organizado()).find((uno): uno is typeof uno & ContenidoHorario => uno.clase === 'horario');
const borradores = () => sincronizacion.almacen.listarBorradores();

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const montar = (que = 'semana') =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        <AgendaContenedor
          repositorioIglesia={
            { misIglesias: async () => [], misMembresias: async () => [] } as never
          }
          porSeguir={{ clave: claveDeOrganizar(que), regresar: true }}
          alRegresar={alRegresar}
          alAbrirFuera={jest.fn()}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const marcar = async (name: string | RegExp): Promise<void> => {
  const una = await screen.findByRole('checkbox', { name });
  await act(async () => void fireEvent.press(una));
};
const encender = async (name: string, encendido = true): Promise<void> => {
  const uno = await screen.findByRole('switch', { name });
  await act(async () => void fireEvent(uno, 'valueChange', encendido));
};
const escribir = async (campo: string, texto: string): Promise<void> => {
  const uno = await screen.findByLabelText(campo);
  await act(async () => void fireEvent.changeText(uno, texto));
};
const titular = (name: string) => screen.findByRole('header', { name });
const PREGUNTAS = [
  'compromisos',
  'personas',
  'ensenanza',
  'dios',
  'pendientes',
  'familia',
] as const;
const pasarHasta = async (pregunta: (typeof PREGUNTAS)[number]): Promise<void> => {
  await screen.findByText(/ de 6$/);
  for (let i = 0; i < 6; i += 1) {
    if (screen.queryByRole('header', { name: preguntas[pregunta] }) !== null) return;
    await pulsar(new RegExp(`^(${semana.siguiente}|${semana.pasar})$`));
  }
  await titular(preguntas[pregunta]);
};

describe('preparar la semana', () => {
  it('de principio a fin: se contesta, se guarda de una vez, se ve en la agenda', async () => {
    await apuntar({ titulo: 'Culto', fecha: DOMINGO, hora: '10:00', horaFin: '12:30' });
    await apuntar({ ...TAREA, titulo: 'Comprar el material' });
    await crearRepositorioPersonas({
      ...enElAlmacen(),
      clave: () => claveDeDominio('agenda'),
    }).guardar({
      contenido: {
        nombre: 'Marta',
        nombresDeAntes: [],
        cumple: '12-31',
        avisoDeCumple: false,
        cadaCuanto: null,
        notas: '',
      },
    });
    montar();

    // Lo que ya está, a la vista; y otro, escrito como se diría.
    expect(await titular(preguntas.compromisos)).toBeTruthy();
    expect(screen.getByText('Del 28 de diciembre al 3 de enero · 1 de 6')).toBeTruthy();
    expect(screen.getByText('Culto')).toBeTruthy();
    await escribir(semana.compromisos.campo, 'Dentista el jueves a las 17:00');
    expect(screen.getByText('«Dentista», el jueves, 17:00.')).toBeTruthy();
    // Sin darle a «Añadir»: pasar de pregunta no lo pierde.
    await pulsar(semana.siguiente);

    expect(await titular(preguntas.personas)).toBeTruthy();
    await marcar(/^Marta/);
    await pulsar('Cómo quieres acompañar a Marta: Café');
    await pulsar(semana.siguiente);

    expect(await titular(preguntas.ensenanza)).toBeTruthy();
    await pulsar(semana.pasar);

    expect(await titular(preguntas.dios)).toBeTruthy();
    await encender(semana.dios.oracion);
    await pulsar(semana.siguiente);

    expect(await titular(preguntas.pendientes)).toBeTruthy();
    await marcar(/^Comprar el material/);
    await pulsar(semana.siguiente);

    expect(await titular(preguntas.familia)).toBeTruthy();
    await pulsar(`${semana.queDias}: Viernes`);
    // Nada ha llegado a la agenda todavía.
    expect(await apuntes()).toHaveLength(2);
    await pulsar(semana.verMiSemana);

    expect(await titular(propuesta.titulo)).toBeTruthy();
    expect(screen.getByText('Con mi familia')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Culto$/ })).toBeTruthy();
    await pulsar(propuesta.guardar);

    expect(await titular(cierre.titulo)).toBeTruthy();
    expect(screen.getByText(cierre.loPrimero)).toBeTruthy();
    expect(await elApunte('Dentista')).toMatchObject({ fecha: JUEVES, hora: '17:00' });
    expect(await elApunte('Café con Marta')).toMatchObject({ clase: 'cita', personas: ['Marta'] });
    expect(await elApunte('Con mi familia')).toMatchObject({ fecha: VIERNES, bloque: 'familia' });
    expect(await elApunte('Tiempo de oración')).toMatchObject({
      bloque: 'oracion',
      repeticion: { cada: 'semana', hasta: DOMINGO },
    });
    expect((await elApunte('Comprar el material'))?.fecha).not.toBeNull();
    expect((await laSemana())?.preparadaEl).toBe(HOY);
    expect(await borradores()).toEqual([]);

    await pulsar(cierre.verAgenda);
    expect(
      await screen.findByRole('tab', { name: es.agenda.vistas.semana, selected: true }),
    ).toBeTruthy();
    expect((await screen.findAllByText('Dentista')).length).toBeGreaterThan(0);
  });

  it('deshacerla deja la agenda como estaba, y lo contestado sigue ahí para volver a guardarla', async () => {
    await apuntar({ ...TAREA, titulo: 'Comprar el material' });
    montar();
    await escribir(semana.compromisos.campo, 'Dentista el jueves a las 17:00');
    await pasarHasta('pendientes');
    await marcar(/^Comprar el material/);
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    // Las dos, y el rato para lo pendiente.
    expect(await apuntes()).toHaveLength(3);

    await pulsar(cierre.deshacer);
    expect(await titular(propuesta.titulo)).toBeTruthy();
    expect(await apuntes()).toEqual([
      expect.objectContaining({ titulo: 'Comprar el material', fecha: null }),
    ]);
    expect((await laSemana())?.preparadaEl).toBeNull();

    // Y guardarla otra vez no la da por borrada.
    expect(screen.getByRole('button', { name: /Dentista$/ })).toBeTruthy();
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    expect((await elApunte('Dentista'))?.fecha).toBe(JUEVES);
    expect(await apuntes()).toHaveLength(3);
  });

  it('lo propuesto se cambia: otro día, otra hora, o que esta vez no', async () => {
    await apuntar({ titulo: 'Comida', fecha: DOMINGO, hora: '14:00', horaFin: '15:00' });
    montar();
    await pasarHasta('personas');
    await escribir(semana.personas.campo, 'Daniel');
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);

    await pulsar(/Visitar a Daniel$/);
    await pulsar(`${semana.queDia}: Domingo`);
    // A una hora que choca, se dice y se deja.
    await escribir(propuesta.hoja.otraHora, '14:30');
    await pulsar(es.comun.cerrar);
    expect(await screen.findByText('Coincide con «Comida»')).toBeTruthy();

    await pulsar(/Visitar a Daniel$/);
    await pulsar(propuesta.hoja.quitar);
    expect(screen.queryByText('Visitar a Daniel')).toBeNull();
    await pulsar('Has quitado 1 · Volver a ponerla');
    // Vuelve donde se había dejado.
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    expect(await elApunte('Visitar a Daniel')).toMatchObject({ fecha: DOMINGO, hora: '14:30' });
  });

  it('en un día lleno se dice, y con la hora puesta se queda ahí', async () => {
    await apuntar({ titulo: 'Retiro', fecha: DOMINGO, hora: '07:00', horaFin: '22:00' });
    montar();
    await pasarHasta('personas');
    await escribir(semana.personas.campo, 'Daniel');
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(/Visitar a Daniel$/);
    await pulsar(`${semana.queDia}: Domingo`);
    expect(await screen.findByText(propuesta.hoja.noCabe)).toBeTruthy();
    await escribir(semana.queHora, '18:00');
    await pulsar(es.comun.cerrar);
    expect(await screen.findByText('Coincide con «Retiro»')).toBeTruthy();
  });

  it('un viernes por la tarde se cuenta con lo que queda', async () => {
    fingirHoy('2027-01-01T21:30:00.000Z');
    montar();
    const esta = await screen.findByRole('radio', { name: semana.esta });
    await act(async () => void fireEvent.press(esta));
    await pasarHasta('dios');
    await encender(semana.dios.oracion);
    // El viernes por la mañana ya pasó: viene para el sábado y el domingo.
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    expect(await elApunte('Tiempo de oración')).toMatchObject({
      fecha: '2027-01-02',
      hora: '07:00',
      repeticion: { dias: [6, 7], hasta: DOMINGO },
    });
  });

  it('al encender el estudio vienen dos días separados, sin contar hoy si ya ha empezado', async () => {
    const elegidos = () =>
      screen
        .getAllByRole('button', { name: new RegExp(`^${semana.queDias}: `) })
        .filter(({ props }) => props.accessibilityState?.selected === true)
        .map(({ props }) => props.accessibilityLabel as string);
    montar();
    await pasarHasta('dios');
    await encender(semana.dios.estudio);
    expect(elegidos()).toEqual([`${semana.queDias}: Miércoles`, `${semana.queDias}: Viernes`]);
  });

  it('cada pregunta se afina, y lo que se dice es lo que se guarda', async () => {
    await apuntar({ ...TAREA, titulo: 'Leer el informe' });
    await apuntar({ ...TAREA, titulo: 'Ordenar la sala' });
    montar();
    // Sin día se pregunta cuál, y lo que se añade se puede quitar.
    await escribir(semana.compromisos.campo, 'Cena con los vecinos');
    await pulsar('Poner «Cena con los vecinos» el viernes');
    await escribir(semana.compromisos.campo, 'Taller');
    await pulsar(semana.compromisos.cuandoQuepa);
    expect(screen.getByText('Sin día')).toBeTruthy();
    await pulsar('Quitar «Taller»');

    await pasarHasta('dios');
    await encender(semana.dios.oracion);
    await pulsar(`${semana.queDias}: Domingo`);
    await pulsar(`${semana.queMomento}: ${semana.momentos.hora}`);
    await escribir(semana.hora, '6:15');
    await pulsar(`${semana.cuantoRato}: 15 min`);
    await encender(semana.cadaSemana);

    await pasarHasta('pendientes');
    await pulsar(new RegExp(semana.pendientes.elegirTodas));
    await marcar(/^Ordenar la sala/);
    await pulsar(/^Prioridad de «Leer el informe»/);
    await pulsar(`${semana.pendientes.prioridad}: ${es.agenda.prioridades.importante}`);
    await pulsar(/^Lo que lleva «Leer el informe»/);
    await pulsar(`${semana.pendientes.cuantoLleva}: 1 h`);

    await pasarHasta('familia');
    await pulsar(`${semana.queDias}: Sábado`);
    await pulsar(`${semana.queMomento}: ${semana.momentos.noche}`);
    await pulsar(`${semana.cuantoRato}: 2 h`);
    const viernes = screen.getAllByRole('button', { name: 'Viernes' }).at(-1)!;
    await act(async () => void fireEvent.press(viernes));
    await pulsar('Que sea siempre el viernes');
    await waitFor(async () => expect((await elHorario())?.descanso).toBe(5));
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);

    expect(await elApunte('Cena con los vecinos')).toMatchObject({ fecha: VIERNES, hora: null });
    expect(await elApunte('Taller')).toBeUndefined();
    expect(await elApunte('Tiempo de oración')).toMatchObject({
      hora: '06:15',
      horaFin: '06:30',
      repeticion: { cada: 'semana', dias: [3, 4, 5, 7], hasta: null },
    });
    expect(await elApunte('Leer el informe')).toMatchObject({ prioridad: 'importante', lleva: 60 });
    expect((await elApunte('Leer el informe'))?.fecha).not.toBeNull();
    expect((await elApunte('Ordenar la sala'))?.fecha).toBeNull();
    expect(await elApunte('Con mi familia')).toMatchObject({
      fecha: '2027-01-02',
      hora: '19:00',
      horaFin: '21:00',
      repeticion: null,
    });
  });

  it('empieza por lo bueno de la semana pasada, si hay algo', async () => {
    await apuntar({ titulo: 'Café', personas: ['Marta'], fecha: '2026-12-23', hora: '10:00' });
    montar();
    expect(
      await screen.findByText(
        'La semana pasada estuviste con Marta. Buen motivo para dar gracias.',
      ),
    ).toBeTruthy();
  });

  it('se deja en una pregunta, y al volver sigue en ella', async () => {
    const vista = montar();
    await pasarHasta('dios');
    // Pasar sin contestar no es dejar algo a medias.
    expect(await borradores()).toEqual([]);
    await encender(semana.dios.estudio);
    await pulsar(semana.dejarlo);
    expect(alRegresar).toHaveBeenCalled();
    vista.unmount();
    await waitFor(async () =>
      expect(await borradores()).toEqual([
        expect.objectContaining({ tipo: TIPO_ORGANIZACION, clave: claveDeSemana(LUNES) }),
      ]),
    );

    montar();
    expect(await titular(preguntas.dios)).toBeTruthy();
    expect(screen.getByText(semana.seguimos)).toBeTruthy();
    expect(screen.getByRole('switch', { name: semana.dios.estudio }).props.value).toBe(true);
    await pulsar(semana.deNuevo);
    expect(await titular(preguntas.compromisos)).toBeTruthy();
    await waitFor(async () => expect(await borradores()).toEqual([]));
  });

  it('cada semana tiene lo suyo, y la que ya pasó no se prepara', async () => {
    const vista = montar();
    await titular(preguntas.compromisos);
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: semana.queViene }));
    });
    expect(await screen.findByText('Del 4 al 10 de enero · 1 de 6')).toBeTruthy();
    await escribir(semana.compromisos.campo, 'Dentista el jueves a las 17:00');
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    expect((await elApunte('Dentista'))?.fecha).toBe('2027-01-07');
    expect((await laSemana(EL_LUNES_QUE_VIENE))?.preparadaEl).toBe(HOY);
    vista.unmount();

    montar('semana/2026-12-21');
    expect(await screen.findByText(semana.yaPaso.titulo)).toBeTruthy();
    await pulsar(semana.yaPaso.otra);
    expect(await titular(preguntas.compromisos)).toBeTruthy();
  });

  it('volver a prepararla suma a lo que hay, sin repetirlo', async () => {
    const vista = montar();
    await escribir(semana.compromisos.campo, 'Dentista el jueves a las 17:00');
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    vista.unmount();

    montar();
    expect(await screen.findByText(semana.yaPreparada)).toBeTruthy();
    expect(screen.getByText('Dentista')).toBeTruthy();
    await escribir(semana.compromisos.campo, 'Peluquería el viernes a las 10:00');
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    expect((await apuntes()).map(({ titulo }) => titulo).sort()).toEqual([
      'Dentista',
      'Peluquería',
    ]);
    expect((await laSemana())?.apuntes).toHaveLength(2);
  });

  it('aparta el tiempo de una predicación cercana, en ratos y antes de su día', async () => {
    const { id } = await crearRepositorioPredicaciones({
      ...enElAlmacen(),
      clave: () => claveDeDominio('agenda'),
    }).guardar({
      contenido: {
        titulo: 'El sembrador',
        clase: 'predicacion',
        fecha: DOMINGO,
        hora: '11:00',
        lugar: '',
        pasajes: [],
        idea: '',
        bosquejo: '',
        pasos: [],
        aviso: null,
      },
    });
    montar();
    await pasarHasta('ensenanza');
    await marcar(/^El sembrador/);
    await pulsar(`${semana.ensenanza.cuanto}: 2 h`);
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(propuesta.guardar);
    await titular(cierre.titulo);
    const ratos = (await apuntes()).filter(({ preparaA }) => preparaA === id);
    expect(ratos).toHaveLength(2);
    for (const { titulo, bloque, fecha } of ratos) {
      expect({ titulo, bloque }).toEqual({
        titulo: 'Preparar «El sembrador»',
        bloque: 'preparacion',
      });
      expect(fecha! < DOMINGO).toBe(true);
    }
  });

  it('sin contestar nada enseña lo que hay, y se puede dejar así', async () => {
    montar();
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    expect(await screen.findByText(propuesta.sinContestar)).toBeTruthy();
    await pulsar(propuesta.asi);
    expect(await screen.findByText(cierre.sinNada)).toBeTruthy();
    expect((await laSemana())?.preparadaEl).toBe(HOY);
    expect(await apuntes()).toEqual([]);
  });

  it('todo lo que se toca tiene nombre, papel y sitio para el dedo, en cada paso', async () => {
    await apuntar({ titulo: 'Culto', fecha: DOMINGO, hora: '10:00', horaFin: '12:30' });
    const comprobar = (): void => {
      const interactivos = interactivosDe(screen.UNSAFE_root);
      expect(interactivos.length).toBeGreaterThan(1);
      expect({
        sinNombre: sinNombre(interactivos).map((uno) => uno.rol),
        sinPapel: sinRol(interactivos).map((uno) => uno.nombre),
        pequenos: demasiadoPequenos(interactivos).map((uno) => uno.nombre),
      }).toEqual({ sinNombre: [], sinPapel: [], pequenos: [] });
    };
    montar();
    for (const pregunta of PREGUNTAS) {
      await pasarHasta(pregunta);
      if (pregunta === 'dios') await encender(semana.dios.oracion);
      if (pregunta === 'familia') await pulsar(`${semana.queDias}: Viernes`);
      comprobar();
    }
    await pulsar(semana.verMiSemana);
    comprobar();
    await pulsar(/Con mi familia$/);
    comprobar();
  });
});

describe('mi horario', () => {
  it('se guarda al tocar: las horas, el descanso y lo demás', async () => {
    montar('horario');
    await pulsar(/^De lunes a viernes/);
    await escribir(horario.desde, '9:30');
    await waitFor(async () =>
      expect((await elHorario())?.jornadas.slice(0, 5)).toEqual(
        Array.from({ length: 5 }, () => ({ desde: '09:30', hasta: '21:00' })),
      ),
    );
    expect((await elHorario())?.jornadas[5]).toEqual({ desde: '08:00', hasta: '21:00' });
    // Al revés no se guarda, y se dice.
    await escribir(horario.hasta, '8:00');
    expect(screen.getByText(horario.alReves)).toBeTruthy();
    await escribir(horario.hasta, '20:00');

    // Dos toques seguidos no se pisan.
    const domingos = await screen.findAllByRole('button', { name: 'Domingo' });
    await act(async () => void fireEvent.press(domingos[0]!));
    await encender(horario.cuento, false);
    await pulsar('15 min');
    await waitFor(async () =>
      expect(await elHorario()).toMatchObject({ respiro: 15, jornadas: { 6: null } }),
    );
    // La hora que se estaba escribiendo al plegar la fila también vale.
    expect((await elHorario())?.jornadas[0]).toEqual({ desde: '09:30', hasta: '20:00' });
  });

  it('el descanso, la predicación y qué día se prepara la semana', async () => {
    montar('horario');
    const [descanso, prepararla] = await screen.findAllByRole('button', { name: 'Lunes' });
    await act(async () => void fireEvent.press(descanso!));
    await pulsar(`${horario.cuantoTardas}: 6 h`);
    await pulsar(`${horario.enRatosDe}: 2 h`);
    await encender(horario.sola);
    await act(async () => void fireEvent.press(prepararla!));
    await waitFor(async () =>
      expect(await elHorario()).toMatchObject({
        descanso: 1,
        preparacion: { minutos: 360, rato: 120, sola: true },
        semanaEl: 1,
      }),
    );
    expect(screen.getByText(/menos el lunes, que descansas$/)).toBeTruthy();
  });

  it('un día suelto se cambia solo él, y se pueden volver a igualar', async () => {
    montar('horario');
    await pulsar(horario.sueltos);
    await act(async () => {
      fireEvent.press(screen.getAllByRole('button', { name: /^Miércoles/ })[0]!);
    });
    await encender(horario.cuento, false);
    await waitFor(async () => expect((await elHorario())?.jornadas[2]).toBeNull());
    expect((await elHorario())?.jornadas[1]).not.toBeNull();
    await pulsar('Todos como el lunes, de lunes a viernes');
    await waitFor(async () => expect((await elHorario())?.jornadas[2]).not.toBeNull());
    expect(await screen.findByRole('button', { name: horario.deLunesAViernes })).toBeTruthy();
  });

  it('desde la propuesta se dice el horario, y se vuelve a ella', async () => {
    montar();
    await escribir(semana.compromisos.campo, 'Dentista el jueves a las 17:00');
    await pasarHasta('familia');
    await pulsar(semana.verMiSemana);
    await pulsar(/^Hemos contado con tus días/);
    expect(await titular(horario.titulo)).toBeTruthy();
    await pulsar('10 min');
    await waitFor(async () => expect((await elHorario())?.respiro).toBe(10));
    await pulsar(es.comun.volver);
    expect(await titular(propuesta.titulo)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Hemos contado/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Dentista$/ })).toBeTruthy();
  });
});
