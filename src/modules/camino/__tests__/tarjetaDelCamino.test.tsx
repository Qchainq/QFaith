// La tarjeta de Inicio en todos sus estados.
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { Pendiente } from '@modules/borradores/models/borrador';
import { metaDePrueba } from '@modules/metas/__tests__/metaDePrueba';
import { cita, persona } from '@modules/personas/__tests__/deEjemplo';
import { claveDeReflexion } from '@modules/reflexion/models/clave';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { TarjetaDelCamino, type PropsTarjetaDelCamino } from '../components/TarjetaDelCamino';
import { alPasar, alSaltar, sinAndar } from '../models/andado';
import type { CaminoDeHoy } from '../models/camino';
import { quienesHoy } from '../use-cases/quienesHoy';
import { caminoDe, HOY, lectura, renglon, vaPor } from './hoyDePrueba';

afterEach(() => usarIdioma('es'));

const montar = (camino: CaminoDeHoy | undefined, mas: Partial<PropsTarjetaDelCamino> = {}) => {
  const acciones = { alComenzar: jest.fn(), alPersonalizar: jest.fn(), alSeguir: jest.fn() };
  renderizar(<TarjetaDelCamino camino={camino} aMedias={[]} {...acciones} {...mas} />);
  return acciones;
};
const boton = (name: string | RegExp) => screen.getByRole('button', { name });

it('dice qué hay, cuánto lleva, y se empieza por donde se quiera', () => {
  const { alComenzar, alPersonalizar } = montar(caminoDe({ ritmo: 'breve' }));
  expect(screen.getByRole('header', { name: es.camino.titulo })).toBeTruthy();
  expect(screen.getByText('Dedica 4 minutos a estar con Dios.')).toBeTruthy();
  expect(screen.getByText('3 pasos · 4 min')).toBeTruthy();
  expect(boton(/^Lee\. .+ · 1 min$/)).toBeTruthy();
  expect(boton(`Reflexiona. ${es.camino.detalle.estePasaje}`)).toBeTruthy();

  fireEvent.press(boton(es.camino.comenzar));
  expect(alComenzar).toHaveBeenLastCalledWith();
  fireEvent.press(boton(/^Ora\. /));
  expect(alComenzar).toHaveBeenLastCalledWith(1);
  fireEvent.press(boton(es.camino.personalizarNombre));
  expect(alPersonalizar).toHaveBeenCalledTimes(1);
});

it('a medio camino marca lo hecho y dice lo que queda, sin reñir', () => {
  montar(caminoDe({ ritmo: 'breve', andado: alPasar(sinAndar(HOY), 'lee') }));
  expect(screen.getByText('2 pasos · 3 min')).toBeTruthy();
  expect(screen.getByText(es.camino.frase.empezado)).toBeTruthy();
  expect(boton(/^Lee\. /).props.accessibilityValue).toEqual({ text: es.camino.hecho });
  expect(boton(/^Ora\. /).props.accessibilityValue?.text).toBeUndefined();
  expect(boton(es.camino.seguir)).toBeTruthy();
});

it('acabado se queda pequeño y en calma, y se puede volver a un paso', () => {
  const andado = ['lee', 'ora', 'reflexiona'].reduce(alPasar, sinAndar(HOY));
  const { alComenzar } = montar(caminoDe({ andado }));
  expect(screen.getByText(es.camino.frase.acabado)).toBeTruthy();
  expect(screen.queryByRole('button', { name: es.camino.seguir })).toBeNull();
  expect(screen.queryByText(/pasos? ·/)).toBeNull();
  fireEvent.press(boton(/^Reflexiona\. /));
  expect(alComenzar).toHaveBeenLastCalledWith(2);
});

it('a quien dejó alguno se le dice que es suficiente', () => {
  const andado = ['lee', 'ora'].reduce(alPasar, alSaltar(sinAndar(HOY), 'reflexiona'));
  montar(caminoDe({ andado }));
  expect(screen.getByText(es.camino.frase.suficiente)).toBeTruthy();
});

it('lo del plan dice qué toca o, a medias, por dónde se va', () => {
  const deHoy = [lectura('p1:3', 'Génesis 3–4')];
  montar(caminoDe({ deHoy, porDondeVan: new Map([['p1:3', vaPor(3)]]) }));
  expect(boton('Lee. Génesis 3–4 · 7 min')).toBeTruthy();
  expect(boton(/^Reflexiona\. Escribe qué significa para tu día .+\d/)).toBeTruthy();
  screen.unmount();
  const aMedias = new Map([['p1:3', vaPor(4, { aMedias: true, minutos: 3 })]]);
  montar(caminoDe({ deHoy, porDondeVan: aMedias }));
  expect(boton('Lee. Sigue en Génesis 4 · 3 min')).toBeTruthy();
});

