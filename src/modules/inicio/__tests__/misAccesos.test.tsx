// Elegir los accesos rápidos, con su cifrado y su base de verdad: lo que se toca queda guardado, y lo
// del dinero solo se ofrece a quien ya lleva aquí sus cuentas.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { MI_INICIO_SUPUESTO, type ContenidoMiInicio } from '@modules/agenda/models/organizacion';
import { crearRepositorioOrganizacion } from '@modules/agenda/repositories/repositorioOrganizacion';
import type { ContenidoCuenta } from '@modules/finanzas/models/finanzas';
import { crearRepositorioFinanzas } from '@modules/finanzas/repositories/repositorioFinanzas';
import {
  boton,
  prepararPersonas,
  pulsar,
  USUARIO,
  type PersonasDePrueba,
} from '@modules/personas/__tests__/fichaMontada';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { usarIdioma } from '@shared/testing/renderizar';

import { AccesosContenedor } from '../screens/AccesosContenedor';

const { misAccesos, crear } = es;

let todo: PersonasDePrueba;
beforeEach(async () => {
  await usarIdioma('es');
  todo = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const conSuClave = (dominio: 'agenda' | 'finanzas') => ({
  motor: todo.motor,
  almacen: todo.almacen,
  usuarioId: USUARIO,
  clave: () => claveDeDominio(dominio),
  claveHash: () => clavesDerivadas().claveHash,
});
const repositorio = () => crearRepositorioOrganizacion(conSuClave('agenda'));
const guardado = async (): Promise<Partial<ContenidoMiInicio> | undefined> =>
  (await repositorio().leer()).todos.find(
    (uno): uno is typeof uno & ContenidoMiInicio => uno.clase === 'inicio',
  );
const EFECTIVO: ContenidoCuenta = {
  clase: 'cuenta',
  espacio: 'personal',
  nombre: 'Efectivo',
  tipo: 'efectivo',
  moneda: 'COP',
  inicial: 0,
  desde: '2026-12-01',
  cuadres: [],
  cerrada: false,
  nota: '',
};
const llevarCuentas = () =>
  crearRepositorioFinanzas(conSuClave('finanzas')).guardar({
    id: generarUuid(),
    contenido: EFECTIVO,
    marca: null,
  });

const ficha = (nombre: string) => screen.getByRole('button', { name: nombre });
const puesta = (nombre: string) => ficha(nombre).props.accessibilityState.selected as boolean;
const apagada = (nombre: string) => ficha(nombre).props.accessibilityState.disabled as boolean;

async function montar(): Promise<{ unmount: () => void }> {
  const montado = todo.montarOtra(<AccesosContenedor />);
  await screen.findByRole('header', { name: misAccesos.apuntar.titulo });
  return montado;
}

describe('para ir', () => {
  it('con cuatro puestos no cabe otro hasta quitar uno, y se puede volver a los propuestos', async () => {
    await montar();
    expect(screen.getByText(misAccesos.llenos)).toBeTruthy();
    expect(apagada(es.metas.titulo)).toBe(true);
    expect(boton(misAccesos.volver)).toBeNull();

    await pulsar(es.planes.titulo);
    expect(puesta(es.planes.titulo)).toBe(false);
    expect(apagada(es.metas.titulo)).toBe(false);
    await pulsar(es.metas.titulo);
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({
        accesos: ['diario', 'habitos', 'memorial', 'metas'],
      }),
    );

    await pulsar(misAccesos.volver);
    expect(puesta(es.planes.titulo)).toBe(true);
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({ accesos: null, rapidos: null }),
    );
  });

  it('el último no se quita', async () => {
    await repositorio().cambiar(MI_INICIO_SUPUESTO, (lo) => ({ ...lo, accesos: ['metas'] }));
    await montar();
    expect(screen.getByText(misAccesos.ir.alMenosUno)).toBeTruthy();
    await pulsar(es.metas.titulo);
    expect(puesta(es.metas.titulo)).toBe(true);
  });

  it('lo que ya está en la barra de abajo no se ofrece', async () => {
    await montar();
    for (const { titulo } of [es.biblia, es.oracion, es.agenda]) expect(boton(titulo)).toBeNull();
  });

  it('a quien acompaña a alguien se le proponen otros', async () => {
    await todo.ponerPersona('Ana');
    await montar();
    expect(puesta(es.personas.titulo)).toBe(true);
    expect(puesta(es.memorial.titulo)).toBe(false);
  });
});

describe('para apuntar', () => {
  it('sin cuentas no se ofrece lo del dinero, y se dice cuándo se podrá', async () => {
    await montar();
    expect(boton(crear.gasto.titulo)).toBeNull();
    expect(boton(crear.ingreso.titulo)).toBeNull();
    expect(screen.getByText(misAccesos.apuntar.sinCuentas)).toBeTruthy();

    await pulsar(crear.peticion.titulo);
    await pulsar(crear.agenda.titulo);
    expect(puesta(crear.peticion.titulo)).toBe(true);
    // Los sitios, que no tocó, siguen siendo los que se le proponen.
    await waitFor(async () =>
      expect(await guardado()).toMatchObject({ accesos: null, rapidos: ['peticion', 'agenda'] }),
    );
  });

  it('con cuentas ya están puestos los dos, y se pueden quitar', async () => {
    await llevarCuentas();
    await montar();
    expect(puesta(crear.gasto.titulo)).toBe(true);
    expect(puesta(crear.ingreso.titulo)).toBe(true);
    expect(screen.queryByText(misAccesos.apuntar.sinCuentas)).toBeNull();

    await pulsar(crear.ingreso.titulo);
    await pulsar(crear.gasto.titulo);
    await waitFor(async () => expect(await guardado()).toMatchObject({ rapidos: [] }));
    expect(puesta(crear.gasto.titulo)).toBe(false);
  });

  it('hasta cuatro', async () => {
    await llevarCuentas();
    await montar();
    await pulsar(crear.agenda.titulo);
    expect(apagada(crear.diario.titulo)).toBe(false);
    await pulsar(crear.diario.titulo);
    expect(apagada(crear.meta.titulo)).toBe(true);
    // De los sitios y de lo que se apunta.
    expect(screen.getAllByText(misAccesos.llenos)).toHaveLength(2);
  });
});

it('dos toques seguidos, antes de que se guarde el primero: valen los dos', async () => {
  await montar();
  const [persona, planes] = [ficha(crear.persona.titulo), ficha(es.planes.titulo)];
  await act(async () => {
    fireEvent.press(persona);
    fireEvent.press(planes);
  });
  await waitFor(async () =>
    expect(await guardado()).toMatchObject({
      accesos: ['diario', 'habitos', 'memorial'],
      rapidos: ['persona'],
    }),
  );
});

it('si no se puede guardar se dice, y vuelve a como estaba', async () => {
  await montar();
  todo.noCabeMas();
  await pulsar(crear.persona.titulo);
  expect(await screen.findByText(es.errores.cambio)).toBeTruthy();
  expect(puesta(crear.persona.titulo)).toBe(false);
});

it('todo tiene nombre y se acierta con el dedo', async () => {
  await llevarCuentas();
  await montar();
  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);
});

it('en inglés', async () => {
  await usarIdioma('en');
  todo.montarOtra(<AccesosContenedor />);
  expect(await screen.findByText(en.misAccesos.apuntar.descripcion)).toBeTruthy();
  expect(screen.getByText(en.misAccesos.ir.descripcion)).toBeTruthy();
});
