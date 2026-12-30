// Reunir lo escrito: qué entra, con qué fecha, de qué trata y qué se queda fuera.
import type { Metadatos, RegistroLocal } from '@shared/database/tipos';
import { inicializarI18n } from '@shared/i18n';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import { fingirHoy } from '@shared/testing/fingirHoy';

import type { Correccion, Tema } from '../models/biblioteca';
import { organizar, type Biblioteca } from '../use-cases/organizarBiblioteca';
import { crearCitasDe } from '../use-cases/pasajes';
import { claveDeDominio, registroDePrueba, USUARIO } from './piezasDePrueba';

const citasDe = crearCitasDe(inicializarI18n().getFixedT('es'));
const pedidas = jest.fn();
let guardado: RegistroLocal[];
let correcciones: Map<string, Correccion>;

const poner = (
  tipo: TipoContenido,
  id: string,
  contenido: object,
  metadatos?: Metadatos,
  cambio?: Partial<RegistroLocal>,
): void => {
  guardado = guardado.filter((otro) => otro.id !== id);
  guardado.push(registroDePrueba(tipo, id, contenido, metadatos, cambio));
};
const entrada = (id: string, contenido: object, metadatos: Metadatos = {}): void =>
  poner(
    'journal_entries',
    id,
    { titulo: '', cuerpo: '', etiquetas: [], ...contenido },
    { entry_date: '2026-08-02', entry_type: 'general', is_ark_protected: false, ...metadatos },
  );
const peticion = (id: string, contenido: object, metadatos: Metadatos = {}): void =>
  poner(
    'prayers',
    id,
    { titulo: '', detalle: '', personas: [], ...contenido },
    { status: 'active', answered_at: null, category_code: null, ...metadatos },
  );

const ordenar = (anterior?: Biblioteca): Promise<Biblioteca> =>
  organizar(
    {
      almacen: {
        listar: async (tipo) => guardado.filter(({ tipoEntidad }) => tipoEntidad === tipo),
      },
      usuarioId: USUARIO,
      claveDeDominio: (dominio) => {
        pedidas(dominio);
        return claveDeDominio(dominio);
      },
      citasDe,
      correcciones,
    },
    anterior?.leido ?? new Map(),
  );
const suya = async (id: string) => (await ordenar()).piezas.find((pieza) => pieza.id === id);
const temasDe = async (id: string): Promise<readonly Tema[]> => (await suya(id))?.temas ?? [];

beforeEach(() => {
  guardado = [];
  correcciones = new Map();
  pedidas.mockClear();
});

describe('todo lo suyo', () => {
  it('reúne el diario, las peticiones, el Memorial, las notas y lo escrito al leer un plan', async () => {
    entrada('d', { cuerpo: 'Una tarde tranquila.' });
    peticion('o', { titulo: 'Por el examen' });
    poner('memorials', 'm', { titulo: 'La casa', relato: 'Llegó.', personas: [] });
    poner('sermon_notes', 's', { titulo: 'El domingo', notas: 'Tres ideas.' });
    poner('bible_notes', 'b', { texto: 'Vuelvo aquí.' }, { bible_references: [] });
    poner('reading_progress', 'p', { reflexion: 'Me quedo con esto.' }, { day_number: 3 });

    const { piezas, ilegibles } = await ordenar();

    expect(piezas.map(({ origen }) => origen).sort()).toEqual([
      'diario',
      'lecturaDePlan',
      'memorial',
      'notaBiblica',
      'notaSermon',
      'oracion',
    ]);
    expect(ilegibles).toBe(0);
  });

  it('un día de lectura hecho sin escribir nada no es algo que volver a leer', async () => {
    poner('reading_progress', 'p', { reflexion: '' }, { day_number: 3 });
    expect((await ordenar()).piezas).toEqual([]);
  });

  it('lo que se fue anotando de una petición va con ella, y también dice de qué trata', async () => {
    peticion('o', { titulo: 'Por el examen' });
    const avance = (id: string, texto: string, creadoEn: string): void =>
      poner('prayer_updates', id, { texto }, { prayer_id: 'o' }, { creadoEn });
    avance('a2', 'Ya tengo más esperanza.', '2026-08-09T15:00:00.000Z');
    avance('a1', 'Leí Salmos 23.', '2026-08-04T15:00:00.000Z');

    const { piezas } = await ordenar();

    expect(piezas).toHaveLength(1);
    expect(piezas[0]?.temas).toEqual(['esperanza']);
    expect(piezas[0]?.pasajes).toMatchObject([{ libro: 'PSA', capitulo: 23 }]);
    expect(piezas[0]?.avances.map(({ id }) => id)).toEqual(['a1', 'a2']);
  });

  it('lo que no se puede abrir se cuenta y no tumba lo demás', async () => {
    entrada('bien', { cuerpo: 'Texto.' });
    entrada('mal', { cuerpo: 'Texto.' });
    guardado = guardado.map((uno) =>
      uno.id === 'mal' ? { ...uno, usuarioId: 'otro', id: 'x' } : uno,
    );
    const { piezas, ilegibles, leido } = await ordenar();
    expect(piezas.map(({ id }) => id)).toEqual(['bien']);
    expect(ilegibles).toBe(1);
    // Quizá era que la aplicación se estaba bloqueando: la próxima vez se vuelve a intentar.
    expect(leido.has('x')).toBe(false);
  });
});

describe('el Arca', () => {
  it('no se abre, ni se dice que está', async () => {
    entrada('d', { cuerpo: 'Solo para mí.' }, { is_ark_protected: true });
    expect(await ordenar()).toMatchObject({ piezas: [], ilegibles: 0, nuevos: 0 });
    expect(pedidas).not.toHaveBeenCalled();
  });

  it('de lo que pasa al Arca no se recuerda ni de qué trataba', async () => {
    entrada('d', { cuerpo: 'Con mi familia.' });
    const antes = await ordenar();
    expect(antes.leido.get('d')?.temas).toEqual(['familia']);
    entrada('d', { cuerpo: 'Con mi familia.' }, { is_ark_protected: true });
    expect((await ordenar(antes)).leido.size).toBe(0);
  });
});

