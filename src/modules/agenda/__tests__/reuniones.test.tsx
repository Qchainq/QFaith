// Las reuniones en pantalla, con el cifrado de verdad: lo que se lleva a una, lo que se habla y
// lo que queda acordado.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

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
import { configuracion } from '@shared/constants/configuracion';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';

import type { BorradorApunte } from '../models/apunte';
import { CHARLA_NUEVA, claveDeEncuentro, claveDeFormulario, VER_LAS_TAREAS } from '../models/clave';
import { crearRepositorioAgenda } from '../repositories/repositorioAgenda';
import { crearRepositorioEncuentros } from '../repositories/repositorioEncuentros';
import { AgendaContenedor } from '../screens/AgendaContenedor';
import type { DeQue } from '../use-cases/encuentros';
import { guardarApunte, pasarA, quitarApunte } from '../use-cases/gestionAgenda';
import {
  acordar,
  cambiarPuntos,
  escribirNotas,
  guardarCharla,
  type DondeSeGuardan,
} from '../use-cases/gestionEncuentros';

import { CADA_SEMANA, CITA, TAREA } from './enMemoria';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: jest.fn() }),
}));

const { agenda, comun, borradores } = es;
const { encuentro, escribir, detalle, vistas, tareas } = agenda;
const HOY = '2026-12-29';
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
const alRegresar = jest.fn();
const alAbrirFuera = jest.fn();
const oyentes = new Set<(estado: AppStateStatus) => void>();

