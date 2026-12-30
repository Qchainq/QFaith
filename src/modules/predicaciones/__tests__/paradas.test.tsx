// El pasaje, el estudio, la idea y los pasos: se escribe, se guarda solo, y ni al salir ni al
// fallar algo se pierde una palabra.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Keyboard, ScrollView } from 'react-native';

import {
  boton,
  cuenta,
  elTexto,
  noSeLee,
  pulsar,
  titulo,
  unaNota,
  unSubrayado,
} from '@modules/biblia/__tests__/pestanaBiblia';
import { fuera } from '@modules/biblia/__tests__/servidorDeBiblias';
import es from '@shared/i18n/locales/es.json';
import { claveDeReferencia } from '@shared/services/contenido/referencia';
import { tocarDia } from '@shared/testing/calendario';
import { fingirHoy } from '@shared/testing/fingirHoy';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';

import type { PropsDeParada } from '../components/deParada';
import type { ContenidoPredicacion } from '../models/predicacion';
import { PantallaEstudio } from '../screens/PantallaEstudio';
import { PantallaIdea } from '../screens/PantallaIdea';
import { PantallaPasaje } from '../screens/PantallaPasaje';
import { PantallaPasos } from '../screens/PantallaPasos';
import { bloque, juan10, paso } from './predicacionDePrueba';
import {
  comoQuedo,
  elRepositorio,
  juan3,
  losBorradores,
  montarCon,
  yaPreparada,
} from './tallerEnMarcha';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { predicaciones, comun, errores, salida, biblia } = es;
const { pasaje, estudio, laIdea, pasos, paradas, taller } = predicaciones;
const { loTuyo } = pasaje;
const VACIA = {
  bloques: [],
  idea: '',
  pasajes: [],
  estudio: { respuestas: [], apuntes: '' },
} satisfies Partial<ContenidoPredicacion>;

const alIr = jest.fn();
const alLeer = jest.fn();
const alVolver = jest.fn();
beforeEach(() => jest.clearAllMocks());

const PANTALLAS = { pasaje: PantallaPasaje, estudio: PantallaEstudio, idea: PantallaIdea };
const abrir = (id: string, parada: keyof typeof PANTALLAS) =>
  montarCon(id, (una) => {
    const Parada: (props: PropsDeParada) => React.ReactElement = PANTALLAS[parada];
    return (
      <Parada
        key={una.id}
        predicacion={una}
        alTocar={() => undefined}
        alLeer={alLeer}
        alIr={alIr}
        alVolver={alVolver}
      />
    );
  });
const escribir = async (campo: string, texto: string): Promise<void> => {
  const cajas = (await screen.findAllByLabelText(campo)).filter(
    ({ props }) => props.onChangeText !== undefined,
  );
  await act(async () => void fireEvent.changeText(cajas[0]!, texto));
};
const marcable = (name: RegExp) => screen.findByRole('checkbox', { name });
const marcar = async (name: RegExp): Promise<void> => {
  const uno = await marcable(name);
  await act(async () => void fireEvent.press(uno));
};
const noDejaGuardar = () =>
  jest
    .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValue(new Error('SQLITE_FULL'));

