// «Mi Inicio» con su cifrado y su base de verdad: lo que se toca queda guardado, y nada de lo que
// se elige puede dejar Inicio vacío.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { MI_INICIO_SUPUESTO, type ContenidoMiInicio } from '@modules/agenda/models/organizacion';
import { crearRepositorioOrganizacion } from '@modules/agenda/repositories/repositorioOrganizacion';
import {
  boton,
  prepararPersonas,
  pulsar,
  USUARIO,
  type PersonasDePrueba,
} from '@modules/personas/__tests__/fichaMontada';
import { TIPO_FUERA_DE_INICIO } from '@modules/personas/repositories/repositorioEnInicio';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { usarIdioma } from '@shared/testing/renderizar';

import { MiInicioContenedor } from '../screens/MiInicioContenedor';

const { miInicio } = es;
const { espiritual, liderazgo, discipulado } = miInicio.experiencias;

let todo: PersonasDePrueba;
beforeEach(async () => {
  await usarIdioma('es');
  todo = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const repositorio = () =>
  crearRepositorioOrganizacion({
    motor: todo.motor,
    almacen: todo.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const guardado = async (): Promise<Partial<ContenidoMiInicio> | undefined> =>
  (await repositorio().leer()).todos.find(
    (uno): uno is typeof uno & ContenidoMiInicio => uno.clase === 'inicio',
  );

const conDetalle = ({ nombre, paraQuien }: typeof espiritual) => `${nombre}, ${paraQuien}`;
const elegida = (cual: typeof espiritual) =>
  screen.getByRole('radio', { name: conDetalle(cual) }).props.accessibilityState.checked;
const paso = (cual: keyof typeof miInicio.pasos) =>
  screen.getByRole('switch', { name: miInicio.pasos[cual].nombre });
const mover = (nodo: ReturnType<typeof paso>, valor: boolean) =>
  act(async () => void fireEvent(nodo, 'valueChange', valor));
const acceso = (nombre: string) => screen.getByRole('button', { name: nombre });
const puesto = (nombre: string) => acceso(nombre).props.accessibilityState.selected as boolean;
const apagado = (nombre: string) => acceso(nombre).props.accessibilityState.disabled as boolean;

async function montar(): Promise<{ unmount: () => void }> {
  const montado = todo.montarOtra(<MiInicioContenedor />);
  await screen.findByRole('header', { name: miInicio.experiencia.titulo });
  return montado;
}

describe('la experiencia', () => {
  it('sin elegir no hay ninguna marcada, y se dice cuál le acompaña mientras tanto', async () => {
    await montar();
    expect([espiritual, discipulado, liderazgo].map(elegida)).toEqual([false, false, false]);
    expect(
      screen.getByText(
        miInicio.experiencia.propuesta.replace('{{nombre}}', () => espiritual.nombre),
      ),
    ).toBeTruthy();
    expect(await guardado()).toBeUndefined();
  });

  it('con personas a las que acompaña se le propone otra, y al elegir manda la suya', async () => {
    await todo.ponerPersona('Ana');
    await montar();
    expect(
      screen.getByText(
        miInicio.experiencia.propuesta.replace('{{nombre}}', () => discipulado.nombre),
      ),
    ).toBeTruthy();
    expect(puesto(es.personas.titulo)).toBe(true);

    await pulsar(conDetalle(espiritual), 'radio');
    expect(elegida(espiritual)).toBe(true);
    expect(screen.getByText(miInicio.experiencia.nada)).toBeTruthy();
    // Los accesos, que no había tocado, son ya los de esta. Los pasos son los de todos.
    await waitFor(() => expect(puesto(es.memorial.titulo)).toBe(true));
    expect(puesto(es.personas.titulo)).toBe(false);
    expect(paso('atiende').props.value).toBe(true);
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({
        experiencia: 'espiritual',
        accesos: null,
        pasos: null,
      }),
    );
  });

  it('al volver a entrar sigue como se dejó', async () => {
    const { unmount } = await montar();
    await pulsar(conDetalle(liderazgo), 'radio');
    await pulsar(miInicio.ritmo.breve.nombre, 'radio');
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({ experiencia: 'liderazgo', ritmo: 'breve' }),
    );
    unmount();
    await montar();
    expect(elegida(liderazgo)).toBe(true);
    expect(screen.getByText(miInicio.ritmo.breve.detalle)).toBeTruthy();
  });
});

describe('su camino', () => {
  it('se quita y se pone un paso, y el último se queda: se dice por qué', async () => {
    await montar();
    expect(screen.queryByText(miInicio.camino.alMenosUno)).toBeNull();
    await mover(paso('lee'), false);
    await mover(paso('atiende'), false);
    await mover(paso('reflexiona'), false);
    expect(paso('ora').props.value).toBe(true);
    expect(screen.getByText(miInicio.camino.alMenosUno)).toBeTruthy();

    await mover(paso('ora'), false);
    expect(paso('ora').props.value).toBe(true);
    await waitFor(async () => expect(await guardado()).toMatchObject({ pasos: ['ora'] }));

    await mover(paso('lee'), true);
    expect(screen.queryByText(miInicio.camino.alMenosUno)).toBeNull();
    // En el orden en que se recorren, y no en el que se tocaron.
    await waitFor(async () => expect(await guardado()).toMatchObject({ pasos: ['lee', 'ora'] }));
  });
});

describe('sus accesos', () => {
  it('con cuatro puestos no cabe otro hasta quitar uno, y se puede volver a los propuestos', async () => {
    await montar();
    expect(screen.getByText(miInicio.accesos.llenos)).toBeTruthy();
    expect(apagado(es.metas.titulo)).toBe(true);
    expect(boton(miInicio.accesos.volver)).toBeNull();

    await pulsar(es.planes.titulo);
    expect(puesto(es.planes.titulo)).toBe(false);
    expect(apagado(es.metas.titulo)).toBe(false);
    await pulsar(es.metas.titulo);
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({
        accesos: ['diario', 'habitos', 'memorial', 'metas'],
      }),
    );

    await pulsar(miInicio.accesos.volver);
    expect(puesto(es.planes.titulo)).toBe(true);
    await waitFor(async () => expect(await guardado()).toMatchObject({ accesos: null }));
  });

  it('el último no se quita', async () => {
    await repositorio().cambiar(MI_INICIO_SUPUESTO, (lo) => ({ ...lo, accesos: ['metas'] }));
    await montar();
    expect(screen.getByText(miInicio.accesos.alMenosUno)).toBeTruthy();
    await pulsar(es.metas.titulo);
    expect(puesto(es.metas.titulo)).toBe(true);
  });

  it('lo que ya está en la barra de abajo no se ofrece', async () => {
    await montar();
    for (const { titulo } of [es.biblia, es.oracion, es.agenda]) expect(boton(titulo)).toBeNull();
  });
});

describe('lo que se toca seguido', () => {
  it('dos cosas antes de que se guarde la primera: valen las dos', async () => {
    await montar();
    const [lee, planes] = [paso('lee'), acceso(es.planes.titulo)];
    await act(async () => {
      fireEvent(lee, 'valueChange', false);
      fireEvent.press(planes);
    });
    expect(paso('lee').props.value).toBe(false);
    expect(puesto(es.planes.titulo)).toBe(false);
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({
        pasos: ['ora', 'atiende', 'reflexiona'],
        accesos: ['diario', 'habitos', 'memorial'],
      }),
    );
  });

  it('si no se puede guardar se dice, y vuelve a como estaba', async () => {
    await montar();
    todo.noCabeMas();
    await pulsar(conDetalle(liderazgo), 'radio');
    expect(await screen.findByText(es.errores.cambio)).toBeTruthy();
    expect(elegida(liderazgo)).toBe(false);
  });
});

