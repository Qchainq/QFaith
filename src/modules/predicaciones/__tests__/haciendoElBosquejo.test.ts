// Las formas de arrancar, mover los bloques de sitio y lo que va a durar.
import i18n, { inicializarI18n } from '@shared/i18n';
import { nombreDelBloque } from '@shared/services/contenido/enPalabras';
import { MAXIMO_DE_BLOQUES } from '@shared/services/contenido/predicacion';

import {
  anadirBloque,
  bloqueNuevo,
  cabeOtroBloque,
  cambiarBloque,
  devolverBloque,
  duplicarBloque,
  moverBloque,
  quitarBloque,
  tieneAlgo,
} from '../use-cases/bloques';
import {
  compararEnsayo,
  conLosTiemposDe,
  contarPalabras,
  duracionDe,
  enMinutos,
  repartirMinutos,
  segundosDeHablar,
  tiempoDelBosquejo,
} from '../use-cases/duracion';
import {
  ayudaDelBloque,
  bloquesDePlantilla,
  partirPasaje,
  PLANTILLAS,
} from '../use-cases/plantillas';
import { bloque, juan10 } from './predicacionDePrueba';

beforeAll(() => {
  inicializarI18n();
});

const ids = (unos: readonly { readonly id: string }[]) => unos.map(({ id }) => id).join('');
const abc = [bloque('a'), bloque('b'), bloque('c')];

describe('los bloques', () => {
  it('se suben y se bajan de uno en uno, y en la punta no se mueven', () => {
    expect(ids(moverBloque(abc, 'b', -1))).toBe('bac');
    expect(ids(moverBloque(abc, 'b', 1))).toBe('acb');
    expect(moverBloque(abc, 'a', -1)).toBe(abc);
    expect(moverBloque(abc, 'c', 1)).toBe(abc);
    expect(moverBloque(abc, 'no-esta', 1)).toBe(abc);
  });

  it('uno nuevo va detrás del que se diga, el primero o al final', () => {
    const nuevo = bloque('n');
    expect(ids(anadirBloque(abc, nuevo, 'a'))).toBe('anbc');
    expect(ids(anadirBloque(abc, nuevo, null))).toBe('nabc');
    expect(ids(anadirBloque(abc, nuevo))).toBe('abcn');
  });

  it('duplicar deja otro igual detrás, con su propio identificador', () => {
    const [a, copia, ...resto] = duplicarBloque(
      [bloque('a', { titulo: 'Las llama', minutos: 4 }), bloque('b')],
      'a',
    );
    expect(copia).toEqual({ ...a, id: expect.any(String) });
    expect(copia?.id).not.toBe('a');
    expect(ids(resto)).toBe('b');
  });

  it('quitar se puede deshacer, y vuelve a su sitio', () => {
    for (const id of ['a', 'b', 'c']) {
      const { bloques, quitado } = quitarBloque(abc, id);
      expect(bloques).toHaveLength(2);
      expect(devolverBloque(bloques, quitado!)).toEqual(abc);
    }
    expect(quitarBloque(abc, 'no-esta')).toEqual({ bloques: abc, quitado: null });
  });

  it('aunque mientras tanto se hayan movido otros, y sin volver dos veces', () => {
    const { bloques, quitado } = quitarBloque(abc, 'c');
    const sinB = quitarBloque(moverBloque(bloques, 'a', 1), 'b').bloques;
    const devueltos = devolverBloque(sinB, quitado!);
    expect(ids(devueltos)).toBe('ac');
    expect(devolverBloque(devueltos, quitado!)).toBe(devueltos);
  });

  it('cambiar uno no toca los demás', () => {
    const cambiados = cambiarBloque(abc, 'b', { texto: 'otro' });
    expect(cambiados[0]).toBe(abc[0]);
    expect(cambiados[1]).toEqual({ ...abc[1], texto: 'otro' });
  });

  it('cuando no cabe otro, se queda como estaba', () => {
    const llenos = Array.from({ length: MAXIMO_DE_BLOQUES }, (_, i) => bloque(`b${i}`));
    expect(cabeOtroBloque(llenos)).toBe(false);
    expect(anadirBloque(llenos, bloque('n'))).toBe(llenos);
    expect(duplicarBloque(llenos, 'b0')).toBe(llenos);
  });

  it('un hueco recién puesto no tiene nada', () => {
    expect(tieneAlgo(bloqueNuevo('punto', { minutos: 5, guia: 'primerPunto' }))).toBe(false);
    expect(tieneAlgo(bloque('a'))).toBe(true);
  });
});