beforeEach(async () => {
  oyentes.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => void oyentes.delete(oyente) } as never;
  });
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  jest.clearAllMocks();
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});
afterEach(() => {
  jest.useRealTimers();
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;

const montar = (porSeguir?: PorSeguir) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      <ProveedorNotificaciones
        servicio={crearServicioNotificaciones(puertoDePrueba('concedido').puerto)}
      >
        <AgendaContenedor
          repositorioIglesia={sinIglesia}
          porSeguir={porSeguir}
          alRegresar={alRegresar}
          alAbrirFuera={alAbrirFuera}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

const enElAlmacen = () => ({
  motor: sincronizacion.motor,
  almacen: sincronizacion.almacen,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const laAgenda = () =>
  crearRepositorioAgenda({ ...enElAlmacen(), claveAgenda: () => claveDeDominio('agenda') });
const losEncuentros = () =>
  crearRepositorioEncuentros({ ...enElAlmacen(), clave: () => claveDeDominio('agenda') });
const donde = (): DondeSeGuardan => ({
  agenda: laAgenda(),
  encuentros: losEncuentros(),
});
const yaApuntado = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(laAgenda(), { ...CITA, fecha: HOY, ...borrador });
const deLaCita = async (id: string, dia: string): Promise<DeQue> => {
  const { titulo, personas } = (await laAgenda().leer()).apuntes.find((uno) => uno.id === id)!;
  return { apunteId: id, dia, titulo, personas };
};
const yaPuntos = async (de: DeQue, ...textos: readonly string[]) =>
  cambiarPuntos(donde(), de, {
    antes: [],
    ahora: textos.map((texto, i) => ({
      id: `00000000-0000-4000-8000-${de.dia.replaceAll('-', '')}000${i}`,
      texto,
      hecho: false,
    })),
  });
const guardados = async () => (await losEncuentros().leer()).todos;
const lasTareas = async () =>
  (await laAgenda().leer()).apuntes.filter(({ clase }) => clase === 'tarea');

const REUNION: Partial<BorradorApunte> = {
  titulo: 'Reunión',
  personas: ['Marta', 'Julián'],
  hora: '19:00',
};
const CADA_MARTES = { ...REUNION, repeticion: { ...CADA_SEMANA, dias: [2] } };

const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const casilla = (name: string, checked: boolean) =>
  screen.findByRole('checkbox', { name, checked });
const marcar = async (nombre: string, estaba = false): Promise<void> => {
  const una = await casilla(nombre, estaba);
  await act(async () => void fireEvent.press(una));
};
const verComo = async (vista: keyof typeof vistas): Promise<void> => {
  const pestana = await screen.findByRole('tab', { name: vistas[vista] });
  await act(async () => void fireEvent.press(pestana));
};
const elegir = async (nombre: string): Promise<void> => {
  const una = await screen.findByRole('button', { name: `${encuentro.quien}: ${nombre}` });
  await act(async () => void fireEvent.press(una));
};
const cajas = (campo: string) =>
  screen.queryAllByLabelText(campo).filter(({ props }) => props.onChangeText !== undefined);
const poner = async (campo: string, texto: string): Promise<void> => {
  await waitFor(() => expect(cajas(campo).length).toBeGreaterThan(0));
  await act(async () => void fireEvent.changeText(cajas(campo).at(-1)!, texto));
};
/** Escribe un punto y deja la línea, que es como se guarda. */
const anadirPunto = async (texto: string): Promise<void> => {
  await pulsar(encuentro.anadirPunto);
  await poner(encuentro.punto, texto);
  await act(async () => void fireEvent(cajas(encuentro.punto).at(-1)!, 'blur'));
};
const volver = () => pulsar('Volver');
/** El de arriba. El de las notas dice además que es el suyo. */
const editar = async (): Promise<void> => {
  const boton = await screen.findByLabelText(detalle.editar);
  await act(async () => void fireEvent.press(boton));
};
/** Lo que hace el sistema antes de cerrar la aplicación: es cuando se guarda lo escrito. */
const dejarDeEstarDelante = async (): Promise<void> => {
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  await waitFor(async () =>
    expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
  );
};
const con = (texto: string, valores: Record<string, string | number>): string =>
  texto.replace(/\{\{(\w+)\}\}/g, (_, nombre: string) => String(valores[nombre]));

describe('una cita por dentro', () => {
  it('con el dentista no estorba: una línea, que lo abre quien lo quiera', async () => {
    await yaApuntado({ titulo: 'Dentista' });
    montar();
    await pulsar('17:00, Dentista');
    expect(await screen.findByRole('button', { name: encuentro.abrir })).toBeTruthy();
    expect(screen.queryByText(encuentro.acuerdos)).toBeNull();
    await pulsar(encuentro.abrir);
    expect(await screen.findByText(encuentro.acuerdos)).toBeTruthy();
    expect(screen.getByRole('button', { name: encuentro.escribirNotas })).toBeTruthy();
    // Mirar no escribe nada.
    await volver();
    expect(await guardados()).toEqual([]);
  });

  it('los puntos se añaden y se marcan ahí mismo, y el renglón dice cuántos quedan', async () => {
    await yaApuntado({ ...REUNION, lugar: 'Salón 2' });
    montar();
    await pulsar('19:00, Reunión');
    await anadirPunto('El presupuesto');
    await anadirPunto('La lista de invitados');
    await waitFor(async () => expect((await guardados())[0]?.puntos).toHaveLength(2));
    await marcar('El presupuesto');
    await waitFor(async () =>
      expect((await guardados())[0]?.puntos.map(({ hecho }) => hecho)).toEqual([true, false]),
    );
    await volver();
    const renglon = await screen.findByRole('button', { name: '19:00, Reunión' });
    expect(renglon.props.accessibilityHint).toBe('Cita · Salón 2 · 1 punto por tratar');
    await pulsar('19:00, Reunión');
    await marcar('El presupuesto', true);
    await volver();
    await waitFor(async () =>
      expect(
        (await screen.findByRole('button', { name: '19:00, Reunión' })).props.accessibilityHint,
      ).toMatch(/2 puntos por tratar$/),
    );
  });

  it('salir con el cursor puesto no pierde lo escrito', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirPunto);
    await poner(encuentro.punto, 'El presupuesto');
    await volver();
    await waitFor(async () => expect((await guardados())[0]?.puntos).toHaveLength(1));
  });

  it('las notas tienen su formulario, y lo que se deja a medias se recupera', async () => {
    const { id } = await yaApuntado(REUNION);
    const vista = montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.escribirNotas);
    await poner(encuentro.queHablaron, 'Marta trae el presupuesto');
    // Se apaga el teléfono sin haber guardado.
    await dejarDeEstarDelante();
    vista.unmount();
    expect(await guardados()).toEqual([]);

    montar({
      clave: claveDeEncuentro(claveDeFormulario({ id, dia: HOY })),
      escribir: true,
      regresar: true,
    });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(cajas(encuentro.queHablaron)[0]?.props.value).toBe('Marta trae el presupuesto');
    await pulsar('Guardar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await guardados()).toMatchObject([
      { apunteId: id, dia: HOY, notas: 'Marta trae el presupuesto', titulo: 'Reunión' },
    ]);
    expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(0);
  });

  it('de las notas se vuelve a la cita, y vaciarlas las quita', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.escribirNotas);
    await poner(encuentro.queHablaron, 'Falta el salón');
    await pulsar('Guardar');
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
    expect(screen.getByText('Marta, Julián')).toBeTruthy();

    await pulsar(`${detalle.editar}: ${encuentro.notas}`);
    await poner(encuentro.queHablaron, '');
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: encuentro.escribirNotas })).toBeTruthy();
    expect(await guardados()).toEqual([]);
  });

  it('lo que quedó de la vez anterior se trae, sin quitarlo de allí', async () => {
    const { id } = await yaApuntado({ ...CADA_MARTES, fecha: '2026-12-22' });
    await yaPuntos(await deLaCita(id, '2026-12-22'), 'El presupuesto', 'El salón');
    montar();
    await pulsar('19:00, Reunión');
    expect(await screen.findByText(con(encuentro.quedaron_other, { count: 2 }))).toBeTruthy();
    await pulsar(encuentro.traer_other);
    expect(await casilla('El presupuesto', false)).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: encuentro.traer_other }));
    expect((await guardados()).map(({ dia, puntos }) => [dia, puntos.length]).sort()).toEqual([
      ['2026-12-22', 2],
      [HOY, 2],
    ]);

    // Y se puede ver lo de aquel día, y volver a este.
    await pulsar(encuentro.verAnterior);
    expect(await screen.findByText('Martes, 22 de diciembre')).toBeTruthy();
    await volver();
    expect(await screen.findByText('Martes, 29 de diciembre')).toBeTruthy();
    expect(screen.getByRole('button', { name: encuentro.verAnterior })).toBeTruthy();
  });
});

