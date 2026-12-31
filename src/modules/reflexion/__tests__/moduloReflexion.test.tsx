// Escribir una reflexión de principio a fin: pantalla, borrador, diario y cifrado de verdad.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { boton, conCuenta, cuenta, pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import { fuera } from '@modules/biblia/__tests__/servidorDeBiblias';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { moverDia } from '@shared/i18n/calendario';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { ReflexionContenedor, type PropsReflexionContenedor } from '../screens/ReflexionContenedor';
import {
  DE_JUAN,
  DE_LA_SEMANA,
  elDiario,
  HOY,
  JUAN,
  lasEntradas,
  losBorradores,
  unaEntrada,
} from './cuentaDeReflexion';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { pasaje: textos, semana, seguir } = es.reflexion;
const { ensena, aprende, aplica } = textos.preguntas;
const PASO = { numero: 3, total: 3 };

const alTerminar = jest.fn();
const alVolver = jest.fn();
const alAbrirEntrada = jest.fn();
beforeEach(() => jest.clearAllMocks());

const montar = (props: Partial<PropsReflexionContenedor> = {}) =>
  renderizar(
    conCuenta(
      <ReflexionContenedor
        que={DE_JUAN}
        hoy={HOY}
        alTerminar={alTerminar}
        alVolver={alVolver}
        alAbrirEntrada={alAbrirEntrada}
        {...props}
      />,
    ),
  );
