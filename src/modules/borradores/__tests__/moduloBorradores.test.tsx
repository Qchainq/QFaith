// Lo que se estaba escribiendo sigue ahí al volver, en los formularios donde se
// escribe largo.
//
// «Cerrar la aplicación» es aquí lo que hace el sistema: primero deja de estar
// delante y luego desaparece. Lo que quede guardado, quedó en ese primer paso.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { AgendaContenedor } from '@modules/agenda/screens/AgendaContenedor';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { llaveDePrueba } from '@shared/testing/llave';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { diaElegido, elegirDia } from '@shared/testing/calendario';
import {
  etiquetasPuestas,
  personasPuestas,
  ponerEtiquetas,
  ponerPersonas,
} from '@shared/testing/fichas';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import type { PorSeguir } from '@shared/navigation/tipos';
import type { TipoConBorrador } from '../models/borrador';

const USUARIO = 'usuario-1';
const { diario, oracion, memorial, sermones, habitos, borradores, salida } = es;
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);

const iglesia = {
  misMembresias: async () => [
    {
      id: 'membresia-1',
      church_id: 'iglesia-1',
      user_id: USUARIO,
      role: 'member',
      membership_status: 'active',
      joined_at: '2026-01-01T00:00:00.000Z',
    },
  ],
  iglesiasPorId: async () => [
    {
      id: 'iglesia-1',
      name: 'Iglesia de prueba',
      slug: 'iglesia-de-prueba',
      description: null,
      city: null,
      country_code: null,
    },
  ],
  sermones: async () =>
    ['Sobre la espera', 'Sobre el pan'].map((title, indice) => ({
      id: `sermon-${indice + 1}`,
      church_id: 'iglesia-1',
      title,
      speaker_name: null,
      sermon_date: `2026-08-0${9 - indice}`,
      public_summary: null,
      bible_references: [],
      audio_path: null,
      video_url: null,
      publication_status: 'published',
    })),
} as unknown as RepositorioIglesia;

interface Modulo {
  readonly nombre: string;
  readonly tipo: TipoConBorrador;
  readonly pantalla: (porSeguir?: PorSeguir) => ReactElement;
  /** El título de la lista: por él se sabe que se ha vuelto a ella. */
  readonly lista: string;
  /** El botón de cambiarlo, si al abrirlo se ve antes de poder escribir en él. */
  readonly editar?: string;
  /** Cómo se borra: en el formulario, o desde el menú de cuando se mira. */
  readonly borrar: { readonly boton: string; readonly alMirarlo?: boolean };
  /** Todos los campos, y con qué rellenarlos. El primero es el que se lee en la lista. */
  readonly campos: readonly (readonly [etiqueta: string, texto: string])[];
}

const MODULOS: readonly Modulo[] = [
  {
    nombre: 'el diario',
    tipo: 'journal_entries',
    pantalla: (porSeguir) => <DiarioContenedor porSeguir={porSeguir} />,
    lista: diario.titulo,
    borrar: { boton: diario.eliminar },
    campos: [
      [diario.campoTitulo, 'Un día largo'],
      [diario.campoCuerpo, 'Hemos andado hasta el río.'],
      [diario.etiquetas.titulo, 'campo, familia'],
    ],
  },
  {
    nombre: 'una oración',
    tipo: 'prayers',
    pantalla: (porSeguir) => <OracionContenedor porSeguir={porSeguir} />,
    lista: oracion.titulo,
    editar: oracion.editar,
    borrar: { boton: oracion.eliminar, alMirarlo: true },
    campos: [
      [oracion.campoTitulo, 'Por el viaje'],
      [oracion.campoDetalle, 'Salen el martes.'],
      [oracion.campoPersonas, 'Ana, Luis'],
    ],
  },
  {
    nombre: 'un memorial',
    tipo: 'memorials',
    pantalla: (porSeguir) => <MemorialContenedor porSeguir={porSeguir} />,
    lista: memorial.titulo,
    borrar: { boton: memorial.eliminar },
    campos: [
      [memorial.campoTitulo, 'Llegaron bien'],
      [memorial.campoRelato, 'Llamaron desde la estación.'],
      [memorial.campoPersonas, 'Ana, Luis'],
      [memorial.campoFecha, '2026-08-04'],
    ],
  },
  {
    nombre: 'una nota de sermón',
    tipo: 'sermon_notes',
    pantalla: (porSeguir) => (
      <SermonesContenedor repositorioIglesia={iglesia} porSeguir={porSeguir} />
    ),
    lista: sermones.titulo,
    borrar: { boton: sermones.eliminar },
    campos: [
      [sermones.campoTema, 'Lo que aprendí'],
      [sermones.campoTexto, 'La espera también es camino.'],
      [sermones.campoDestacado, 'Despacio'],
    ],
  },
  {
    nombre: 'un hábito',
    tipo: 'habits',
    pantalla: (porSeguir) => <HabitosContenedor porSeguir={porSeguir} />,
    lista: habitos.titulo,
    editar: habitos.editar,
    borrar: { boton: habitos.eliminar },
    campos: [
      [habitos.campoTitulo, 'Caminar al atardecer'],
      [habitos.campoDescripcion, 'Sin prisa y sin teléfono.'],
    ],
  },
];