describe('los acuerdos', () => {
  it('cada uno es una tarea: se marca desde los dos sitios', async () => {
    const { id } = await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirAcuerdo);
    await pulsar('Guardar');
    expect(await screen.findByText(agenda.errores.sinTitulo)).toBeTruthy();
    await poner(encuentro.que, 'Hacer la lista');
    await pulsar('Guardar');

    const suya = await casilla('Hacer la lista', false);
    expect(suya.props.accessibilityHint ?? '').not.toMatch(/undefined/);
    expect(screen.getByText(`${encuentro.tu} · ${encuentro.enTusTareas}`)).toBeTruthy();
    const [reunion] = await guardados();
    expect(reunion).toMatchObject({ apunteId: id, titulo: 'Reunión' });
    expect(await lasTareas()).toMatchObject([{ acuerdoDe: reunion!.id, encargadaA: '' }]);

    await marcar('Hacer la lista');
    await casilla('Hacer la lista', true);
    await volver();
    await verComo('tareas');
    await pulsar(con(tareas.verHechas_one, { count: 1 }));
    await marcar('Hacer la lista', true);
    expect(await casilla('Hacer la lista', false)).toBeTruthy();

    // De la tarea a la reunión de la que salió, y de vuelta.
    await pulsar('Hacer la lista');
    await pulsar(con(detalle.salioDe, { titulo: 'Reunión' }));
    expect(await screen.findByText('Marta, Julián')).toBeTruthy();
    expect(await casilla('Hacer la lista', false)).toBeTruthy();
    await volver();
    expect(await screen.findByRole('button', { name: detalle.marcar })).toBeTruthy();
  });

  it('se puede encargar a alguien que no estaba, y hay que decir a quién', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirAcuerdo);
    await poner(encuentro.que, 'Pedir las llaves');
    expect(screen.queryByLabelText(agenda.escribir.aQuien)).toBeNull();
    await elegir(encuentro.otraPersona);
    await pulsar('Guardar');
    expect(await screen.findByText(agenda.errores.sinQuien)).toBeTruthy();
    await poner(agenda.escribir.aQuien, 'Samuel');
    await pulsar('Guardar');
    expect(await screen.findByText('Samuel')).toBeTruthy();
    expect(await lasTareas()).toMatchObject([{ encargadaA: 'Samuel' }]);
  });

  it('lo que hace otro se dice de quién es, y va aparte de lo propio', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirAcuerdo);
    await poner(encuentro.que, 'Pedir presupuesto del salón');
    await elegir('Marta');
    await pulsar(new RegExp(`^${encuentro.paraCuando}`));
    await pulsar(/, 31 de diciembre de 2026/);
    await pulsar('Guardar');
    expect(await screen.findByText('Marta · para el jueves 31 de diciembre')).toBeTruthy();

    // Tocarlo abre la tarea.
    await pulsar('Pedir presupuesto del salón');
    expect(await screen.findByText(con(detalle.encargadaA, { quien: 'Marta' }))).toBeTruthy();
    await volver();
    expect(await screen.findByText(encuentro.acuerdos)).toBeTruthy();
    await volver();
    await verComo('tareas');
    expect(await screen.findByText(tareas.encargadas)).toBeTruthy();
    expect(screen.queryByText(tareas.masAdelante)).toBeNull();
    const renglon = screen.getByRole('button', { name: 'Pedir presupuesto del salón' });
    expect(within(renglon).getByText(/Marta/)).toBeTruthy();
    await marcar('Pedir presupuesto del salón');
    await esperarQueSeVaya(() => screen.queryByText(tareas.encargadas));
  });

  it('en el formulario de una tarea se pone y se quita a quién se encarga', async () => {
    await yaApuntado({ ...TAREA, fecha: HOY });
    montar();
    await pulsar('Reservar el salón');
    await editar();
    await pulsar(`${escribir.encargadaA}: ${escribir.sinEncargar}`);
    await poner(escribir.aQuien, 'Julián');
    // Lo que hace otro no suena aquí.
    expect(screen.queryByRole('button', { name: new RegExp(`^${escribir.aviso}:`) })).toBeNull();
    await pulsar('Guardar');
    expect(await screen.findByText(con(detalle.encargadaA, { quien: 'Julián' }))).toBeTruthy();
    expect(await lasTareas()).toMatchObject([{ encargadaA: 'Julián', aviso: null }]);

    await editar();
    await pulsar(`${escribir.encargadaA}: Julián`);
    await pulsar(escribir.quitarEncargo);
    await pulsar('Guardar');
    await esperarQueSeVaya(() => screen.queryByText(con(detalle.encargadaA, { quien: 'Julián' })));
    expect(await lasTareas()).toMatchObject([{ encargadaA: '' }]);
  });
});

