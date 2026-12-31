// Recorrido del módulo completo, con el cifrado real: pantalla → hook → caso de uso →
// repositorio → base local → motor. Las citas, las charlas y las oraciones son de verdad.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { CADA_SEMANA, CITA, TAREA } from '@modules/agenda/__tests__/enMemoria';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioEncuentros } from '@modules/agenda/repositories/repositorioEncuentros';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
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
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { useNombresPropuestos } from '../hooks/useNombresPropuestos';
import type { ContenidoPersona } from '../models/persona';
import { crearRepositorioPersonas } from '../repositories/repositorioPersonas';
import { PersonasContenedor } from '../screens/PersonasContenedor';

const AJUSTES = {
  notificaciones: true,
  detalleNotificacion: 'generico',
  silencioDesde: 22 * 60,
  silencioHasta: 7 * 60,
  maxEspiritualesAlDia: 3,
  maxResumenesAlDia: 1,
  maxPromocionalesALaSemana: 1,
  aceptaPromocionales: false,
};
const mockPerfil = { ajustes: {} as object };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const { personas, comun, errores, borradores, salida, recordatorio } = es;
const { ficha, escribir, seNombran } = personas;
const USUARIO = 'usuario-1';
const HOY = '2026-12-29';

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;
const oyentes = new Set<(estado: AppStateStatus) => void>();

