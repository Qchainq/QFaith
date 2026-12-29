// Cómo se dice cada cuánto se repite algo y con cuánto tiempo avisa, en los dos idiomas.
import i18n, { inicializarI18n } from '@shared/i18n';

import { antelacionLegible, repeticionLegible, type Repeticion } from '../agenda';

beforeAll(() => void inicializarI18n());

const REGLA: Repeticion = { cada: 'dia', intervalo: 1, dias: [], orden: null, hasta: null };
/** Un martes, y el quinto del mes. */
const FECHA = '2026-12-29';

const decir = (idioma: string, regla: Partial<Repeticion>, fecha: string | null = FECHA) =>
  repeticionLegible(i18n.getFixedT(idioma), idioma, { ...REGLA, ...regla }, fecha);

describe('cada cuánto', () => {
  it.each<[Partial<Repeticion>, string, string]>([
    [{}, 'Cada día', 'Every day'],
    [{ intervalo: 3 }, 'Cada 3 días', 'Every 3 days'],
    [{ cada: 'semana' }, 'Cada martes', 'Every Tuesday'],
    [{ cada: 'semana', dias: [2] }, 'Cada martes', 'Every Tuesday'],
    [{ cada: 'semana', dias: [4, 1] }, 'Cada lunes y jueves', 'Every Monday and Thursday'],
    [{ cada: 'semana', dias: [1, 2, 3, 4, 5] }, 'De lunes a viernes', 'Monday to Friday'],
    [{ cada: 'semana', intervalo: 2 }, 'Cada 2 semanas, martes', 'Every 2 weeks, Tuesday'],
    [
      { cada: 'semana', intervalo: 2, dias: [1, 3, 5] },
      'Cada 2 semanas, lunes, miércoles y viernes',
      'Every 2 weeks, Monday, Wednesday and Friday',
    ],
    [{ cada: 'mes' }, 'Cada mes, el día 29', 'Every month, on day 29'],
    [{ cada: 'mes', orden: 5 }, 'Cada mes, el último martes', 'Every month, on the last Tuesday'],
    [
      { cada: 'mes', orden: 1, intervalo: 2 },
      'Cada 2 meses, el primer martes',
      'Every 2 months, on the first Tuesday',
    ],
    [{ cada: 'ano' }, 'Cada año', 'Every year'],
    [
      { cada: 'ano', hasta: '2030-01-01' },
      'Cada año, hasta el 1 de enero de 2030',
      'Every year, until January 1, 2030',
    ],
  ])('%j', (regla, enEspanol, enIngles) => {
    expect([decir('es', regla), decir('en', regla)]).toEqual([enEspanol, enIngles]);
  });

  it('sin saber qué día es, no se inventa', () => {
    expect(decir('es', { cada: 'semana' }, null)).toBe('Cada semana');
    expect(decir('es', { cada: 'mes' }, null)).toBe('Cada mes');
  });
});

it.each([
  [0, 'Al empezar', 'When it starts'],
  [1, '1 minuto antes', '1 minute before'],
  [90, '90 minutos antes', '90 minutes before'],
  [60, '1 hora antes', '1 hour before'],
  [120, '2 horas antes', '2 hours before'],
  [1440, '1 día antes', '1 day before'],
  [2880, '2 días antes', '2 days before'],
  [10080, '1 semana antes', '1 week before'],
])('%i minutos', (minutos, enEspanol, enIngles) => {
  expect([
    antelacionLegible(i18n.getFixedT('es'), minutos),
    antelacionLegible(i18n.getFixedT('en'), minutos),
  ]).toEqual([enEspanol, enIngles]);
});
