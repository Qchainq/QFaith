// Cómo se dice un plan en palabras, en los dos idiomas.
import { renderHook } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { inicializarI18n } from '@shared/i18n';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import { tituloDePlan } from '../models/nombreDeLectura';

const i18n = inicializarI18n();
const HOY = '2026-12-30';
const conTextos = ({ children }: { readonly children: ReactNode }) =>
  createElement(I18nextProvider, { i18n }, children);
const frases = () => renderHook(() => useFrasesDelPlan(HOY), { wrapper: conTextos }).result.current;

describe.each([
  [
    'es',
    {
      todos: 'todos los días',
      laborables: 'de lunes a viernes',
      dos: 'lunes y martes',
      sueltos: 'lunes, miércoles y viernes',
      cerca: 'Martes, 5 de enero',
      lejos: '5 de enero de 2028',
      hoy: 'Hoy',
      manana: 'Mañana',
      termina: 'Terminas hacia el 29 de diciembre de 2027',
      cada: 'Unos 3 capítulos · 10 min cada día',
      cadaVez: 'Un capítulo · 4 min cada día de lectura',
      unoODos: 'Uno o dos capítulos · 5 min cada día',
      muchos: 'Unos 40 capítulos · 2 h y media cada día',
    },
  ],
  [
    'en',
    {
      todos: 'every day',
      laborables: 'Monday to Friday',
      dos: 'Monday and Tuesday',
      sueltos: 'Monday, Wednesday and Friday',
      cerca: 'Tuesday, January 5',
      lejos: 'January 5, 2028',
      hoy: 'Today',
      manana: 'Tomorrow',
      termina: 'You finish around December 29, 2027',
      cada: 'About 3 chapters · 10 min a day',
      cadaVez: 'One chapter · 4 min each reading day',
      unoODos: 'One or two chapters · 5 min a day',
      muchos: 'About 40 chapters · 2½ h a day',
    },
  ],
] as const)('en %s', (idioma, dice) => {
  beforeAll(async () => void (await i18n.changeLanguage(idioma)));
  afterAll(async () => void (await i18n.changeLanguage('es')));

  it('los días en que se lee', () => {
    const { queDias } = frases();
    expect(queDias([1, 2, 3, 4, 5, 6, 7])).toBe(dice.todos);
    expect(queDias([5, 1, 2, 3, 4, 1])).toBe(dice.laborables);
    // Un tramo de dos no es un tramo.
    expect(queDias([1, 2])).toBe(dice.dos);
    expect(queDias([1, 3, 5])).toBe(dice.sueltos);
    expect(queDias([])).toBe('');
  });

  it('cuándo toca cada lectura: el año solo si hace falta', () => {
    const { enLista } = frases();
    expect(enLista(HOY)).toBe(dice.hoy);
    expect(enLista('2026-12-31')).toBe(dice.manana);
    expect(enLista('2027-01-05')).toBe(dice.cerca);
    // Dentro de un año, «martes, 5 de enero» podría ser el de esta semana que viene.
    expect(enLista('2028-01-05')).toBe(dice.lejos);
  });

  it('de cuánto es, y hacia cuándo se termina', () => {
    const { cuanto, termina } = frases();
    const propuesta = { capitulosAlDia: 3, minutosAlDia: 10 } as never;
    expect(cuanto(propuesta, [1, 2, 3, 4, 5, 6, 7])).toBe(dice.cada);
    expect(cuanto({ capitulosAlDia: 1, minutosAlDia: 4 } as never, [2, 4])).toBe(dice.cadaVez);
    expect(termina('2027-12-29')).toBe(dice.termina);
    // De media sale uno, pero hay días de dos: «un capítulo» no sería verdad.
    const deUnoADos = { capitulosAlDia: 1, unoODos: true, minutosAlDia: 5 } as never;
    expect(cuanto(deUnoADos, [1, 2, 3, 4, 5, 6, 7])).toBe(dice.unoODos);
    // Y nadie dice «145 minutos».
    const muchos = { capitulosAlDia: 40, minutosAlDia: 145 } as never;
    expect(cuanto(muchos, [1, 2, 3, 4, 5, 6, 7])).toBe(dice.muchos);
  });
});

it('en grande, el número no se queda en un renglón y lo que cuenta en otro', () => {
  expect(tituloDePlan('Toda la Biblia en 1 año')).toBe('Toda la Biblia en 1\u00a0año');
  expect(tituloDePlan('The whole Bible in 90 days')).toBe('The whole Bible in 90\u00a0days');
  // El de un libro no es un tiempo, y lo que cada quien escribe se queda como está.
  expect(tituloDePlan('1 Pedro en familia')).toBe('1 Pedro en familia');
});