describe('el pasaje', () => {
  it('sin ninguno, se pregunta; al ponerlo se lee ahí mismo y queda guardado', async () => {
    const id = await yaPreparada(VACIA);
    abrir(id, 'pasaje');
    expect(await screen.findByText(pasaje.cual)).toBeTruthy();
    // Sin pasaje no hay nada suyo que buscar.
    expect(screen.queryByText(loTuyo.titulo)).toBeNull();
    await escribir(biblia.enlazar.campo, 'Juan 3:2-4');
    await act(
      async () =>
        void fireEvent(screen.getAllByLabelText(biblia.enlazar.campo).at(-1)!, 'submitEditing'),
    );
    await elTexto('t1 JHN 3', 2);
    expect(noSeLee('t1 JHN 3', 5)).toBe(true);
    expect(await screen.findByText(taller.guardado)).toBeTruthy();
    expect((await comoQuedo(id)).pasajes).toEqual([juan3]);
    await pulsar(`Abrir Juan 3:2-4 en la Biblia`);
    expect(alLeer).toHaveBeenCalledWith(juan3);
  });

  it('escrito y sin confirmar, al salir también vale', async () => {
    const id = await yaPreparada(VACIA);
    abrir(id, 'pasaje');
    await escribir(biblia.enlazar.campo, 'Juan 3');
    await pulsar(paradas.estudio.seguir);
    await waitFor(() => expect(alIr).toHaveBeenCalledWith('estudio'));
    expect((await comoQuedo(id)).pasajes).toMatchObject([{ libro: 'JHN', capitulo: 3 }]);
  });

  it('uno que no se entiende se dice, y no obliga a quedarse', async () => {
    const id = await yaPreparada(VACIA);
    abrir(id, 'pasaje');
    await escribir(biblia.enlazar.campo, 'no sé cuál');
    await pulsar(comun.volver);
    expect(await screen.findByText(biblia.enlazar.sinReconocer)).toBeTruthy();
    // Con algo pendiente no se dice que está guardado.
    expect(screen.queryByText(taller.guardado)).toBeNull();
    expect(boton(comun.reintentar)).toBeNull();
    expect(alVolver).not.toHaveBeenCalled();
    await pulsar(comun.volver);
    await pulsar(salida.salir);
    expect(alVolver).toHaveBeenCalledTimes(1);
    expect((await comoQuedo(id)).pasajes).toEqual([]);
  });

  it('de un capítulo se ve cómo empieza, y el resto si se pide', async () => {
    const id = await yaPreparada({
      ...VACIA,
      pasajes: [{ ...juan3, versiculoInicio: null, versiculoFin: null }],
    });
    abrir(id, 'pasaje');
    await elTexto('t1 JHN 3', 8);
    expect(noSeLee('t1 JHN 3', 9)).toBe(true);
    await pulsar('Leer los 12 versículos');
    await elTexto('t1 JHN 3', 12);
  });

  it('con varios se elige cuál leer, y quitar uno enseña el otro', async () => {
    const rut = { libro: 'RUT', capitulo: 1, versiculoInicio: 1, versiculoFin: null } as const;
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3, rut] });
    abrir(id, 'pasaje');
    await elTexto('t1 JHN 3', 2);
    await act(async () => void fireEvent.press(screen.getByText('Rut 1:1')));
    await elTexto('t1 RUT 1', 1);
    await pulsar(biblia.enlazar.quitar.replace('{{pasaje}}', 'Rut 1:1'));
    await elTexto('t1 JHN 3', 2);
    await waitFor(async () =>
      expect((await comoQuedo(id)).pasajes.map(claveDeReferencia)).toEqual([
        claveDeReferencia(juan3),
      ]),
    );
  });

  it('sin conexión y sin la Biblia descargada se dice, y lo demás se puede hacer', async () => {
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3] });
    fuera.hayRed = false;
    abrir(id, 'pasaje');
    expect(await screen.findByText(biblia.pasaje.sinConexion)).toBeTruthy();
    expect(await screen.findByText(loTuyo.vacio)).toBeTruthy();
    // Con conexión otra vez, sale al pedirlo.
    fuera.hayRed = true;
    await pulsar(comun.reintentar);
    await elTexto('t1 JHN 3', 2);
  });
});