describe('una charla que no estaba apuntada', () => {
  it('se anota con quien se traía puesto, se ve, se corrige y se quita', async () => {
    montar({ clave: CHARLA_NUEVA, con: 'Rosa' });
    await poner(encuentro.queHablaron, 'Empieza en el coro');
    expect(screen.getByRole('button', { name: /^Cuándo fue.*29 de diciembre/ })).toBeTruthy();
    await pulsar('Guardar');
    expect(await screen.findByText(con(encuentro.charlaCon, { quien: 'Rosa' }))).toBeTruthy();
    expect(screen.getByText('Empieza en el coro')).toBeTruthy();
    expect(await guardados()).toMatchObject([
      { apunteId: '', dia: HOY, titulo: '', personas: ['Rosa'], notas: 'Empieza en el coro' },
    ]);

    await editar();
    await poner(encuentro.queHablaron, 'Empieza en enero');
    await pulsar('Guardar');
    expect(await screen.findByText('Empieza en enero')).toBeTruthy();
    expect(await guardados()).toHaveLength(1);

    await pulsar(comun.masOpciones);
    await pulsar(detalle.borrar);
    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
    expect(await guardados()).toEqual([]);
    // A la papelera, no fuera (invariante 6).
    expect(await sincronizacion.almacen.listarEliminados()).toMatchObject([
      { tipoEntidad: 'encounters' },
    ]);
  });

  it('sin nadie no se guarda, y se dice sin perder lo escrito', async () => {
    montar({ clave: CHARLA_NUEVA, regresar: true });
    await poner(encuentro.queHablaron, 'Café');
    await pulsar('Guardar');
    expect(await screen.findByText(agenda.errores.sinPersonas)).toBeTruthy();
    expect(cajas(encuentro.queHablaron)[0]?.props.value).toBe('Café');
    await pulsar('Cerrar');
    await pulsar(es.salida.salir);
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await guardados()).toEqual([]);
  });

  it('un acuerdo de una charla también es una tarea', async () => {
    const id = await guardarCharla(
      donde(),
      { dia: HOY, personas: ['Rosa'], notas: { antes: '', ahora: 'El coro' } },
      HOY,
    );
    montar({ clave: claveDeEncuentro(id), regresar: true });
    await pulsar(encuentro.anadirAcuerdo);
    await poner(encuentro.que, 'Llevar la partitura');
    await elegir('Rosa');
    await pulsar('Guardar');
    expect(await casilla('Llevar la partitura', false)).toBeTruthy();
    expect(await lasTareas()).toMatchObject([{ acuerdoDe: id, encargadaA: 'Rosa' }]);
    await volver();
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
  });
});

