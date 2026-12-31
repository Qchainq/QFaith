// Lo que se ve en el taller, lo que se guarda, y cómo se junta con lo que haya.
import { esErrorApp } from '@shared/errores/erroresApp';
import { esLoMismo, juntarLista } from '@shared/services/contenido/juntar';
import {
  LARGO_DEL_BOSQUEJO,
  MAXIMO_DE_BLOQUES,
  MAXIMO_DE_ENSAYOS,
} from '@shared/services/contenido/predicacion';

import {
  esquemaContenidoPredicacion,
  esquemaDePartesEscritas,
  esquemaDeTeachings,
  LARGO_DEL_TITULO,
  tallerVacio,
  type Taller,
} from '../models/predicacion';
import {
  BLOQUE_DE_ANTES,
  bloquesDe,
  comprobarTaller,
  contenidoDe,
  estaCasiLleno,
  juntarTaller,
  loQueCabe,
  sinLoVacio,
  tallerDe,
} from '../use-cases/taller';
import { bloque, paso, predicacion } from './predicacionDePrueba';

const queDice = (hacer: () => unknown): string | null => {
  try {
    hacer();
    return null;
  } catch (causa) {
    return esErrorApp(causa) ? causa.claveMensaje : 'otro';
  }
};

describe('lo que se guardó antes de que hubiera taller', () => {
  /** Tal como la guardaba la versión anterior. */
  const deAntes = {
    titulo: 'El buen pastor',
    clase: 'predicacion',
    fecha: '2026-11-01',
    hora: null,
    lugar: '',
    pasajes: [],
    idea: '',
    bosquejo: 'I. Las llama\nII. Las guía',
    pasos: [paso('a')],
    aviso: null,
  };

  it('se abre entera, y su bosquejo se ve en un bloque libre', () => {
    const leida = esquemaContenidoPredicacion.parse(deAntes);
    expect(leida).toEqual({ ...deAntes, ...tallerVacio() });
    expect(esquemaDeTeachings.parse(deAntes)).toEqual(leida);
    expect(tallerDe(leida).bloques).toEqual([
      expect.objectContaining({ id: BLOQUE_DE_ANTES, clase: 'libre', texto: deAntes.bosquejo }),
    ]);
  });

  it('sin tocar los bloques, el bosquejo se queda donde lo ve la versión anterior', () => {
    const leida = esquemaContenidoPredicacion.parse(deAntes);
    const guardada = contenidoDe({ ...tallerDe(leida), idea: 'Otra' }, leida);
    expect(guardada).toMatchObject({ bosquejo: deAntes.bosquejo, bloques: [], idea: 'Otra' });
  });

  it('al tocarlos pasa a ser un bloque más, y no sale dos veces', () => {
    const leida = esquemaContenidoPredicacion.parse(deAntes);
    const taller = tallerDe(leida);
    const guardada = contenidoDe(
      { ...taller, bloques: [bloque('nuevo'), ...taller.bloques] },
      leida,
    );
    expect(guardada.bosquejo).toBe('');
    expect(bloquesDe(guardada).map(({ texto }) => texto)).toEqual(['nuevo', deAntes.bosquejo]);
  });

  it('lo que esa versión escriba después se ve al final, sin tapar los bloques', () => {
    const una = predicacion({
      bloques: [bloque('uno'), bloque(BLOQUE_DE_ANTES)],
      bosquejo: 'escrito en el teléfono viejo',
    });
    const bloques = bloquesDe(una);
    expect(bloques.map(({ texto }) => texto)).toEqual([
      'uno',
      BLOQUE_DE_ANTES,
      'escrito en el teléfono viejo',
    ]);
    // Cada uno con su identificador, y siempre el mismo.
    expect(new Set(bloques.map(({ id }) => id)).size).toBe(3);
    expect(bloquesDe(una)).toEqual(bloques);
  });
});