describe('lo que dura', () => {
  it('cuenta las palabras como se dicen, no los signos', () => {
    expect(contarPalabras('')).toBe(0);
    expect(contarPalabras('—¡Ven!— dijo; y vino.')).toBe(4);
    expect(contarPalabras("don't stop")).toBeLessThanOrEqual(3);
  });

  it('130 palabras son un minuto, y lo que se ponga a mano manda', () => {
    const texto = 'palabra '.repeat(260);
    expect(segundosDeHablar(texto)).toBe(120);
    expect(duracionDe(bloque('a', { texto }))).toEqual({ segundos: 120, calculada: true });
    expect(duracionDe(bloque('a', { texto, minutos: 7 }))).toEqual({
      segundos: 420,
      calculada: false,
    });
  });

  it('«28 de 35 min»', () => {
    const bloques = [
      bloque('a', { minutos: 20 }),
      bloque('b', { minutos: 7 }),
      bloque('c', { texto: 'palabra '.repeat(130) }),
    ];
    expect(tiempoDelBosquejo(bloques, 35)).toEqual({ van: 28, previstos: 35, calculado: true });
    expect(tiempoDelBosquejo([], null)).toEqual({ van: 0, previstos: null, calculado: false });
  });

  it('muchos trozos cortos no se redondean uno a uno', () => {
    const cortos = Array.from({ length: 6 }, (_, i) =>
      bloque(`b${i}`, { texto: 'palabra '.repeat(65) }),
    );
    expect(tiempoDelBosquejo(cortos, null).van).toBe(3);
    expect(enMinutos(1)).toBe(1);
    expect(enMinutos(0)).toBe(0);
  });
});

describe('repartir los minutos', () => {
  const suma = (partes: readonly (number | null)[]) =>
    partes.reduce<number>((total, uno) => total + (uno ?? 0), 0);

  it('suman justo lo que se quiere, sea lo que sea', () => {
    const pesos = [3, 2, 6, 6, 6, 4, 3];
    for (let total = 1; total <= 90; total += 1) {
      const partes = repartirMinutos(total, pesos);
      expect(suma(partes)).toBe(total);
      expect(partes.every((uno) => uno === null || uno >= 1)).toBe(true);
    }
  });

  it('a lo que pesa más le toca más', () => {
    const [uno, tres, otro] = repartirMinutos(35, [1, 3, 1]);
    expect(tres).toBeGreaterThan((uno ?? 0) * 2);
    // Lo que no da para repartir se lo lleva uno: de más, solo un minuto.
    expect(Math.abs((uno ?? 0) - (otro ?? 0))).toBeLessThanOrEqual(1);
  });

  it('sin saber cuánto se quiere que dure, no se pone nada', () => {
    expect(repartirMinutos(null, [1, 2])).toEqual([null, null]);
    expect(repartirMinutos(0, [1, 2])).toEqual([null, null]);
    expect(repartirMinutos(10, [])).toEqual([]);
  });
});