describe('desde fuera', () => {
  it('una cita nueva trae ya puesta a la persona', async () => {
    montar({ clave: 'nuevo', con: 'Marta', regresar: true });
    await poner(escribir.frase, 'Café a las 5');
    expect(screen.getByRole('button', { name: `${escribir.personas}: Marta` })).toBeTruthy();
    await pulsar('Guardar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect((await laAgenda().leer()).apuntes).toMatchObject([
      { titulo: 'Café', fecha: HOY, personas: ['Marta'] },
    ]);
  });

  it('una tarea llega ya escrita, para hoy, y no se mezcla con lo que hubiera a medias', async () => {
    montar({ clave: 'nuevo', tarea: 'Salir a caminar diez minutos', regresar: true });
    await screen.findByDisplayValue('Salir a caminar diez minutos');
    await pulsar('Guardar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await lasTareas()).toMatchObject([
      { titulo: 'Salir a caminar diez minutos', fecha: HOY, hora: null },
    ]);
  });

  it('se puede llegar derecho a la lista de tareas', async () => {
    montar({ clave: VER_LAS_TAREAS });
    expect(await screen.findByText(agenda.vacio.tareas.titulo)).toBeTruthy();
    expect(alRegresar).not.toHaveBeenCalled();
  });

  it('lo de una cita se abre en ella, en su día', async () => {
    const { id } = await yaApuntado({ ...CADA_MARTES, fecha: '2026-12-22' });
    await escribirNotas(donde(), await deLaCita(id, '2026-12-22'), {
      antes: '',
      ahora: 'Falta el salón',
    });
    const [suyo] = await guardados();
    montar({ clave: claveDeEncuentro(suyo!.id), regresar: true });
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
    expect(screen.getByText(/· Cada martes$/)).toBeTruthy();
    expect(screen.getByText('Martes, 22 de diciembre')).toBeTruthy();
    await volver();
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
  });

  it('borrada la cita, lo que se habló sigue ahí con su nombre', async () => {
    const { id } = await yaApuntado(REUNION);
    const de = await deLaCita(id, HOY);
    await escribirNotas(donde(), de, { antes: '', ahora: 'Falta el salón' });
    await acordar(donde(), de, { que: 'Llamar', quien: 'Marta', paraCuando: null });
    await quitarApunte(laAgenda(), { id, dia: HOY }, 'soloEste');
    const [suyo] = await guardados();
    montar({ clave: claveDeEncuentro(suyo!.id) });
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Reunión' })).toBeTruthy();
    expect(screen.getByText('Marta, Julián')).toBeTruthy();
    expect(await casilla('Llamar', false)).toBeTruthy();
    // Se siguen corrigiendo, y el día y la gente ya no.
    expect(screen.queryByLabelText(detalle.editar)).toBeNull();
    await pulsar(`${detalle.editar}: ${encuentro.notas}`);
    await poner(encuentro.queHablaron, 'Ya hay salón');
    await pulsar('Guardar');
    expect(await screen.findByText('Ya hay salón')).toBeTruthy();
    expect(await guardados()).toMatchObject([{ id: suyo!.id, titulo: 'Reunión' }]);
  });

  it('si ya no está, se dice', async () => {
    montar({ clave: claveDeEncuentro('00000000-0000-4000-8000-000000000000') });
    expect(await screen.findByText(detalle.noExiste)).toBeTruthy();
    await volver();
    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
  });

  it('un acuerdo a medias de una charla que ya no está se guarda como tarea', async () => {
    const id = await guardarCharla(
      donde(),
      { dia: HOY, personas: ['Rosa'], notas: { antes: '', ahora: '' } },
      HOY,
    );
    const vista = montar({ clave: claveDeEncuentro(id) });
    await pulsar(encuentro.anadirAcuerdo);
    await poner(encuentro.que, 'Llevar la partitura');
    await dejarDeEstarDelante();
    vista.unmount();
    await losEncuentros().eliminar(id);
    montar({ clave: claveDeEncuentro(`acuerdo:${id}`), escribir: true, regresar: true });
    await screen.findByText(borradores.recuperado);
    await pulsar('Guardar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await lasTareas()).toMatchObject([{ titulo: 'Llevar la partitura', acuerdoDe: '' }]);
  });
});

describe('cuando la cita cambia', () => {
  const conNotas = async () => {
    const { id } = await yaApuntado({ ...CADA_MARTES, fecha: '2026-12-22' });
    await escribirNotas(donde(), await deLaCita(id, HOY), { antes: '', ahora: 'Falta el salón' });
    await yaPuntos(await deLaCita(id, '2027-01-05'), 'El presupuesto');
    return id;
  };

  it('solo esta: lo suyo va con ella, y lo de las demás se queda', async () => {
    const id = await conNotas();
    montar();
    await pulsar('19:00, Reunión');
    await editar();
    await pulsar(/^Día:/);
    await pulsar(/, 30 de diciembre de 2026$/);
    await pulsar('Guardar');
    await pulsar(agenda.alcance.soloEste);
    // Se ve la que se acaba de mover, con lo que se habló.
    expect(await screen.findByText('Miércoles, 30 de diciembre')).toBeTruthy();
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
    const [suya, laOtra] = (await guardados()).slice().sort((a, b) => a.dia.localeCompare(b.dia));
    expect(suya).toMatchObject({ dia: '2026-12-30', notas: 'Falta el salón' });
    expect(suya!.apunteId).not.toBe(id);
    expect(laOtra).toMatchObject({ apunteId: id, dia: '2027-01-05' });
  });

  it('esta y las que vienen: de los martes a los jueves, con todo lo suyo', async () => {
    await conNotas();
    montar();
    await pulsar('19:00, Reunión');
    await editar();
    await pulsar(/^Día:/);
    await pulsar(/, 31 de diciembre de 2026$/);
    await pulsar('Guardar');
    await pulsar(agenda.alcance.siguientes);
    expect(await screen.findByText(/· Cada jueves$/)).toBeTruthy();
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
    expect((await guardados()).map(({ dia }) => dia).sort()).toEqual(['2026-12-31', '2027-01-07']);
  });

  it('de cada martes a cada mes: lo que ya se habló se queda en su día, y se encuentra', async () => {
    const { id } = await yaApuntado({ ...CADA_MARTES, fecha: '2026-12-15' });
    await escribirNotas(donde(), await deLaCita(id, '2026-12-22'), {
      antes: '',
      ahora: 'Falta el salón',
    });
    const [suyo] = await guardados();
    const vista = montar({ clave: claveDeFormulario({ id, dia: '2026-12-15' }) });
    await pulsar(/^Se repite:/);
    await pulsar('Cada mes, el tercer martes');
    await pulsar('Guardar');
    // La de los martes se queda con el que ya pasó, que es donde está lo que se habló.
    const mensual = await waitFor(async () => {
      const una = (await laAgenda().leer()).apuntes.find(
        ({ repeticion }) => repeticion?.cada === 'mes',
      );
      expect(una?.id).toBeDefined();
      return una!;
    });
    expect(mensual.id).not.toBe(id);
    expect(await guardados()).toEqual([suyo]);
    vista.unmount();

    // Desde el buscador o la ficha de alguien, y desde la reunión que viene.
    const otra = montar({ clave: claveDeEncuentro(suyo!.id) });
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
    expect(await screen.findByText('Martes, 22 de diciembre')).toBeTruthy();
    otra.unmount();
    montar({ clave: mensual.id });
    expect(await screen.findByText('Martes, 19 de enero')).toBeTruthy();
    expect(screen.queryByText('Falta el salón')).toBeNull();
    await pulsar(encuentro.verAnterior);
    expect(await screen.findByText('Falta el salón')).toBeTruthy();
  });
});

