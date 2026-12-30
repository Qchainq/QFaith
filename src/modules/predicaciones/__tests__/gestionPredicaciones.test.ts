// Qué se guarda, en qué grupo va cada una y qué se junta cuando algo cambió por otro lado.
import { esErrorApp } from '@shared/errores/erroresApp';
import { esquemaPasos } from '@shared/services/contenido/lider';

import {
  LARGO_DE_LA_IDEA,
  LARGO_DEL_BOSQUEJO,
  LARGO_DEL_LUGAR,
  LARGO_DEL_TITULO,
  tallerVacio,
  type BorradorPredicacion,
  type ContenidoPredicacion,
  type Predicacion,
} from '../models/predicacion';
import { enTrozos, LO_QUE_CABE } from '../use-cases/bosquejo';
import {
  guardarPasos,
  paraOtraVez,
  prepararContenido,
  repartir,
  yaSeDio,
} from '../use-cases/gestionPredicaciones';
import { juntarPasos, trasNoGuardar, type Pasos } from '../use-cases/pasos';

const paso = (id: string, texto = id, hecho = false) => ({ id, texto, hecho });

const BORRADOR: BorradorPredicacion = {
  titulo: 'El buen pastor',
  clase: 'predicacion',
  fecha: '2027-01-10',
  hora: '11:00',
  lugar: 'Salón de arriba',
  pasajes: [{ libro: 'JHN', capitulo: 10, versiculoInicio: 11, versiculoFin: null }],
  idea: 'Conoce a cada una',
  bosquejo: 'I. Las llama\nII. Las guía',
  pasos: [paso('a', 'Leerlo', true), paso('b', 'Repasarlo')],
  aviso: 60,
};
const una = (cambio: Partial<Predicacion> = {}): Predicacion => ({
  ...BORRADOR,
  ...tallerVacio(),
  id: 'p1',
  creadoEn: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
  ...cambio,
});

/** La clave del texto con el que se dice que algo no vale. */
const queDice = (hacer: () => unknown): string | null => {
  try {
    hacer();
    return null;
  } catch (causa) {
    return esErrorApp(causa) ? causa.claveMensaje : 'otro';
  }
};

describe('lo que se guarda', () => {
  it('sin día no hay hora ni aviso, aunque se hubieran puesto', () => {
    expect(prepararContenido({ ...BORRADOR, fecha: null })).toMatchObject({
      fecha: null,
      hora: null,
      aviso: null,
      titulo: 'El buen pastor',
    });
    expect(prepararContenido(BORRADOR)).toMatchObject({ hora: '11:00', aviso: 60 });
  });

  it('el identificador no va dentro de lo escrito', () => {
    expect(prepararContenido({ ...BORRADOR, id: 'p1' })).not.toHaveProperty('id');
  });

  it('dice qué falta o qué sobra, y cabe justo lo que cabe', () => {
    const con = (cambio: Partial<BorradorPredicacion>) =>
      queDice(() => prepararContenido({ ...BORRADOR, ...cambio }));
    expect(con({ titulo: '  ' })).toBe('predicaciones.errores.sinTitulo');
    expect(con({ titulo: 'a'.repeat(LARGO_DEL_TITULO + 1) })).toBe(
      'predicaciones.errores.tituloLargo',
    );
    expect(con({ lugar: 'a'.repeat(LARGO_DEL_LUGAR + 1) })).toBe(
      'predicaciones.errores.lugarLargo',
    );
    expect(con({ idea: 'a'.repeat(LARGO_DE_LA_IDEA + 1) })).toBe('predicaciones.errores.ideaLarga');
    expect(con({ bosquejo: 'a'.repeat(LARGO_DEL_BOSQUEJO + 1) })).toBe(
      'predicaciones.errores.bosquejoLargo',
    );
    expect(
      con({
        titulo: 'a'.repeat(LARGO_DEL_TITULO),
        lugar: 'a'.repeat(LARGO_DEL_LUGAR),
        idea: 'a'.repeat(LARGO_DE_LA_IDEA),
        bosquejo: 'a'.repeat(LARGO_DEL_BOSQUEJO),
      }),
    ).toBeNull();
  });
});

describe('¿ya se dio?', () => {
  const a = (hora: string): Date => new Date(`2027-01-10T${hora}:00.000-05:00`);

  it('con hora, cuando llega; sin ella, al acabar el día', () => {
    const conHora = { fecha: '2027-01-10', hora: '11:00' };
    expect(yaSeDio(conHora, a('10:59'))).toBe(false);
    expect(yaSeDio(conHora, a('11:00'))).toBe(true);
    const deTodoElDia = { fecha: '2027-01-10', hora: null };
    expect(yaSeDio(deTodoElDia, a('23:59'))).toBe(false);
    expect(yaSeDio(deTodoElDia, new Date('2027-01-11T00:00:00.000-05:00'))).toBe(true);
  });

  it('sin fecha, nunca', () => {
    expect(yaSeDio({ fecha: null, hora: null }, a('10:00'))).toBe(false);
  });
});

it('los tres grupos, cada uno en su orden', () => {
  const todas = [
    una({ id: 'febrero', fecha: '2027-02-07' }),
    una({ id: 'enero-tarde', hora: '18:00' }),
    una({ id: 'idea-vieja', fecha: null, hora: null }),
    una({ id: 'noviembre', fecha: '2026-11-01' }),
    una({ id: 'enero-manana', hora: '09:00' }),
    una({ id: 'idea-nueva', fecha: null, hora: null, creadoEn: '2026-12-20T10:00:00.000Z' }),
    una({ id: 'diciembre', fecha: '2026-12-13' }),
    una({ id: 'enero-sin-hora', hora: null }),
  ];
  const { vienen, sinFecha, yaDadas } = repartir(todas, new Date('2026-12-29T15:00:00.000Z'));
  const ids = (unas: readonly Predicacion[]) => unas.map(({ id }) => id);
  expect(ids(vienen)).toEqual(['enero-sin-hora', 'enero-manana', 'enero-tarde', 'febrero']);
  expect(ids(sinFecha)).toEqual(['idea-nueva', 'idea-vieja']);
  expect(ids(yaDadas)).toEqual(['diciembre', 'noviembre']);
});

