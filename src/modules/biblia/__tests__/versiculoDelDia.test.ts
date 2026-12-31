// Qué pasaje toca cada día, y qué se enseña de él.
import es from '@shared/i18n/locales/es.json';
import { moverDia } from '@shared/i18n/calendario';

import type { Versiculo } from '../models/biblia';
import { PASAJES_DEL_DIA, pasajeDelDia, textoDelPasaje } from '../models/versiculoDelDia';

const HOY = '2026-12-28';
const unaVuelta = PASAJES_DEL_DIA.map((_, i) => pasajeDelDia(moverDia(HOY, i)));

it('están bien escritos, son de libros que existen y no se repite ninguno', () => {
  expect(PASAJES_DEL_DIA.filter((uno) => !/^[1-3A-Z]{3} \d+:\d+(-\d+)?$/.test(uno))).toEqual([]);
  expect(unaVuelta.filter(({ libro }) => !(libro in es.biblia.libros))).toEqual([]);
  expect(unaVuelta.filter((uno) => uno.versiculoFin < uno.versiculoInicio)).toEqual([]);
  expect(new Set(PASAJES_DEL_DIA).size).toBe(PASAJES_DEL_DIA.length);
  // Más de tres meses sin volver a ver el mismo.
  expect(PASAJES_DEL_DIA.length).toBeGreaterThan(100);
});

it('dos días seguidos nunca son del mismo libro, tampoco al volver a empezar', () => {
  const seguidos = unaVuelta.filter(
    ({ libro }, i) => libro === pasajeDelDia(moverDia(HOY, i + 1)).libro,
  );
  expect(seguidos).toEqual([]);
});

it('cada día trae el suyo, y pasan todos antes de repetir', () => {
  expect(pasajeDelDia(HOY)).toEqual(pasajeDelDia(HOY));
  expect(new Set(unaVuelta.map((uno) => JSON.stringify(uno))).size).toBe(PASAJES_DEL_DIA.length);
  expect(pasajeDelDia(moverDia(HOY, PASAJES_DEL_DIA.length))).toEqual(pasajeDelDia(HOY));
});

it('se entiende lo escrito, sea un versículo o varios', () => {
  const del = (escrito: (typeof PASAJES_DEL_DIA)[number]) =>
    pasajeDelDia(moverDia('1970-01-01', PASAJES_DEL_DIA.indexOf(escrito)));
  expect(del('JHN 3:16')).toEqual({
    libro: 'JHN',
    capitulo: 3,
    versiculoInicio: 16,
    versiculoFin: 16,
  });
  expect(del('NUM 6:24-26')).toEqual({
    libro: 'NUM',
    capitulo: 6,
    versiculoInicio: 24,
    versiculoFin: 26,
  });
});

describe('el texto', () => {
  const pasaje = { libro: 'PSA', capitulo: 1, versiculoInicio: 2, versiculoFin: 3 };
  const versiculo = (numero: number): Versiculo => ({
    libro: 'PSA',
    capitulo: 1,
    numero,
    texto: `El ${numero}.`,
  });

  it('es el de sus versículos y ninguno más', () => {
    expect(textoDelPasaje(pasaje, [1, 2, 3, 4].map(versiculo))).toBe('El 2. El 3.');
  });

  it('si falta alguno, no se enseña a medias', () => {
    expect(textoDelPasaje(pasaje, [1, 2, 4].map(versiculo))).toBeNull();
    expect(textoDelPasaje(pasaje, [])).toBeNull();
  });

  it('sin decir hasta dónde es uno solo, y sin versículo es el capítulo entero', () => {
    const capitulo = [1, 2, 3].map(versiculo);
    expect(textoDelPasaje({ versiculoInicio: 2, versiculoFin: null }, capitulo)).toBe('El 2.');
    const entero = { versiculoInicio: null, versiculoFin: null };
    expect(textoDelPasaje(entero, capitulo)).toBe('El 1. El 2. El 3.');
    expect(textoDelPasaje(entero, [])).toBeNull();
  });
});
