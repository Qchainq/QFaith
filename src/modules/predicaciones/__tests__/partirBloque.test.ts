// Partir un bloque, dejarlo otra vez en uno, y llevar una parte a otra predicación.
import { inicializarI18n } from '@shared/i18n';
import { MAXIMO_DE_BLOQUES } from '@shared/services/contenido/predicacion';

import { esquemaContenidoPredicacion } from '../models/predicacion';
import { cambiarBloque, quitarBloque } from '../use-cases/bloques';
import { conLoQueSigue } from '../use-cases/empezar';
import { juntarPartido, partirBloque, porElCursor, porParrafos } from '../use-cases/partirBloque';
import { bloque, juan10, predicacion } from './predicacionDePrueba';

const { t } = inicializarI18n();

const DE_UNA_PIEZA = `Introducción
¿Cuántas voces has oído hoy?

I. Conoce a cada una

No llama al rebaño entero. Llama a cada una por su nombre.

- una lista
- con dos cosas`;

const enCorto = (trozos: readonly { readonly titulo: string; readonly texto: string }[]) =>
  trozos.map(({ titulo, texto }) => [titulo, texto]);

describe('por sus párrafos', () => {
  it('un renglón corto al principio es su título, también si va suelto', () => {
    expect(enCorto(porParrafos(DE_UNA_PIEZA))).toEqual([
      ['Introducción', '¿Cuántas voces has oído hoy?'],
      ['I. Conoce a cada una', 'No llama al rebaño entero. Llama a cada una por su nombre.'],
      ['', '- una lista\n- con dos cosas'],
    ]);
  });

  it('sin líneas en blanco, por renglones', () => {
    expect(enCorto(porParrafos('Una frase entera.\nY otra más.'))).toEqual([
      ['', 'Una frase entera.'],
      ['', 'Y otra más.'],
    ]);
  });

  it('de lo último no hace un título sin nada debajo', () => {
    expect(enCorto(porParrafos('Primero esto.\n\nAmén'))).toEqual([
      ['', 'Primero esto.'],
      ['', 'Amén'],
    ]);
  });
});

describe('por el cursor', () => {
  it('nunca parte una palabra', () => {
    const texto = 'Oyen su voz y le siguen';
    expect(porElCursor(texto, texto.indexOf('voz') + 1)?.map((uno) => uno.texto)).toEqual([
      'Oyen su',
      'voz y le siguen',
    ]);
  });

  it('en una punta no hay nada que partir', () => {
    expect(porElCursor('Oyen su voz', 0)).toBeNull();
    expect(porElCursor('Oyen su voz ', 12)).toBeNull();
  });
});

describe('partirlo', () => {
  const uno = bloque('b', { texto: DE_UNA_PIEZA, minutos: 10, pasajes: [juan10], guia: 'abrir' });
  const lista = [bloque('a'), uno, bloque('c')];
  const partir = () => partirBloque(lista, 'b', porParrafos(DE_UNA_PIEZA));

  it('quedan en su sitio, son de la misma clase, y sus minutos suman lo mismo', () => {
    const { bloques } = partir();
    expect(bloques.map(({ id }) => id)).toEqual([
      'a',
      'b',
      expect.any(String),
      expect.any(String),
      'c',
    ]);
    const suyos = bloques.slice(1, 4);
    expect(new Set(suyos.map(({ clase }) => clase))).toEqual(new Set([uno.clase]));
    expect(suyos.reduce((suma, { minutos }) => suma + (minutos ?? 0), 0)).toBeCloseTo(10);
    // Los pasajes y la ayuda se quedan con el primero, que sigue siendo él.
    expect(suyos.map(({ pasajes }) => pasajes.length)).toEqual([1, 0, 0]);
    expect(suyos.map(({ guia }) => guia)).toEqual(['abrir', '', '']);
  });

  it('el título que ya tenía no se pierde, y el del primer párrafo tampoco', () => {
    const { bloques } = partirBloque(
      [{ ...uno, titulo: 'El mío' }],
      'b',
      porParrafos(DE_UNA_PIEZA),
    );
    expect(bloques[0]).toMatchObject({
      titulo: 'El mío',
      texto: 'Introducción\n¿Cuántas voces has oído hoy?',
    });
  });

  it('si no caben tantos, lo que sobra va junto en el último', () => {
    const casi = Array.from({ length: MAXIMO_DE_BLOQUES - 2 }, (_, i) => bloque(`x${i}`));
    const { bloques } = partirBloque([...casi, uno], 'b', porParrafos(DE_UNA_PIEZA));
    expect(bloques).toHaveLength(MAXIMO_DE_BLOQUES);
    expect(bloques.at(-1)?.texto).toContain('I. Conoce a cada una');
    expect(bloques.at(-1)?.texto).toContain('- con dos cosas');

    const llena = [...casi, bloque('y'), uno];
    expect(
      partirBloque([...llena, bloque('z')], 'b', porParrafos(DE_UNA_PIEZA)).partido,
    ).toBeNull();
  });

  it('volver a juntarlo lo deja como estaba, letra por letra', () => {
    const { bloques, partido } = partir();
    expect(juntarPartido(bloques, partido!)).toEqual(lista);
  });

  it('y si ya se había seguido escribiendo, no se pierde lo escrito', () => {
    const { bloques, partido } = partir();
    const segundo = bloques[2]!.id;
    const seguido = cambiarBloque(bloques, segundo, { texto: 'Escrito después de partirlo.' });
    const juntos = juntarPartido(seguido, partido!);
    expect(juntos).toHaveLength(3);
    expect(juntos[1]!.texto).toBe(
      'Introducción\n¿Cuántas voces has oído hoy?\n\nI. Conoce a cada una\nEscrito después de partirlo.\n\n- una lista\n- con dos cosas',
    );
    expect(juntos[1]!.minutos).toBeCloseTo(10);
  });

  it('lo que se quitó mientras tanto no vuelve solo, y si se quitaron todos no pasa nada', () => {
    const { bloques, partido } = partir();
    const sinEl = quitarBloque(bloques, 'b').bloques;
    expect(juntarPartido(sinEl, partido!)[1]!.texto).not.toContain('Introducción');
    expect(juntarPartido([lista[0]!], partido!)).toEqual([lista[0]]);
  });
});

describe('llevar lo que sigue a otra', () => {
  it('nace de la misma serie y sobre lo mismo, sin día, y se puede guardar', () => {
    const deAntes = predicacion({ serie: 'Yo soy', minutos: 30 });
    const nueva = conLoQueSigue(t, deAntes, [bloque('x'), bloque('y')]);
    expect(nueva).toMatchObject({
      titulo: 'El buen pastor (2)',
      serie: 'Yo soy',
      minutos: 30,
      lugar: deAntes.lugar,
      pasajes: deAntes.pasajes,
      fecha: null,
      hora: null,
      aviso: null,
    });
    expect(nueva.bloques?.map(({ id }) => id)).toEqual(['x', 'y']);
    expect(esquemaContenidoPredicacion.safeParse(nueva).success).toBe(true);
  });

  it('de la segunda sale la tercera, y el título siempre cabe', () => {
    const de = (titulo: string) => conLoQueSigue(t, predicacion({ titulo }), []).titulo;
    expect(de('El buen pastor (2)')).toBe('El buen pastor (3)');
    expect(de('a'.repeat(200))).toHaveLength(200);
  });
});