describe('lo que ya tienes de ese pasaje', () => {
  it('se toca y se va a los apuntes; otra vez, y se saca', async () => {
    await unaNota('Vino de noche', { libro: 'JHN', capitulo: 3, versiculoInicio: 2 });
    await unSubrayado(4, { libro: 'JHN', capitulo: 3 });
    const id = await yaPreparada({
      ...VACIA,
      pasajes: [juan3],
      estudio: { respuestas: [], apuntes: 'Lo que ya había' },
    });
    abrir(id, 'pasaje');
    const nota = /Vino de noche/;
    expect((await marcable(nota)).props.accessibilityState).toMatchObject({ checked: false });
    // Lo subrayado trae su versículo.
    await marcable(/Texto t1 JHN 3 v4/);

    await marcar(nota);
    expect((await marcable(nota)).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByText(loTuyo.dondeEsta)).toBeTruthy();
    await waitFor(async () =>
      expect((await comoQuedo(id)).estudio.apuntes).toMatch(/^Lo que ya había\n\n.*Vino de noche/s),
    );
    await marcar(nota);
    await waitFor(async () =>
      expect((await comoQuedo(id)).estudio.apuntes).toBe('Lo que ya había'),
    );
  });

  it('de otra que preparaste, su idea; y ella misma no sale', async () => {
    await yaPreparada({ ...VACIA, titulo: 'Nacer de nuevo', idea: 'Se nace', pasajes: [juan3] });
    const id = await yaPreparada({ ...VACIA, titulo: 'Esta', idea: 'Lo suyo', pasajes: [juan3] });
    abrir(id, 'pasaje');
    await marcar(/Nacer de nuevo.*Se nace/s);
    expect(screen.queryByRole('checkbox', { name: /Lo suyo/ })).toBeNull();
  });

  it('si algo no se puede leer se dice, y lo que sí se ve', async () => {
    await yaPreparada({ ...VACIA, titulo: 'Nacer de nuevo', idea: 'Se nace', pasajes: [juan3] });
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3] });
    const { almacen } = cuenta.sincronizacion;
    const deVerdad = almacen.listar;
    jest
      .spyOn(almacen, 'listar')
      .mockImplementation((tabla, ...mas) =>
        tabla === 'bible_notes'
          ? Promise.reject(new Error('SQLITE_IOERR'))
          : deVerdad(tabla, ...mas),
      );
    abrir(id, 'pasaje');
    await marcable(/Nacer de nuevo/);
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
  });
});