beforeEach(async () => {
  // Martes, las 9:41 en Bogotá.
  fingirHoy('2026-12-29T14:41:00.000Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  mockPerfil.ajustes = AJUSTES;
  telefono = puertoDePrueba('sinDecidir');
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor });
  useNombresPropuestos.setState({ seProponen: true, aQuienBuscar: true });
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
});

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
beforeEach(() => Object.values(alSalir).forEach((una) => una.mockClear()));
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const deSesion = () => ({
  motor: sincronizacion.motor,
  almacen: sincronizacion.almacen,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const conClave = () => ({ ...deSesion(), clave: () => claveDeDominio('agenda') });
const ponerPersona = (nombre: string, mas: Partial<ContenidoPersona> = {}) =>
  crearRepositorioPersonas(conClave()).guardar({
    contenido: {
      nombre,
      nombresDeAntes: [],
      cumple: null,
      avisoDeCumple: false,
      cadaCuanto: null,
      notas: '',
      ...mas,
    },
  });
const ponerApunte = (mas: Partial<typeof CITA>, de = CITA) => {
  const { id: _, ...contenido } = { ...de, ...mas };
  return crearRepositorioAgenda({
    ...deSesion(),
    claveAgenda: () => claveDeDominio('agenda'),
  }).guardar({ contenido: { ...contenido, saltadas: [], hechas: [] }, completadaEn: null });
};
const ponerCharla = (dia: string, nombres: string[], notas: string, mas = {}) =>
  crearRepositorioEncuentros(conClave()).guardar({
    contenido: { apunteId: '', dia, titulo: '', personas: nombres, puntos: [], notas, ...mas },
  });
const enOracion = () =>
  crearRepositorioOracion({ ...deSesion(), claveOracion: () => claveDeDominio('oracion') });
const ponerPeticion = (titulo: string, nombres: string[]) =>
  enOracion().guardar({ titulo, detalle: '', personas: nombres });

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;
let consultas: QueryClient;
function TomarConsultas() {
  const cliente = useQueryClient();
  useEffect(() => void (consultas = cliente), [cliente]);
  return null;
}
const modulo = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <TomarConsultas />
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      <PersonasContenedor {...alSalir} porSeguir={porSeguir} />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
type Montada = ReturnType<typeof renderizar>;
let montada: Montada;
const montar = (porSeguir?: PorSeguir): Montada => (montada = renderizar(modulo(porSeguir)));
/** Lo que llega de fuera con la pantalla ya delante: el «+», un aviso, el buscador. */
const llegar = (porSeguir: PorSeguir): Promise<void> =>
  act(async () => montada.rerender(modulo(porSeguir)));
/** El sistema la cierra: primero deja de estar delante, y luego desaparece. */
const matar = async (): Promise<void> => {
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  montada.unmount();
};

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const verParte = async (name: string): Promise<void> => {
  const una = await screen.findByRole('tab', { name });
  await act(async () => void fireEvent.press(una));
};
const cabecera = (name: string) => screen.findByRole('header', { name });
const enLaLista = () => cabecera(personas.titulo);
const poner = async (etiqueta: string, texto: string): Promise<void> => {
  fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
};
const valorDe = (etiqueta: string): string => screen.getByLabelText(etiqueta).props.value;
const linea = async (nombre: string): Promise<string | undefined> =>
  // Por cómo se lee: arriba puede salir también entre a quienes buscar.
  (await screen.findByLabelText(nombre)).props.accessibilityValue?.text;
const guardadas = () =>
  crearRepositorioPersonas(conClave())
    .leer()
    .then(({ todos }) => todos);
const cambiarDeMes = async (mes: string, dia: string): Promise<void> => {
  await pulsar(new RegExp(`^${escribir.cumple}: `));
  await pulsar(`${escribir.mes}: ${mes}`);
  await pulsar(`${escribir.dia}: ${dia}`);
};

describe('la lista', () => {
  it('sin nadie, invita a empezar', async () => {
    montar();
    expect(await screen.findByText(personas.vacio.texto)).toBeTruthy();
    expect(screen.getByText(personas.descripcion)).toBeTruthy();
    expect(boton(personas.buscar)).toBeNull();
    expect(screen.queryByText(seNombran.titulo)).toBeNull();
    await pulsar(personas.nueva);
    expect(await screen.findByLabelText(escribir.nombre)).toBeTruthy();
  });

  it('cada una con lo que viene o lo último, y primero con quien hay algo pronto', async () => {
    for (const nombre of ['Ana', 'Rosa', 'Marta', 'Julián', 'Luis']) await ponerPersona(nombre);
    await ponerPersona('Bea', { cumple: '12-31' });
    await ponerApunte({ titulo: 'Café con Marta', personas: ['Marta'] });
    await ponerApunte({ fecha: HOY, hora: '10:30', titulo: 'Café', personas: ['Julián'] });
    await ponerApunte({ fecha: '2026-12-20', titulo: 'Visita', personas: ['Luis'] });
    await ponerCharla('2026-12-12', ['Rosa'], 'Está mejor.');
    montar();

    expect(await linea('Marta')).toBe('Mañana, café a las 17:00');
    expect(await linea('Julián')).toBe('Hoy, café a las 10:30');
    expect(await linea('Rosa')).toBe('Hablaron el 12 de diciembre');
    expect(await linea('Luis')).toBe('El 20 de diciembre, visita');
    expect(await linea('Bea')).toBe('El jueves cumple años');
    // De quien no hay nada, nada.
    expect(await linea('Ana')).toBeUndefined();
    const orden = screen
      .getAllByRole('button')
      .map(({ props }) => props.accessibilityLabel as string)
      .filter((nombre) => /^(Ana|Bea|Rosa|Marta|Julián|Luis)$/.test(nombre));
    expect(orden).toEqual(['Julián', 'Marta', 'Bea', 'Ana', 'Luis', 'Rosa']);
    await pulsar(personas.buscar);
    expect(alSalir.alBuscar).toHaveBeenCalled();
  });

  it('si son muchas se busca por el nombre, y al volver de una ficha sigue puesto', async () => {
    for (let cual = 0; cual < 30; cual += 1) await ponerPersona(`Persona ${cual}`);
    await ponerPersona('José Ángel', { nombresDeAntes: ['Pepe'] });
    montar();
    await enLaLista();
    await poner(personas.buscarNombre, 'angel jo');
    expect(boton('José Ángel')).toBeTruthy();
    expect(boton('Persona 1')).toBeNull();
    // También por el que tenía antes.
    await poner(personas.buscarNombre, 'pep');
    await pulsar('José Ángel');
    await cabecera('José Ángel');
    await pulsar(comun.volver);
    await enLaLista();
    expect(valorDe(personas.buscarNombre)).toBe('pep');
    await poner(personas.buscarNombre, 'zzz');
    expect(screen.getByText(personas.nadieAsi)).toBeTruthy();
  });

  it('con pocas no hay buscador que estorbe', async () => {
    await ponerPersona('Rosa');
    montar();
    await screen.findByRole('button', { name: 'Rosa' });
    expect(screen.queryByLabelText(personas.buscarNombre)).toBeNull();
  });

  it('en cuanto hay alguien, el «+» es el de la barra: la cabecera no lleva otro', async () => {
    await ponerPersona('Rosa');
    montar();
    await screen.findByRole('button', { name: 'Rosa' });
    expect(boton(personas.nueva)).toBeNull();
    expect(boton(personas.buscar)).toBeTruthy();
    await llegar({ clave: 'nuevo' });
    expect(await screen.findByLabelText(escribir.nombre)).toBeTruthy();
  });
});

describe('a quien ya se nombra', () => {
  it('se propone, y con un toque tiene su ficha con lo suyo', async () => {
    await ponerApunte({ personas: ['Rosa', 'Luis'] });
    await ponerPeticion('Por su viaje', ['Rosa']);
    montar();
    await pulsar('Añadir a Rosa');
    expect(await linea('Rosa')).toBe('Mañana, café con Marta a las 17:00');
    expect(boton('Añadir a Rosa')).toBeNull();
    expect(boton('Añadir a Luis')).toBeTruthy();
    expect((await guardadas()).map(({ nombre }) => nombre)).toEqual(['Rosa']);
  });

  it('se puede quitar de en medio, y no insiste', async () => {
    await ponerPersona('Rosa');
    await ponerApunte({ personas: ['Luis', 'Ana', 'Eva', 'Juan', 'Noé'] });
    montar();
    await screen.findByText(seNombran.titulo);
    expect(screen.getAllByRole('button', { name: /^Añadir a (?!alguien)/ })).toHaveLength(4);
    await pulsar(seNombran.ocultarNombre);
    expect(screen.queryByText(seNombran.titulo)).toBeNull();
    montada.unmount();
    montar();
    await screen.findByRole('button', { name: 'Rosa' });
    expect(screen.queryByText(seNombran.titulo)).toBeNull();
  });

  it('si no se puede añadir, se dice', async () => {
    await ponerApunte({ personas: ['Luis'] });
    montar();
    await screen.findByText(seNombran.titulo);
    noSeGuarda();
    await pulsar('Añadir a Luis');
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(boton('Añadir a Luis')).toBeTruthy();
  });
});

/** El teléfono no puede guardar. */
const lleno = async (): Promise<never> => {
  throw new Error('SQLITE_FULL: database or disk is full');
};
const noSeGuarda = () =>
  jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockImplementation(lleno);
const noSeLee = (cual: string) => {
  const { listar } = sincronizacion.almacen;
  return jest
    .spyOn(sincronizacion.almacen, 'listar')
    .mockImplementation((tipo, opciones) => (tipo === cual ? lleno() : listar(tipo, opciones)));
};

describe('la ficha', () => {
  it('reúne lo suyo de cada sitio, y cada cosa se abre en el suyo', async () => {
    await ponerPersona('Rosa', { cumple: '01-14', avisoDeCumple: true, notas: 'Le gusta el té.' });
    const cafe = await ponerApunte({ personas: ['Rosa'] });
    const semanal = await ponerApunte({
      titulo: 'Discipulado',
      personas: ['Rosa'],
      fecha: '2026-01-06',
      repeticion: CADA_SEMANA,
      hora: '08:00',
    });
    const antigua = await ponerApunte({
      titulo: 'Visita',
      fecha: '2026-11-02',
      personas: ['Rosa'],
    });
    const encargo = await ponerApunte({ titulo: 'Traer las sillas', encargadaA: 'Rosa' }, TAREA);
    const viaje = await ponerPeticion('Por su viaje', ['rosa']);
    const salud = await ponerPeticion('Por su madre', ['Rosa', 'Luis']);
    await enOracion().cambiarEstado(viaje.id, 'answered');
    await ponerCharla('2026-10-01', ['Rosa'], 'Empieza el curso.');
    const ultima = await ponerCharla('2026-12-12', ['Rosa'], `${'Está mejor. '.repeat(20)}Fin.`);
    montar();
    await pulsar('Rosa');
    await cabecera('Rosa');

    await pulsar(ficha.proponerCita);
    expect(alSalir.alProponerCita).toHaveBeenCalledWith('Rosa');
    await pulsar(ficha.anotarCharla);
    expect(alSalir.alAnotarCharla).toHaveBeenCalledWith('Rosa');
    await pulsar('Pedir por Rosa');
    expect(alSalir.alPedirOracion).toHaveBeenCalledWith('Rosa');

    // Lo de ahora.
    for (const seccion of [
      ficha.proxima.titulo,
      ficha.compromisos.titulo,
      '2 oraciones por Rosa',
    ]) {
      expect(screen.getByRole('header', { name: seccion })).toBeTruthy();
    }
    expect(screen.getByText('Mañana, 17:00')).toBeTruthy();
    // La de esta mañana ya fue: toca la del martes que viene.
    await pulsar(ficha.proxima.mas_one);
    expect(screen.getByText('El 5 ene 2027, 08:00')).toBeTruthy();
    expect(screen.getByText('Respondida el 29 de diciembre')).toBeTruthy();
    for (const [nombre, clave] of [
      ['Café con Marta', cafe.id],
      ['Discipulado', semanal.id],
      ['Traer las sillas', encargo.id],
    ] as const) {
      await pulsar(nombre);
      expect(alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(clave);
    }
    await pulsar('Por su madre');
    expect(alSalir.alAbrirOracion).toHaveBeenCalledWith(salud.id);
    // La que sigue viva va delante.
    const orden = interactivosDe(screen.UNSAFE_root).map(({ nombre }) => nombre);
    expect(orden.indexOf('Por su madre')).toBeLessThan(orden.indexOf('Por su viaje'));

    // Lo que ya fue.
    await verParte(ficha.partes.historia);
    expect(await screen.findByText('2 nov · Cita')).toBeTruthy();
    // El principio de lo que se habló, y no todo.
    expect(screen.getByText(/^Está mejor\..*…$/).props.children.length).toBeLessThan(240);
    await pulsar('Visita');
    expect(alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(antigua.id);
    const charlas = screen.getAllByRole('button', { name: 'Charla con Rosa' });
    expect(charlas).toHaveLength(2);
    // Lo último hablado, delante.
    await act(async () => void fireEvent.press(charlas[0]!));
    expect(alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(`encuentro:${ultima.id}`);

    // Y lo suyo que no cambia.
    await verParte('Sobre Rosa');
    expect(await screen.findByText('Le gusta el té.')).toBeTruthy();
    expect(screen.getByText('Cumple años el 14 de enero')).toBeTruthy();
    expect(screen.getByText(ficha.conAviso)).toBeTruthy();
  });

  it('de lo que no hay no dice nada', async () => {
    await ponerPersona('Rosa');
    montar();
    await pulsar('Rosa');
    await cabecera('Rosa');
    // Su nombre, y dónde poner lo primero.
    expect(screen.getAllByRole('header')).toHaveLength(3);
    expect(screen.queryByText(/\d+ oraci/)).toBeNull();
    await verParte('Sobre Rosa');
    await screen.findByText(ficha.sobre.acompanar);
    expect(screen.queryByText(/^Cumple/)).toBeNull();
    expect(screen.queryByText(ficha.notas)).toBeNull();
  });

  it('de muchas se ven las primeras, y las demás al pedirlas', async () => {
    await ponerPersona('Rosa');
    for (let cual = 1; cual <= 9; cual += 1) await ponerPeticion(`Por ${cual}`, ['Rosa']);
    montar();
    // Arriba sale también entre a quienes buscar.
    fireEvent.press(await screen.findByLabelText('Rosa'));
    await cabecera('Rosa');
    expect(screen.getAllByRole('button', { name: /^Por \d/ })).toHaveLength(3);
    await pulsar('Ver más: 9 oraciones por Rosa');
    expect(screen.getAllByRole('button', { name: /^Por \d/ })).toHaveLength(9);
    expect(boton(/^Ver más/)).toBeNull();
  });

  it('dos Martas: lo de «Marta» a secas no es de ninguna, y se dice sin alarma', async () => {
    await ponerPersona('Marta Ruiz');
    await ponerPersona('Marta Gil');
    await ponerApunte({ titulo: 'Té', personas: ['Marta'] });
    await ponerApunte({ titulo: 'Cena', personas: ['Marta Gil'] });
    montar();
    expect(await linea('Marta Ruiz')).toBeUndefined();
    await pulsar('Marta Gil');
    expect(await screen.findByText(/^Hay cosas a nombre de «Marta» que no sabemos/)).toBeTruthy();
    expect(boton('Cena')).toBeTruthy();
    expect(boton('Té')).toBeNull();
  });

  it('dos que se llaman igual: se ve en las dos, y se dice por qué', async () => {
    await ponerPersona('Marta');
    await ponerPersona('Marta');
    await ponerApunte({ titulo: 'Té', personas: ['Marta'] });
    montar();
    await screen.findAllByRole('button', { name: 'Marta' });
    fireEvent.press(screen.getAllByRole('button', { name: 'Marta' })[0]!);
    expect(await screen.findByText(/a nombre de «Marta» sale en las dos fichas/)).toBeTruthy();
    expect(boton('Té')).toBeTruthy();
  });

  it('lo que cambia en la agenda mientras se mira se ve al momento', async () => {
    await ponerPersona('Rosa');
    montar();
    await pulsar('Rosa');
    await cabecera('Rosa');
    await ponerApunte({ titulo: 'Té', personas: ['Rosa'] });
    await act(async () => void consultas.invalidateQueries());
    expect(await screen.findByRole('button', { name: 'Té' })).toBeTruthy();
  });
});

describe('añadir y corregir', () => {
  it('se escribe, queda en el teléfono sin conexión, y fuera no se ve ni un nombre', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa Díaz');
    await cambiarDeMes('Enero', '14');
    await poner(`${ficha.notas}`, 'Le gusta el té.');
    fireEvent(screen.getByLabelText(escribir.avisar), 'valueChange', true);
    expect(await screen.findByText(escribir.avisoPrivado)).toBeTruthy();
    expect(screen.getByText(recordatorio.situacion.porPedir)).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    await pulsar(comun.guardar);

    await pulsar('Rosa Díaz');
    await verParte('Sobre Rosa');
    expect(await screen.findByText('Cumple años el 14 de enero')).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(1);
    expect(servidor.filas()).toHaveLength(0);
    await ponerApunte({ personas: ['Rosa Díaz'] });
    await sincronizacion.motor.sincronizar();
    expect(servidor.filas()).toHaveLength(2);
    expect(JSON.stringify(servidor.filas())).not.toMatch(/Rosa |Díaz|01-14|té/i);
    expect(JSON.stringify([...telefono.programados.values()])).not.toMatch(/Rosa|Díaz/);
  });

  it('el 29 de febrero vale, y al pasar a otro mes el día sigue existiendo', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    await cambiarDeMes('Enero', '31');
    await pulsar('Cumpleaños: 31 de enero');
    await pulsar(`${escribir.mes}: Febrero`);
    expect(boton(`${escribir.dia}: 30`)).toBeNull();
    expect(boton('Cumpleaños: 29 de febrero')).toBeTruthy();
    await pulsar(comun.guardar);
    await screen.findByRole('button', { name: 'Rosa' });
    expect((await guardadas())[0]?.cumple).toBe('02-29');
  });

  it('un cumpleaños sin el día no se guarda callando, y se puede quitar', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    await pulsar(/^Cumpleaños: /);
    await pulsar(`${escribir.mes}: Marzo`);
    expect(boton('Cumpleaños: Marzo, falta el día')).toBeTruthy();
    expect(screen.queryByLabelText(escribir.avisar)).toBeNull();
    await pulsar(comun.guardar);
    expect(await screen.findByText(personas.errores.sinDia)).toBeTruthy();
    await pulsar(escribir.quitarCumple);
    await pulsar(comun.guardar);
    await screen.findByRole('button', { name: 'Rosa' });
    expect((await guardadas())[0]?.cumple).toBeNull();
  });

  it('sin nombre no se guarda, y se dice', async () => {
    montar();
    await pulsar(personas.nueva);
    await pulsar(comun.guardar);
    expect(await screen.findByText(personas.errores.sinNombre)).toBeTruthy();
    expect(await guardadas()).toEqual([]);
  });

  it('corregido el nombre, se sigue viendo lo suyo', async () => {
    await ponerPersona('Rosita');
    await ponerApunte({ titulo: 'Té', personas: ['Rosita'] });
    await ponerPeticion('Por su viaje', ['Rosita']);
    montar();
    await pulsar('Rosita');
    await pulsar(personas.editar);
    await poner(escribir.nombre, 'Rosa, Díaz');
    expect(valorDe(escribir.nombre)).toBe('Rosa Díaz');
    expect(screen.getByText(escribir.elDeAntes)).toBeTruthy();
    await pulsar(comun.guardar);
    await cabecera('Rosa Díaz');
    expect(boton('Té')).toBeTruthy();
    expect(boton('Por su viaje')).toBeTruthy();
    expect((await guardadas())[0]?.nombresDeAntes).toEqual(['Rosita']);
  });

  it('si ya hay alguien que se llama así se dice, y se puede guardar', async () => {
    await ponerPersona('Rosa');
    montar();
    await screen.findByRole('button', { name: 'Rosa' });
    await llegar({ clave: 'nuevo' });
    await poner(escribir.nombre, 'ros');
    expect(screen.queryByText(escribir.yaHay)).toBeNull();
    await poner(escribir.nombre, 'rosa');
    expect(screen.getByText(escribir.yaHay)).toBeTruthy();
    await pulsar(comun.guardar);
    await screen.findByRole('button', { name: 'rosa' });
    expect(await guardadas()).toHaveLength(2);

    // La suya no cuenta como otra.
    await pulsar('rosa');
    await pulsar(personas.editar);
    await poner(escribir.nombre, 'Rosa Gil');
    expect(screen.queryByText(escribir.yaHay)).toBeNull();
  });

  it('si no se puede guardar, lo escrito sigue ahí', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    const espia = noSeGuarda();
    await pulsar(comun.guardar);
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(valorDe(escribir.nombre)).toBe('Rosa');
    espia.mockRestore();
    await pulsar(comun.guardar);
    expect(await screen.findByRole('button', { name: 'Rosa' })).toBeTruthy();
  });

  it('salir con algo escrito pregunta; sin nada, no', async () => {
    montar();
    await pulsar(personas.nueva);
    await pulsar(comun.cerrar);
    await enLaLista();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    await pulsar(comun.cerrar);
    expect(await screen.findByText(salida.titulo)).toBeTruthy();
    await pulsar(salida.salir);
    await screen.findByText(personas.vacio.texto);
    expect(await guardadas()).toEqual([]);
  });

  it('lo que se deja a medias vuelve, y en el teléfono está cifrado', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    await pulsar(/^Cumpleaños: /);
    await pulsar(`${escribir.mes}: Marzo`);
    await matar();
    const copia = await sincronizacion.almacen.obtenerBorrador('people', 'nuevo');
    expect(copia).not.toBeNull();
    expect(JSON.stringify(copia)).not.toContain('Rosa');

    montar({ clave: 'nuevo', escribir: true });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(valorDe(escribir.nombre)).toBe('Rosa');
    expect(boton('Cumpleaños: Marzo, falta el día')).toBeTruthy();
  });
});

