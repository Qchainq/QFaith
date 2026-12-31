// Compromisos, cuándo puedo y en qué se va el tiempo, desde sus pantallas y hasta lo guardado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import es from '@shared/i18n/locales/es.json';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';

import { CADA_SEMANA, TAREA } from '../enMemoria';
import { marcar, prepararAgenda, pulsar, vaAntes, type AgendaDePrueba } from './agendaMontada';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const { compromisos, cuandoPuedo, reparto } = es.agenda.organizar;
const AYER = '2026-12-28';
const HOY = '2026-12-29';
const MANANA = '2026-12-30';
const JUEVES = '2026-12-31';
let agenda: AgendaDePrueba;
beforeEach(async () => {
  agenda = await prepararAgenda();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const boton = (nombre: string | RegExp) => screen.findByRole('button', { name: nombre });

describe('los compromisos', () => {
  const reunionDeAyer = async () => {
    const lideres = await agenda.apuntar({ titulo: 'Líderes', fecha: AYER, hora: '19:00' });
    return agenda.encontrarse({ apunteId: lideres.id, dia: AYER, titulo: 'Líderes' });
  };

  it('sin ninguno, dice de dónde salen', async () => {
    agenda.montar('compromisos');
    expect(await screen.findByText(compromisos.vacio.titulo)).toBeTruthy();
  });

  it('los propios, los de cada persona, y de qué reunión salieron', async () => {
    const de = await reunionDeAyer();
    await agenda.apuntar({ ...TAREA, titulo: 'Llamar a Ana', acuerdoDe: de });
    await agenda.apuntar({
      ...TAREA,
      titulo: 'Buscar sillas',
      acuerdoDe: de,
      encargadaA: 'Marta',
      fecha: JUEVES,
    });
    agenda.montar('compromisos');
    expect(await screen.findByText(compromisos.mios)).toBeTruthy();
    expect(screen.getByText('Lo tiene Marta')).toBeTruthy();
    expect(vaAntes('Llamar a Ana', 'Buscar sillas')).toBe(true);
    expect(screen.getAllByText(/De «Líderes»/)).toHaveLength(2);
    // Sin cuentas ni reproches: nadie va tarde.
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/atrasad|vencid|retras/i);

    await marcar('Llamar a Ana');
    await esperarQueSeVaya(() => screen.queryByText(compromisos.mios));
    await pulsar('Ver 1 cumplido');
    expect(await screen.findByRole('checkbox', { name: 'Llamar a Ana' })).toBeTruthy();
  });

  it('lo de una persona se lleva a su próxima reunión, y queda entre sus puntos', async () => {
    const de = await reunionDeAyer();
    const sillas = { ...TAREA, titulo: 'Buscar sillas', acuerdoDe: de, encargadaA: 'Marta' };
    const { id } = await agenda.apuntar(sillas);
    await agenda.apuntar({ ...sillas, titulo: 'Hablar con el coro' });
    const cafe = await agenda.apuntar({
      titulo: 'Café',
      fecha: MANANA,
      hora: '17:00',
      personas: ['Marta'],
    });
    agenda.montar('compromisos');
    const llevar = await boton('Hablar de las 2 en «Café»');
    expect(llevar.props.accessibilityHint).toBe('Mañana, 17:00');
    await pulsar('Hablar de las 2 en «Café»');
    expect(await screen.findAllByText(/Se habla mañana en «Café»/)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Hablar de/ })).toBeNull();

    const suyo = (await agenda.encuentros()).todos.find(({ apunteId }) => apunteId === cafe.id);
    expect(suyo).toMatchObject({ dia: MANANA });
    expect(suyo?.puntos.map(({ texto }) => texto).sort()).toEqual([
      'Buscar sillas',
      'Hablar con el coro',
    ]);

    // Y se puede quitar de ella.
    await pulsar('Buscar sillas');
    await pulsar('No llevarlo a «Café»');
    await waitFor(async () => {
      const { todos } = await agenda.encuentros();
      const puntos = todos.find(({ apunteId }) => apunteId === cafe.id)?.puntos ?? [];
      expect(puntos.map(({ id: cual }) => cual)).not.toContain(id);
      expect(puntos).toHaveLength(1);
    });
  });

  it('se le pone día, y se abre la reunión de la que salió', async () => {
    const de = await reunionDeAyer();
    await agenda.apuntar({ ...TAREA, titulo: 'Llamar a Ana', acuerdoDe: de });
    agenda.montar('compromisos');
    await pulsar('Llamar a Ana');
    await pulsar(`${compromisos.hoja.paraCuando} Mañana`);
    expect(await screen.findByText(/^Para mañana/)).toBeTruthy();
    const { apuntes } = await agenda.apuntes();
    expect(apuntes.find(({ titulo }) => titulo === 'Llamar a Ana')).toMatchObject({
      fecha: MANANA,
      acuerdoDe: de,
    });
    await pulsar('Llamar a Ana');
    await pulsar('Ver «Líderes»');
    expect(await screen.findByText('Lunes, 28 de diciembre')).toBeTruthy();
  });

  it('si no se va a ver a esa persona, se apunta una cita con ella', async () => {
    await agenda.apuntar({ ...TAREA, titulo: 'Buscar sillas', encargadaA: 'Marta' });
    agenda.montar('compromisos');
    await pulsar('Apuntar una cita con Marta');
    expect(await boton(/^Personas?: Marta$|^Con quién: Marta$|Marta/)).toBeTruthy();
  });
});