describe('el estudio', () => {
  const [PREGUNTA, OTRA] = [estudio.preguntas.quienHabla, estudio.preguntas.queSeRepite];

  it('se abre una pregunta, se escribe en ella y se guarda sola; ninguna obliga', async () => {
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3] });
    abrir(id, 'estudio');
    await pulsar(PREGUNTA);
    await escribir(PREGUNTA, 'Un fariseo, a Jesús.');
    // Pasar a otra guarda la primera, que cerrada enseña lo que se contestó.
    await pulsar(OTRA);
    expect(boton(`${PREGUNTA} Un fariseo, a Jesús.`)).toBeTruthy();
    await escribir(estudio.apuntes.titulo, 'Buscar qué hora era');
    await pulsar(comun.volver);
    await waitFor(() => expect(alVolver).toHaveBeenCalledTimes(1));
    expect((await comoQuedo(id)).estudio).toEqual({
      respuestas: [{ pregunta: 'quienHabla', texto: 'Un fariseo, a Jesús.' }],
      apuntes: 'Buscar qué hora era',
    });
  });

  it('el pasaje se lee debajo y se sigue escribiendo; un toque lleva el versículo a los apuntes', async () => {
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3] });
    abrir(id, 'estudio');
    await pulsar(PREGUNTA);
    await escribir(PREGUNTA, 'A medio');
    await pulsar(pasaje.leerlo);
    await elTexto('t1 JHN 3', 3);
    await escribir(PREGUNTA, 'A medio, con él delante');

    const elTercero = /^3\. Texto t1 JHN 3 v3/;
    expect(boton(elTercero)?.props.accessibilityState).toMatchObject({ selected: false });
    await pulsar(elTercero);
    expect(boton(elTercero)?.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText(loTuyo.llevado)).toBeTruthy();
    await waitFor(async () =>
      expect((await comoQuedo(id)).estudio.apuntes).toBe('Juan 3:3\nTexto t1 JHN 3 v3.'),
    );
    await pulsar(elTercero);
    await waitFor(async () => expect((await comoQuedo(id)).estudio.apuntes).toBe(''));

    await pulsar(comun.cerrar);
    expect(noSeLee('t1 JHN 3', 3)).toBe(true);
    expect(screen.getByDisplayValue('A medio, con él delante')).toBeTruthy();
  });

  it('se vuelve a abrir por donde se iba en cada pasaje', async () => {
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3, juan10] });
    abrir(id, 'estudio');
    const laHoja = () => screen.UNSAFE_getAllByType(ScrollView).at(-1)!;
    /** Lo que se baja sola al abrirse, ya con el texto dentro. */
    const alColocarse = (): number[] => {
      const bajadas: number[] = [];
      jest
        .spyOn(laHoja().instance as ScrollView, 'scrollTo')
        .mockImplementation((a) => void bajadas.push((a as { y: number }).y));
      fireEvent(laHoja(), 'layout', { nativeEvent: { layout: { height: 300 } } });
      fireEvent(laHoja(), 'contentSizeChange', 320, 2_000);
      return bajadas;
    };
    await pulsar(pasaje.leerlo);
    await elTexto('t1 JHN 3', 3);
    expect(alColocarse()).toEqual([]);
    fireEvent.scroll(laHoja(), { nativeEvent: { contentOffset: { y: 640 } } });

    // El otro empieza por el principio, y al cerrar y abrir se sigue en él.
    await pulsar(/^Juan 10/);
    expect(alColocarse()).toEqual([]);
    fireEvent.scroll(laHoja(), { nativeEvent: { contentOffset: { y: 90 } } });
    await pulsar(comun.cerrar);
    await pulsar(pasaje.leerlo);
    expect(alColocarse()).toEqual([90]);
    await pulsar('Juan 3:2-4');
    expect(alColocarse()).toEqual([640]);
  });

  it('con el teclado abierto se hace sitio para escribir, y al cerrarlo vuelve todo', async () => {
    const oyentes = new Map<string, (evento: unknown) => void>();
    const deVerdad = Keyboard.addListener.bind(Keyboard);
    jest.spyOn(Keyboard, 'addListener').mockImplementation((cual, oir) => {
      const antes = oyentes.get(cual);
      oyentes.set(cual, (evento) => {
        antes?.(evento);
        (oir as (evento: unknown) => void)(evento);
      });
      return deVerdad(cual, oir);
    });
    const teclado = (screenY: number | null) =>
      act(async () =>
        oyentes.get(screenY === null ? 'keyboardDidHide' : 'keyboardDidShow')!({
          endCoordinates: { screenY, screenX: 0, width: 320, height: 250 },
        }),
      );
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3] });
    abrir(id, 'estudio');
    await pulsar(pasaje.leerlo);
    await elTexto('t1 JHN 3', 3);
    // Caben los dos: solo se quita el camino.
    await teclado(520);
    expect(screen.queryByRole('button', { name: paradas.idea.nombre })).toBeNull();
    expect(noSeLee('t1 JHN 3', 3)).toBe(false);
    // En uno pequeño no caben: el pasaje espera.
    await teclado(315);
    expect(noSeLee('t1 JHN 3', 3)).toBe(true);
    await teclado(null);
    expect(noSeLee('t1 JHN 3', 3)).toBe(false);
    expect(boton(paradas.idea.nombre)).toBeTruthy();
  });

  it('sin pasaje lleva a elegirlo, guardando antes lo escrito', async () => {
    const id = await yaPreparada(VACIA);
    abrir(id, 'estudio');
    await escribir(estudio.apuntes.titulo, 'Una idea suelta');
    await pulsar(pasaje.elegir);
    await waitFor(() => expect(alIr).toHaveBeenCalledWith('pasaje'));
    expect((await comoQuedo(id)).estudio.apuntes).toBe('Una idea suelta');
  });
});