describe('cada cuánto quiero verle', () => {
  const elegir = (cual: string) => pulsar(`${escribir.cadaCuanto}: ${cual}`);

  it('se dice si se quiere, se ve en su ficha, se cambia y se quita', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    // Para qué es, a la vista antes de abrirlo.
    expect(screen.getByText(escribir.paraQueEs)).toBeTruthy();
    await pulsar(escribir.cadaCuanto);
    await elegir(personas.cadaCuanto.mes);
    await pulsar(comun.guardar);

    await enLaLista();
    fireEvent.press(await screen.findByLabelText('Rosa'));
    await verParte('Sobre Rosa');
    expect(await screen.findByText(ficha.verle.mes)).toBeTruthy();
    expect((await guardadas())[0]?.cadaCuanto).toBe('mes');
    await sincronizacion.motor.sincronizar();
    expect(servidor.filas()).toHaveLength(1);
    expect(JSON.stringify(servidor.filas())).not.toMatch(/cadaCuanto|"mes"/);

    // Corregir otra cosa no lo toca.
    await pulsar(personas.editar);
    await poner(escribir.nombre, 'Rosa Gil');
    await pulsar(comun.guardar);
    await cabecera('Rosa Gil');
    expect(screen.getByText(ficha.verle.mes)).toBeTruthy();

    await pulsar(personas.editar);
    await pulsar(`${escribir.cadaCuanto}: ${personas.cadaCuanto.mes}`);
    await elegir(escribir.cuandoSurja);
    await pulsar(comun.guardar);
    await cabecera('Rosa Gil');
    expect(screen.queryByText(ficha.verle.mes)).toBeNull();
    expect((await guardadas())[0]?.cadaCuanto).toBeNull();
  });

  it('lo dejado a medias lo recuerda', async () => {
    montar();
    await pulsar(personas.nueva);
    await poner(escribir.nombre, 'Rosa');
    await pulsar(escribir.cadaCuanto);
    await elegir(personas.cadaCuanto.dosSemanas);
    await matar();
    montar({ clave: 'nuevo', escribir: true });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(boton(`${escribir.cadaCuanto}: ${personas.cadaCuanto.dosSemanas}`)).toBeTruthy();
    await pulsar(comun.guardar);
    await waitFor(async () => expect((await guardadas())[0]?.cadaCuanto).toBe('dosSemanas'));
  });
});