it('para otra vez: lo mismo, sin fecha y con los pasos por hacer', () => {
  const antes = una();
  const nueva = paraOtraVez(antes, new Date('2026-12-29T15:00:00.000Z'));
  expect(nueva).toMatchObject({
    titulo: antes.titulo,
    lugar: antes.lugar,
    pasajes: antes.pasajes,
    idea: antes.idea,
    bosquejo: antes.bosquejo,
    fecha: null,
    hora: null,
    aviso: null,
  });
  expect(nueva.pasos.map(({ texto, hecho }) => [texto, hecho])).toEqual([
    ['Leerlo', false],
    ['Repasarlo', false],
  ]);
  // Son otros pasos: marcar los de una no puede confundirse con los de la otra.
  expect(nueva.pasos.map(({ id }) => id)).not.toEqual(['a', 'b']);
  expect(antes.pasos[0]?.hecho).toBe(true);
});

describe('juntar los pasos', () => {
  const antes: Pasos = [paso('a'), paso('b'), paso('c')];

  it('si aquí no se ha cambiado nada, como estén guardados', () => {
    const guardados = [paso('a', 'a', true), paso('d')];
    expect(juntarPasos({ antes, ahora: antes }, guardados)).toBe(guardados);
  });

  it('lo que se marca aquí y lo que se corrige allí se quedan los dos', () => {
    const ahora = [paso('a', 'a', true), paso('b'), paso('c')];
    const guardados = [paso('a', 'corregido'), paso('b', 'b', true), paso('c')];
    expect(juntarPasos({ antes, ahora }, guardados)).toEqual([
      paso('a', 'corregido', true),
      paso('b', 'b', true),
      paso('c'),
    ]);
  });

  it('lo quitado aquí se va, lo quitado allí también, y lo añadido se queda', () => {
    const ahora = [paso('b'), paso('nuevo'), paso('c')];
    const guardados = [paso('a'), paso('b'), paso('de-alli')];
    expect(juntarPasos({ antes, ahora }, guardados)).toEqual([
      paso('b'),
      paso('nuevo'),
      paso('de-alli'),
    ]);
  });

  it('lo que se estaba corrigiendo no se pierde aunque allí se quitara', () => {
    const ahora = [paso('a'), paso('b', 'otra cosa'), paso('c')];
    expect(juntarPasos({ antes, ahora }, [paso('a'), paso('c')])).toEqual(ahora);
  });

  it('si no se guardó, nada parece hecho ni quitado, y lo escrito sigue', () => {
    const escritos = [paso('a', 'a', true), paso('b', 'corregido', true), paso('n', 'nuevo', true)];
    expect(trasNoGuardar(antes, escritos)).toEqual([
      paso('a'),
      paso('b', 'corregido'),
      paso('c'),
      paso('n', 'nuevo'),
    ]);
  });
});

describe('guardar los pasos', () => {
  const guardada = una();
  const cambio = {
    antes: guardada.pasos,
    ahora: guardada.pasos.map((este) => ({ ...este, hecho: true })),
  };

  it('no toca nada más, aunque lo demás haya cambiado desde que se abrió', async () => {
    const vigente = una({ bosquejo: 'Otro, escrito en la tableta', lugar: 'Patio' });
    const escribir = jest.fn(async (id: string, contenido: ContenidoPredicacion) => ({
      ...vigente,
      ...contenido,
      id,
    }));
    await guardarPasos({ obtener: async () => vigente, escribir }, 'p1', cambio);
    expect(escribir).toHaveBeenCalledWith('p1', { ...vigente, pasos: cambio.ahora });
  });

  it('si ya no está, se dice y no se vuelve a crear', async () => {
    const escribir = jest.fn();
    const causa: unknown = await guardarPasos(
      { obtener: async () => null, escribir },
      'p1',
      cambio,
    ).catch((error: unknown) => error);
    expect(esErrorApp(causa) && causa.claveMensaje).toBe('notificaciones.apertura.noExiste');
    expect(escribir).not.toHaveBeenCalled();
  });
});

describe('un bosquejo en trozos', () => {
  it('se parte por las líneas en blanco, y lo demás queda como se escribió', () => {
    expect(enTrozos('I. Uno\n   a) dentro\n\n \n   II. Dos\n\n')).toEqual([
      'I. Uno\n   a) dentro',
      '   II. Dos',
    ]);
    expect(enTrozos('')).toEqual([]);
  });

  it('varias páginas de corrido: ninguna pieza es enorme y no se pierde ni una palabra', () => {
    const palabras = Array.from({ length: 6_000 }, (_, i) => `palabra${i}`);
    const deCorrido = palabras.join(' ');
    const conLineas = palabras.join('\n');
    for (const largo of [deCorrido, conLineas]) {
      const trozos = enTrozos(largo);
      expect(Math.max(...trozos.map(({ length }) => length))).toBeLessThanOrEqual(LO_QUE_CABE);
      expect(trozos.flatMap((trozo) => trozo.split(/\s+/))).toEqual(palabras);
    }
  });
});

it('lo juntado sigue siendo una lista de pasos que se puede guardar', () => {
  expect(
    esquemaPasos.safeParse(juntarPasos({ antes: [], ahora: [paso('x')] }, [paso('y')])).success,
  ).toBe(true);
});