describe('sus personas en Inicio', () => {
  it('a quien no acompaña a nadie no se le pregunta', async () => {
    await montar();
    expect(screen.queryByRole('switch', { name: miInicio.personas.nombre })).toBeNull();
  });

  it('se quitan y se vuelven a poner', async () => {
    await todo.ponerPersona('Ana');
    await montar();
    const suyas = () => screen.findByRole('switch', { name: miInicio.personas.nombre });
    expect((await suyas()).props.value).toBe(true);
    await mover(await suyas(), false);
    await waitFor(async () => expect((await suyas()).props.value).toBe(false));
    // Cuando ya está guardado, y no solo pintado.
    const guardadas = () => todo.almacen.obtenerDescarga(TIPO_FUERA_DE_INICIO, 'personas');
    await waitFor(async () => expect(await guardadas()).not.toBeNull());
    await todo.releer();
    expect((await suyas()).props.value).toBe(false);
    await mover(await suyas(), true);
    await waitFor(async () => expect(await guardadas()).toBeNull());
    await waitFor(async () => expect((await suyas()).props.value).toBe(true));
    // No dice quiénes son: puede haber alguien al lado.
    expect(JSON.stringify(screen.toJSON())).not.toContain('Ana');
  });
});

it('todo tiene nombre y se acierta con el dedo', async () => {
  await todo.ponerPersona('Ana');
  await montar();
  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);
});

it('en inglés', async () => {
  await usarIdioma('en');
  todo.montarOtra(<MiInicioContenedor />);
  expect(await screen.findByText(en.miInicio.camino.descripcion)).toBeTruthy();
  expect(screen.getByText(en.miInicio.experiencias.liderazgo.paraQuien)).toBeTruthy();
});