describe('pasarla a mañana con lo suyo a medio escribir', () => {
  const lineas = () => cajas(encuentro.punto).map(({ props }) => props.value);

  it.each([
    ['una suelta', REUNION],
    ['la de cada martes', CADA_MARTES],
  ])('%s: el punto que tiene el cursor va con ella', async (_, cita) => {
    const { id } = await yaApuntado(cita);
    await yaPuntos(await deLaCita(id, HOY), 'El presupuesto');
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirPunto);
    await poner(encuentro.punto, 'Llamar al salón');
    // Sin dejar la línea: el botón no quita el cursor. Y dos toques la mueven una vez.
    const boton = await screen.findByRole('button', { name: detalle.aManana });
    await act(async () => {
      fireEvent.press(boton);
      fireEvent.press(boton);
    });
    expect(await screen.findByText('Miércoles, 30 de diciembre')).toBeTruthy();
    await waitFor(() => expect(lineas()).toEqual(['El presupuesto', 'Llamar al salón']));
    expect(await guardados()).toMatchObject([
      { dia: '2026-12-30', puntos: [{ texto: 'El presupuesto' }, { texto: 'Llamar al salón' }] },
    ]);
    expect((await laAgenda().leer()).apuntes).toHaveLength(cita === REUNION ? 1 : 2);
  });

  it('si el punto no se puede guardar no se mueve, y se dice', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirPunto);
    await poner(encuentro.punto, 'Llamar al salón');
    const guardar = jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('sin sitio'));
    await pulsar(detalle.aManana);
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(screen.getByText('Martes, 29 de diciembre')).toBeTruthy();
    expect(lineas()).toEqual(['Llamar al salón']);
    guardar.mockRestore();
    await pulsar(detalle.aManana);
    expect(await screen.findByText('Miércoles, 30 de diciembre')).toBeTruthy();
    await waitFor(() => expect(lineas()).toEqual(['Llamar al salón']));
  });
});

it('si otro teléfono la mueve con ella abierta, se sigue en ella con todo lo suyo', async () => {
  const { id } = await yaApuntado(REUNION);
  await yaPuntos(await deLaCita(id, HOY), 'El presupuesto');
  montar();
  await pulsar('19:00, Reunión');
  expect(await casilla('El presupuesto', false)).toBeTruthy();
  await pasarA(laAgenda(), { id, dia: HOY }, '2026-12-30');
  // Al marcarlo se guarda en su día de ahora, y se vuelve a leer lo que hay.
  await marcar('El presupuesto');
  expect(await screen.findByText('Miércoles, 30 de diciembre')).toBeTruthy();
  expect(await casilla('El presupuesto', true)).toBeTruthy();
  expect(await guardados()).toMatchObject([{ dia: '2026-12-30', puntos: [{ hecho: true }] }]);
});

it('de dos teléfonos sin conexión se ve todo junto, y al escribir queda uno', async () => {
  const { id } = await yaApuntado(REUNION);
  const vez = { apunteId: id, dia: HOY, titulo: 'Reunión', personas: ['Marta'] };
  const punto = (cual: string, hecho: boolean) => ({ id: cual, texto: `Punto ${cual}`, hecho });
  await losEncuentros().guardar({
    contenido: { ...vez, notas: 'Falta el salón', puntos: [punto('a', false)] },
  });
  await losEncuentros().guardar({
    contenido: { ...vez, notas: 'Vino Rosa', puntos: [punto('a', true), punto('b', false)] },
  });
  montar();
  await pulsar('19:00, Reunión');
  expect(await screen.findByText(/Falta el salón/)).toBeTruthy();
  expect(screen.getByText(/Vino Rosa/)).toBeTruthy();
  expect(await casilla('Punto a', true)).toBeTruthy();
  await marcar('Punto b');
  await waitFor(async () => expect(await guardados()).toHaveLength(1));
  const [queda] = await guardados();
  expect(queda?.puntos.every(({ hecho }) => hecho)).toBe(true);
  expect(queda?.notas).toMatch(/Falta el salón/);
  expect(queda?.notas).toMatch(/Vino Rosa/);
});