describe('a quién podrías buscar esta semana', () => {
  const { paraBuscar } = personas;
  const apuntes = async () =>
    (
      await crearRepositorioAgenda({
        ...deSesion(),
        claveAgenda: () => claveDeDominio('agenda'),
      }).leer()
    ).apuntes;

  it('sin haber dicho nada de nadie, no sale nada', async () => {
    await ponerPersona('Rosa');
    await ponerApunte({ titulo: 'Visita', fecha: '2026-03-02', personas: ['Rosa'] });
    montar();
    expect(await linea('Rosa')).toBe('El 2 de marzo, visita');
    expect(screen.queryByText(paraBuscar.titulo)).toBeNull();
    expect(screen.queryByText(paraBuscar.todas)).toBeNull();
  });

  it('dice a quién y por qué, y nunca cuánto hace', async () => {
    await ponerPersona('Bea', { cumple: '12-31' });
    await ponerPersona('Rosa', { cadaCuanto: 'mes' });
    await ponerPersona('Luis');
    await ponerPersona('Pablo');
    await ponerPeticion('Por su viaje', ['Luis']);
    await ponerApunte({ titulo: 'Traer las sillas', encargadaA: 'Pablo' }, TAREA);
    await ponerCharla('2026-06-12', ['Rosa'], 'Está mejor.');
    montar();
    await screen.findByText(paraBuscar.titulo);
    expect(screen.getByLabelText('Abrir la ficha de Bea').props.accessibilityValue).toEqual({
      text: 'El jueves cumple años',
    });
    expect(screen.getByText(paraBuscar.toca.mes)).toBeTruthy();
    // Dos de entrada: las demás, al pedirlas.
    expect(screen.queryByText(paraBuscar.oracion)).toBeNull();
    await pulsar(`Ver más: ${paraBuscar.titulo}`);
    expect(screen.getByText(paraBuscar.oracion)).toBeTruthy();
    expect(screen.getByText(paraBuscar.encargo)).toBeTruthy();
    expect(screen.getByRole('header', { name: paraBuscar.todas })).toBeTruthy();
    expect(screen.queryByText(/hace \d|días|sin contacto|atrasad/i)).toBeNull();

    fireEvent.press(screen.getByLabelText('Abrir la ficha de Rosa'));
    await cabecera('Rosa');
  });

  it('de un toque: una cita, o apuntarse una llamada; y se deshace', async () => {
    await ponerPersona('Rosa', { cadaCuanto: 'semana' });
    montar();
    await pulsar('Proponer una cita con Rosa');
    expect(alSalir.alProponerCita).toHaveBeenCalledWith('Rosa');

    await pulsar('Apuntarme llamar a Rosa');
    expect(await screen.findByText(/^Llamar a Rosa queda en tus tareas/)).toBeTruthy();
    const [tarea] = await apuntes();
    expect(tarea).toMatchObject({
      clase: 'tarea',
      titulo: 'Llamar a Rosa',
      personas: ['Rosa'],
      fecha: null,
      completadaEn: null,
    });
    // Ya se ha acordado de ella: no se insiste.
    expect(boton('Apuntarme llamar a Rosa')).toBeNull();
    await pulsar(paraBuscar.abrirla);
    expect(alSalir.alAbrirDeLaAgenda).toHaveBeenCalledWith(tarea?.id);

    await pulsar(paraBuscar.deshacer);
    expect(await screen.findByRole('button', { name: 'Apuntarme llamar a Rosa' })).toBeTruthy();
    expect(screen.queryByText(/queda en tus tareas/)).toBeNull();
    expect(await apuntes()).toEqual([]);

    await pulsar('Apuntarme escribir a Rosa');
    expect(await screen.findByText(/^Escribir a Rosa queda en tus tareas/)).toBeTruthy();
    expect((await apuntes()).map(({ titulo }) => titulo)).toEqual(['Escribir a Rosa']);
  });

  it('lo apuntado se dice donde estaba ella, y no arriba, que no se vería', async () => {
    await ponerPersona('Ana', { cadaCuanto: 'semana' });
    await ponerPersona('Luis', { cadaCuanto: 'semana' });
    await ponerPersona('Rosa', { cadaCuanto: 'semana' });
    montar();
    await pulsar('Apuntarme llamar a Luis');
    await screen.findByText(/^Llamar a Luis queda en tus tareas/);
    const enOrden = screen
      .getAllByText(/queda en tus tareas|^Llamada$/)
      .map(({ props }) => String(props.children).slice(0, 12));
    expect(enOrden).toEqual(['Llamada', 'Llamar a Lui', 'Llamada']);
  });

  it('si no se puede apuntar se dice, y ella sigue ahí', async () => {
    await ponerPersona('Rosa', { cadaCuanto: 'semana' });
    montar();
    await screen.findByText(paraBuscar.titulo);
    const espia = noSeGuarda();
    await pulsar('Apuntarme llamar a Rosa');
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    espia.mockRestore();
    await pulsar('Apuntarme llamar a Rosa');
    expect(await screen.findByText(/queda en tus tareas/)).toBeTruthy();
    expect(screen.queryByText(errores.guardar)).toBeNull();
    expect(await apuntes()).toHaveLength(1);
  });

  it('se puede decir que ahora no, y no insiste', async () => {
    await ponerPersona('Rosa', { cadaCuanto: 'semana' });
    montar();
    await pulsar(paraBuscar.ocultarNombre);
    expect(screen.queryByText(paraBuscar.titulo)).toBeNull();
    montada.unmount();
    montar();
    expect(await linea('Rosa')).toBeUndefined();
    expect(screen.queryByText(paraBuscar.titulo)).toBeNull();
  });

  it('sin haber podido abrir la agenda no se propone a nadie: quizá ya tenga su cita', async () => {
    await ponerPersona('Rosa', { cadaCuanto: 'semana' });
    noSeLee('agenda_items');
    montar();
    expect(await screen.findByText(personas.faltaAlgo)).toBeTruthy();
    expect(screen.queryByText(paraBuscar.titulo)).toBeNull();
  });

  it('se usa con un lector de pantalla y con un dedo cualquiera', async () => {
    await ponerPersona('Rosa', { cadaCuanto: 'semana' });
    await ponerPersona('Luis', { cadaCuanto: 'mes' });
    montar();
    await pulsar('Apuntarme llamar a Rosa');
    await screen.findByText(/queda en tus tareas/);
    const todos = interactivosDe(screen.UNSAFE_root);
    expect(todos.map(({ nombre }) => nombre)).toContain('Apuntarme escribir a Luis');
    expect([sinNombre(todos), sinRol(todos), demasiadoPequenos(todos)]).toEqual([[], [], []]);
  });
});