describe('cuándo puedo', () => {
  it('dice dónde hay sitio, y tocar una hora la apunta', async () => {
    await agenda.apuntar({ titulo: 'Café', fecha: MANANA, hora: '12:00', horaFin: '13:00' });
    agenda.montar('cuandoPuedo');
    const antes = await boton(/^Apuntar algo el Mañana, 30 de diciembre, .* – 12:00$/);
    fireEvent.press(antes);
    expect(await boton('Día: Miércoles, 30 de diciembre')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Hora: \d\d:\d\d – \d\d:\d\d$/ })).toBeTruthy();
  });

  it('se manda como un texto que solo dice días y horas', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    await agenda.apuntar({
      titulo: 'Médico del corazón',
      lugar: 'Hospital',
      fecha: MANANA,
      hora: '12:00',
      horaFin: '13:00',
    });
    agenda.montar('cuandoPuedo');
    await pulsar(cuandoPuedo.compartir);
    expect(await screen.findByText(cuandoPuedo.hoja.aviso)).toBeTruthy();
    // Se empieza con tres días. Se quita uno.
    await pulsar('miércoles, 30 de diciembre');
    const visto = screen.getByText(/^Puedo estos días:/).props.children as string;
    expect(visto).not.toMatch(/miércoles|Médico|Hospital/);
    expect(visto.split('\n')).toHaveLength(3);
    await act(async () => void fireEvent.press(await boton(cuandoPuedo.hoja.accion)));
    expect(compartir).toHaveBeenCalledWith({ message: visto });
    await esperarQueSeVaya(() => screen.queryByText(cuandoPuedo.hoja.aviso));
  });

  it('si no hay sitio, lo dice y ofrece qué hacer', async () => {
    await agenda.apuntar({
      titulo: 'Retiro',
      fecha: HOY,
      hora: null,
      fechaFin: '2027-01-20',
      horaFin: null,
    });
    agenda.montar('cuandoPuedo');
    expect(await screen.findByText('No queda un rato de 1 h en esos días.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: cuandoPuedo.compartir })).toBeNull();
    await pulsar(cuandoPuedo.masDias);
    expect(await screen.findByText(cuandoPuedo.hay)).toBeTruthy();
  });
});

describe('en qué se va el tiempo', () => {
  it('suma por partes, dice lo que falta por decir y no juzga', async () => {
    await agenda.apuntar({
      titulo: 'Culto',
      fecha: HOY,
      hora: '19:00',
      horaFin: '21:30',
      ambito: 'ministerio',
    });
    await agenda.apuntar({ titulo: 'Médico', fecha: HOY, hora: '15:00', horaFin: '16:00' });
    agenda.montar('reparto');
    expect(await boton('Ministerio, 2 h 30 min')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Familia, Nada con hora' })).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/deber|poco|mucho|meta|objetivo/i);

    await pulsar('Sin decir, 1 h');
    await pulsar('Personal');
    expect(await boton('Personal, 1 h')).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: /^Sin decir/ }));
  });

  it('se pasa de una semana a otra, y se ve lo que hay detrás de cada barra', async () => {
    await agenda.apuntar({
      titulo: 'Ensayo',
      fecha: AYER,
      hora: '19:00',
      horaFin: '20:00',
      ambito: 'ministerio',
      repeticion: CADA_SEMANA,
    });
    await agenda.apuntar({
      titulo: 'Parque',
      fecha: MANANA,
      hora: '17:00',
      horaFin: '19:00',
      ambito: 'familia',
    });
    agenda.montar('reparto');
    expect(await screen.findByText('28 dic – 3 ene')).toBeTruthy();
    await pulsar('Familia, 2 h');
    expect((await boton('Parque')).props.accessibilityHint).toMatch(/^Miércoles · 17:00 – 19:00$/);
    await pulsar('Cerrar');
    await pulsar(reparto.siguiente);
    expect(await screen.findByText('4 ene – 10 ene')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Familia, Nada con hora' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ministerio, 1 h' })).toBeTruthy();
  });

  it('desde ahí se aparta un rato, en un hueco de verdad', async () => {
    await agenda.apuntar({
      titulo: 'Parque',
      fecha: HOY,
      hora: '10:00',
      horaFin: '12:00',
      ambito: 'familia',
    });
    agenda.montar('reparto');
    await pulsar('Familia, 2 h');
    await pulsar(reparto.apartar);
    const hora = await boton(/^Hora: /);
    expect(hora.props.accessibilityLabel).toBe('Hora: 12:00 – 13:00');
    await pulsar('Guardar');
    await waitFor(async () => expect((await agenda.apuntes()).apuntes).toHaveLength(2));
    const { apuntes } = await agenda.apuntes();
    expect(apuntes.find(({ bloque }) => bloque !== null)).toMatchObject({
      bloque: 'familia',
      ambito: 'familia',
      fecha: HOY,
      hora: '12:00',
    });
  });
});

it('el menú de compartir que falla lo dice, y no se pierde lo elegido', async () => {
  jest.spyOn(Share, 'share').mockRejectedValue(new Error('no'));
  agenda.montar('cuandoPuedo');
  await pulsar(cuandoPuedo.compartir);
  await act(async () => void fireEvent.press(await boton(cuandoPuedo.hoja.accion)));
  expect(await screen.findByText(cuandoPuedo.hoja.fallo)).toBeTruthy();
  expect(screen.getByText(/^Puedo estos días:/)).toBeTruthy();
});