describe('la idea', () => {
  it('en una frase, y para qué; se guarda al pasar al bosquejo', async () => {
    const id = await yaPreparada({ ...VACIA, bloques: [bloque('a')] });
    abrir(id, 'idea');
    await escribir(estudio.preguntas.deQueHabla, 'De nacer');
    await escribir(laIdea.titulo, 'Se nace, no se mejora');
    await escribir(laIdea.haga, 'pida ayuda');
    await pulsar(paradas.bosquejo.seguir);
    await waitFor(() => expect(alIr).toHaveBeenCalledWith('bosquejo'));
    expect(await comoQuedo(id)).toMatchObject({
      idea: 'Se nace, no se mejora',
      proposito: { sepa: '', sienta: '', haga: 'pida ayuda' },
      estudio: { respuestas: [{ pregunta: 'deQueHabla', texto: 'De nacer' }] },
      // Lo de las demás paradas no se toca.
      bloques: [{ id: 'a' }],
    });
  });

  it('si el teléfono no deja guardar, se dice, lo escrito se queda y a la segunda sale', async () => {
    const id = await yaPreparada(VACIA);
    abrir(id, 'idea');
    await titulo(paradas.idea.nombre);
    const sinSitio = noDejaGuardar();
    await escribir(laIdea.titulo, 'Lo que costó escribir');
    await pulsar(comun.volver);
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(alVolver).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Lo que costó escribir')).toBeTruthy();
    sinSitio.mockRestore();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(taller.guardado)).toBeTruthy();
    await pulsar(comun.volver);
    await waitFor(() => expect(alVolver).toHaveBeenCalledTimes(1));
    expect((await comoQuedo(id)).idea).toBe('Lo que costó escribir');
  });

  it('salir sin poder guardar pregunta, y lo escrito no queda en ningún sitio', async () => {
    const id = await yaPreparada(VACIA);
    abrir(id, 'idea');
    await titulo(paradas.idea.nombre);
    noDejaGuardar();
    await escribir(laIdea.titulo, 'Sin sitio');
    await pulsar(comun.volver);
    await screen.findByText(errores.guardar);
    await pulsar(comun.volver);
    await pulsar(salida.salir);
    expect(alVolver).toHaveBeenCalledTimes(1);
    await waitFor(async () => expect(await losBorradores().listar()).toEqual([]));
    expect((await comoQuedo(id)).idea).toBe('');
  });
});

