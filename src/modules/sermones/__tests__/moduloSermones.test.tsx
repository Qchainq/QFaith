// Recorrido del módulo de Sermones con el almacén, el motor y el cifrado
// reales, y un repositorio de Iglesia inyectado para los sermones publicados.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import type {
  FilaMembresia,
  FilaSermon,
  RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import es from '@shared/i18n/locales/es.json';
import { diaElegido, elegirDia } from '@shared/testing/calendario';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import type { PorSeguir } from '@shared/navigation/tipos';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { claveDeAccion } from '../models/sermon';
import { SermonesContenedor } from '../screens/SermonesContenedor';

/** El interruptor de avisos del Perfil, y su silencio. */
const mockPerfil = { ajustes: {} as object };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));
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

const { sermones, recordatorio } = es;
const USUARIO = 'usuario-1';
const SERMON: FilaSermon = {
  id: 'sermon-1',
  church_id: 'iglesia-1',
  title: 'Sobre el perdón',
  speaker_name: 'Pablo',
  sermon_date: '2026-08-30',
  public_summary: 'Un recorrido por Mateo 18.',
  bible_references: ['Mateo 18:21-35'],
  audio_path: null,
  video_url: null,
  publication_status: 'published',
};

const MEMBRESIA: FilaMembresia = {
  id: 'membresia-1',
  church_id: 'iglesia-1',
  user_id: USUARIO,
  role: 'member',
  membership_status: 'active',
  joined_at: '2026-01-01T00:00:00.000Z',
  display_name: 'Marta',
};

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;

const repositorioIglesia = (): RepositorioIglesia => {
  const iglesia = crearIglesiaEnMemoria();
  iglesia.datos.membresias.push(MEMBRESIA);
  iglesia.datos.sermones.push(SERMON);
  return iglesia.para(USUARIO).iglesia;
};

beforeEach(async () => {
  // Lunes, por la mañana en Bogotá.
  fingirHoy('2026-08-31T14:00:00.000Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  mockPerfil.ajustes = AJUSTES;
  telefono = puertoDePrueba('sinDecidir');
  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });

  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
});

afterEach(() => jest.useRealTimers());
afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;

