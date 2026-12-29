// Las horas como las tenga puestas el teléfono, y los nombres en una frase.
import { getCalendars } from 'expo-localization';

import { enumerar } from '../enumerar';
import { horaDe, horaLegible } from '../horas';

jest.mock('expo-localization', () => ({ getCalendars: jest.fn() }));
const telefono = (de24: boolean | null): void =>
  void jest
    .mocked(getCalendars)
    .mockReturnValue([{ uses24hourClock: de24 }] as unknown as ReturnType<typeof getCalendars>);

/** Los espacios de «p. m.» no se parten, y dependen de la versión del sistema. */
const conEspacios = (texto: string): string => texto.replace(/[\u00a0\u202f]/g, ' ');

it('la de un instante es la de donde está el teléfono', () => {
  expect(horaDe('2027-01-01T02:05:00.000Z')).toBe('21:05');
});

describe('horaLegible', () => {
  it('con el reloj de veinticuatro se queda como se guarda', () => {
    telefono(true);
    expect(horaLegible('18:30', 'es')).toBe('18:30');
    // Si el teléfono no lo dice, tampoco hay duda.
    telefono(null);
    expect(horaLegible('18:30', 'en')).toBe('18:30');
  });

  it('con el de doce dice si es de la mañana o de la tarde', () => {
    telefono(false);
    expect(conEspacios(horaLegible('18:30', 'es'))).toBe('6:30 p. m.');
    expect(conEspacios(horaLegible('00:15', 'en'))).toBe('12:15 AM');
  });

  it('donde no cabe más, la hora en punto va sin minutos', () => {
    telefono(false);
    expect(conEspacios(horaLegible('22:00', 'es', true))).toBe('10 p. m.');
    expect(conEspacios(horaLegible('22:05', 'es', true))).toBe('10:05 p. m.');
    expect(conEspacios(horaLegible('22:00', 'es'))).toBe('10:00 p. m.');
  });

  it('lo que no es una hora se enseña tal cual', () => {
    telefono(false);
    expect(horaLegible('8:5', 'es')).toBe('8:5');
  });
});

describe('enumerar', () => {
  it.each([
    [[], ''],
    [['Rosa'], 'Rosa'],
    [['Rosa', 'Julián'], 'Rosa y Julián'],
    [['Rosa', 'Julián', 'Inés'], 'Rosa, Julián e Inés'],
    [['Rosa', 'Hilda'], 'Rosa e Hilda'],
    [['Rosa', 'Hiedra'], 'Rosa y Hiedra'],
  ])('%j', (nombres, escrito) => {
    expect(enumerar(nombres, 'es')).toBe(escrito);
  });

  it('en inglés no cambia', () => {
    expect(enumerar(['Rose', 'Ian'], 'en')).toBe('Rose and Ian');
  });
});
