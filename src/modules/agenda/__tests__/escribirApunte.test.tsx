// Apuntar algo y verlo, desde la pantalla y hasta lo guardado: lo que se aparta, lo que choca, lo
// que se tarda en llegar, lo que va antes y lo que se deja a medias.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { tallerVacio } from '@modules/predicaciones/models/predicacion';
import { crearRepositorioPredicaciones } from '@modules/predicaciones/repositories/repositorioPredicaciones';
import es from '@shared/i18n/locales/es.json';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import { HORARIO_SUPUESTO } from '../models/organizacion';
import type { Renglon } from '../models/renglon';
import {
  esquemaFormularioApunte,
  formularioNuevo,
  type FormularioApunte,
} from '../use-cases/formularioApunte';

import { CADA_SEMANA, TAREA } from './enMemoria';
import { prepararAgenda, pulsar, type AgendaDePrueba } from './ver/agendaMontada';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const { escribir, detalle, choque } = es.agenda;
const HOY = '2026-12-29'; // martes
const MANANA = '2026-12-30';
const JUEVES = '2026-12-31';
const APUNTAR = /^Apuntar algo/;
let agenda: AgendaDePrueba;
beforeEach(async () => {
  agenda = await prepararAgenda();
});
afterEach(() => jest.useRealTimers());

const poner = async (campo: string, texto: string): Promise<void> => {
  const caja = await screen.findByLabelText(campo);
  await act(async () => void fireEvent.changeText(caja, texto));
};
const elegirQue = async (que: keyof typeof escribir.que): Promise<void> => {
  const cual = await screen.findByRole('radio', { name: escribir.que[que] });
  await act(async () => void fireEvent.press(cual));
};
const guardar = async (): Promise<void> => {
  await pulsar('Guardar');
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull());
};
const hayBoton = (nombre: string | RegExp): boolean =>
  screen.queryAllByRole('button', { name: nombre }).length > 0;
const elApunte = async (titulo: string) =>
  (await agenda.apuntes()).apuntes.find((uno) => uno.titulo === titulo);
const empezar = async (frase?: string): Promise<void> => {
  agenda.montar();
  await pulsar(APUNTAR);
  if (frase !== undefined) await poner(escribir.frase, frase);
};
const ensayo = () =>
  agenda.apuntar({ titulo: 'Ensayo', fecha: MANANA, hora: '17:30', horaFin: '18:30' });

describe('sin estorbar a quien va deprisa', () => {
  // Con los dos puntos: «Más» también los nombra, pero no los enseña.
  const LO_NUEVO = [
    new RegExp(`^${escribir.prioridad}`),
    ...[escribir.lleva, escribir.traslado, escribir.ambito, escribir.esperaA].map(
      (nombre) => new RegExp(`^${nombre}:`),
    ),
  ];

  it('quien apunta un café no ve nada de organizarse; está detrás de «Más»', async () => {
    await agenda.apuntar({ ...TAREA, titulo: 'Pedir presupuesto' });
    await empezar('Café con Marta mañana a las 5');
    LO_NUEVO.forEach((nombre) => expect(hayBoton(nombre)).toBe(false));
    await pulsar(escribir.mas);
    expect(hayBoton(new RegExp(`^${escribir.traslado}:`))).toBe(true);
    await pulsar(new RegExp(`^${escribir.ambito}:`));
    await pulsar(`${escribir.ambito}: ${es.agenda.ambitos.ministerio}`);
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({ ambito: 'ministerio', bloque: null });
  });

  it('con el lugar sale lo que se tarda; con lo que ya se dijo, puesto', async () => {
    await agenda.apuntar({
      titulo: 'Reunión',
      fecha: '2026-12-22',
      hora: '19:00',
      lugar: 'Salón 2',
      traslado: 20,
    });
    await empezar('Café con Marta mañana a las 5');
    await pulsar(/^Lugar:/);
    await poner(escribir.lugar, 'salón 2');
    await pulsar(`${escribir.traslado}: 20 min para llegar`);
    expect(screen.getByText('Sal a las 16:40')).toBeTruthy();
    expect(screen.getByText('Otra vez pusiste 20 min para este lugar.')).toBeTruthy();
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({ lugar: 'salón 2', traslado: 20 });
    await pulsar('17:00, Café con Marta');
    expect(await screen.findByText('Sal a las 16:40')).toBeTruthy();
    expect(screen.getByText('20 min para llegar')).toBeTruthy();
  });

  it('lo que se pone a mano no lo pisa lo de la otra vez', async () => {
    await agenda.apuntar({ titulo: 'Reunión', hora: '19:00', lugar: 'Salón 2', traslado: 20 });
    await empezar('Café con Marta el jueves a las 5');
    await pulsar(/^Lugar:/);
    await poner(escribir.lugar, 'Salón 2');
    await pulsar(new RegExp(`^${escribir.traslado}:`));
    await pulsar(`${escribir.traslado}: ${escribir.sinTraslado}`);
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({ traslado: null });
  });
});

