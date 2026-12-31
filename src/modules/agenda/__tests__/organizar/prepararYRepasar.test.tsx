// Organizarse en pantalla, con el cifrado de verdad: el índice, preparar un día y repasar lo
// pendiente, desde la agenda y hasta verlo en ella.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { guardarAccion } from '@modules/sermones/use-cases/gestionSermones';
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
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { BorradorApunte } from '../../models/apunte';
import { claveDeOrganizar } from '../../models/clave';
import type { ContenidoDiaPreparado } from '../../models/organizacion';
import { crearRepositorioAgenda } from '../../repositories/repositorioAgenda';
import { crearRepositorioOrganizacion } from '../../repositories/repositorioOrganizacion';
import { AgendaContenedor } from '../../screens/AgendaContenedor';
import { guardarApunte } from '../../use-cases/gestionAgenda';
import { CADA_SEMANA, CITA, TAREA } from '../enMemoria';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: jest.fn() }),
}));

const { organizar } = es.agenda;
const { manana, repasar, indice, toca } = organizar;
const USUARIO = 'usuario-1';
const HOY = '2026-12-29';
const MANANA = '2026-12-30';
let sincronizacion: Sincronizacion;
const alRegresar = jest.fn();

/** Martes por la noche en Bogotá. */
const DE_NOCHE = '2026-12-30T02:00:00.000Z';
const DE_MANANA = '2026-12-29T12:30:00.000Z';

