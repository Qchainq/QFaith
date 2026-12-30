// Lo que hay debajo del editor del bosquejo y de «Tus ilustraciones», sin pantalla.
import { inicializarI18n } from '@shared/i18n';
import { CLASES_DE_BLOQUE } from '@shared/services/contenido/predicacion';

import { ASPECTO_DEL_BLOQUE, nombresDeLosBloques } from '../components/aspectoDelBloque';
import { quitarBloque, type Bloques } from '../use-cases/bloques';
import { duracionDe, repartirEntre } from '../use-cases/duracion';
import {
  filasDelBosquejo,
  losMismos,
  sinEstrenar,
  type Quitado,
} from '../use-cases/filasDelBosquejo';
import { formularioDeIlustracion, ilustracionEscrita } from '../use-cases/formularioIlustracion';
import { bloque, ilustracion, juan10 } from './predicacionDePrueba';

const { t } = inicializarI18n();
const tres: Bloques = [bloque('a'), bloque('b'), bloque('c')];

describe('lo que se ve en la lista', () => {
  const quitar = (de: Bloques, id: string): { quedan: Bloques; quitado: Quitado } => {
    const { bloques, quitado } = quitarBloque(de, id);
    return { quedan: bloques, quitado: { ...quitado!, nombre: id } };
  };
  const enCorto = (filas: ReturnType<typeof filasDelBosquejo>) =>
    filas
      .map((fila) =>
        fila.que === 'bloque'
          ? fila.bloque.id
          : fila.que === 'quitado'
            ? `(${fila.quitado.nombre})`
            : '[partido]',
      )
      .join(' ');

  it('la vuelta atrás sale en el sitio del que se quitó', () => {
    const { quedan, quitado } = quitar(tres, 'b');
    expect(enCorto(filasDelBosquejo(quedan, [quitado]))).toBe('a (b) c');
  });

  it('del primero, delante de todos; y si se quitan varios, cada uno en el suyo', () => {
    const uno = quitar(tres, 'a');
    const otro = quitar(uno.quedan, 'c');
    expect(enCorto(filasDelBosquejo(otro.quedan, [uno.quitado, otro.quitado]))).toBe('(a) b (c)');
  });

  it('si el que tenía delante también se quita, sube con el siguiente', () => {
    const uno = quitar(tres, 'c');
    const otro = quitar(uno.quedan, 'b');
    expect(enCorto(filasDelBosquejo(otro.quedan, [uno.quitado, otro.quitado]))).toBe('a (c) (b)');
  });
});

it('el aviso de que se partió va encima de lo primero que quede de él', () => {
  const partido = { entero: bloque('b'), partes: [bloque('b'), bloque('b2')] };
  const enCorto = (bloques: Bloques) =>
    filasDelBosquejo(bloques, [], partido).map((fila) =>
      fila.que === 'bloque' ? fila.bloque.id : fila.que,
    );
  expect(enCorto([tres[0]!, ...partido.partes, tres[2]!])).toEqual([
    'a',
    'partido',
    'b',
    'b2',
    'c',
  ]);
  expect(enCorto([partido.partes[1]!, tres[0]!])).toEqual(['partido', 'b2', 'a']);
  expect(enCorto([tres[0]!])).toEqual(['a']);
});

describe('al guardar vuelve una copia', () => {
  const copia = (de: typeof tres) => structuredClone(de);

  it('si no ha cambiado nada, son los mismos', () => {
    expect(losMismos(tres, copia(tres))).toBe(tres);
  });

  it('si ha cambiado uno, los otros siguen siendo los mismos', () => {
    const quedan = losMismos(tres, copia([tres[0]!, { ...tres[1]!, texto: 'otro' }, tres[2]!]));
    expect(quedan.map((uno, i) => uno === tres[i])).toEqual([true, false, true]);
    expect(quedan[1]?.texto).toBe('otro');
  });

  it('si solo se han movido, también, en su sitio nuevo', () => {
    const quedan = losMismos(tres, copia([tres[1]!, tres[0]!, tres[2]!]));
    expect(quedan).toEqual([tres[1], tres[0], tres[2]]);
    expect(quedan[0]).toBe(tres[1]);
    expect(losMismos(tres, copia(tres.slice(1)))).toHaveLength(2);
  });
});