const lasPersonas = () =>
  crearRepositorioPersonas({ ...enElAlmacen(), clave: () => claveDeDominio('agenda') });
const MARTA = {
  nombre: 'Marta Ruiz',
  nombresDeAntes: [],
  cumple: '12-29',
  avisoDeCumple: false,
  cadaCuanto: null,
  notas: '',
};

it('al escribir con quién se proponen los nombres que ya se conocen', async () => {
  await lasPersonas().guardar({ contenido: MARTA });
  montar({ clave: 'nuevo' });
  await poner(escribir.frase, 'Café a las 5');
  await pulsar(new RegExp(`^${escribir.personas}:`));
  await pulsar(escribir.nombreDePersona);
  await poner(escribir.nombreDePersona, 'mar');
  await pulsar('Marta Ruiz');
  await pulsar('Guardar');
  await screen.findByRole('button', { name: '17:00, Café' });
  expect((await laAgenda().leer()).apuntes).toMatchObject([{ personas: ['Marta Ruiz'] }]);
});

it('un cumpleaños lleva a la persona, y una predicación, a ella', async () => {
  const { id: marta } = await lasPersonas().guardar({ contenido: MARTA });
  const { id: sembrador } = await crearRepositorioPredicaciones({
    ...enElAlmacen(),
    clave: () => claveDeDominio('agenda'),
  }).guardar({
    contenido: {
      titulo: 'El sembrador',
      clase: 'predicacion',
      fecha: HOY,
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
  await pulsar(/Marta Ruiz/);
  expect(alAbrirFuera).toHaveBeenLastCalledWith(
    expect.objectContaining({ de: 'cumple', id: marta }),
  );
  await pulsar(/El sembrador/);
  expect(alAbrirFuera).toHaveBeenLastCalledWith(
    expect.objectContaining({ de: 'predicacion', id: sembrador }),
  );
});

it('todo lo que se toca tiene nombre, papel y sitio para el dedo', async () => {
  const { id } = await yaApuntado({ ...CADA_MARTES, fecha: '2026-12-22' });
  await yaPuntos(await deLaCita(id, '2026-12-22'), 'El presupuesto');
  const de = await deLaCita(id, HOY);
  await yaPuntos(de, 'El salón');
  await escribirNotas(donde(), de, { antes: '', ahora: 'Vino Rosa' });
  await acordar(donde(), de, { que: 'Llamar', quien: 'Marta', paraCuando: null });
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
  await pulsar('19:00, Reunión');
  await screen.findByText('Vino Rosa');
  comprobar();
  await pulsar(encuentro.anadirAcuerdo);
  await screen.findByLabelText(encuentro.que);
  comprobar();
  await pulsar('Cerrar');
  await pulsar(`${detalle.editar}: ${encuentro.notas}`);
  await waitFor(() => expect(cajas(encuentro.queHablaron)).toHaveLength(1));
  comprobar();
  await pulsar('Cerrar');
  await screen.findByText('Vino Rosa');
});

describe('un punto a medio escribir', () => {
  /** Lo que tarda en saltar el reloj, y lo que tarda en guardarse. */
  const ENSEGUIDA = { timeout: configuracion.borradores.esperaMs * 3 };
  const pasaElReloj = () =>
    act(() => new Promise((listo) => setTimeout(listo, configuracion.borradores.esperaMs * 1.5)));
  const textos = async () =>
    (await guardados()).flatMap(({ puntos }) => puntos.map(({ texto }) => texto));
  const enLaLinea = () => cajas(encuentro.punto).at(-1)!.props.value;

  it('se guarda al poco, sin dejar la línea ni cambiar lo que se ve', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirPunto);
    await poner(encuentro.punto, 'Llamar al ');
    await waitFor(async () => expect(await textos()).toEqual(['Llamar al']), ENSEGUIDA);
    // El espacio que se acaba de poner sigue ahí: detrás va la palabra que falta.
    expect(enLaLinea()).toBe('Llamar al ');
    await poner(encuentro.punto, 'Llamar al salón');
    await waitFor(async () => expect(await textos()).toEqual(['Llamar al salón']), ENSEGUIDA);
  });

  it('vaciarlo para escribirlo de otra manera no lo quita: eso es al dejarlo', async () => {
    const { id } = await yaApuntado(REUNION);
    await yaPuntos(await deLaCita(id, HOY), 'El presupuesto');
    montar();
    await pulsar('19:00, Reunión');
    await poner(encuentro.punto, '');
    await pasaElReloj();
    expect(await textos()).toEqual(['El presupuesto']);
    expect(enLaLinea()).toBe('');

    await poner(encuentro.punto, 'Las cuentas');
    await waitFor(async () => expect(await textos()).toEqual(['Las cuentas']), ENSEGUIDA);
    await poner(encuentro.punto, '');
    await act(async () => void fireEvent(cajas(encuentro.punto).at(-1)!, 'blur'));
    await waitFor(async () => expect(await guardados()).toEqual([]));
  });

  it('bloqueada no se intenta: no hay nada que decir, y sigue escrito', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    await pulsar(encuentro.anadirPunto);
    await poner(encuentro.punto, 'Llamar al salón');
    const guardar = jest.spyOn(sincronizacion.motor, 'registrarCambioLocal');
    // Al bloquear se borran las claves, y después se quita el teclado.
    bloquear();
    await act(async () => void fireEvent(cajas(encuentro.punto).at(-1)!, 'blur'));
    await pasaElReloj();
    expect(guardar).not.toHaveBeenCalled();
    for (const fallo of [es.errores.guardar, es.errores.cifrado.claveNoCorresponde]) {
      expect(screen.queryByText(fallo)).toBeNull();
    }
    expect(enLaLinea()).toBe('Llamar al salón');
  });
});