it('borrar una cita desde su ficha se lleva también lo que se estaba cambiando', async () => {
  const { agenda } = es;
  const pantalla = <AgendaContenedor repositorioIglesia={iglesia} alAbrirFuera={() => undefined} />;
  const montada = montar(pantalla);
  await pulsar(/^Apuntar algo/);
  await escribir(agenda.escribir.frase, 'Café con Marta hoy a las 23:50');
  await pulsar('Guardar');
  await pulsar(/^Café con Marta/);
  await pulsar(agenda.detalle.editar);
  await escribir(agenda.escribir.titulo, 'Merienda con Marta');
  await matar(montada);

  montar(pantalla);
  await pulsar(/^Café con Marta/);
  await pulsar(es.comun.masOpciones);
  await pulsar(agenda.detalle.borrar);
  await waitFor(async () =>
    expect(await sincronizacion.almacen.listar('agenda_items')).toEqual([]),
  );
  await waitFor(async () => expect(await aMedias()).toEqual([]));
});

it('la frase de la agenda vuelve con lo que se había cambiado a mano, y se guarda entera', async () => {
  const { agenda } = es;
  const pantalla = <AgendaContenedor repositorioIglesia={iglesia} alAbrirFuera={() => undefined} />;
  const montada = montar(pantalla);
  await pulsar(/^Apuntar algo/);
  await escribir(agenda.escribir.frase, 'Café con Marta mañana a las 5');
  fireEvent.press(await screen.findByRole('button', { name: /^Lugar/ }));
  await escribir(agenda.escribir.lugar, 'La plaza');
  await matar(montada);
  const guardado = await sincronizacion.almacen.obtenerBorrador('agenda_items', 'nuevo');
  expect(JSON.stringify(guardado)).not.toMatch(/Marta|plaza/);

  montar(pantalla);
  await pulsar(/^Apuntar algo/);
  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(valorDe(agenda.escribir.frase)).toBe('Café con Marta mañana a las 5');
  expect(screen.getByRole('button', { name: /^Lugar: La plaza/ })).toBeTruthy();
  await pulsar('Guardar');
  await waitFor(async () => expect(await aMedias()).toEqual([]));
  expect(await sincronizacion.almacen.listar('agenda_items')).toHaveLength(1);
});

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
const oyentes = new Set<(estado: AppStateStatus) => void>();

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const envuelta = (pantalla: ReactElement) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={avisos}>{pantalla}</ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
const construir = async (): Promise<Sincronizacion> => sincronizacion;
const montar = (pantalla: ReactElement) => renderizar(envuelta(pantalla));
/** Lo que hace el «+» de la barra con esta pantalla delante. */
const crear = async (
  { rerender }: ReturnType<typeof montar>,
  pantalla: Modulo['pantalla'],
  lista: string,
): Promise<void> => {
  await enLaLista(lista);
  await act(async () => rerender(envuelta(pantalla({ clave: 'nuevo' }))));
  await screen.findByRole('button', { name: 'Guardar' });
};
const enLaLista = async (lista: string): Promise<void> => {
  await screen.findByRole('header', { name: lista });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull());
};