describe('las formas', () => {
  it.each(PLANTILLAS)('%s: con su ayuda en cada bloque, en los dos idiomas', (plantilla) => {
    const bloques = bloquesDePlantilla(plantilla, { minutos: 35, pasajes: [juan10] });
    expect(new Set(bloques.map(({ id }) => id)).size).toBe(bloques.length);
    for (const idioma of ['es', 'en']) {
      const t = i18n.getFixedT(idioma);
      for (const uno of bloques) {
        expect(ayudaDelBloque(t, uno)).toBe(t(`predicaciones.guias.${uno.guia}`));
        expect(ayudaDelBloque(t, uno)).not.toContain('predicaciones.');
        expect(nombreDelBloque(t, uno)).not.toContain('predicaciones.');
      }
    }
    // En blanco no hay partes entre las que repartir.
    if (plantilla !== 'enBlanco') expect(tiempoDelBosquejo(bloques, 35).van).toBe(35);
  });

  it('versículo a versículo parte el pasaje, y cada bloque lleva el suyo', () => {
    const trozos = bloquesDePlantilla('versiculo', { minutos: null, pasajes: [juan10] })
      .filter(({ clase }) => clase === 'explicacion')
      .map(({ pasajes }) => pasajes[0]);
    expect(trozos).toEqual([
      { ...juan10, versiculoInicio: 11, versiculoFin: 13 },
      { ...juan10, versiculoInicio: 14, versiculoFin: 16 },
    ]);
  });

  it('de un capítulo entero hace falta saber dónde acaba', () => {
    const entero = { ...juan10, versiculoInicio: null, versiculoFin: null };
    expect(partirPasaje(entero)).toEqual([entero]);
    const trozos = partirPasaje(entero, 42);
    expect(trozos).toHaveLength(5);
    expect(trozos[0]?.versiculoInicio).toBe(1);
    expect(trozos.at(-1)?.versiculoFin).toBe(42);
    trozos.slice(1).forEach(({ versiculoInicio }, i) => {
      expect(versiculoInicio).toBe((trozos[i]?.versiculoFin ?? 0) + 1);
    });
    // Sin saberlo se ponen los huecos igual.
    expect(
      bloquesDePlantilla('versiculo', { minutos: 20, pasajes: [entero] }).filter(
        ({ clase }) => clase === 'explicacion',
      ),
    ).toHaveLength(3);
  });

  it('dos versículos son dos trozos, y uno solo no se parte', () => {
    expect(partirPasaje({ ...juan10, versiculoFin: 12 })).toEqual([
      { ...juan10, versiculoInicio: 11, versiculoFin: null },
      { ...juan10, versiculoInicio: 12, versiculoFin: null },
    ]);
    expect(partirPasaje({ ...juan10, versiculoFin: null })).toHaveLength(1);
  });

  it('la ayuda que trajo una versión más nueva se dice con la de su clase', () => {
    const t = i18n.getFixedT('es');
    const nuevo = bloque('a', { clase: 'llamado', guia: 'laQueVendra' });
    expect(ayudaDelBloque(t, nuevo)).toBe(t('predicaciones.bloques.llamado.ayuda'));
    expect(nombreDelBloque(t, bloque('a', { clase: 'punto', titulo: ' Las llama ' }))).toBe(
      'Punto: Las llama',
    );
  });
});

describe('lo que enseña un ensayo', () => {
  const bloques = [bloque('a', { minutos: 5 }), bloque('b', { minutos: 10 }), bloque('c')];
  const ensayo = {
    porBloque: [
      { id: 'a', segundos: 412 },
      { id: 'b', segundos: 0 },
      { id: 'uno-que-se-quito', segundos: 60 },
    ],
  };

  it('lo que duró cada parte, junto a lo previsto', () => {
    expect(compararEnsayo(bloques, ensayo)).toEqual([
      { bloque: bloques[0], segundos: 412, previsto: 300 },
      { bloque: bloques[1], segundos: 0, previsto: 600 },
      { bloque: bloques[2], segundos: null, previsto: 0 },
    ]);
  });

  it('se puede poner como lo previsto, sin tocar las partes que no se dijeron', () => {
    expect(conLosTiemposDe(bloques, ensayo).map(({ minutos }) => minutos)).toEqual([7, 10, null]);
  });
});