const alLeer = jest.fn();
const alBuscar = jest.fn();
const modulo = (cambios: Partial<RepositorioIglesia> = {}, porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      <SermonesContenedor
        repositorioIglesia={{ ...repositorioIglesia(), ...cambios }}
        porSeguir={porSeguir}
        alLeer={alLeer}
        alBuscar={alBuscar}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
let montada: ReturnType<typeof renderizar>;
const montar = (cambios: Partial<RepositorioIglesia> = {}) =>
  (montada = renderizar(modulo(cambios)));

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const guardar = (): Promise<void> => pulsar('Guardar');
const poner = async (etiqueta: string, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const enLaLista = () => screen.findByRole('header', { name: sermones.titulo });

/** La suelta, sin ningún sermón detrás. */
const anotar = async (texto: string, tema = ''): Promise<void> => {
  await pulsar(sermones.nuevaNota);
  await poner(sermones.campoTexto, texto);
  if (tema !== '') await poner(sermones.campoTema, tema);
  await guardar();
  await enLaLista();
};

/** Las partes de la lista, en el orden en que se ven. */
const titulos = (): readonly string[] => {
  const partes: readonly string[] = [
    sermones.notasPropias,
    sermones.acciones.titulo,
    sermones.deTuIglesia,
  ];
  return screen
    .getAllByRole('header')
    .map(({ props }) => props.children as string)
    .filter((titulo) => partes.includes(titulo));
};

describe('la promesa del módulo', () => {
  it('dice que la nota es privada antes de que nadie escriba, y al escribirla', async () => {
    montar();
    // Es lo que permite tomar notas con libertad durante una predicación.
    expect(await screen.findByText(sermones.descripcion)).toBeTruthy();
    await pulsar(sermones.nuevaNota);
    expect(await screen.findByText(sermones.soloTu)).toBeTruthy();
  });

  it('lo primero es lo propio, y sin nada escrito se dice para qué es', async () => {
    montar({ sermones: async () => [] });
    expect(await screen.findByText(sermones.sinSermones)).toBeTruthy();
    expect(screen.getByText(sermones.sinNotas)).toBeTruthy();
    // Una sola cosa principal, y para qué es: lo demás, sin nada, no se lleva ni un título.
    expect(boton(sermones.nuevaNota)?.props.accessibilityHint).toBe(es.explorar.paraQue.sermones);
    expect(boton(sermones.acciones.nueva)?.props.accessibilityHint).toBe(
      sermones.acciones.sinAcciones,
    );
    expect(titulos()).toEqual([sermones.notasPropias]);
    await pulsar(sermones.buscar);
    expect(alBuscar).toHaveBeenCalled();
  });

  it('y con algo de cada cosa, las notas van antes que lo propuesto y que lo de la iglesia', async () => {
    montar();
    await pulsar(sermones.acciones.nueva);
    await poner(sermones.acciones.campoTexto, 'Llamar a mi hermana');
    await guardar();
    await screen.findByText('Llamar a mi hermana');
    expect(titulos()).toEqual([
      sermones.notasPropias,
      sermones.acciones.titulo,
      sermones.deTuIglesia,
    ]);
  });
});

describe('sermones publicados', () => {
  it('muestra el que publicó la iglesia, con quién y cuándo', async () => {
    montar();
    expect(await screen.findByText('Sobre el perdón')).toBeTruthy();
    expect(screen.getByText('Pablo · Domingo, 30 de agosto')).toBeTruthy();
    expect(screen.getByText('Un recorrido por Mateo 18.')).toBeTruthy();
  });

  it('la nota que se toma de él queda atada, y desde él se vuelve a ella', async () => {
    montar();
    await pulsar(sermones.tomarNota);
    // Ya se sabe de qué va.
    expect((await screen.findByLabelText(sermones.campoTema)).props.value).toBe('Sobre el perdón');
    await poner(sermones.campoTexto, 'Tengo que hablar con mi hermano.');
    await guardar();

    await pulsar(sermones.abrirNota);
    expect((await screen.findByLabelText(sermones.campoTexto)).props.value).toBe(
      'Tengo que hablar con mi hermano.',
    );
    const [nota] = await sincronizacion.almacen.listar('sermon_notes');
    expect(nota?.metadatos.sermon_id).toBe('sermon-1');
  });

  it('con otro tema, en la lista se dice también de qué sermón es', async () => {
    montar();
    await pulsar(sermones.tomarNota);
    await poner(sermones.campoTema, 'Setenta veces');
    await poner(sermones.campoTexto, 'Tengo que hablar con mi hermano.');
    await guardar();
    const suya = await screen.findByRole('button', { name: 'Setenta veces' });
    expect(suya.props.accessibilityHint).toBe('Sobre el perdón · Lunes, 31 de agosto');
  });
});

describe('con más de una iglesia', () => {
  const conDos = (): RepositorioIglesia => {
    const iglesia = crearIglesiaEnMemoria();
    iglesia.datos.iglesias.push({
      ...iglesia.datos.iglesias[0]!,
      id: 'iglesia-2',
      name: 'La del barrio',
    });
    iglesia.datos.membresias.push(MEMBRESIA, {
      ...MEMBRESIA,
      id: 'membresia-2',
      church_id: 'iglesia-2',
    });
    iglesia.datos.sermones.push(SERMON, {
      ...SERMON,
      id: 'sermon-2',
      church_id: 'iglesia-2',
      title: 'Sobre la espera',
      sermon_date: '2026-08-31',
    });
    return iglesia.para(USUARIO).iglesia;
  };

  it('están los de todas, y cada uno dice de cuál es', async () => {
    montar(conDos());
    // El último, a la vista; los de antes, si se piden.
    await screen.findByText('Sobre la espera');
    expect(screen.queryByText('Sobre el perdón')).toBeNull();
    await pulsar(sermones.verLosDemas_one);
    expect(screen.getByText('Sobre el perdón')).toBeTruthy();
    expect(boton(sermones.verLosDemas_one)).toBeNull();
    expect(screen.getByText(/^Pablo · .* · La del barrio$/)).toBeTruthy();
    expect(screen.getByText(/^Pablo · .* · Iglesia de prueba$/)).toBeTruthy();
  });

  it('si no llegan los de una, se ven los de la otra y se puede reintentar', async () => {
    const repositorio = conDos();
    let sinRed = true;
    montar({
      ...repositorio,
      sermones: async (id) => {
        if (sinRed && id === 'iglesia-1') throw new Error('sin red');
        return repositorio.sermones(id);
      },
    });
    await screen.findByText(/^No pudimos abrir esta parte/);
    sinRed = false;
    await pulsar(es.comun.reintentar);
    expect(await screen.findByText('Sobre la espera')).toBeTruthy();
    await pulsar(sermones.verLosDemas_one);
    expect(screen.getByText('Sobre el perdón')).toBeTruthy();
  });
});

describe('lo que trae un sermón', () => {
  it('un resumen largo se puede leer entero, y uno corto no se corta', async () => {
    const largo = 'Perdonar no es olvidar. '.repeat(20).trim();
    montar({ sermones: async () => [{ ...SERMON, public_summary: largo }] });
    expect((await screen.findByText(largo)).props.numberOfLines).toBe(4);
    await pulsar(sermones.leerTodo);
    expect(screen.getByText(largo).props.numberOfLines).toBeUndefined();
    await pulsar(sermones.leerMenos);
    expect(screen.getByText(largo).props.numberOfLines).toBe(4);
  });

  it('el vídeo y el audio se abren fuera, y si no se puede se dice', async () => {
    const video = 'https://ejemplo.invalid/perdon';
    const abrir = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no hay'));
    // Lo que no es una dirección web no se puede abrir: no se ofrece.
    montar({
      sermones: async () => [{ ...SERMON, video_url: video, audio_path: 'iglesia-1/perdon.mp3' }],
    });
    await pulsar(sermones.verVideo);
    expect(abrir).toHaveBeenCalledWith(video);
    expect(await screen.findByText(sermones.errores.sinAbrir)).toBeTruthy();
    expect(boton(sermones.escucharAudio)).toBeNull();
  });
});

describe('los pasajes de un sermón', () => {
  it('el que se entiende se puede leer, y el que no se enseña como lo escribieron', async () => {
    const sermon = { ...SERMON, bible_references: ['Mateo 18:21-35', 'Todo el libro de Rut'] };
    montar({ sermones: async () => [sermon] });

    await pulsar('Mateo 18:21-35');
    expect(alLeer).toHaveBeenCalledWith({
      libro: 'MAT',
      capitulo: 18,
      versiculoInicio: 21,
      versiculoFin: 35,
    });
    expect(screen.getByText('Todo el libro de Rut')).toBeTruthy();
    expect(boton('Todo el libro de Rut')).toBeNull();
  });
});

describe('notas sueltas', () => {
  it('se puede escribir sin que haya ningún sermón detrás', async () => {
    montar();
    await anotar('Un apunte');
    // Sin tema, se llama por lo que dice.
    expect(await screen.findByRole('button', { name: 'Un apunte' })).toBeTruthy();
    await anotar('Otro apunte', 'La espera');
    expect(await screen.findByRole('button', { name: 'La espera' })).toBeTruthy();
  });

  it('una nota vacía no guarda nada y lo dice sin reprochar', async () => {
    montar();
    await pulsar(sermones.nuevaNota);
    await poner(sermones.campoTexto, '   ');
    await guardar();
    expect(await screen.findByText(sermones.errores.notaVacia)).toBeTruthy();
  });

  it('se le ponen varias frases y un pasaje, y al abrirla están', async () => {
    montar();
    await pulsar(sermones.nuevaNota);
    await poner(sermones.campoTexto, 'Lo de esperar');
    // Vacía la que hay, no se ofrece otra.
    expect(boton(sermones.otraFrase)).toBeNull();
    await poner(sermones.campoDestacado, 'Esperar también es camino');
    await pulsar(sermones.otraFrase);
    const frases = () => screen.getAllByLabelText(sermones.campoDestacado);
    fireEvent.changeText(frases()[1]!, 'No esperas a solas');
    await pulsar(sermones.anadirPasaje);
    await poner(es.biblia.enlazar.campo, 'Salmos 27:14');
    await guardar();

    await pulsar('Lo de esperar');
    await screen.findByLabelText(sermones.campoTexto);
    expect(frases().map(({ props }) => props.value)).toEqual([
      'Esperar también es camino',
      'No esperas a solas',
    ]);
    alLeer.mockClear();
    await pulsar('Salmo 27:14');
    expect(alLeer).toHaveBeenCalledWith(expect.objectContaining({ libro: 'PSA', capitulo: 27 }));
  });

  it('las más recientes, y las demás si se piden', async () => {
    montar();
    for (let i = 1; i <= 6; i += 1) {
      fingirHoy(`2026-08-31T14:0${i}:00.000Z`);
      await anotar(`Apunte ${i}`);
    }
    await screen.findByRole('button', { name: 'Apunte 6' });
    expect(screen.getAllByRole('button', { name: /^Apunte/ })).toHaveLength(5);
    await pulsar(sermones.verTodas.replace('{{count}}', '6'));
    expect(screen.getAllByRole('button', { name: /^Apunte/ })).toHaveLength(6);
  });
});

describe('lo que te propusiste', () => {
  const { acciones } = sermones;
  const LLAMAR = 'Llamar a mi hermano';
  const casilla = (checked: boolean) => screen.findByRole('checkbox', { name: LLAMAR, checked });
  /** Se propone algo y lo deja sin guardar. */
  const proponerse = async (para = ''): Promise<void> => {
    await pulsar(acciones.nueva);
    await poner(acciones.campoTexto, LLAMAR);
    if (para !== '') await pulsar(`${acciones.campoFecha} ${para}`);
  };

  it('se marca, y lo de hoy se queda a la vista por si fue sin querer', async () => {
    montar();
    await proponerse();
    await guardar();

    fireEvent.press(await casilla(false));
    await casilla(true);
    expect(await screen.findByText(acciones.hecho.hoy)).toBeTruthy();
    fireEvent.press(await casilla(true));
    await casilla(false);
    await esperarQueSeVaya(() => screen.queryByText(acciones.hecho.hoy));
  });

  it('lo que se hizo hace días se recoge: la lista no acumula', async () => {
    const primera = montar();
    await proponerse();
    await guardar();
    fireEvent.press(await casilla(false));
    await casilla(true);
    primera.unmount();

    fingirHoy('2026-09-10T14:00:00.000Z');
    montar();
    const verlas = acciones.verHechas_one.replace('{{count}}', '1');
    await screen.findByRole('button', { name: verlas });
    expect(screen.queryByRole('checkbox', { name: LLAMAR })).toBeNull();
    await pulsar(verlas);
    expect(await casilla(true)).toBeTruthy();
    await pulsar(acciones.ocultarHechas);
    expect(screen.queryByRole('checkbox', { name: LLAMAR })).toBeNull();
  });

  it('se recuerda ese mismo día, y si se cambia el día cambia el aviso', async () => {
    montar();
    await proponerse('Mañana');
    fireEvent(screen.getByLabelText(recordatorio.titulo), 'valueChange', true);
    expect(await screen.findByText('Mañana, 08:00')).toBeTruthy();
    elegirDia(acciones.campoFecha, '2026-09-02');
    expect(await screen.findByText('El miércoles, 08:00')).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    await guardar();

    await pulsar(LLAMAR);
    expect(telefono.telefono.preguntas).toBe(1);
    expect((await screen.findByLabelText(recordatorio.titulo)).props.value).toBe(true);
    expect(diaElegido(acciones.campoFecha)).toBe('2026-09-02');
  });

  it('se dice para cuándo es, y tocar el día puesto lo quita', async () => {
    montar();
    await proponerse('Mañana');
    await guardar();
    expect(await screen.findByText(acciones.para.manana)).toBeTruthy();

    await pulsar(LLAMAR);
    await pulsar(`${acciones.campoFecha} Mañana`);
    await guardar();
    await enLaLista();
    await esperarQueSeVaya(() => screen.queryByText(acciones.para.manana));
  });

  it('se puede corregir y eliminar', async () => {
    montar();
    await proponerse();
    await guardar();
    await pulsar(LLAMAR);
    await poner(acciones.campoTexto, 'Visitarle');
    await guardar();

    // La misma, y no otra al lado.
    await pulsar('Visitarle');
    expect(screen.queryByText(LLAMAR)).toBeNull();
    // Nadie más lo ha tocado: no hay nada que decidir.
    expect(await sincronizacion.motor.conflictosPendientes()).toEqual([]);
    await pulsar(sermones.eliminar);
    expect(await screen.findByText(acciones.sinAcciones)).toBeTruthy();
    // Va a la papelera: no se borra.
    await expect(sincronizacion.almacen.listarEliminados()).resolves.toMatchObject([
      { tipoEntidad: 'sermon_actions' },
    ]);
  });

  it('de lo ya hecho no se ofrece recordar nada', async () => {
    montar();
    await proponerse();
    await guardar();
    fireEvent.press(await casilla(false));
    await casilla(true);
    await pulsar(LLAMAR);
    expect(await screen.findByDisplayValue(LLAMAR)).toBeTruthy();
    expect(screen.queryByLabelText(recordatorio.titulo)).toBeNull();
  });

  it('tocar el aviso la abre; si ya no existe, lo dice', async () => {
    montar();
    await proponerse();
    await guardar();
    await screen.findByRole('button', { name: LLAMAR });
    const [guardada] = await sincronizacion.almacen.listar('sermon_actions');

    await act(async () => montada.rerender(modulo({}, { clave: claveDeAccion(guardada!.id) })));
    expect(await screen.findByDisplayValue(LLAMAR)).toBeTruthy();
    await pulsar(es.comun.cerrar);

    await act(async () => montada.rerender(modulo({}, { clave: claveDeAccion('borrada') })));
    expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
    expect(screen.queryByLabelText(acciones.campoTexto)).toBeNull();
  });

  it('con una nota a medio escribir, lo del aviso espera a que se cierre', async () => {
    montar();
    await proponerse();
    await guardar();
    await screen.findByRole('button', { name: LLAMAR });
    const [guardada] = await sincronizacion.almacen.listar('sermon_actions');
    await pulsar(sermones.tomarNota);
    await poner(sermones.campoTexto, 'Escuchar antes de hablar.');

    await act(async () => montada.rerender(modulo({}, { clave: claveDeAccion(guardada!.id) })));
    expect(screen.getByDisplayValue('Escuchar antes de hablar.')).toBeTruthy();
    await guardar();
    expect(await screen.findByDisplayValue(LLAMAR)).toBeTruthy();
  });

  it('desde una nota se guarda la nota, y el propósito dice de cuál viene', async () => {
    montar();
    await pulsar(sermones.tomarNota);
    await poner(sermones.campoTexto, 'Tengo que hablar con él.');
    await pulsar(sermones.anadirProposito);
    expect(await screen.findByText(acciones.deTuNota)).toBeTruthy();
    expect(screen.getByText(/^Sobre el perdón, /)).toBeTruthy();
    await poner(acciones.campoTexto, LLAMAR);
    await guardar();

    // Se vuelve a la nota, que ya lo enseña.
    await screen.findByRole('header', { name: sermones.nota });
    expect(await screen.findByRole('button', { name: LLAMAR })).toBeTruthy();
    const [nota] = await sincronizacion.almacen.listar('sermon_notes');
    const [accion] = await sincronizacion.almacen.listar('sermon_actions');
    expect(accion?.metadatos.sermon_note_id).toBe(nota?.id);

    // Y desde ella se abre, y se vuelve a ella.
    await pulsar(LLAMAR);
    await screen.findByLabelText(acciones.campoTexto);
    await pulsar(es.comun.cerrar);
    await screen.findByLabelText(sermones.campoTexto);
    await pulsar(es.comun.cerrar);
    await enLaLista();
  });

  it('dos toques seguidos no guardan dos veces la nota de la que sale', async () => {
    montar();
    await pulsar(sermones.nuevaNota);
    await poner(sermones.campoTexto, 'Tengo que hablar con él.');
    const proponer = await screen.findByRole('button', { name: sermones.anadirProposito });
    fireEvent.press(proponer);
    fireEvent.press(proponer);

    expect(await screen.findByText(acciones.deTuNota)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('sermon_notes')).toHaveLength(1);
  });

  it('mientras se contesta al permiso de avisos no se puede guardar otra vez', async () => {
    let contestar = (): void => undefined;
    telefono.telefono.pensando = new Promise((resolver) => (contestar = resolver));
    montar();
    await proponerse('Mañana');
    fireEvent(screen.getByLabelText(recordatorio.titulo), 'valueChange', true);
    await guardar();
    await waitFor(() => expect(telefono.telefono.preguntas).toBe(1));
    expect(boton('Guardar')?.props.accessibilityState.disabled).toBe(true);
    await guardar();

    await act(async () => contestar());
    expect(await casilla(false)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('sermon_actions')).toHaveLength(1);
  });

  it('una nota sin nada escrito no deja proponerse nada desde ella', async () => {
    montar();
    await pulsar(sermones.nuevaNota);
    await pulsar(sermones.anadirProposito);
    expect(await screen.findByText(sermones.errores.notaVacia)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('sermon_notes')).toEqual([]);
  });
});

describe('lo que ve el servidor', () => {
  it('nada de la nota viaja legible', async () => {
    montar();
    await anotar('Me sentí señalado y creo que con razón.', 'Lo que me cuesta');
    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('señalado');
    expect(crudo).not.toContain('cuesta');
    expect(crudo).toContain('sermon_notes');
  });
});

describe('sin conexión', () => {
  const sinRed = async (): Promise<never> => Promise.reject(new Error('sin red'));

  it.each([{ misMembresias: sinRed }, { sermones: sinRed }])(
    'no se dice que la iglesia no haya publicado nada (%#)',
    async (cambios) => {
      montar(cambios);

      expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();
      expect(screen.queryByText(sermones.sinSermones)).toBeNull();
    },
  );

  it('la nota de un sermón que no se ha podido traer sigue a la vista', async () => {
    const { unmount } = montar();
    await pulsar(sermones.tomarNota);
    await poner(sermones.campoTexto, 'Setenta veces');
    await guardar();
    await screen.findByRole('button', { name: 'Sobre el perdón' });
    unmount();

    montar({ sermones: sinRed });

    // Su tema se guardó con ella: no depende de la red.
    expect(await screen.findByRole('button', { name: 'Sobre el perdón' })).toBeTruthy();
  });
});