describe('un rato que se aparta', () => {
  it('de todos los días, con el título puesto solo', async () => {
    await empezar();
    await elegirQue('bloque');
    await poner(escribir.frase, 'Todos los días de 6:30 a 7:00');
    expect(hayBoton('Título: Oración')).toBe(true);
    await guardar();
    expect(await elApunte('Oración')).toMatchObject({
      clase: 'cita',
      bloque: 'oracion',
      hora: '06:30',
      horaFin: '07:00',
      repeticion: { cada: 'dia' },
    });
  });

  it('sin escribir nada: para qué, a qué hora y si se repite', async () => {
    await empezar();
    await elegirQue('bloque');
    await pulsar(`${escribir.paraQue}: ${es.agenda.bloques.familia}`);
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '19:00');
    await pulsar(`${escribir.cadaCuanto}: De lunes a viernes`);
    await guardar();
    expect(await elApunte('Familia')).toMatchObject({
      bloque: 'familia',
      hora: '19:00',
      // Lo que uno se suele apartar para eso.
      horaFin: '21:00',
      repeticion: { cada: 'semana', dias: [1, 2, 3, 4, 5] },
    });
    await pulsar('19:00, Familia');
    expect(await screen.findByText('Bloque de tiempo · Familia')).toBeTruthy();
  });

  it('el de preparar una predicación la nombra, y lleva a ella', async () => {
    const alAbrirFuera = jest.fn<undefined, [Renglon]>();
    const { id } = await crearRepositorioPredicaciones(agenda.comunes).guardar({
      contenido: {
        ...tallerVacio(),
        titulo: 'El sembrador',
        clase: 'predicacion',
        fecha: '2027-01-03',
        hora: '11:00',
        lugar: '',
        pasajes: [],
        idea: '',
        bosquejo: '',
        pasos: [],
        aviso: null,
      },
    });
    await agenda.apuntar({
      titulo: 'Preparar',
      fecha: HOY,
      hora: '16:00',
      bloque: 'preparacion',
      preparaA: id,
    });
    agenda.montar(undefined, { alAbrirFuera });
    await pulsar('16:00, Preparar');
    await pulsar('Para «El sembrador»');
    expect(alAbrirFuera).toHaveBeenCalledWith(
      expect.objectContaining({ de: 'predicacion', id, dia: '2027-01-03' }),
    );
    // Al cambiarle la hora no deja de serlo.
    await pulsar(detalle.editar);
    expect(await screen.findByText('Para «El sembrador»')).toBeTruthy();
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '17:00');
    await guardar();
    expect(await elApunte('Preparar')).toMatchObject({
      hora: '17:00',
      bloque: 'preparacion',
      preparaA: id,
    });
  });
});