beforeEach(async () => {
  fingirHoy(DE_NOCHE);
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

const deLaAgenda = () => ({
  motor: sincronizacion.motor,
  almacen: sincronizacion.almacen,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const repositorio = () =>
  crearRepositorioAgenda({ ...deLaAgenda(), claveAgenda: () => claveDeDominio('agenda') });
const apuntar = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(repositorio(), { ...TAREA, ...borrador });
const apuntes = async () => (await repositorio().leer()).apuntes;
const elApunte = async (titulo: string) => (await apuntes()).find((uno) => uno.titulo === titulo);
const elDia = async (dia: string): Promise<ContenidoDiaPreparado | undefined> => {
  const { todos } = await crearRepositorioOrganizacion({
    ...deLaAgenda(),
    clave: () => claveDeDominio('agenda'),
  }).leer();
  return todos.find((uno) => uno.clase === 'dia' && uno.dia === dia) as
    ContenidoDiaPreparado | undefined;
};

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const montar = (que?: string) =>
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
          porSeguir={
            que === undefined ? undefined : { clave: claveDeOrganizar(que), regresar: true }
          }
          alRegresar={alRegresar}
          alAbrirFuera={jest.fn()}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

const boton = (name: string | RegExp) => screen.findByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await boton(name);
  await act(async () => void fireEvent.press(uno));
};
const titular = (name: string) => screen.findByRole('header', { name });

describe('preparar mañana', () => {
  it('de principio a fin: cómo viene, lo que quedó, lo que importa, y se ve en la agenda', async () => {
    await apuntar({
      ...CITA,
      titulo: 'Visita a Daniel',
      fecha: MANANA,
      hora: '09:30',
      traslado: 20,
    });
    await apuntar({ ...CITA, titulo: 'Llamada', fecha: MANANA, hora: '09:45' });
    await apuntar({ titulo: 'Preparar el bosquejo', fecha: HOY });
    await apuntar({ titulo: 'Comprar pan', fecha: HOY });
    montar();
    // Se ofrece en la agenda, y desde ahí se empieza.
    await pulsar(toca.manana.titulo);

    expect(await titular(manana.pasos.dia.manana)).toBeTruthy();
    expect(screen.getByText('Empiezas a las 09:30')).toBeTruthy();
    expect(screen.getAllByText('Sal a las 09:10').length).toBeGreaterThan(0);
    expect(screen.getByText(/«Visita a Daniel» y «Llamada» pueden coincidir/)).toBeTruthy();
    await pulsar(manana.seguir);

    expect(await titular(manana.pasos.quedo.manana)).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole('checkbox', { name: 'Comprar pan' }));
    });
    expect(await screen.findByText(repasar.queda.hecha)).toBeTruthy();
    expect((await elApunte('Comprar pan'))?.completadaEn).not.toBeNull();
    await pulsar(manana.seguir);

    expect(await titular(manana.pasos.importa.manana)).toBeTruthy();
    // La que se ha dado por hecha ya no está entre las que se eligen.
    expect(screen.queryByRole('button', { name: 'Comprar pan' })).toBeNull();
    await pulsar('Preparar el bosquejo');
    expect(screen.getByLabelText('Lo primero: Preparar el bosquejo')).toBeTruthy();
    // Y se le aparta un rato de los que quedan libres.
    expect(screen.getByText('¿Apartas 1 h para «Preparar el bosquejo»?')).toBeTruthy();
    const [rato] = screen.getAllByRole('button', { name: /^\d\d:\d\d – \d\d:\d\d$/ });
    const suHora = (rato?.props.accessibilityLabel as string).slice(0, 5);
    if (rato !== undefined) fireEvent.press(rato);
    fireEvent.changeText(screen.getByLabelText(manana.nueva.etiqueta), 'Llamar a Pedro');
    await pulsar(manana.nueva.anadir);
    expect(screen.getByLabelText('Lo segundo: Llamar a Pedro')).toBeTruthy();
    await pulsar(manana.guardar.manana);

    expect(await titular(manana.fin.titulo.manana)).toBeTruthy();
    expect(screen.getByText(manana.fin.despedida.manana)).toBeTruthy();
    const bosquejo = await elApunte('Preparar el bosquejo');
    const pedro = await elApunte('Llamar a Pedro');
    expect(bosquejo).toMatchObject({ fecha: MANANA, hora: suHora });
    expect(pedro).toMatchObject({ clase: 'tarea', fecha: MANANA });
    expect(await elDia(MANANA)).toMatchObject({
      preparado: true,
      importantes: [`tarea:${bosquejo?.id}:${MANANA}`, `tarea:${pedro?.id}:${MANANA}`],
    });

    await pulsar(manana.fin.verlo.manana);
    expect(await titular(es.agenda.ver.importa.manana)).toBeTruthy();
    expect(screen.getAllByText('Llamar a Pedro').length).toBeGreaterThan(0);
    // Ya está preparado: no se vuelve a ofrecer.
    expect(screen.queryByRole('button', { name: toca.manana.titulo })).toBeNull();
  });

  it('lo que quedó se pasa todo de un toque, y se deshace de una en una', async () => {
    await apuntar({ titulo: 'Una', fecha: HOY });
    await apuntar({ titulo: 'Otra', fecha: HOY });
    montar('manana');
    await pulsar(manana.seguir);
    await pulsar(manana.todas.manana);
    await waitFor(() => expect(screen.getAllByText('Queda para mañana')).toHaveLength(2));
    expect((await elApunte('Una'))?.fecha).toBe(MANANA);
    await pulsar('Deshacer: Una');
    expect(await boton('Mañana: Una')).toBeTruthy();
    expect((await elApunte('Una'))?.fecha).toBe(HOY);
    expect((await elApunte('Otra'))?.fecha).toBe(MANANA);
  });

  it('con tres es suficiente, y al volver a entrar están como se dejaron', async () => {
    for (const titulo of ['A', 'B', 'C', 'D']) await apuntar({ titulo, fecha: MANANA });
    montar('manana');
    await pulsar(manana.seguir);
    // Lo elegido se queda en la lista con su número, y otro toque lo quita.
    await pulsar('D');
    expect((await boton('D')).props.accessibilityState).toMatchObject({ selected: true });
    await pulsar('D');
    expect(await screen.findByLabelText('Lo primero')).toBeTruthy();
    await pulsar('A');
    await pulsar('B');
    await pulsar('C');
    expect(await screen.findByText(manana.llenas)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'D' })).toBeNull();
    await pulsar('Quitar «B» de las que más importan');
    await pulsar(manana.guardar.manana);
    // Desde la despedida se puede cambiar algo sin volver a empezar.
    await pulsar(manana.fin.cambiar);
    expect(await screen.findByLabelText('Lo primero: A')).toBeTruthy();
    expect(screen.getByLabelText('Lo segundo: C')).toBeTruthy();
    await pulsar(manana.guardar.manana);
    await pulsar(manana.fin.cerrar.manana);
    expect(alRegresar).toHaveBeenCalled();
    // Lo que ya era de mañana no se ha duplicado ni tocado.
    expect(await apuntes()).toHaveLength(4);
  });

  it('por la mañana es para hoy, y se puede cambiar a mañana', async () => {
    fingirHoy(DE_MANANA);
    await apuntar({ titulo: 'De ayer', fecha: '2026-12-28' });
    montar('manana');
    expect(await titular(manana.pasos.dia.hoy)).toBeTruthy();
    expect(screen.getByText(manana.vacio.hoy)).toBeTruthy();
    await pulsar(manana.seguir);
    expect(await titular(manana.pasos.quedo.hoy)).toBeTruthy();
    await pulsar('Hoy: De ayer');
    expect(await screen.findByText('Queda para hoy')).toBeTruthy();
    await pulsar(es.comun.volver);
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: es.agenda.cuando.manana }));
    });
    expect(await titular(manana.pasos.dia.manana)).toBeTruthy();
    expect(screen.getByText(manana.vacio.manana)).toBeTruthy();
  });
});