it('lo del taller va y vuelve sin perder nada', () => {
  const una = predicacion({
    bloques: [bloque('uno', { minutos: 5, guia: 'abrir' })],
    diasDePasos: [{ id: 'b', dia: '2027-01-05' }],
    estudio: { respuestas: [{ pregunta: 'quienHabla', texto: 'Él' }], apuntes: 'Mirar el 9' },
  });
  const taller = tallerDe(una);
  expect(taller.pasos).toEqual([
    { ...paso('a', 'Leerlo', true), dia: null },
    { ...paso('b', 'Repasarlo'), dia: '2027-01-05' },
  ]);
  const { id: _, creadoEn: __, actualizadoEn: ___, ...contenido } = una;
  expect(contenidoDe(taller, una)).toEqual(contenido);
  expect(esquemaContenidoPredicacion.parse(contenido)).toEqual(contenido);
});

it('un paso que se quita se lleva su día, y sin fecha no hay hora ni aviso', () => {
  const una = predicacion({ diasDePasos: [{ id: 'b', dia: '2027-01-05' }] });
  const guardada = contenidoDe({ ...tallerDe(una), pasos: [], fecha: null }, una);
  expect(guardada).toMatchObject({ pasos: [], diasDePasos: [], hora: null, aviso: null });
});

describe('juntar lo de aquí con lo que hay', () => {
  const hay = tallerDe(predicacion({ bloques: [bloque('a'), bloque('b'), bloque('c')] }));
  const juntar = (ahora: Partial<Taller>, alli: Partial<Taller>, antes: Partial<Taller> = hay) =>
    juntarTaller({ antes, ahora }, { ...hay, ...alli });
  const ids = (unos: readonly { readonly id: string }[]) => unos.map(({ id }) => id).join('');

  it('lo que no se nombra se queda como esté', () => {
    const { valor, choca } = juntarTaller(
      { antes: { idea: hay.idea }, ahora: { idea: 'Nueva' } },
      { ...hay, serie: 'De allí' },
    );
    expect(choca).toBe(false);
    expect(valor).toEqual({ ...hay, serie: 'De allí', idea: 'Nueva' });
  });

  it('las dos partes de una misma respuesta no se mezclan: choca', () => {
    const con = (texto: string) => ({
      estudio: { respuestas: [{ pregunta: 'quienHabla', texto }], apuntes: '' },
    });
    expect(juntar(con('uno'), con('otro')).choca).toBe(true);
    expect(juntar(con('lo mismo'), con('lo mismo')).choca).toBe(false);
  });

  it('preguntas distintas y apuntes, cada uno por su lado', () => {
    const { valor, choca } = juntar(
      { estudio: { respuestas: [{ pregunta: 'quienHabla', texto: 'Él' }], apuntes: '' } },
      { estudio: { respuestas: [{ pregunta: 'queSeRepite', texto: 'Voz' }], apuntes: 'Algo' } },
    );
    expect(choca).toBe(false);
    expect(valor.estudio.apuntes).toBe('Algo');
    expect(valor.estudio.respuestas).toHaveLength(2);
  });

  it('el día y la hora van juntos: cambiar uno aquí y otro allí es para preguntarlo', () => {
    expect(juntar({ fecha: '2027-01-17' }, { hora: '18:00' }).choca).toBe(true);
    expect(juntar({ fecha: '2027-01-17' }, { lugar: 'Otro' }).choca).toBe(false);
  });

  it('mover aquí y escribir allí: queda movido y escrito', () => {
    const { valor, choca } = juntar(
      { bloques: [bloque('c'), bloque('a'), bloque('b')] },
      { bloques: [bloque('a'), bloque('b', { texto: 'escrito allí' }), bloque('c')] },
    );
    expect(choca).toBe(false);
    expect(ids(valor.bloques)).toBe('cab');
    expect(valor.bloques[2]?.texto).toBe('escrito allí');
  });

  it('quitar aquí lo que allí no se tocó, se quita. Si allí se estaba escribiendo, se queda', () => {
    const sinB = [bloque('a'), bloque('c')];
    expect(ids(juntar({ bloques: sinB }, { serie: 'x' }).valor.bloques)).toBe('ac');
    const escrito = [bloque('a'), bloque('b', { texto: 'mucho más' }), bloque('c')];
    expect(ids(juntar({ bloques: sinB }, { bloques: escrito }).valor.bloques)).toBe('abc');
  });

  it('el título en un sitio y los minutos en otro del mismo bloque también se juntan', () => {
    const { valor, choca } = juntar(
      { bloques: [bloque('a', { titulo: 'Las llama' }), bloque('b'), bloque('c')] },
      { bloques: [bloque('a', { minutos: 7 }), bloque('b'), bloque('c')] },
    );
    expect(choca).toBe(false);
    expect(valor.bloques[0]).toMatchObject({ titulo: 'Las llama', minutos: 7 });
  });

  it('ensayar en los dos no choca, y no pasan de los que se guardan', () => {
    const ensayo = (n: number) => ({
      fecha: `2027-01-0${n % 10}T10:0${Math.floor(n / 10)}:00.000Z`,
      segundos: n,
      porBloque: [],
    });
    const varios = (desde: number, cuantos: number) =>
      Array.from({ length: cuantos }, (_, i) => ensayo(desde + i));
    const { valor, choca } = juntar({ ensayos: varios(1, 8) }, { ensayos: varios(11, 7) });
    expect(choca).toBe(false);
    expect(valor.ensayos).toHaveLength(MAXIMO_DE_ENSAYOS);
    expect([...valor.ensayos].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))).toEqual(valor.ensayos);
  });

  it('dos listas sin nada en común se quedan enteras', () => {
    const letras = juntarLista<string>((letra) => letra);
    expect(letras([], ['a', 'b'], ['c'])).toEqual({ valor: expect.any(Array), choca: false });
    expect([...letras([], ['a', 'b'], ['c']).valor].sort()).toEqual(['a', 'b', 'c']);
  });
});