const aMedias = () => sincronizacion.almacen.listarBorradores();
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
/** Desde la lista, hasta poder cambiarlo. */
const abrir = async (texto: string, editar?: string): Promise<void> => {
  fireEvent.press(await screen.findByText(texto));
  if (editar !== undefined) await pulsar(editar);
};
/** Al cerrar lo que se estaba cambiando. */
const irALaLista = async (editar?: string): Promise<void> => {
  if (editar === undefined) return;
  await screen.findByRole('button', { name: editar });
  await pulsar('Volver');
};
const escribir = async (etiqueta: string, texto: string): Promise<void> => {
  if (etiqueta === memorial.campoFecha) elegirDia(etiqueta, texto);
  else if (DE_PERSONAS.includes(etiqueta)) ponerPersonas(texto);
  else if (etiqueta === diario.etiquetas.titulo) ponerEtiquetas(texto);
  else fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
};
const DE_PERSONAS: readonly string[] = [oracion.campoPersonas, memorial.campoPersonas];
const valorDe = (etiqueta: string): string =>
  etiqueta === memorial.campoFecha
    ? diaElegido(etiqueta)
    : DE_PERSONAS.includes(etiqueta)
      ? personasPuestas(etiqueta)
      : etiqueta === diario.etiquetas.titulo
        ? etiquetasPuestas()
        : screen.getByLabelText(etiqueta).props.value;

/** El sistema la cierra. Al dejar de estar delante ya tiene que haber quedado. */
async function matar(montada: { unmount: () => void }): Promise<void> {
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  await waitFor(async () => expect((await aMedias()).length).toBeGreaterThan(0));
  montada.unmount();
}