describe('cuando algo falla', () => {
  it('si un punto no se guarda se dice, y sigue escrito', async () => {
    await yaApuntado(REUNION);
    montar();
    await pulsar('19:00, Reunión');
    const guardar = jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('sin sitio'));
    await anadirPunto('El presupuesto');
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(await casilla('El presupuesto', false)).toBeTruthy();
    expect(await guardados()).toEqual([]);
    // En cuanto se puede, sale con lo siguiente que se toque.
    guardar.mockRestore();
    await marcar('El presupuesto');
    await waitFor(async () =>
      expect((await guardados())[0]?.puntos).toMatchObject([
        { texto: 'El presupuesto', hecho: true },
      ]),
    );
    await esperarQueSeVaya(() => screen.queryByText(es.errores.guardar));
  });

  it('lo que no se puede abrir se cuenta, y escribir no lo pisa', async () => {
    const { id } = await yaApuntado(REUNION);
    await escribirNotas(donde(), await deLaCita(id, HOY), { antes: '', ahora: 'Falta el salón' });
    const [suyo] = await guardados();
    const roto = (await sincronizacion.almacen.obtener('encounters', suyo!.id))!;
    await sincronizacion.almacen.guardar({
      ...roto,
      sobre: { ...roto.sobre, encryptedPayload: 'AAAA' },
    });
    montar();
    await pulsar('19:00, Reunión');
    expect(await screen.findByText(con(encuentro.ilegibles_one, { count: 1 }))).toBeTruthy();
    await anadirPunto('El presupuesto');
    await waitFor(async () => expect(await guardados()).toHaveLength(1));
    expect((await guardados())[0]?.id).not.toBe(suyo!.id);
    const sigue = await sincronizacion.almacen.obtener('encounters', suyo!.id);
    expect(sigue?.sobre.encryptedPayload).toBe('AAAA');
  });
});

it('sin conexión funciona igual, y nada de lo escrito se lee en el teléfono ni al subir', async () => {
  servidor.desconectar();
  const { id } = await yaApuntado(REUNION);
  montar();
  await pulsar('19:00, Reunión');
  await anadirPunto('El presupuesto');
  await pulsar(encuentro.escribirNotas);
  await poner(encuentro.queHablaron, 'Falta el salón');
  await dejarDeEstarDelante();
  const legible = /Marta|Julián|Reunión|presupuesto|salón|lista|19:00/;
  const enElTelefono = async (): Promise<string> =>
    JSON.stringify(
      await Promise.all([
        sincronizacion.almacen.listar('encounters'),
        sincronizacion.almacen.listar('agenda_items'),
        sincronizacion.almacen.listarBorradores(),
      ]),
    );
  expect(await enElTelefono()).not.toMatch(legible);
  await pulsar('Guardar');
  await pulsar(encuentro.anadirAcuerdo);
  await poner(encuentro.que, 'Hacer la lista');
  await elegir('Julián');
  await pulsar('Guardar');
  await casilla('Hacer la lista', false);
  expect(servidor.filas()).toHaveLength(0);

  servidor.conectar();
  await sincronizacion.motor.sincronizar();
  expect(servidor.filas()).toHaveLength(3);
  // Tampoco se ve de qué cita es: va dentro.
  const [reunion] = servidor.filas().filter(({ tipoEntidad }) => tipoEntidad === 'encounters');
  expect(JSON.stringify(reunion)).not.toContain(id);
  expect(JSON.stringify(servidor.filas())).not.toMatch(legible);
  expect(await enElTelefono()).not.toMatch(legible);
});