const escribirEn = async (pregunta: string, texto: string) => {
  const campo = await screen.findByLabelText(pregunta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const loEscrito = async (pregunta: string): Promise<string> =>
  (await screen.findByLabelText(pregunta)).props.value;
const alAcabar = async (con: unknown = expect.any(String)) => {
  await waitFor(() => expect(alTerminar).toHaveBeenCalledWith(con));
  expect(alTerminar).toHaveBeenCalledTimes(1);
};
/** El sistema la cierra: nadie ha decidido nada. */
const cerrarLaAplicacion = async (unmount: () => void) => {
  unmount();
  await act(async () => undefined);
};

describe('sobre un pasaje', () => {
  it('se lee arriba, se contesta lo que se quiera y queda en el diario', async () => {
    montar();
    expect(await screen.findByText(/Texto t1 JHN 3 v2\. Texto t1 JHN 3 v3\./)).toBeOnTheScreen();
    expect(screen.getByText('Juan 3:2-4 · Traducción t1')).toBeOnTheScreen();
    await escribirEn(ensena, 'Que se puede preguntar de noche.');
    await escribirEn(aplica, 'Hoy pregunto yo.');
    await pulsar(es.comun.guardar);
    await alAcabar();

    const [entrada, ...mas] = await lasEntradas();
    expect(mas).toEqual([]);
    expect(entrada).toMatchObject({
      titulo: 'Reflexión sobre Juan 3:2-4',
      cuerpo: `${ensena}\nQue se puede preguntar de noche.\n\n${aplica}\nHoy pregunto yo.`,
      tipo: 'reflection',
      fecha: HOY,
      reflexion: DE_JUAN,
      protegidaConArca: false,
    });
    expect(alTerminar).toHaveBeenCalledWith(entrada?.id);
    expect(await losBorradores().listar()).toEqual([]);
  });

  it('del servidor no sale ni lo escrito ni de qué pasaje es', async () => {
    montar();
    await escribirEn(aplica, 'Llamar a mi hermano pequeño.');
    await pulsar(es.comun.guardar);
    await alAcabar();
    await cuenta.sincronizacion.motor.sincronizar();
    const crudo = JSON.stringify(cuenta.servidor.filas());
    expect(cuenta.servidor.filas()).toHaveLength(1);
    expect(crudo).not.toContain('hermano');
    expect(crudo).not.toContain('versiculoInicio');
    expect(crudo).not.toContain('Juan');
  });

  it('sola, no hay nada que guardar hasta que se escribe algo', async () => {
    montar();
    await screen.findByLabelText(ensena);
    expect(boton(es.comun.guardar)).toBeDisabled();
    await escribirEn(ensena, '   ');
    expect(boton(es.comun.guardar)).toBeDisabled();
    await escribirEn(ensena, 'Algo');
    expect(boton(es.comun.guardar)).toBeEnabled();
  });

  it('dentro del camino se puede seguir sin escribir, y no queda nada', async () => {
    montar({ paso: PASO });
    expect(await screen.findByLabelText('Paso 3 de 3')).toBeOnTheScreen();
    expect(boton(es.comun.guardar)).toBeNull();
    await pulsar(seguir.enBlanco);
    await alAcabar(null);
    expect(await lasEntradas()).toEqual([]);
    expect(await losBorradores().listar()).toEqual([]);
  });

  it('dentro del camino, con algo escrito se guarda y se sigue', async () => {
    montar({ paso: PASO });
    await escribirEn(aplica, 'Hoy pregunto yo.');
    expect(boton(seguir.enBlanco)).toBeNull();
    await pulsar(seguir.guardando);
    await alAcabar();
    expect(await lasEntradas()).toHaveLength(1);
  });

  it('con poco tiempo, una sola pregunta, y las otras si se piden', async () => {
    montar({ soloUna: true });
    expect(await screen.findByLabelText(aplica)).toBeOnTheScreen();
    expect(screen.queryByLabelText(ensena)).toBeNull();
    await escribirEn(aplica, 'Hoy pregunto yo.');
    await pulsar(textos.lasOtras);
    expect(screen.getByLabelText(ensena)).toBeOnTheScreen();
    expect(screen.getByLabelText(aprende)).toBeOnTheScreen();
    expect(await loEscrito(aplica)).toBe('Hoy pregunto yo.');
    expect(boton(textos.lasOtras)).toBeNull();
  });

  it('sin la Biblia a mano se queda la cita, y se puede escribir igual', async () => {
    fuera.hayRed = false;
    montar();
    expect(await screen.findByText('Juan 3:2-4')).toBeOnTheScreen();
    await escribirEn(ensena, 'La tengo en papel.');
    await pulsar(es.comun.guardar);
    await alAcabar();
  });

  it('un capítulo largo no empuja las preguntas, y se puede leer entero', async () => {
    const TREINTA = Array.from({ length: 30 }, (_, i) => i + 1);
    Object.assign(fuera, { versiculos: { t1: TREINTA } });
    const entero = { ...JUAN, versiculoInicio: null, versiculoFin: null };
    montar({ que: { de: 'pasaje', pasaje: entero } });
    const elTexto = () => screen.findByText(/Texto t1 JHN 3 v30\./);
    expect((await elTexto()).props.numberOfLines).toBe(6);
    await pulsar(textos.entero);
    expect((await elTexto()).props.numberOfLines).toBeUndefined();
    await pulsar(textos.recoger);
    expect((await elTexto()).props.numberOfLines).toBe(6);
  });
});

describe('lo que se escribe no se pierde ni se repite', () => {
  it('si la aplicación se cierra, al volver está, y al guardarlo hay una sola', async () => {
    const { unmount } = montar({ soloUna: true });
    await escribirEn(aplica, 'Hoy pregunto yo.');
    await pulsar(textos.lasOtras);
    await escribirEn(aprende, 'A no fingir que lo sé.');
    await cerrarLaAplicacion(unmount);
    expect(await losBorradores().listar()).toEqual([
      { tipo: 'journal_entries', clave: 'reflexion:JHN:3:2:4' },
    ]);

    // También con una sola pregunta: lo que ya se contestó se ve.
    montar({ soloUna: true });
    expect(await loEscrito(aprende)).toBe('A no fingir que lo sé.');
    expect(await loEscrito(aplica)).toBe('Hoy pregunto yo.');
    expect(screen.getByText(es.borradores.recuperado)).toBeOnTheScreen();
    await pulsar(es.comun.guardar);
    await alAcabar();
    expect(await lasEntradas()).toHaveLength(1);
    expect(await losBorradores().listar()).toEqual([]);
  });

  it('volver a un paso ya escrito lo enseña, y no lo escribe otra vez', async () => {
    const { unmount } = montar({ paso: PASO });
    await escribirEn(ensena, 'Que se puede preguntar de noche.');
    await pulsar(seguir.guardando);
    await alAcabar();
    unmount();

    alTerminar.mockClear();
    montar({ paso: PASO });
    expect(await screen.findByText(textos.yaEscrita)).toBeOnTheScreen();
    expect(screen.getByText(/Que se puede preguntar de noche\./)).toBeOnTheScreen();
    expect(screen.queryByLabelText(ensena)).toBeNull();
    const [entrada] = await lasEntradas();
    await pulsar(textos.abrirEnElDiario);
    expect(alAbrirEntrada).toHaveBeenCalledWith(entrada?.id);
    await pulsar(seguir.sinMas);
    await alAcabar(entrada?.id);
    expect(await lasEntradas()).toHaveLength(1);
  });

  it('si no se puede guardar se dice, sigue escrito, y al reintentar hay una sola', async () => {
    montar();
    await escribirEn(aplica, 'Hoy pregunto yo.');
    const { motor } = cuenta.sincronizacion;
    jest.spyOn(motor, 'registrarCambioLocal').mockRejectedValueOnce(new Error('sin sitio'));
    await pulsar(es.comun.guardar);
    expect(await screen.findByText(es.errores.guardar)).toBeOnTheScreen();
    expect(await loEscrito(aplica)).toBe('Hoy pregunto yo.');
    expect(alTerminar).not.toHaveBeenCalled();

    await pulsar(es.comun.guardar);
    await alAcabar();
    expect(await lasEntradas()).toHaveLength(1);
  });

  it('dos toques seguidos en «Guardar» no la guardan dos veces', async () => {
    montar();
    await escribirEn(aplica, 'Hoy pregunto yo.');
    const guardar = await screen.findByRole('button', { name: es.comun.guardar });
    await act(async () => {
      fireEvent.press(guardar);
      fireEvent.press(guardar);
    });
    await alAcabar();
    expect(await lasEntradas()).toHaveLength(1);
  });

  it('al salir con algo escrito se pregunta, y descartarlo lo quita', async () => {
    montar();
    await escribirEn(aplica, 'Hoy pregunto yo.');
    await pulsar(es.comun.cerrar);
    expect(alVolver).not.toHaveBeenCalled();
    await pulsar(es.salida.salir);
    await waitFor(() => expect(alVolver).toHaveBeenCalledTimes(1));
    expect(await losBorradores().listar()).toEqual([]);
    expect(await lasEntradas()).toEqual([]);
  });

  it('si no se puede leer el diario, se dice y se vuelve a intentar', async () => {
    const { almacen } = cuenta.sincronizacion;
    const listar = jest.spyOn(almacen, 'listar').mockRejectedValue(new Error('rota'));
    montar();
    expect(await screen.findByText(es.errores.cargar)).toBeOnTheScreen();
    listar.mockRestore();
    await pulsar(es.comun.reintentar);
    expect(await screen.findByLabelText(ensena)).toBeOnTheScreen();
  });
});

describe('sobre estos días', () => {
  it('una pregunta, lo hecho para acordarse, y al diario tal cual', async () => {
    montar({ que: DE_LA_SEMANA, resumen: <Text>Tres lecturas y un café</Text> });
    expect(await screen.findByRole('header', { name: semana.pregunta })).toBeOnTheScreen();
    expect(screen.getByText('Del 25 dic al 31 dic')).toBeOnTheScreen();
    expect(screen.getByText('Tres lecturas y un café')).toBeOnTheScreen();
    await escribirEn(semana.pregunta, 'Que escuchar también es acompañar.');
    await pulsar(es.comun.guardar);
    await alAcabar();
    expect(await lasEntradas()).toMatchObject([
      {
        titulo: 'Mi semana, del 25 dic al 31 dic',
        cuerpo: 'Que escuchar también es acompañar.',
        tipo: 'learning',
        fecha: HOY,
        reflexion: DE_LA_SEMANA,
      },
    ]);
  });

  it('si ya hay una de estos días se corrige esa, y no se le cambia nada más', async () => {
    const antes = await unaEntrada({
      titulo: 'Lo que me llevo',
      cuerpo: 'Que escuchar acompaña.',
      etiquetas: ['calma'],
      tipo: 'gratitude',
      fecha: moverDia(HOY, -3),
      esFavorita: true,
      reflexion: DE_LA_SEMANA,
    });
    montar({ que: DE_LA_SEMANA });
    expect(await loEscrito(semana.pregunta)).toBe('Que escuchar acompaña.');
    expect(screen.getByText('Del 22 dic al 28 dic')).toBeOnTheScreen();
    expect(boton(es.comun.guardar)).toBeDisabled();
    await escribirEn(semana.pregunta, 'Que escuchar acompaña, y mucho.');
    await pulsar(es.comun.guardar);
    await alAcabar(antes.id);
    expect(await lasEntradas()).toMatchObject([
      {
        id: antes.id,
        titulo: 'Lo que me llevo',
        cuerpo: 'Que escuchar acompaña, y mucho.',
        etiquetas: ['calma'],
        tipo: 'gratitude',
        fecha: moverDia(HOY, -3),
        esFavorita: true,
      },
    ]);
  });

  it('dentro del camino, sin cambiarla se sigue, y dejarla en blanco no la borra', async () => {
    const { id } = await unaEntrada({ cuerpo: 'Que escuchar acompaña.', reflexion: DE_LA_SEMANA });
    montar({ que: DE_LA_SEMANA, paso: PASO });
    await escribirEn(semana.pregunta, '');
    await pulsar(seguir.sinMas);
    await alAcabar(id);
    expect(await lasEntradas()).toMatchObject([{ id, cuerpo: 'Que escuchar acompaña.' }]);
    expect(await losBorradores().listar()).toEqual([]);
  });

  it('una del Arca no se abre aquí: se empieza otra', async () => {
    await unaEntrada({
      cuerpo: 'Lo que solo abro yo.',
      protegidaConArca: true,
      reflexion: DE_LA_SEMANA,
    });
    montar({ que: DE_LA_SEMANA });
    expect(await loEscrito(semana.pregunta)).toBe('');
    expect(screen.queryByText(/Lo que solo abro yo/)).toBeNull();
  });

  it('si llegó otra versión mientras se escribía, no se pisa ninguna', async () => {
    const { id } = await unaEntrada({ cuerpo: 'Que escuchar acompaña.', reflexion: DE_LA_SEMANA });
    montar({ que: DE_LA_SEMANA });
    await escribirEn(semana.pregunta, 'Escrito en este teléfono.');
    await unaEntrada({ id, cuerpo: 'Escrito en el otro.', reflexion: DE_LA_SEMANA });
    await pulsar(es.comun.guardar);
    await alAcabar(id);
    const { almacen } = cuenta.sincronizacion;
    const registro = await almacen.obtener('journal_entries', id);
    expect(registro?.estado).toBe('conflicto');
    expect((await elDiario().obtener(id))?.cuerpo).toBeDefined();
  });
});

describe('para quien lo está pasando mal', () => {
  it('se le ofrece ayuda al lado de lo que escribe, y puede seguir escribiendo', async () => {
    montar();
    await escribirEn(ensena, 'Un día tranquilo.');
    expect(boton(es.ayuda.ahora.titulo)).toBeNull();
    await escribirEn(ensena, 'No quiero vivir más');
    await pulsar(es.ayuda.ahora.titulo);
    // No impide nada: lo escrito sigue ahí, y se guarda igual.
    expect(await loEscrito(ensena)).toBe('No quiero vivir más');
    await pulsar(es.comun.guardar);
    await alAcabar();
  });

  it('también en la de la semana', async () => {
    montar({ que: DE_LA_SEMANA });
    await escribirEn(semana.pregunta, 'No quiero vivir más');
    expect(await screen.findByRole('button', { name: es.ayuda.ahora.titulo })).toBeOnTheScreen();
  });
});

describe('en inglés', () => {
  beforeEach(() => usarIdioma('en'));
  afterEach(() => usarIdioma('es'));

  it('las preguntas, la cita y lo que queda en el diario', async () => {
    montar();
    await escribirEn(en.reflexion.pasaje.preguntas.aplica, 'I will ask today.');
    await pulsar(en.comun.guardar);
    await alAcabar();
    expect(await lasEntradas()).toMatchObject([
      { titulo: 'Reflection on John 3:2-4', cuerpo: 'How do I live it today?\nI will ask today.' },
    ]);
  });

  it('las fechas de la semana', async () => {
    montar({ que: DE_LA_SEMANA });
    expect(await screen.findByText('Dec 25 to Dec 31')).toBeOnTheScreen();
  });
});

it.each<[string, Partial<PropsReflexionContenedor>]>([
  ['sola', {}],
  ['con una pregunta, en el camino', { soloUna: true, paso: PASO }],
  ['de la semana', { que: DE_LA_SEMANA, paso: PASO }],
])('%s, todo lo que se toca tiene nombre y sitio para el dedo', async (_cual, props) => {
  const { UNSAFE_root } = montar(props);
  await screen.findByLabelText(props.que === undefined ? aplica : semana.pregunta);
  const tocables = interactivosDe(UNSAFE_root);
  expect(tocables.length).toBeGreaterThan(0);
  expect([sinNombre(tocables), sinRol(tocables), demasiadoPequenos(tocables)]).toEqual([
    [],
    [],
    [],
  ]);
});