it('sin saber cuánto lleva no se inventa', () => {
  montar(caminoDe({ deHoy: [lectura('p1:3', 'La paciencia')] }));
  expect(screen.getByText(es.camino.frase.sinMinutos)).toBeTruthy();
  expect(screen.getByText('3 pasos')).toBeTruthy();
});

it('dice para qué meta cuenta un paso, hasta que está hecho', () => {
  const metas = [metaDePrueba({ clase: 'diario', titulo: '' })];
  const suya = `Para tu meta: ${es.metas.clases.diario}`;
  montar(caminoDe({ metas }));
  expect(screen.getAllByText(/^Para tu meta/)).toHaveLength(1);
  expect(boton(`Reflexiona. ${es.camino.detalle.estePasaje}. ${suya}`)).toBeTruthy();
  screen.unmount();
  montar(caminoDe({ metas, reflexionado: true }));
  expect(screen.queryByText(suya)).toBeNull();
});

describe('con alguien hoy', () => {
  const cafe = renglon('cita', 'Café', { hora: '17:00' });
  const con = (seNombran: boolean) =>
    caminoDe({
      pasos: ['atiende'],
      deHoy: [cafe],
      seNombran,
      quienes: quienesHoy([cafe], [cita('Café', ['Marta'])], [persona('Marta Ruiz')], 'es'),
    });

  it('dice con quién y a qué hora', () => {
    montar(con(true));
    expect(boton('Acompaña. Hoy te ves con Marta Ruiz · 17:00')).toBeTruthy();
    expect(screen.getByText(es.camino.frase.soloAtender)).toBeTruthy();
  });

  it('si quitó a las personas de Inicio, ni quién es ni cómo se llama la cita', () => {
    montar(con(false));
    expect(boton('Acompaña. Hoy te ves con alguien · 17:00')).toBeTruthy();
    expect(screen.queryByText(/Marta|Café/)).toBeNull();
  });
});

it('sin ningún paso ofrece poner alguno, y nada más', () => {
  const { alPersonalizar } = montar(caminoDe({ pasos: ['atiende'] }));
  expect(screen.getByText(es.camino.frase.vacio)).toBeTruthy();
  expect(screen.queryByRole('button', { name: es.camino.comenzar })).toBeNull();
  fireEvent.press(boton(es.camino.personalizar));
  expect(alPersonalizar).toHaveBeenCalledTimes(1);
});

it('mientras se prepara guarda el sitio y no ofrece empezar', () => {
  montar(undefined);
  expect(screen.getByText(es.camino.llegando)).toBeTruthy();
  expect(screen.queryByRole('button', { name: es.camino.comenzar })).toBeNull();
});

describe('lo que quedó a medias', () => {
  const diario: Pendiente = { tipo: 'journal_entries', clave: 'nuevo' };
  const oracion: Pendiente = { tipo: 'prayers', clave: 'nuevo' };

  it('una sola se sigue de un toque', () => {
    const { alSeguir } = montar(caminoDe(), { aMedias: [diario] });
    fireEvent.press(boton(es.borradores.seguir.journal_entries));
    expect(alSeguir).toHaveBeenCalledWith(diario);
  });

  it('una reflexión se llama reflexión, aunque se guarde en el diario', () => {
    const clave = claveDeReflexion({ de: 'semana' });
    montar(caminoDe(), { aMedias: [{ ...diario, clave }] });
    expect(boton(es.borradores.seguir.reflexion)).toBeTruthy();
    expect(screen.queryByText(es.borradores.seguir.journal_entries)).toBeNull();
  });

  it('de varias se dice cuántas son, y se ven al tocarlo', () => {
    const { alSeguir } = montar(caminoDe(), { aMedias: [diario, oracion] });
    expect(screen.queryByText(es.borradores.seguir.prayers)).toBeNull();
    fireEvent.press(boton('Tienes 2 cosas a medio escribir'));
    fireEvent.press(boton(es.borradores.seguir.prayers));
    expect(alSeguir).toHaveBeenCalledWith(oracion);
  });
});

it('la invitación va con el camino, también cuando no hay nada a medias', () => {
  montar(caminoDe(), { invitacion: <Text>¿Qué te gustaría cuidar?</Text> });
  expect(screen.getByText('¿Qué te gustaría cuidar?')).toBeTruthy();
});

it('en inglés', async () => {
  await usarIdioma('en');
  montar(caminoDe({ ritmo: 'breve' }));
  expect(screen.getByRole('header', { name: en.camino.titulo })).toBeTruthy();
  expect(screen.getByText('Take 4 minutes to be with God.')).toBeTruthy();
  expect(screen.getByText('3 steps · 4 min')).toBeTruthy();
  expect(boton(en.camino.comenzar)).toBeTruthy();
});