describe('quitar a alguien', () => {
  it('dice antes que lo demás se queda, y no toca nada más', async () => {
    const rosa = await ponerPersona('Rosa');
    await ponerPersona('Rosa Gil');
    await ponerApunte({ personas: ['Rosa'] });
    await ponerCharla('2026-12-12', ['Rosa'], 'Está mejor.');
    await ponerPeticion('Por su viaje', ['Rosa']);
    const todo = async () =>
      Promise.all(
        ['agenda_items', 'encounters', 'prayers'].map((tipo) =>
          sincronizacion.almacen.listar(tipo, { incluirEliminados: true }),
        ),
      );
    const antes = await todo();
    montar({ clave: rosa.id });
    await verParte('Sobre Rosa');
    await pulsar(ficha.quitar);
    expect(screen.getByText(ficha.quitarPregunta)).toBeTruthy();
    expect(await guardadas()).toHaveLength(2);
    await pulsar(ficha.quitarConfirmar);
    await enLaLista();
    await esperarQueSeVaya(() => boton('Rosa'));
    expect(await todo()).toEqual(antes);
    expect((await guardadas()).map(({ nombre }) => nombre)).toEqual(['Rosa Gil']);
    // En la papelera, y no borrada del todo.
    const todas = await sincronizacion.almacen.listar('people', { incluirEliminados: true });
    expect(todas.find(({ id }) => id === rosa.id)?.eliminadoEn).not.toBeNull();
  });

  it('y no se vuelve a proponer enseguida', async () => {
    const rosa = await ponerPersona('Rosa');
    await ponerApunte({ personas: ['Rosa'] });
    montar({ clave: rosa.id });
    await verParte('Sobre Rosa');
    await pulsar(ficha.quitar);
    await pulsar(ficha.quitarConfirmar);
    await screen.findByText(personas.vacio.texto);
    expect(boton('Añadir a Rosa')).toBeNull();
  });

  it('se lleva lo que se estaba cambiando de ella', async () => {
    const rosa = await ponerPersona('Rosa');
    montar({ clave: rosa.id, escribir: true });
    await poner(escribir.nombre, 'Rosa Gil');
    await matar();
    expect(await sincronizacion.almacen.obtenerBorrador('people', rosa.id)).not.toBeNull();
    montar({ clave: rosa.id });
    await verParte('Sobre Rosa');
    await pulsar(ficha.quitar);
    await pulsar(ficha.quitarConfirmar);
    await screen.findByText(personas.vacio.texto);
    await waitFor(async () =>
      expect(await sincronizacion.almacen.obtenerBorrador('people', rosa.id)).toBeNull(),
    );
  });

  it('si no se puede, sigue ahí y se dice', async () => {
    const rosa = await ponerPersona('Rosa');
    montar({ clave: rosa.id });
    await cabecera('Rosa');
    jest.spyOn(sincronizacion.motor, 'registrarEliminacionLocal').mockImplementation(lleno);
    await verParte('Sobre Rosa');
    await pulsar(ficha.quitar);
    await pulsar(ficha.quitarConfirmar);
    expect(await screen.findByText(errores.eliminar)).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Rosa' })).toBeTruthy();
  });
});