describe('lo que se junta', () => {
  const CHOCA = 'A esa hora tienes «Ensayo» (17:30 – 18:30). Coinciden 30 min.';

  it('se dice con qué, y otro hueco se pone de un toque', async () => {
    await ensayo();
    await empezar('Café con Marta mañana a las 5');
    expect(await screen.findByText(CHOCA)).toBeTruthy();
    await pulsar(choque.buscarOtro);
    const hueco = await screen.findByRole('button', { name: 'Mañana, 30 de diciembre' });
    expect(hueco.props.accessibilityHint).toBe('16:30 – 17:30');
    expect(hayBoton('Jueves, 31 de diciembre')).toBe(true);
    await act(async () => void fireEvent.press(hueco));
    expect(screen.queryByText(CHOCA)).toBeNull();
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({
      fecha: MANANA,
      hora: '16:30',
      horaFin: '17:30',
    });
  });

  it('nunca impide guardar', async () => {
    await ensayo();
    await empezar('Café con Marta mañana a las 5');
    expect(await screen.findByText(CHOCA)).toBeTruthy();
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({ fecha: MANANA, hora: '17:00' });
  });

  it('si no da tiempo a llegar, cuánto falta', async () => {
    await ensayo();
    await empezar('Cena mañana a las 18:45, 30 min para llegar');
    expect(
      await screen.findByText(
        'Antes tienes «Ensayo» (17:30 – 18:30). Para llegar a tiempo te faltarían 15 min.',
      ),
    ).toBeTruthy();
  });

  it('al cambiar algo no choca consigo mismo; de lo que se repite se mira esa vez', async () => {
    await agenda.apuntar({
      titulo: 'Reunión',
      fecha: HOY,
      hora: '17:00',
      horaFin: '18:00',
      repeticion: CADA_SEMANA,
    });
    await agenda.apuntar({ titulo: 'Visita', fecha: HOY, hora: '18:00', horaFin: '19:00' });
    agenda.montar();
    await pulsar('17:00, Reunión');
    await pulsar(detalle.editar);
    await screen.findByRole('button', { name: 'Hora: 17:00 – 18:00' });
    expect(hayBoton(choque.buscarOtro)).toBe(false);
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '17:30');
    expect(
      await screen.findByText(
        /^A esa hora tienes «Visita».* Como se repite, miramos solo la de ese día: martes, 29 de diciembre\.$/,
      ),
    ).toBeTruthy();
  });

  it('sin saber cuándo, también se le busca un hueco', async () => {
    await ensayo();
    await empezar();
    await elegirQue('tarea');
    await poner(escribir.frase, 'Llamar al contador, 30 min');
    await pulsar(/^Hora:/);
    await pulsar(choque.buscar);
    await pulsar('Hoy, 29 de diciembre');
    await guardar();
    expect(await elApunte('Llamar al contador')).toMatchObject({
      fecha: HOY,
      hora: '10:00',
      lleva: 30,
    });
  });

  it('fuera de su horario se dice en una línea, y solo si lo ha dicho', async () => {
    await agenda.organizar({ ...HORARIO_SUPUESTO, descanso: 4 });
    await empezar('Café con Marta mañana a las 22:30');
    expect(await screen.findByText(choque.horas)).toBeTruthy();
    await poner(escribir.frase, 'Café con Marta el jueves a las 17:00');
    expect(await screen.findByText(choque.descanso)).toBeTruthy();
    expect(hayBoton(choque.buscarOtro)).toBe(false);
  });
});

describe('una tarea', () => {
  it('sin otra que elegir, no se pregunta qué va antes', async () => {
    await empezar();
    await elegirQue('tarea');
    await pulsar(escribir.mas);
    expect(hayBoton(new RegExp(`^${escribir.ambito}:`))).toBe(true);
    expect(hayBoton(new RegExp(`^${escribir.esperaA}:`))).toBe(false);
  });

  it('cuánto corre, cuánto lleva y qué va antes, y de una se pasa a la otra', async () => {
    const antes = await agenda.apuntar({ ...TAREA, titulo: 'Pedir presupuesto' });
    await empezar();
    await elegirQue('tarea');
    await poner(escribir.frase, 'Reservar el salón hoy');
    await pulsar(escribir.sinPrioridad);
    await pulsar(`${escribir.prioridad}: Importante`);
    expect(screen.getByText(escribir.comoElegir.importante)).toBeTruthy();
    await pulsar(new RegExp(`^${escribir.lleva}:`));
    await pulsar(`${escribir.lleva}: 1 h`);
    await pulsar(escribir.mas);
    await pulsar(new RegExp(`^${escribir.esperaA}:`));
    await pulsar('Pedir presupuesto');
    await guardar();
    const salon = await elApunte('Reservar el salón');
    expect(salon).toMatchObject({ prioridad: 'importante', lleva: 60, esperaA: [antes.id] });

    await pulsar(/Reservar el salón/);
    expect(await screen.findByRole('header', { name: detalle.esperaA })).toBeTruthy();
    expect(screen.getByText('Importante')).toBeTruthy();
    expect(screen.getByText('Lleva 1 h')).toBeTruthy();
    await pulsar('Pedir presupuesto');
    expect(await screen.findByRole('header', { name: detalle.laEsperan })).toBeTruthy();
    // La que espera a esta no puede ir antes que ella: ni se ofrece.
    await pulsar(detalle.editar);
    await pulsar(escribir.mas);
    expect(hayBoton(new RegExp(`^${escribir.esperaA}:`))).toBe(false);
    await pulsar('Cerrar');
    await pulsar('Volver');
    // Se vuelve a la primera.
    expect(await screen.findByRole('header', { name: detalle.esperaA })).toBeTruthy();
    await pulsar(detalle.editar);
    await pulsar(`${escribir.esperaA}: Antes: Pedir presupuesto`);
    await pulsar('Quitar «Pedir presupuesto»');
    await pulsar('Guardar');
    await waitFor(async () =>
      expect(await elApunte('Reservar el salón')).toMatchObject({
        esperaA: [],
        prioridad: 'importante',
        lleva: 60,
      }),
    );
  });
});

