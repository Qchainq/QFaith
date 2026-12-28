import { agruparEtiquetas, claveDeEtiqueta } from '../models/etiquetas';
import { entraEn } from '../models/filtro';

it('es la misma aunque cambien las mayúsculas, las tildes o la almohadilla', () => {
  for (const una of ['Oración', 'oracion', '#oración', ' ORACIÓN ']) {
    expect(claveDeEtiqueta(una)).toBe('oracion');
  }
  // Lo que no tiene palabras se queda como está: no son todas la misma.
  expect([claveDeEtiqueta('🙏'), claveDeEtiqueta('?!'), claveDeEtiqueta('…')]).toEqual([
    '🙏',
    '?!',
    '…',
  ]);
});

it('las más usadas van delante, con el nombre de la última vez', () => {
  const grupos = agruparEtiquetas([
    ['c', ['río', 'Familia']],
    ['b', ['familia', 'campo']],
    ['a', ['FAMILIA', 'familia']],
  ]);

  expect(grupos.map(({ nombre, entradas }) => [nombre, [...entradas]])).toEqual([
    ['Familia', ['c', 'b', 'a']],
    ['campo', ['b']],
    ['río', ['c']],
  ]);
});

it('algo entra en un filtro por su día o por sus etiquetas', () => {
  const escrito = { fecha: '2026-08-04', etiquetas: ['Oración'] };
  expect(entraEn({ por: 'dia', dia: '2026-08-04' }, escrito)).toBe(true);
  expect(entraEn({ por: 'dia', dia: '2026-08-05' }, escrito)).toBe(false);
  expect(entraEn({ por: 'etiqueta', clave: 'oracion', nombre: 'oracion' }, escrito)).toBe(true);
  expect(entraEn({ por: 'etiqueta', clave: 'fe', nombre: 'fe' }, escrito)).toBe(false);
});