describe('desde fuera', () => {
  it('un aviso o el buscador abren su ficha, y al cerrarla se vuelve a donde se estaba', async () => {
    const rosa = await ponerPersona('Rosa');
    montar({ clave: rosa.id, regresar: true });
    await cabecera('Rosa');
    expect(alSalir.alRegresar).not.toHaveBeenCalled();
    await pulsar(comun.volver);
    await waitFor(() => expect(alSalir.alRegresar).toHaveBeenCalledTimes(1));
  });

  it('el «+» abre una nueva, y al guardarla también se vuelve', async () => {
    montar({ clave: 'nuevo', regresar: true });
    await poner(escribir.nombre, 'Rosa');
    await pulsar(comun.guardar);
    await waitFor(() => expect(alSalir.alRegresar).toHaveBeenCalledTimes(1));
    expect(await guardadas()).toHaveLength(1);
  });

  it('con algo escrito sin guardar no se cierra; si solo se miraba, se cambia', async () => {
    const rosa = await ponerPersona('Rosa');
    const luis = await ponerPersona('Luis');
    montar({ clave: rosa.id });
    await cabecera('Rosa');
    await llegar({ clave: luis.id });
    await cabecera('Luis');
    await pulsar(personas.editar);
    await poner(escribir.nombre, 'Luis Gil');
    await llegar({ clave: rosa.id });
    expect(valorDe(escribir.nombre)).toBe('Luis Gil');
    // Y la que se pidió se abre en cuanto se cierra lo que se escribía.
    await pulsar(comun.guardar);
    await cabecera('Rosa');
  });

  it('lo que ya no existe se dice, y no se abre una vacía', async () => {
    await ponerPersona('Rosa');
    montar();
    await screen.findByRole('button', { name: 'Rosa' });
    for (const escribirla of [undefined, true] as const) {
      await llegar({ clave: 'quitada', ...(escribirla === undefined ? {} : { escribir: true }) });
      expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
      expect(screen.queryByLabelText(escribir.nombre)).toBeNull();
      await pulsar(escribirla === true ? comun.cerrar : comun.volver);
      expect(await screen.findByRole('button', { name: 'Rosa' })).toBeTruthy();
    }
  });
});