describe.each(MODULOS)('$nombre', ({ tipo, pantalla, lista, editar, borrar, campos }) => {
  const [[principal, leido] = ['', '']] = campos;
  const rellenar = async (): Promise<void> => {
    for (const [etiqueta, texto] of campos) await escribir(etiqueta, texto);
  };
  async function dejarNuevoAMedias(): Promise<void> {
    const montada = montar(pantalla());
    await crear(montada, pantalla, lista);
    await rellenar();
    await matar(montada);
  }
  async function guardarUno(): Promise<string> {
    const montada = montar(pantalla());
    await crear(montada, pantalla, lista);
    await rellenar();
    await pulsar('Guardar');
    await screen.findByText(leido);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    montada.unmount();
    const [registro] = await sincronizacion.almacen.listar(tipo);
    return registro!.id;
  }

  it('lo que se escribía sigue ahí, entero, y se dice que falta guardarlo', async () => {
    await dejarNuevoAMedias();

    await crear(montar(pantalla()), pantalla, lista);

    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(campos.map(([etiqueta]) => [etiqueta, valorDe(etiqueta)])).toEqual(campos);
  });

  it('en el teléfono está cifrado, y no va a ningún otro sitio', async () => {
    await dejarNuevoAMedias();

    const guardado = await sincronizacion.almacen.obtenerBorrador(tipo, 'nuevo');
    expect(guardado).not.toBeNull();
    for (const [, texto] of campos) expect(JSON.stringify(guardado)).not.toContain(texto);
    // Al volver a abrirla, con la base que quedó.
    const { almacen } = sincronizacion;
    const { motor } = crearSincronizacionDePrueba({
      usuarioId: USUARIO,
      remoto: servidor,
      almacen,
    });
    await motor.sincronizar();
    expect(servidor.filas()).toEqual([]);
    expect(await sincronizacion.almacen.listar(tipo)).toEqual([]);
  });

  it('al guardar deja de estar a medias, y lo siguiente empieza en blanco', async () => {
    await dejarNuevoAMedias();
    const montada = montar(pantalla());
    await crear(montada, pantalla, lista);
    await screen.findByText(borradores.recuperado);

    await pulsar('Guardar');

    expect(await screen.findByText(leido)).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    await crear(montada, pantalla, lista);
    expect((await screen.findByLabelText(principal)).props.value).toBe('');
    expect(screen.queryByText(borradores.recuperado)).toBeNull();
  });

  it('quien sale sin guardar no se lo vuelve a encontrar', async () => {
    await dejarNuevoAMedias();
    const montada = montar(pantalla());
    await crear(montada, pantalla, lista);
    await screen.findByText(borradores.recuperado);

    await pulsar('Cerrar');
    await pulsar(salida.salir);

    await waitFor(async () => expect(await aMedias()).toEqual([]));
    await crear(montada, pantalla, lista);
    expect((await screen.findByLabelText(principal)).props.value).toBe('');
  });

  it('quien duda y sigue editando no pierde la copia', async () => {
    await dejarNuevoAMedias();
    await crear(montar(pantalla()), pantalla, lista);
    await screen.findByText(borradores.recuperado);

    await pulsar('Cerrar');
    await pulsar(salida.seguir);

    expect(valorDe(principal)).toBe(leido);
    expect(await aMedias()).toHaveLength(1);
  });

  it('lo que se cambiaba en algo guardado vuelve a eso, y no a lo nuevo', async () => {
    const id = await guardarUno();
    const montada = montar(pantalla());
    await abrir(leido, editar);
    await escribir(principal, 'Corregido a medias');
    await matar(montada);
    expect(await aMedias()).toEqual([expect.objectContaining({ tipo, clave: id })]);

    await crear(montar(pantalla()), pantalla, lista);
    expect((await screen.findByLabelText(principal)).props.value).toBe('');
    await pulsar('Cerrar');
    await abrir(leido, editar);

    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(valorDe(principal)).toBe('Corregido a medias');
    await pulsar('Guardar');
    expect(await screen.findByText('Corregido a medias')).toBeTruthy();
    // Se ha corregido el que había: no ha aparecido otro.
    expect(await sincronizacion.almacen.listar(tipo)).toHaveLength(1);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('eliminarlo se lleva también lo que se estaba cambiando', async () => {
    await guardarUno();
    const montada = montar(pantalla());
    await abrir(leido, editar);
    await escribir(principal, 'Corregido a medias');
    await matar(montada);

    montar(pantalla());
    if (borrar.alMirarlo === true) {
      await abrir(leido);
      await pulsar(es.comun.masOpciones);
    } else {
      await abrir(leido, editar);
      await screen.findByText(borradores.recuperado);
    }
    await pulsar(borrar.boton);

    await esperarQueSeVaya(() => screen.queryByText(leido));
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('se puede ir derecho a terminarlo, sea nuevo o ya guardado', async () => {
    const id = await guardarUno();
    const editando = montar(pantalla());
    await abrir(leido, editar);
    await escribir(principal, 'Corregido a medias');
    await matar(editando);
    await dejarNuevoAMedias();

    const primera = montar(pantalla({ clave: 'nuevo' }));
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(valorDe(principal)).toBe(leido);
    expect(screen.queryByRole('button', { name: borrar.boton })).toBeNull();
    primera.unmount();

    // Es lo que se toca en Inicio para seguir: se abre para escribir, no para mirarlo.
    montar(pantalla({ clave: id, escribir: true }));
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(valorDe(principal)).toBe('Corregido a medias');
    expect(screen.queryByRole('button', { name: borrar.boton }) === null).toBe(
      borrar.alMirarlo === true,
    );
    await pulsar('Guardar');
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
    expect(await sincronizacion.almacen.listar(tipo)).toHaveLength(1);
  });

  it('si lo que se editaba ya no está, lo escrito se guarda como nuevo', async () => {
    const id = await guardarUno();
    const montada = montar(pantalla());
    await abrir(leido, editar);
    await escribir(principal, 'Corregido a medias');
    await matar(montada);
    await sincronizacion.motor.registrarEliminacionLocal(tipo, id);

    // Es lo que se toca en Inicio para seguir: se abre para escribir, no para mirarlo.
    montar(pantalla({ clave: id, escribir: true }));
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    // Lo que no se había tocado también vuelve: ya no queda de dónde sacarlo.
    for (const [etiqueta, texto] of campos.slice(1)) expect(valorDe(etiqueta)).toBe(texto);
    await pulsar('Guardar');

    expect(await screen.findByText('Corregido a medias')).toBeTruthy();
    const [guardado, ...otros] = await sincronizacion.almacen.listar(tipo);
    expect(otros).toEqual([]);
    expect(guardado?.id).not.toBe(id);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('atendida la petición, cerrar el formulario no lo vuelve a abrir', async () => {
    await dejarNuevoAMedias();
    const peticion = { clave: 'nuevo' };
    const montada = montar(pantalla(peticion));
    await screen.findByText(borradores.recuperado);

    await pulsar('Cerrar');
    await pulsar(salida.salir);
    montada.rerender(envuelta(pantalla(peticion)));
    await enLaLista(lista);
    expect(screen.queryByLabelText(principal)).toBeNull();

    // Otra petición sí, aunque diga lo mismo.
    montada.rerender(envuelta(pantalla({ clave: 'nuevo' })));
    expect(await screen.findByLabelText(principal)).toBeTruthy();
  });

  it('con algo abierto, la petición no se lo lleva por delante', async () => {
    const montada = montar(pantalla());
    await crear(montada, pantalla, lista);
    await escribir(principal, 'En esto estoy');

    montada.rerender(envuelta(pantalla({ clave: 'otra-cosa' })));

    expect(valorDe(principal)).toBe('En esto estoy');
  });
});

describe.each(MODULOS.filter(({ tipo }) => tipo === 'journal_entries' || tipo === 'habits'))(
  'lo guardado de $nombre cambió mientras había algo a medias',
  ({ tipo, pantalla, lista, editar, campos }) => {
    const [titulo = '', cuerpo = ''] = campos.map(([etiqueta]) => etiqueta);

    /** Otro con lo mismo menos lo que se cambie, como si llegara de otro teléfono. */
    async function guardarYDejarAMedias(): Promise<string> {
      const primera = montar(pantalla());
      await crear(primera, pantalla, lista);
      await escribir(titulo, 'Un día largo');
      await escribir(cuerpo, 'Como estaba.');
      await pulsar('Guardar');
      await screen.findByText('Un día largo');
      await waitFor(async () => expect(await aMedias()).toEqual([]));
      primera.unmount();
      const [registro] = await sincronizacion.almacen.listar(tipo);
      return registro!.id;
    }
    async function cambiarPorOtroLado(etiqueta: string, texto: string): Promise<void> {
      // Con el borrador apartado, para poder editar la entrada sin él.
      const clave = (await aMedias())[0]!.clave;
      const borrador = (await sincronizacion.almacen.obtenerBorrador(tipo, clave))!;
      await sincronizacion.almacen.quitarBorrador(tipo, clave);
      const otra = montar(pantalla());
      await abrir('Un día largo', editar);
      await escribir(etiqueta, texto);
      await pulsar('Guardar');
      await irALaLista(editar);
      await enLaLista(lista);
      await waitFor(async () => expect(await aMedias()).toEqual([]));
      otra.unmount();
      await sincronizacion.almacen.guardarBorrador(borrador);
    }

    beforeEach(async () => {
      await guardarYDejarAMedias();
      const montada = montar(pantalla());
      await abrir('Un día largo', editar);
      await escribir(cuerpo, 'Lo de este teléfono.');
      await matar(montada);
    });

    it('en otra cosa: se quedan los dos cambios, sin molestar a nadie', async () => {
      await cambiarPorOtroLado(titulo, 'Un día muy largo');

      montar(pantalla());
      await abrir('Un día muy largo', editar);

      expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
      expect(valorDe(titulo)).toBe('Un día muy largo');
      expect(valorDe(cuerpo)).toBe('Lo de este teléfono.');
    });

    it('en lo mismo: se dice, y salir sin guardar deja lo otro', async () => {
      await cambiarPorOtroLado(cuerpo, 'Lo del otro teléfono.');

      montar(pantalla());
      await abrir('Un día largo', editar);

      expect(await screen.findByText(borradores.cambiado)).toBeTruthy();
      expect(valorDe(cuerpo)).toBe('Lo de este teléfono.');
      await pulsar('Cerrar');
      await pulsar(salida.salir);
      await irALaLista(editar);
      await abrir('Un día largo', editar);
      await screen.findByLabelText(cuerpo);
      expect(valorDe(cuerpo)).toBe('Lo del otro teléfono.');
    });
  },
);

describe('cada formulario guarda también lo que no es texto', () => {
  it('el tipo de una entrada y el día en que se empezó', async () => {
    fingirHoy('2026-08-10T23:50:00-05:00');
    const montada = montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    await escribir(diario.campoTitulo, 'Antes de dormir');
    await escribir(diario.campoCuerpo, 'Gracias.');
    await pulsar(`${diario.campoTipo}: ${diario.tipos.general}`);
    await pulsar(`${diario.campoTipo}: ${diario.tipos.gratitude}`);
    await matar(montada);

    jest.setSystemTime(new Date('2026-08-11T07:00:00-05:00'));
    montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    await screen.findByText(borradores.recuperado);
    await pulsar('Guardar');

    await screen.findByText('Antes de dormir');
    jest.useRealTimers();
    const [entrada] = await sincronizacion.almacen.listar('journal_entries');
    expect(entrada?.metadatos).toMatchObject({
      entry_date: '2026-08-10',
      entry_type: 'gratitude',
    });
  });

  it('la categoría de una petición, y el avance que no se llegó a anotar', async () => {
    const primera = montar(<OracionContenedor />);
    await pulsar(oracion.nueva);
    await escribir(oracion.campoTitulo, 'Por el viaje');
    await pulsar('Guardar');
    await abrir('Por el viaje', oracion.editar);
    await pulsar(`${oracion.campoCategoria}: ${oracion.categorias.familia}`);
    await matar(primera);

    // Son dos cosas distintas: cada una vuelve en su sitio.
    const segunda = montar(<OracionContenedor />);
    await abrir('Por el viaje', oracion.anotarAvance);
    expect(screen.queryByText(borradores.recuperado)).toBeNull();
    await escribir(oracion.campoAvance, 'Ya tienen los billetes.');
    await act(async () => oyentes.forEach((oyente) => oyente('background')));
    await waitFor(async () => expect(await aMedias()).toHaveLength(2));
    segunda.unmount();

    montar(<OracionContenedor />);
    await abrir('Por el viaje', oracion.anotarAvance);
    await screen.findByText(borradores.recuperado);
    expect(valorDe(oracion.campoAvance)).toBe('Ya tienen los billetes.');
    await pulsar('Guardar');
    expect(await screen.findByText('Ya tienen los billetes.')).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
    await pulsar(oracion.editar);
    await screen.findByText(borradores.recuperado);
    await pulsar('Guardar');

    await waitFor(async () => expect(await aMedias()).toEqual([]));
    const [peticion] = await sincronizacion.almacen.listar('prayers');
    expect(peticion?.metadatos).toMatchObject({ category_code: 'familia' });
    expect(await sincronizacion.almacen.listar('prayer_updates')).toHaveLength(1);
  });

  it('el recordatorio que se estaba poniendo, aunque le falte la hora', async () => {
    const { recordatorio } = es;
    let montada = montar(<OracionContenedor />);
    await pulsar(oracion.nueva);
    await escribir(oracion.campoTitulo, 'Por el viaje');
    fireEvent(screen.getByLabelText(recordatorio.titulo), 'valueChange', true);
    await pulsar(`${recordatorio.cuando.titulo}: ${recordatorio.cuando.algunosDias}`);
    await pulsar(`${recordatorio.queDias}: Jueves`);
    await escribir(recordatorio.hora, '9:');
    await matar(montada);
    // A qué hora ora alguien tampoco queda a la vista mientras lo escribe.
    expect(JSON.stringify(await aMedias())).not.toContain('9:"');

    montada = montar(<OracionContenedor />);
    await pulsar(oracion.nueva);
    await screen.findByText(borradores.recuperado);
    expect(valorDe(recordatorio.hora)).toBe('9:');
    expect(
      screen.getByRole('button', { name: `${recordatorio.queDias}: Jueves`, selected: true }),
    ).toBeTruthy();
  });

  it('de qué oración nació un memorial', async () => {
    const respondida = (peticionId: string) => ({
      peticionId,
      titulo: 'Por el viaje',
      relato: '',
      personas: [],
    });
    const montada = montar(<MemorialContenedor borradorInicial={respondida('peticion-1')} />);
    await escribir(memorial.campoRelato, 'Llegaron bien.');
    await matar(montada);
    const [{ clave } = { clave: '' }] = await aMedias();

    // Otra oración respondida es otro memorial.
    const otra = montar(<MemorialContenedor borradorInicial={respondida('peticion-2')} />);
    expect((await screen.findByLabelText(memorial.campoRelato)).props.value).toBe('');
    otra.unmount();

    montar(<MemorialContenedor porSeguir={{ clave }} />);
    expect(await screen.findByText(memorial.peticion.yaNoEsta)).toBeTruthy();
    await pulsar('Guardar');
    await screen.findByText('Por el viaje');
    const [guardado] = await sincronizacion.almacen.listar('memorials');
    expect(guardado?.metadatos).toMatchObject({ prayer_id: 'peticion-1' });
  });

  it('las frases ya añadidas a una nota, y a qué sermón pertenece', async () => {
    const enSermones = (porSeguir?: PorSeguir) => (
      <SermonesContenedor repositorioIglesia={iglesia} porSeguir={porSeguir} />
    );
    /** Sin decir de cuál, la suelta. */
    const escribirSobre = async (sermon?: string): Promise<void> => {
      await screen.findByText('Sobre la espera');
      if (sermon === 'Sobre el pan') await pulsar(sermones.verLosDemas_one);
      const cual = sermon === undefined ? 0 : ['Sobre la espera', 'Sobre el pan'].indexOf(sermon);
      const botones = screen.getAllByRole('button', {
        name: sermon === undefined ? sermones.nuevaNota : sermones.tomarNota,
      });
      await act(async () => void fireEvent.press(botones[cual]!));
      await screen.findByLabelText(sermones.campoTexto);
    };
    const montada = montar(enSermones());
    await escribirSobre('Sobre la espera');
    await escribir(sermones.campoTexto, 'Despacio.');
    await escribir(sermones.campoDestacado, 'También es camino');
    await pulsar(sermones.otraFrase);
    fireEvent.changeText(
      screen.getAllByLabelText(sermones.campoDestacado).at(-1)!,
      'Y hay quien espera contigo',
    );
    await matar(montada);
    const [{ clave } = { clave: '' }] = await aMedias();

    // La nota de otro sermón, y la suelta, empiezan en blanco.
    const otra = montar(enSermones());
    await escribirSobre('Sobre el pan');
    expect(valorDe(sermones.campoTexto)).toBe('');
    await pulsar('Cerrar');
    await escribirSobre();
    expect(valorDe(sermones.campoTexto)).toBe('');
    otra.unmount();

    montar(enSermones({ clave }));
    await screen.findByText(borradores.recuperado);
    expect(
      screen.getAllByLabelText(sermones.campoDestacado).map(({ props }) => props.value),
    ).toEqual(['También es camino', 'Y hay quien espera contigo']);
    await pulsar('Guardar');
    // Sin tema propio, se llama como el sermón.
    await screen.findByRole('button', { name: 'Sobre la espera' });
    const [nota] = await sincronizacion.almacen.listar('sermon_notes');
    expect(nota?.metadatos).toMatchObject({ sermon_id: 'sermon-1' });
  });
});

describe.each(MODULOS)('al cerrar $nombre', ({ tipo, pantalla, lista, editar, campos }) => {
  const [[primerCampo, loPrimero] = ['', '']] = campos;
  const anadir = async (montada: ReturnType<typeof montar>, titulo = loPrimero): Promise<void> => {
    await crear(montada, pantalla, lista);
    for (const [etiqueta, texto] of campos) await escribir(etiqueta, texto);
    await escribir(primerCampo, titulo);
    await pulsar('Guardar');
    await screen.findByText(titulo);
  };

  it('la lista está donde se dejó', async () => {
    const montada = montar(pantalla());
    await anadir(montada);
    bajarHasta(900);

    await abrir(loPrimero, editar);
    await escribir(primerCampo, 'Con otro nombre');
    await pulsar('Guardar');
    await irALaLista(editar);
    await screen.findByText('Con otro nombre');
    expect(seAbrePor()).toBe(900);

    // Mirar algo nuevo y dejarlo no es motivo para perder el sitio.
    await crear(montada, pantalla, lista);
    await screen.findByLabelText(primerCampo);
    await pulsar('Cerrar');
    await screen.findByText('Con otro nombre');
    expect(seAbrePor()).toBe(900);
  });

  if (tipo !== 'journal_entries' && tipo !== 'prayers') return;
  it('si es algo nuevo queda arriba, y se ve', async () => {
    const montada = montar(pantalla());
    await anadir(montada);
    bajarHasta(900);

    await anadir(montada, 'Otra cosa');

    expect(seAbrePor()).toBe(0);
  });
});

describe('lo que alguien se propone a partir de un sermón', () => {
  const { nueva, campoTexto, campoFecha } = sermones.acciones;
  const enSermones = (porSeguir?: PorSeguir) => (
    <SermonesContenedor repositorioIglesia={iglesia} porSeguir={porSeguir} />
  );
  const dejarAMedias = async (): Promise<void> => {
    const montada = montar(enSermones());
    await pulsar(nueva);
    await escribir(campoTexto, 'Llamar a mi hermano');
    elegirDia(campoFecha, '2026-08-20');
    await matar(montada);
  };

  beforeEach(() => {
    fingirHoy('2026-08-10T10:00:00-05:00');
  });
  afterEach(() => jest.useRealTimers());

  it('sigue ahí al volver, con su fecha, y se quita al guardarlo', async () => {
    await dejarAMedias();
    const [lugar] = await aMedias();
    expect(lugar?.tipo).toBe('sermon_actions');
    expect(JSON.stringify(lugar)).not.toContain('Llamar a mi hermano');

    // Se llega a este formulario y no al de una nota.
    montar(enSermones({ clave: lugar!.clave }));
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(valorDe(campoTexto)).toBe('Llamar a mi hermano');
    expect(diaElegido(campoFecha)).toBe('2026-08-20');
    await pulsar('Guardar');

    await screen.findByText('Llamar a mi hermano');
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    const [accion] = await sincronizacion.almacen.listar('sermon_actions');
    expect(accion?.metadatos.due_date).toBe('2026-08-20');
    await pulsar(nueva);
    expect((await screen.findByLabelText(campoTexto)).props.value).toBe('');
  });

  it('quien sale sin guardar no se lo vuelve a encontrar', async () => {
    await dejarAMedias();
    montar(enSermones());
    await pulsar(nueva);
    await screen.findByText(borradores.recuperado);

    await pulsar('Cerrar');
    await pulsar(salida.salir);

    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });
});

describe('cuando algo no se puede', () => {
  const dejarAMedias = async (): Promise<void> => {
    const montada = montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    await escribir(diario.campoTitulo, 'Un día largo');
    await matar(montada);
  };

  it('lo que no se abre se dice, y se puede dejar de ver', async () => {
    await dejarAMedias();
    const { almacen } = sincronizacion;
    const guardado = (await almacen.obtenerBorrador('journal_entries', 'nuevo'))!;
    await almacen.guardarBorrador({
      ...guardado,
      sobre: { ...guardado.sobre, encryptedPayload: guardado.sobre.nonce },
    });

    montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    expect(await screen.findByText(borradores.ilegible)).toBeTruthy();
    await pulsar(borradores.descartar);

    expect(screen.queryByText(borradores.ilegible)).toBeNull();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('si no se puede leer lo que había, se dice en vez de enseñarlo vacío', async () => {
    await dejarAMedias();
    jest
      .spyOn(sincronizacion.almacen, 'obtenerBorrador')
      .mockRejectedValueOnce(new Error('disco roto'));

    montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    expect(await screen.findByText(es.errores.cargar)).toBeTruthy();
    expect(screen.queryByLabelText(diario.campoTitulo)).toBeNull();
    await pulsar(es.comun.reintentar);

    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  });

  it('sin sitio para la copia se puede seguir escribiendo y guardando', async () => {
    jest
      .spyOn(sincronizacion.almacen, 'guardarBorrador')
      .mockRejectedValue(new Error('disco lleno'));
    montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    await escribir(diario.campoTitulo, 'Un día largo');
    await escribir(diario.campoCuerpo, 'Hasta el río.');
    await act(async () => oyentes.forEach((oyente) => oyente('background')));

    await pulsar('Guardar');

    expect(await screen.findByText('Un día largo')).toBeTruthy();
  });

  it('si no se puede quitar la copia, lo guardado sigue guardado', async () => {
    await dejarAMedias();
    jest
      .spyOn(sincronizacion.almacen, 'quitarBorrador')
      .mockRejectedValue(new Error('disco lleno'));
    montar(<DiarioContenedor />);
    await pulsar(diario.escribir);
    await screen.findByText(borradores.recuperado);
    await escribir(diario.campoCuerpo, 'Hasta el río.');

    await pulsar('Guardar');

    expect(await screen.findByText('Un día largo')).toBeTruthy();
    expect(screen.queryByText(es.errores.guardar)).toBeNull();
  });
});
