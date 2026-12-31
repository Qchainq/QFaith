import { claveDeReflexion, leerClaveDeReflexion, type QueReflexion } from '../models/clave';
import { cuerpoDe, loEscritoEn, principioDeLaSemana } from '../models/reflexion';

const JUAN = { libro: 'JHN', capitulo: 3, versiculoInicio: 2, versiculoFin: 4 };

describe('la clave de lo que queda a medias', () => {
  it.each<[string, QueReflexion, string]>([
    ['la semana', { de: 'semana' }, 'reflexion:semana'],
    ['varios versículos', { de: 'pasaje', pasaje: JUAN }, 'reflexion:JHN:3:2:4'],
    ['uno solo', { de: 'pasaje', pasaje: { ...JUAN, versiculoFin: null } }, 'reflexion:JHN:3:2:'],
    [
      'el capítulo entero',
      { de: 'pasaje', pasaje: { ...JUAN, versiculoInicio: null, versiculoFin: null } },
      'reflexion:JHN:3::',
    ],
  ])('%s va y vuelve', (_cual, que, clave) => {
    expect(claveDeReflexion(que)).toBe(clave);
    expect(leerClaveDeReflexion(clave)).toEqual(que);
  });

  it.each([
    'nuevo',
    '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    'reflexion:',
    'reflexion:JHN',
    'reflexion:JHN:tres::',
    'reflexion:JHN:0::',
    'reflexion:JHN:3:2:4:9',
    'reflexion:JHN:3',
    'otra:reflexion:semana',
  ])('«%s» no es de ninguna', (clave) => {
    expect(leerClaveDeReflexion(clave)).toBeNull();
  });
});

describe('lo que se escribe', () => {
  const respuestas = { ensena: ' Que espera. ', aprende: '  ', aplica: 'Llamar a mi hermano.' };

  it('en el diario solo salen las preguntas contestadas, en su orden', () => {
    expect(cuerpoDe(respuestas, (una) => `¿${una}?`)).toBe(
      '¿ensena?\nQue espera.\n\n¿aplica?\nLlamar a mi hermano.',
    );
    expect(cuerpoDe({ ensena: '', aprende: '\n', aplica: '' }, (una) => una)).toBe('');
  });

  it('el identificador y los espacios no son algo escrito', () => {
    expect(loEscritoEn({ id: 'e-1', texto: ' \n ' })).toEqual([]);
    expect(loEscritoEn({ id: 'e-1', ...respuestas })).toEqual([
      'Que espera.',
      'Llamar a mi hermano.',
    ]);
  });

  it('la semana son siete días contando el último, también al cambiar de año', () => {
    expect(principioDeLaSemana('2026-12-31')).toBe('2026-12-25');
    expect(principioDeLaSemana('2027-01-03')).toBe('2026-12-28');
  });
});
