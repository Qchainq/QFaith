// La Ayuda: que se pueda leer entera, que lo que dice sea verdad y que escribirnos no
// lleve nada que no se vea.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking, Share } from 'react-native';

import { DIAS_DE_GRACIA } from '@modules/perfil/models/perfil';
import { DIAS_DE_PAPELERA } from '@shared/database/tipos';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { interactivosDe } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';

import { TEMAS } from '../models/ayuda';
import { AyudaContenedor } from '../screens/AyudaContenedor';
import { enlaceDeCorreo } from '../use-cases/enlaceDeCorreo';

const { titulo, temas, preguntas, contacto } = es.ayuda;
const CORREO = 'ayuda@ejemplo.invalid';

const mockCopiar = jest.fn(async (_texto: string) => true);
jest.mock('expo-clipboard', () => ({ setStringAsync: (texto: string) => mockCopiar(texto) }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.2.3' } },
}));

const alVolver = jest.fn();
const montar = (correo: string | null = CORREO) =>
  renderizar(<AyudaContenedor correo={correo} alVolver={alVolver} />);
const pulsar = async (nombre: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};
const boton = (nombre: string) => screen.queryByRole('button', { name: nombre });
let abrir: jest.SpyInstance;
beforeEach(() => {
  mockCopiar.mockClear();
  alVolver.mockClear();
  abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

/** Lo que recibe la aplicación de correo. */
const elCorreo = () => {
  const [enlace] = abrir.mock.calls[0] as [string];
  const [para, resto = ''] = enlace.slice('mailto:'.length).split('?');
  const [asunto, cuerpo] = resto
    .split('&')
    .map((parte) => decodeURIComponent(parte.slice(parte.indexOf('=') + 1)));
  return { para, asunto, cuerpo };
};

describe('las preguntas', () => {
  it('están todas, por temas, y cada una se abre y se cierra', async () => {
    montar();
    expect(screen.getByRole('header', { name: titulo })).toBeTruthy();
    // La que más se hace está contestada antes de preguntarla.
    expect(screen.getByText(preguntas.quienLee.respuesta)).toBeTruthy();
    await pulsar(preguntas.quienLee.pregunta);
    for (const { id, preguntas: suyas } of TEMAS) {
      expect(screen.getByText(temas[id])).toBeTruthy();
      for (const una of suyas) {
        const { pregunta, respuesta } = preguntas[una];
        expect(boton(pregunta)?.props.accessibilityState).toMatchObject({ expanded: false });
        expect(screen.queryByText(respuesta)).toBeNull();
        await pulsar(pregunta);
        expect(boton(pregunta)?.props.accessibilityState).toMatchObject({ expanded: true });
        expect(screen.getByText(respuesta)).toBeTruthy();
      }
    }
    await pulsar(preguntas.arca.pregunta);
    expect(screen.queryByText(preguntas.arca.respuesta)).toBeNull();
    // Abrir una no cierra las demás: se pueden leer dos a la vez.
    expect(screen.getByText(preguntas.ia.respuesta)).toBeTruthy();
  });

  it('se vuelve', async () => {
    montar();
    await pulsar('Volver');
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['es', es],
    ['en', en],
  ])('en %s, los sitios a los que mandan se llaman así', (_idioma, textos) => {
    const nombres = new Set<string>();
    const recorrer = (valor: unknown): void => {
      if (typeof valor === 'string') nombres.add(valor);
      else Object.values(valor as object).forEach(recorrer);
    };
    const { ayuda, ...lasPantallas } = textos;
    recorrer(lasPantallas);

    const citados = Object.values(ayuda.preguntas).flatMap(({ respuesta }) =>
      [...respuesta.matchAll(/[«“](.+?)[»”]/g)].map(([, nombre]) => nombre),
    );
    expect(citados.length).toBeGreaterThanOrEqual(6);
    expect(citados.filter((nombre) => !nombres.has(nombre ?? ''))).toEqual([]);

    // Y los plazos son los que se aplican.
    expect(ayuda.preguntas.borrado.respuesta).toContain(` ${DIAS_DE_PAPELERA} `);
    expect(ayuda.preguntas.eliminar.respuesta).toContain(` ${DIAS_DE_GRACIA} `);
  });
});

describe('hablar con alguien ahora', () => {
  const { ahora } = es.ayuda;
  let compartir: jest.SpyInstance;
  beforeEach(() => {
    compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
  });

  it('es lo primero, y dice antes que nada qué hacer si hay peligro', async () => {
    montar();
    expect(interactivosDe(screen.UNSAFE_root).map(({ nombre }) => nombre)[1]).toBe(ahora.titulo);
    await pulsar(ahora.titulo);
    const [primero, segundo] = [ahora.peligro.titulo, ahora.persona.titulo].map((cual) =>
      JSON.stringify(screen.toJSON()).indexOf(cual),
    );
    expect(primero).toBeGreaterThan(0);
    expect(segundo).toBeGreaterThan(primero ?? 0);
    // Aquí no hay nadie al otro lado, y no se deja creer que sí.
    expect(screen.getByText(ahora.nadieLee)).toBeTruthy();
    await pulsar('Cerrar');
    expect(screen.queryByText(ahora.nadieLee)).toBeNull();
  });

  it('abre un mensaje ya empezado, y si no se puede dice qué hacer', async () => {
    montar();
    await pulsar(ahora.titulo);
    await pulsar(ahora.escribir);
    expect(compartir).toHaveBeenCalledWith({ message: ahora.mensaje });
    expect(screen.queryByText(ahora.sinEscribir)).toBeNull();

    compartir.mockRejectedValue(new Error('sin menú'));
    await pulsar(ahora.escribir);
    expect(await screen.findByText(ahora.sinEscribir)).toBeTruthy();
  });
});

describe('escribirnos', () => {
  it('sin nadie al otro lado no se ofrece, y las respuestas siguen ahí', () => {
    montar(null);
    expect(screen.queryByText(contacto.titulo)).toBeNull();
    expect(boton(contacto.motivos.error)).toBeNull();
    expect(boton(preguntas.olvide.pregunta)).toBeTruthy();
  });

  it.each(['pregunta', 'idea'] as const)('%s: un correo en blanco, con su asunto', async (cual) => {
    montar();
    await pulsar(contacto.motivos[cual]);
    expect(elCorreo()).toEqual({ para: CORREO, asunto: contacto.asuntos[cual], cuerpo: '' });
  });

  it('un error lleva la versión y el sistema, y nada de la persona', async () => {
    montar();
    await pulsar(contacto.motivos.error);
    const { asunto, cuerpo = '' } = elCorreo();
    expect(asunto).toBe(contacto.asuntos.error);
    expect(cuerpo).toMatch(/¿Qué ha pasado\?\n\n\nAgenda de Líder 1\.2\.3 · iOS \S+$/);
    expect(cuerpo).not.toMatch(/@|usuario/);
  });

  it('en un teléfono sin correo, se da la dirección y se puede copiar', async () => {
    abrir.mockRejectedValue(new Error('nadie abre mailto'));
    montar();
    expect(screen.queryByText(new RegExp(CORREO))).toBeNull();
    await pulsar(contacto.motivos.idea);
    expect(await screen.findByText(new RegExp(`Puedes escribirnos a ${CORREO}`))).toBeTruthy();

    mockCopiar.mockRejectedValueOnce(new Error('no hay portapapeles'));
    await pulsar(contacto.copiar);
    expect(await screen.findByText(contacto.sinCopiar)).toBeTruthy();
    expect(boton(contacto.copiada)).toBeNull();

    await pulsar(contacto.copiar);
    expect(await screen.findByRole('button', { name: contacto.copiada })).toBeTruthy();
    expect(mockCopiar).toHaveBeenLastCalledWith(CORREO);
    expect(screen.queryByText(contacto.sinCopiar)).toBeNull();
  });
});

it('el enlace aguanta acentos, espacios y símbolos', () => {
  const enlace = enlaceDeCorreo({ para: CORREO, asunto: 'Sí & no', cuerpo: 'Uno\ndos?' });
  expect(enlace).toBe(`mailto:${CORREO}?subject=S%C3%AD%20%26%20no&body=Uno%0Ados%3F`);
});