it('dos cosas dicen lo mismo aunque sus partes estén en otro orden', () => {
  expect(esLoMismo({ a: 1, b: [1, { c: null }] }, { b: [1, { c: null }], a: 1 })).toBe(true);
  expect(esLoMismo({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  expect(esLoMismo([1, 2], [2, 1])).toBe(false);
  expect(esLoMismo({ a: null }, {})).toBe(false);
  expect(esLoMismo([], {})).toBe(false);
});

describe('lo que no cabe', () => {
  const taller = tallerDe(predicacion());
  const con = (cambio: Partial<Taller>, habia: Taller = taller) =>
    queDice(() => comprobarTaller({ ...taller, ...cambio }, habia));

  it.each<[string, Partial<Taller>]>([
    ['sinTitulo', { titulo: '  ' }],
    ['tituloLargo', { titulo: 'a'.repeat(LARGO_DEL_TITULO + 1) }],
    ['lugarLargo', { lugar: 'a'.repeat(1000) }],
    ['serieLarga', { serie: 'a'.repeat(81) }],
    ['ideaLarga', { idea: 'a'.repeat(5_000) }],
    ['propositoLargo', { proposito: { sepa: '', sienta: 'a'.repeat(1_001), haga: '' } }],
    [
      'respuestaLarga',
      { estudio: { respuestas: [{ pregunta: 'x', texto: 'a'.repeat(5_001) }], apuntes: '' } },
    ],
    ['apuntesLargos', { estudio: { respuestas: [], apuntes: 'a'.repeat(50_001) } }],
    [
      'muchosBloques',
      { bloques: Array.from({ length: MAXIMO_DE_BLOQUES + 1 }, (_, i) => bloque(`b${i}`)) },
    ],
    ['tituloDeBloqueLargo', { bloques: [bloque('a', { titulo: 'a'.repeat(201) })] }],
    ['bosquejoLargo', { bloques: [bloque('a', { texto: 'a'.repeat(LARGO_DEL_BOSQUEJO + 1) })] }],
    [
      'muchosPasos',
      { pasos: Array.from({ length: 200 }, (_, i) => ({ ...paso(`p${i}`), dia: null })) },
    ],
  ])('%s', (falta, cambio) => {
    expect(con(cambio)).toBe(`predicaciones.errores.${falta}`);
  });

  it('como está, vale, y si ya se pasaba se puede ir quitando', () => {
    expect(con({})).toBeNull();
    const largo = (letras: number) => ({ bloques: [bloque('a', { texto: 'a'.repeat(letras) })] });
    const yaSePasaba = { ...taller, ...largo(LARGO_DEL_BOSQUEJO + 100) };
    expect(con(largo(LARGO_DEL_BOSQUEJO + 50), yaSePasaba)).toBeNull();
    expect(con(largo(LARGO_DEL_BOSQUEJO + 150), yaSePasaba)).not.toBeNull();
  });
});

describe('lo que se puede guardar de un bosquejo que se pasa', () => {
  const largo = (id: string, letras: number) => bloque(id, { texto: 'a'.repeat(letras) });
  const habia = [bloque('a'), bloque('b')];
  const ids = (bloques: readonly { readonly id: string; readonly texto: string }[] | null) =>
    bloques?.map(({ id, texto }) => `${id}:${texto.slice(0, 5)}`);

  it('todo menos lo que más ha crecido, que se queda como estaba', () => {
    const ahora = [largo('a', LARGO_DEL_BOSQUEJO), bloque('b', { texto: 'sigo escribiendo' })];
    expect(ids(loQueCabe(ahora, habia))).toEqual(['a:a', 'b:sigo ']);
  });

  it('uno nuevo que no cabe se queda fuera, y los demás se guardan', () => {
    const ahora = [...habia, bloque('c', { texto: 'corto' }), largo('d', LARGO_DEL_BOSQUEJO)];
    expect(ids(loQueCabe(ahora, habia))).toEqual(['a:a', 'b:b', 'c:corto']);
  });

  it('lo que se quita no se guarda todavía: puede haberse pasado a la que no cabe', () => {
    const conMas = [bloque('a', { texto: 'esto lo he cortado' }), bloque('b')];
    const pegado = [bloque('a', { texto: '' }), largo('b', LARGO_DEL_BOSQUEJO + 1)];
    expect(ids(loQueCabe(pegado, conMas))).toEqual(['a:esto ', 'b:b']);
    // Ni una parte que se ha quitado entera.
    expect(loQueCabe([largo('b', LARGO_DEL_BOSQUEJO + 1)], conMas)).toBeNull();
  });

  it('avisa antes de llenarse', () => {
    expect(estaCasiLleno([largo('a', LARGO_DEL_BOSQUEJO / 2)])).toBe(false);
    expect(estaCasiLleno([largo('a', LARGO_DEL_BOSQUEJO * 0.95)])).toBe(true);
  });
});

it('ni pasos vacíos ni preguntas sin contestar, y no se toca nada más', () => {
  const partes: Partial<Taller> = {
    idea: 'con espacio al final ',
    pasos: [
      { ...paso('a'), dia: null },
      { ...paso('b', ' '), dia: null },
    ],
    estudio: { respuestas: [{ pregunta: 'quienHabla', texto: '\n' }], apuntes: '' },
  };
  expect(sinLoVacio(partes)).toEqual({
    idea: 'con espacio al final ',
    pasos: [{ ...paso('a'), dia: null }],
    estudio: { respuestas: [], apuntes: '' },
  });
});

it('el borrador guarda también lo que no cabía, que es por lo que hizo falta', () => {
  const { titulo, bloques } = {
    titulo: 'a'.repeat(5_000),
    bloques: [bloque('a', { texto: 'a'.repeat(LARGO_DEL_BOSQUEJO + 1) })],
  };
  expect(esquemaDePartesEscritas.parse({ titulo, bloques })).toEqual({ titulo, bloques });
});
