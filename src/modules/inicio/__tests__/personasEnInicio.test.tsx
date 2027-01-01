// Las personas en Inicio. Se tiene abierto con alguien al lado: lo que se comprueba, sobre todo,
// es lo que no dice.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { mioDe, objetivoDe, procesoDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import { CADA_SEMANA } from '@modules/agenda/__tests__/enMemoria';
import {
  boton,
  cabecera,
  prepararPersonas,
  pulsar,
  type PersonasDePrueba,
} from '@modules/personas/__tests__/fichaMontada';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';

import { InicioContenedor } from '../screens/InicioContenedor';
import { MiInicioContenedor } from '../screens/MiInicioContenedor';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { personas, accesos, tuDia } = es.inicio;
const { detalle, pasos } = es.camino;
const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const nada = () => undefined;
const HOY = '2026-12-29';
const MANANA = '2026-12-30';

let todo: PersonasDePrueba;
beforeEach(async () => {
  todo = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const abrirInicio = async () => {
  const acciones = { alAbrirPersona: jest.fn(), alAbrir: jest.fn() };
  const montado = todo.montarOtra(
    <InicioContenedor
      repositorioIglesia={sinIglesia}
      alAbrirPerfil={nada}
      alAbrirPulso={nada}
      alBuscar={nada}
      alAbrirPorDecidir={nada}
      alAbrirDelDia={nada}
      alVerAgenda={nada}
      alOrganizar={nada}
      alSeguir={nada}
      alLeer={nada}
      alIrA={nada}
      alAbrirProgreso={nada}
      alAbrirMetas={nada}
      alExplorar={nada}
      alApuntar={nada}
      alCambiarAccesos={nada}
      alPersonalizar={nada}
      alComenzar={nada}
      alReflexionar={nada}
      {...acciones}
    />,
  );
  await screen.findByRole('button', { name: es.inicio.accesos.verTodosNombre });
  // Lo que se lee del teléfono llega enseguida, y no todo a la vez.
  await act(async () => new Promise((ya) => setTimeout(ya, 60)));
  return { ...acciones, unmount: montado.unmount };
};
const fila = (nombre: string) => personas.abrir.replace('{{nombre}}', nombre);
const loQueDice = (nombre: string): string | undefined =>
  screen.queryByRole('button', { name: fila(nombre) })?.props.accessibilityValue?.text;
/** Todo lo que se puede leer o escuchar. */
const loQueSeLee = (): string => JSON.stringify(screen.toJSON());

it('sin nadie no sale nada', async () => {
  await abrirInicio();
  // Ni el apartado: sin nada que atender, el día no se anuncia.
  expect(screen.queryByRole('header', { name: tuDia })).toBeNull();
});

it('dice cuándo se ven y quién cumple años, y lleva a su ficha', async () => {
  const ana = await todo.ponerPersona('Ana');
  await todo.ponerPersona('Luz', { cumple: '12-30' });
  await todo.ponerPersona('Teo');
  await todo.ponerApunte({
    titulo: 'Lo de su casa',
    personas: ['Ana'],
    fecha: MANANA,
    hora: '17:00',
  });
  await todo.ponerApunte({ titulo: 'Café', personas: ['Teo'], fecha: '2027-01-08' });
  const { alAbrirPersona } = await abrirInicio();
  expect(await cabecera(tuDia)).toBeTruthy();
  expect(loQueDice('Ana')).toMatch(/^Se ven mañana a las 17:00$/);
  expect(loQueDice('Luz')).toBe(personas.cumple.manana);
  expect(loQueDice('Teo')).toBeUndefined();
  // De mañana la agenda de hoy no dice nada, y esto tampoco dice para qué es.
  expect(loQueSeLee()).not.toContain('Lo de su casa');

  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);

  await pulsar(fila('Ana'));
  expect(alAbrirPersona).toHaveBeenCalledWith(ana);
});

describe('de quien se lleva algo delicado', () => {
  const NADA_DE_ESTO =
    /hablar contigo|presente estos días|más cuidado|Fundamentos|evangelio|enfermo|oración por|Lo de su padre/i;

  it.each([
    [
      'ha pedido hablar',
      async (id: string) => void (await todo.participa(id, { hablar: { id: 'h', dia: HOY } })),
    ],
    [
      'se quiere tener más presente',
      async (id: string) =>
        void (await todo.anotar({
          clase: 'atencion',
          personaId: id,
          desde: HOY,
          hasta: null,
          motivo: 'Lo de su padre',
        })),
    ],
    [
      'tiene un objetivo que mirar',
      async (id: string) =>
        void (await todo.anotar(
          procesoDe(id, {
            pasos: [{ etapa: 'fundamentos', dia: '2026-11-01' }],
            objetivos: [objetivoDe({ revisar: HOY })],
          }),
        )),
    ],
    ['se ora por ella', async () => void (await todo.ponerPeticion('Está enfermo'))],
  ])('si %s, solo sale una frase que vale para cualquiera', async (_, poner) => {
    await poner(await todo.ponerPersona('Marta'));
    await abrirInicio();
    // Es a quien le toca, y por eso está en el camino: no se dice otra vez más abajo.
    const acercate = `${pasos.acompana}. ${detalle.acercate.replace('{{nombre}}', 'Marta')}`;
    expect(await screen.findByRole('button', { name: acercate })).toBeTruthy();
    expect(boton(fila('Marta'))).toBeNull();
    expect(loQueSeLee()).not.toMatch(NADA_DE_ESTO);
  });

  it('si no cabe en el camino se le dice en el día, y con la misma frase', async () => {
    const id = await todo.ponerPersona('Marta');
    await todo.participa(id, { hablar: { id: 'h', dia: HOY } });
    await todo.ponerPersona('Teo');
    // Con quien ya se ve hoy ocupa el sitio.
    await todo.ponerApunte({ titulo: 'Café', personas: ['Teo'], fecha: HOY, hora: '23:00' });
    await abrirInicio();
    expect(loQueDice('Marta')).toBe(personas.escribirle);
    expect(loQueSeLee()).not.toMatch(NADA_DE_ESTO);
  });

  it('quien ha pedido hablar sale aunque se la vea hoy en el grupo; a solas, ya no hace falta', async () => {
    const id = await todo.ponerPersona('Marta');
    await todo.participa(id, { hablar: { id: 'h', dia: HOY } });
    await todo.ponerPersona('Luz', { cumple: '12-30' });
    await todo.ponerPersona('Teo');
    // Ocupa el camino: así de las demás se habla en el día.
    await todo.ponerApunte({ titulo: 'Café', personas: ['Teo'], fecha: HOY, hora: '22:00' });
    await todo.ponerApunte({
      titulo: 'Grupo',
      personas: ['Marta', 'Teo', 'Luis', 'Ana'],
      fecha: '2026-11-03',
      hora: '23:00',
      repeticion: { ...CADA_SEMANA },
    });
    const primera = await abrirInicio();
    expect(loQueDice('Marta')).toBe(personas.escribirle);
    expect(loQueSeLee()).not.toMatch(NADA_DE_ESTO);
    primera.unmount();

    await todo.ponerApunte({ titulo: 'Paseo', personas: ['Marta'], fecha: '2027-01-02' });
    await abrirInicio();
    expect(loQueDice('Luz')).toBe(personas.cumple.manana);
    expect(loQueDice('Marta')).toBeUndefined();
  });
});

it('se quitan desde «Mi Inicio» y no vuelven solas; se ponen otra vez ahí o desde Personas', async () => {
  await todo.ponerPersona('Luz', { cumple: '12-30' });
  const primera = await abrirInicio();
  expect(await screen.findByRole('button', { name: fila('Luz') })).toBeTruthy();
  primera.unmount();

  const mio = todo.montarOtra(<MiInicioContenedor alAbrirAccesos={nada} />);
  const salen = () => screen.findByRole('switch', { name: es.miInicio.personas.nombre });
  const interruptor = await salen();
  await act(async () => void fireEvent(interruptor, 'valueChange', false));
  await waitFor(async () => expect((await salen()).props.value).toBe(false));
  mio.unmount();

  const segunda = await abrirInicio();
  expect(boton(fila('Luz'))).toBeNull();
  segunda.unmount();

  const lista = todo.montar();
  const { titulo } = es.personas.lista.enInicio;
  const volver = await screen.findByRole('button', { name: titulo });
  await act(async () => void fireEvent.press(volver));
  await esperarQueSeVaya(() => boton(titulo));
  lista.unmount();
  await abrirInicio();
  expect(await screen.findByRole('button', { name: fila('Luz') })).toBeTruthy();
});

describe('quien tiene a alguien que le acompaña', () => {
  const mio = (fin: { dia: string; palabras: string } | null) =>
    todo.anotar(mioDe('b5a1f4c2-7f0e-4d2a-9d55-0a5f6c1b2e3d', { quien: 'Elisa', fin }));

  it('tiene su puerta entre las demás, sin decir de quién', async () => {
    await mio(null);
    const { alAbrir } = await abrirInicio();
    expect(screen.getByText(accesos.miProceso)).toBeTruthy();
    expect(loQueSeLee()).not.toContain('Elisa');
    await pulsar(es.miProceso.titulo);
    expect(alAbrir).toHaveBeenCalledWith('miProceso');
  });

  it('al terminar deja de estar: lo que vivieron sigue en Personas', async () => {
    await mio({ dia: '2026-12-20', palabras: '' });
    await abrirInicio();
    expect(screen.queryByText(accesos.miProceso)).toBeNull();
  });

  it('sin nadie, no hay puerta', async () => {
    await abrirInicio();
    expect(screen.queryByText(accesos.miProceso)).toBeNull();
  });
});