describe('cambiar de forma', () => {
  it('se puede mientras nadie haya escrito nada, aunque haya pasajes puestos', () => {
    expect(sinEstrenar([bloque('a', { texto: ' ', pasajes: [juan10], guia: 'x' })])).toBe(true);
    expect(sinEstrenar([bloque('a', { texto: '' }), bloque('b', { texto: 'algo' })])).toBe(false);
    expect(sinEstrenar([bloque('a', { texto: '', titulo: 'algo' })])).toBe(false);
  });
});

describe('repartir los minutos', () => {
  const palabras = (cuantas: number) => Array.from({ length: cuantas }, () => 'voz').join(' ');

  it('a cada uno según lo que ya dura, y suman lo que se quiere', () => {
    const reparto = repartirEntre(
      [bloque('a', { minutos: 10 }), bloque('b', { minutos: 20 }), bloque('c', { minutos: 10 })],
      20,
    );
    expect(reparto.map(({ minutos }) => minutos)).toEqual([5, 10, 5]);
    expect(reparto.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
  });

  it('lo que no tiene minutos cuenta por lo escrito, y lo vacío, como uno del medio', () => {
    const reparto = repartirEntre(
      [
        bloque('a', { texto: palabras(130) }),
        bloque('b', { texto: palabras(390) }),
        bloque('c', { texto: '' }),
      ],
      60,
    );
    const [corto, largo, vacio] = reparto.map(({ minutos }) => minutos ?? 0);
    expect(corto).toBeLessThan(vacio!);
    expect(vacio).toBeLessThan(largo!);
    expect(corto! + largo! + vacio!).toBe(60);
  });

  it('sin decir cuánto, todos vuelven a contarse por lo escrito', () => {
    expect(
      repartirEntre([bloque('a', { minutos: 3 })], null).map(({ minutos }) => minutos),
    ).toEqual([null]);
    expect(repartirEntre([], 30)).toEqual([]);
  });

  it('con todos vacíos, a partes iguales', () => {
    const vacios = ['a', 'b', 'c'].map((id) => bloque(id, { texto: '' }));
    expect(repartirEntre(vacios, 30).map(({ minutos }) => minutos)).toEqual([10, 10, 10]);
  });
});

it('de un bloque que no ha cambiado no se vuelven a contar las palabras', () => {
  let veces = 0;
  const contado = {
    ...bloque('a'),
    get texto() {
      veces += 1;
      return 'una dos tres';
    },
  };
  expect(duracionDe(contado)).toEqual(duracionDe(contado));
  expect(veces).toBe(1);
});

describe('cómo se llama cada bloque', () => {
  it('se numeran los que se repiten, y llevan su título', () => {
    const nombres = nombresDeLosBloques(t, [
      bloque('a', { clase: 'introduccion' }),
      bloque('b', { titulo: 'Las llama' }),
      bloque('c', { titulo: '  ' }),
    ]);
    expect(nombres).toEqual([
      { parte: 'Introducción', entero: 'Introducción' },
      { parte: 'Punto 1', entero: 'Punto 1, Las llama' },
      { parte: 'Punto 2', entero: 'Punto 2' },
    ]);
  });

  it('todas las clases tienen su dibujo y su color', () => {
    expect(Object.keys(ASPECTO_DEL_BLOQUE).sort()).toEqual([...CLASES_DE_BLOQUE].sort());
  });
});

describe('lo que se escribe de una ilustración', () => {
  it('nueva, vacía; de una que ya estaba, con lo suyo', () => {
    expect(formularioDeIlustracion(undefined)).toEqual({
      titulo: '',
      texto: '',
      pasajes: [],
      pasaje: '',
    });
    expect(formularioDeIlustracion(ilustracion({ pasajes: [juan10] }))).toMatchObject({
      titulo: 'La lámpara del faro',
      pasajes: [juan10],
    });
  });

  it('el pasaje que se quedó escrito sin añadir también se guarda', () => {
    const escrita = ilustracionEscrita(t, {
      ...formularioDeIlustracion(ilustracion()),
      pasaje: 'Juan 10',
    });
    expect(escrita.pasajes).toMatchObject([{ libro: 'JHN', capitulo: 10 }]);
  });

  it('y si no se sabe cuál es, se dice en vez de perderlo', () => {
    expect(() =>
      ilustracionEscrita(t, { ...formularioDeIlustracion(undefined), pasaje: 'lo del faro' }),
    ).toThrow();
  });
});