describe('los pasos', () => {
  const TRES = [paso('a', 'Leerlo', true), paso('b', 'Estudiarlo'), paso('c', 'Repasarla')];
  beforeEach(() => fingirHoy('2027-01-04T15:00:00.000Z'));
  const verPasos = (id: string) =>
    montarCon(id, (una) => (
      <PantallaPasos
        key={una.id}
        predicacion={una}
        ahora={new Date()}
        alTocar={() => undefined}
        alVolver={alVolver}
      />
    ));
  const dias = async (id: string) => {
    const { pasos: todos, diasDePasos } = await comoQuedo(id);
    return todos.map((uno) => diasDePasos.find(({ id: suyo }) => suyo === uno.id)?.dia ?? null);
  };

  it('se reparten hasta el día, y se puede volver a como estaban', async () => {
    const id = await yaPreparada({ pasos: TRES, fecha: '2027-01-10' });
    verPasos(id);
    await pulsar(pasos.repartir);
    expect(await screen.findByText(pasos.repartidos)).toBeTruthy();
    await waitFor(async () => expect(await dias(id)).toEqual([null, '2027-01-04', '2027-01-09']));
    // El que ya está hecho no pide día.
    expect(boton(/: Leerlo$/)).toBeNull();
    expect(boton('Hoy. Cambiar el día: Estudiarlo')).toBeTruthy();
    await pulsar(pasos.comoAntes);
    await waitFor(async () => expect(await dias(id)).toEqual([null, null, null]));
  });

  it('el día de uno se pone y se quita de un toque', async () => {
    const id = await yaPreparada({ pasos: TRES, fecha: '2027-01-10' });
    verPasos(id);
    await pulsar(pasos.ponerDiaA.replace('{{paso}}', 'Repasarla'));
    tocarDia('2027-01-08');
    await waitFor(async () => expect(await dias(id)).toEqual([null, null, '2027-01-08']));
    await pulsar('El viernes. Cambiar el día: Repasarla');
    await pulsar(pasos.quitarDia);
    await waitFor(async () => expect(await dias(id)).toEqual([null, null, null]));
  });

  it('del día que ya pasó no se dice nada', async () => {
    const id = await yaPreparada({
      pasos: TRES,
      fecha: '2027-01-10',
      diasDePasos: [{ id: 'b', dia: '2027-01-02' }],
    });
    verPasos(id);
    expect(await screen.findByLabelText('Ponerle un día: Estudiarlo')).toBeTruthy();
    expect(screen.queryByText(/2 de enero|2 ene/)).toBeNull();
  });

  it('se marcan, se corrigen, se añaden y se quitan, y los demás conservan su día', async () => {
    const id = await yaPreparada({
      pasos: TRES,
      fecha: '2027-01-10',
      diasDePasos: [{ id: 'c', dia: '2027-01-08' }],
    });
    verPasos(id);
    await marcar(/^Estudiarlo$/);
    const lineas = () => screen.getAllByLabelText(pasos.uno);
    await act(async () => void fireEvent.changeText(lineas()[2]!, 'Repasarla con Marta'));
    await pulsar(pasos.anadir);
    await act(async () => void fireEvent.changeText(lineas().at(-1)!, 'Pedir el proyector'));
    await pulsar(comun.volver);
    await waitFor(() => expect(alVolver).toHaveBeenCalledTimes(1));
    expect((await comoQuedo(id)).pasos).toMatchObject([
      { texto: 'Leerlo', hecho: true },
      { texto: 'Estudiarlo', hecho: true },
      { texto: 'Repasarla con Marta', hecho: false },
      { texto: 'Pedir el proyector', hecho: false },
    ]);
    expect(await dias(id)).toEqual([null, null, '2027-01-08', null]);
  });

  it('sin fecha no se reparten, y se dice cuándo se podrá', async () => {
    const id = await yaPreparada({ pasos: TRES, fecha: null, hora: null });
    verPasos(id);
    expect(await screen.findByText(pasos.sinFecha)).toBeTruthy();
    expect(boton(pasos.repartir)).toBeNull();
  });

  it('si en otro teléfono se marca uno mientras se mira, se ven los dos cambios', async () => {
    const id = await yaPreparada({ pasos: TRES, fecha: '2027-01-10' });
    verPasos(id);
    await marcable(/^Repasarla$/);
    const { id: _, creadoEn: __, actualizadoEn: ___, ...habia } = await comoQuedo(id);
    await elRepositorio().guardar({
      id,
      contenido: { ...habia, pasos: [TRES[0]!, { ...TRES[1]!, hecho: true }, TRES[2]!] },
    });
    await marcar(/^Repasarla$/);
    await waitFor(async () =>
      expect((await comoQuedo(id)).pasos.map(({ hecho }) => hecho)).toEqual([true, true, true]),
    );
  });
});

it.each(['pasaje', 'estudio', 'idea'] as const)(
  'en «%s» todo tiene nombre, papel y sitio',
  async (parada) => {
    await unaNota('Vino de noche', { libro: 'JHN', capitulo: 3, versiculoInicio: 2 });
    const id = await yaPreparada({ ...VACIA, pasajes: [juan3] });
    abrir(id, parada);
    await titulo(paradas[parada].nombre);
    if (parada === 'pasaje') await marcable(/Vino de noche/);
    const todos = interactivosDe(screen.UNSAFE_root);
    expect(todos.length).toBeGreaterThan(0);
    expect(sinNombre(todos)).toEqual([]);
    expect(sinRol(todos)).toEqual([]);
    expect(demasiadoPequenos(todos)).toEqual([]);
  },
);