describe('lo que se deja a medias', () => {
  const PARTIDA = formularioNuevo({ clase: 'cita', fecha: HOY });
  const borradores = () =>
    crearRepositorioBorradores({
      almacen: agenda.comunes.almacen,
      usuarioId: agenda.comunes.usuarioId,
      claveDeDominio,
      claveHash: agenda.comunes.claveHash,
    });
  const EL_NUEVO = { tipo: 'agenda_items', clave: CLAVE_NUEVO } as const;
  const dejar = (valores: object) =>
    borradores().guardar(EL_NUEVO, { partida: PARTIDA, valores: { ...PARTIDA, ...valores } });
  const loDejado = async (): Promise<FormularioApunte | undefined> =>
    (await borradores().leer(EL_NUEVO, esquemaFormularioApunte)).contenido?.valores;

  it('vuelve entero, también lo de organizarse', async () => {
    await dejar({
      clase: 'tarea',
      titulo: 'Llamar',
      frase: 'Llamar',
      prioridad: 'urgente',
      lleva: 45,
      ambito: 'familia',
      aMano: ['clase', 'prioridad', 'lleva', 'ambito'],
    });
    await empezar();
    await screen.findByRole('button', { name: `${escribir.prioridad}: Urgente` });
    expect(hayBoton(`${escribir.lleva}: Lleva 45 min`)).toBe(true);
    expect(hayBoton(`${escribir.ambito}: Familia`)).toBe(true);
  });

  it('un hueco elegido manda, y lo que había a medias sigue donde estaba', async () => {
    await dejar({ frase: 'Comida con Rosa', titulo: 'Comida con Rosa' });
    agenda.montar('cuandoPuedo');
    const libre = await screen.findAllByRole('button', { name: /^Apuntar algo el Jueves, 31/ });
    await act(async () => void fireEvent.press(libre[0]!));
    await poner(escribir.frase, 'Café con Marta');
    expect(hayBoton('Día: Jueves, 31 de diciembre')).toBe(true);
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({ fecha: JUEVES });
    expect(await loDejado()).toMatchObject({ frase: 'Comida con Rosa' });
  });

  it('y si el del hueco también se deja a medias, se vuelve a él', async () => {
    agenda.montar('cuandoPuedo');
    const libre = await screen.findAllByRole('button', { name: /^Apuntar algo el Jueves, 31/ });
    await act(async () => void fireEvent.press(libre[0]!));
    await poner(escribir.frase, 'Café con Marta');
    // La aplicación se cierra con esto abierto.
    await act(async () => void screen.unmount());
    const [pendiente] = await borradores().listar();
    expect(pendiente).toBeDefined();
    agenda.montar(undefined, { porSeguir: { clave: pendiente!.clave } });
    expect(
      await screen.findByRole('button', { name: 'Día: Jueves, 31 de diciembre' }),
    ).toBeTruthy();
    expect(hayBoton('Título: Café con Marta')).toBe(true);
    await guardar();
    expect(await elApunte('Café con Marta')).toMatchObject({ fecha: JUEVES });
    await waitFor(async () => expect(await borradores().listar()).toHaveLength(0));
  });
});