describe('lo que no se puede abrir', () => {
  it('no parece vacío, y se puede reintentar', async () => {
    await ponerPersona('Rosa');
    const espia = noSeLee('people');
    montar();
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.queryByText(personas.vacio.texto)).toBeNull();
    espia.mockRestore();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'Rosa' })).toBeTruthy();
  });

  it('si falla la agenda, las personas están, y se dice que falta algo', async () => {
    const rosa = await ponerPersona('Rosa');
    await ponerApunte({ titulo: 'Té', personas: ['Rosa'] });
    const espia = noSeLee('agenda_items');
    montar({ clave: rosa.id });
    expect(await screen.findByText(personas.faltaAlgo)).toBeTruthy();
    expect(boton('Té')).toBeNull();
    espia.mockRestore();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'Té' })).toBeTruthy();
    expect(screen.queryByText(personas.faltaAlgo)).toBeNull();
  });

  it('una ficha ilegible se cuenta, y las demás se ven', async () => {
    await ponerPersona('Rosa');
    const mala = await ponerPersona('Luis');
    const registro = await sincronizacion.almacen.obtener('people', mala.id);
    await sincronizacion.almacen.guardar({
      ...registro!,
      sobre: { ...registro!.sobre, encryptedPayload: 'AAAA' },
    });
    montar();
    expect(await screen.findByRole('button', { name: 'Rosa' })).toBeTruthy();
    expect(screen.getByText(/^Hay 1 persona que no se puede abrir/)).toBeTruthy();
    expect(boton('Luis')).toBeNull();
  });
});