describe('repasar lo pendiente', () => {
  it('una a una, con anterior, deshacer y dejarla; y al final, cómo ha quedado', async () => {
    await apuntar({ titulo: 'Primera', fecha: '2026-12-20', notas: 'Antes de Navidad' });
    await apuntar({ titulo: 'Segunda', fecha: '2026-12-21' });
    await apuntar({ titulo: 'Tercera', fecha: '2026-12-22' });
    await apuntar({ titulo: 'Cuarta', fecha: '2026-12-23' });
    await apuntar({ titulo: 'Sin fecha' });
    montar('repasar');
    expect(await titular('Primera')).toBeTruthy();
    expect(screen.getByText('1 de 4')).toBeTruthy();
    expect(screen.getByText('Era para el domingo 20 de diciembre')).toBeTruthy();
    expect(screen.getByText('Antes de Navidad')).toBeTruthy();

    await pulsar(repasar.casilla.hoy);
    expect(await titular('Segunda')).toBeTruthy();
    expect((await elApunte('Primera'))?.fecha).toBe(HOY);
    // Lo último se deshace desde la siguiente, y se vuelve a ella.
    await pulsar('Deshacer: Primera');
    expect(await titular('Primera')).toBeTruthy();
    expect((await elApunte('Primera'))?.fecha).toBe('2026-12-20');

    await pulsar(repasar.casilla.sinDia);
    await titular('Segunda');
    await pulsar(repasar.casilla.encargar);
    fireEvent.changeText(screen.getByLabelText(es.agenda.escribir.aQuien), 'Rosa');
    await pulsar(repasar.encargar);
    expect(await titular('Tercera')).toBeTruthy();
    expect(await elApunte('Segunda')).toMatchObject({ encargadaA: 'Rosa', fecha: null });
    await pulsar(repasar.quitar);
    expect(await titular('Cuarta')).toBeTruthy();
    expect(await elApunte('Tercera')).toBeUndefined();

    await pulsar(repasar.anterior);
    expect(await titular('Tercera')).toBeTruthy();
    expect(screen.getByText(repasar.queda.quitar)).toBeTruthy();
    await pulsar('Deshacer: Tercera');
    expect(await boton(repasar.casilla.hecha)).toBeTruthy();
    expect(await elApunte('Tercera')).toMatchObject({ fecha: '2026-12-22' });
    await pulsar(repasar.casilla.hecha);
    await titular('Cuarta');
    await pulsar(repasar.saltar);

    expect(await screen.findByText(repasar.fin.titulo)).toBeTruthy();
    expect(
      screen.getByText(
        'Así han quedado: 1 sin día, 1 encargada y 1 ya hecha. La otra sigue como estaba.',
      ),
    ).toBeTruthy();
    await waitFor(async () => expect(await elDia(HOY)).toMatchObject({ repasado: true }));
    // La que se acaba de dejar sin día, y la que nunca lo tuvo.
    await pulsar('Mirar las 2 que no tienen día');
    expect(await screen.findByText('1 de 2')).toBeTruthy();
    expect(screen.getByText(repasar.era.sinDia)).toBeTruthy();
    expect(screen.queryByRole('button', { name: repasar.casilla.sinDia })).toBeNull();
  });

  it('otro día se elige en el calendario', async () => {
    await apuntar({ titulo: 'Primera', fecha: '2026-12-20' });
    montar('repasar');
    await pulsar(repasar.casilla.otroDia);
    await pulsar(/31 de diciembre de 2026/);
    expect(await screen.findByText(repasar.fin.titulo)).toBeTruthy();
    expect((await elApunte('Primera'))?.fecha).toBe('2026-12-31');
    await pulsar(repasar.verElDia);
    expect(await screen.findByText('Hoy, 29 de diciembre')).toBeTruthy();
  });

  it('lo que se repite no está, y lo de un sermón, con lo que se puede hacer con ello', async () => {
    await apuntar({ titulo: 'Cada semana', fecha: '2026-12-15', repeticion: CADA_SEMANA });
    await guardarAccion(
      crearRepositorioSermones({
        ...deLaAgenda(),
        claveSermon: () => claveDeDominio('notaSermon'),
      }),
      { texto: 'Llamar a mi hermano', fechaLimite: '2026-12-26' },
    );
    montar('repasar');
    expect(await titular('Llamar a mi hermano')).toBeTruthy();
    expect(screen.getByText('1 de 1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: repasar.casilla.encargar })).toBeNull();
    expect(screen.queryByRole('button', { name: repasar.quitar })).toBeNull();
    await pulsar(repasar.casilla.manana);
    expect(await screen.findByText('Así han quedado: 1 para mañana.')).toBeTruthy();
    await pulsar('Deshacer: Llamar a mi hermano');
    expect(await boton(repasar.casilla.manana)).toBeTruthy();
  });

  it('dejarlas todas también vale, y no se reclama nada', async () => {
    await apuntar({ titulo: 'Primera', fecha: '2026-12-20' });
    montar('repasar');
    await pulsar(repasar.saltar);
    expect(await screen.findByText(repasar.fin.igual)).toBeTruthy();
    expect((await elApunte('Primera'))?.fecha).toBe('2026-12-20');
  });

  it('sin nada de otros días, lo dice y ofrece preparar mañana', async () => {
    montar('repasar');
    expect(await screen.findByText(repasar.nada.titulo)).toBeTruthy();
    await pulsar(manana.titulo);
    expect(await titular(manana.pasos.dia.manana)).toBeTruthy();
  });
});

describe('el índice', () => {
  it('dice cómo va cada cosa y lleva a ella', async () => {
    await apuntar({ ...CITA, fecha: MANANA, hora: '08:00' });
    await apuntar({ titulo: 'De antes', fecha: '2026-12-20' });
    await apuntar({ titulo: 'Pedir presupuesto', encargadaA: 'Marta' });
    montar('indice');
    expect(await titular(indice.titulo)).toBeTruthy();
    expect(screen.getByText('Empieza a las 08:00')).toBeTruthy();
    expect(screen.getByText('1 cosa quedó de otro día')).toBeTruthy();
    expect(screen.getByText('1 compromiso abierto')).toBeTruthy();
    expect(screen.getByText(indice.horario.sinDecir)).toBeTruthy();
    await pulsar(repasar.titulo);
    expect(await titular('De antes')).toBeTruthy();
    await pulsar(es.comun.cerrar);
    expect(await titular(indice.titulo)).toBeTruthy();
  });
});

it('lo que se ofrece se deja con un toque, y no vuelve a salir', async () => {
  await apuntar({ titulo: 'Algo', fecha: MANANA });
  montar();
  expect(await boton(toca.manana.titulo)).toBeTruthy();
  await pulsar(toca.ahoraNo);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: toca.manana.titulo })).toBeNull(),
  );
  expect(within(screen.root).queryByText(toca.manana.detalle)).toBeNull();
});