describe('la fecha es la de lo que cuenta', () => {
  it('de una entrada, el día que se eligió, y no el de cuando se tecleó', async () => {
    entrada('d', { cuerpo: 'Texto.' }, { entry_date: '2019-05-04' });
    expect(await suya('d')).toMatchObject({ dia: '2019-05-04' });
  });

  it('de un recuerdo, la suya; y si no se acuerda, ninguna', async () => {
    const recuerdo = { titulo: 'La casa', relato: 'Llegó.', personas: [] };
    poner('memorials', 'con', recuerdo, { occurred_on: '2001-12-24' });
    poner('memorials', 'sin', recuerdo, { occurred_on: null });
    const { piezas } = await ordenar();
    // Lo que no tiene fecha, al final.
    expect(piezas.map(({ id, dia }) => [id, dia])).toEqual([
      ['con', '2001-12-24'],
      ['sin', null],
    ]);
  });

  it('de lo demás, el día en que se escribió, en el huso del teléfono', async () => {
    fingirHoy('2026-09-05T18:00:00.000Z');
    // Las once de la noche en Bogotá, que en UTC ya es el día siguiente.
    peticion('o', { titulo: 'Por el examen' });
    guardado = guardado.map((uno) => ({ ...uno, creadoEn: '2026-08-02T04:00:00.000Z' }));
    expect(await suya('o')).toMatchObject({ dia: '2026-08-01' });
    jest.useRealTimers();
  });

  it('va de lo último a lo primero', async () => {
    entrada('mayo', { cuerpo: 'Texto.' }, { entry_date: '2026-05-01' });
    entrada('julio', { cuerpo: 'Texto.' }, { entry_date: '2026-07-01' });
    entrada('junio', { cuerpo: 'Texto.' }, { entry_date: '2026-06-01' });
    const { piezas } = await ordenar();
    expect(piezas.map(({ id }) => id)).toEqual(['julio', 'junio', 'mayo']);
  });
});

describe('de qué trata', () => {
  it('lo que se dijo con la categoría o con el tipo no hay que adivinarlo', async () => {
    peticion('o', { titulo: 'Por Marta' }, { category_code: 'familia' });
    entrada('d', { cuerpo: 'Una tarde tranquila.' }, { entry_type: 'gratitude' });
    expect(await temasDe('o')).toEqual(['familia']);
    expect(await temasDe('d')).toEqual(['gozo']);
  });

  it('lo que puso la persona manda, aunque cambie el texto o no haya elegido ninguno', async () => {
    entrada('d', { cuerpo: 'Con mi familia.' });
    correcciones.set('d', { id: 'f', origen: 'diario', origenId: 'd', temas: ['perdon'] });
    expect(await suya('d')).toMatchObject({ temas: ['perdon'], aMano: true });
    entrada('d', { cuerpo: 'Me da miedo.' });
    expect(await suya('d')).toMatchObject({ temas: ['perdon'], aMano: true });
    correcciones.set('d', { id: 'f', origen: 'diario', origenId: 'd', temas: [] });
    expect(await suya('d')).toMatchObject({ temas: [], aMano: true });
  });
});

describe('los pasajes', () => {
  it('el de la nota, los enlazados y los que se nombran, sin repetirse', async () => {
    const pasaje = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };
    poner(
      'bible_notes',
      'b',
      { texto: 'Como en Juan 3:16 y en Salmos 23.' },
      {
        bible_references: [pasaje],
      },
    );
    expect((await suya('b'))?.pasajes).toEqual([
      pasaje,
      { libro: 'PSA', capitulo: 23, versiculoInicio: null, versiculoFin: null },
    ]);
  });

  it('un nombre de persona con un número al lado no es un pasaje', async () => {
    entrada('d', { cuerpo: 'Hoy vi a Juan 3 veces, y son los números 5 y 8.' });
    expect((await suya('d'))?.pasajes).toEqual([]);
  });
});

describe('volver a entrar', () => {
  it('lo que no ha cambiado no se abre otra vez', async () => {
    entrada('d', { cuerpo: 'Con mi familia.' });
    peticion('o', { titulo: 'Por el examen' });
    const antes = await ordenar();
    expect(antes.nuevos).toBe(2);
    pedidas.mockClear();

    const otra = await ordenar(antes);
    expect(otra.nuevos).toBe(0);
    expect(pedidas).not.toHaveBeenCalled();
    expect(otra.piezas).toEqual(antes.piezas);
  });

  it('lo que se cambia y lo que se borra queda al día', async () => {
    entrada('d', { cuerpo: 'Con mi familia.' });
    entrada('otra', { cuerpo: 'Texto.' });
    const antes = await ordenar();
    entrada('d', { cuerpo: 'Tuve miedo.' });
    guardado = guardado.filter(({ id }) => id !== 'otra');

    const otra = await ordenar(antes);
    expect(otra.nuevos).toBe(1);
    expect(otra.piezas.map(({ id, temas }) => [id, temas])).toEqual([['d', ['ansiedad']]]);
    expect([...otra.leido.keys()]).toEqual(['d']);
  });

  it('de lo que hay que recordar no se guarda nada de lo escrito', async () => {
    entrada('d', { titulo: 'La casa azul', cuerpo: 'Con mi familia.' });
    const { leido } = await ordenar();
    expect(JSON.stringify([...leido])).not.toMatch(/azul|Con mi/);
  });
});