it('se usa con un lector de pantalla y con un dedo cualquiera, también al escribir', async () => {
  await ponerPersona('Rosa', { cumple: '01-14' });
  await ponerApunte({ personas: ['Rosa', 'Luis'] });
  const mirar = () => {
    const todos = interactivosDe(screen.UNSAFE_root);
    expect(todos.length).toBeGreaterThan(2);
    expect({
      sinNombre: sinNombre(todos).length,
      sinRol: sinRol(todos).map(({ nombre }) => nombre),
      pequenos: demasiadoPequenos(todos).map(({ nombre }) => nombre),
    }).toEqual({ sinNombre: 0, sinRol: [], pequenos: [] });
  };
  montar();
  await screen.findByRole('button', { name: 'Rosa' });
  mirar();
  await pulsar('Rosa');
  await cabecera('Rosa');
  mirar();
  await pulsar(personas.editar);
  await pulsar(/^Cumpleaños: /);
  mirar();
});

it('en inglés también se lee bien', async () => {
  await usarIdioma('en');
  try {
    await ponerPersona('Rosa', { cumple: '01-14' });
    await ponerApunte({ titulo: 'Coffee with Rosa', personas: ['Rosa'] });
    montar();
    expect(await linea('Rosa')).toBe('Tomorrow, coffee at 17:00');
    await pulsar('Rosa');
    await verParte('About Rosa');
    expect(await screen.findByText('Birthday on January 14')).toBeTruthy();
    expect(screen.queryByText(/personas\.|\{\{/)).toBeNull();
  } finally {
    montada.unmount();
    await usarIdioma('es');
  }
});
