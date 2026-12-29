// Escribir una hora como se lee en el teléfono de cada persona.
import { fireEvent, screen } from '@testing-library/react-native';
import { getCalendars } from 'expo-localization';
import { useState } from 'react';

import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';

import { Boton } from '../Boton';
import { CampoHora } from '../CampoHora';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es', languageTag: 'es-CO' }],
  getCalendars: jest.fn(),
}));

const alCambiar = jest.fn();

function Campo({ de = '' }: { readonly de?: string }) {
  const [hora, setHora] = useState(de);
  return (
    <>
      <CampoHora
        conAyuda
        etiqueta="Empieza a las"
        valor={hora}
        alCambiar={(nueva) => {
          alCambiar(nueva);
          setHora(nueva);
        }}
      />
      <Boton etiqueta="Desde fuera" onPress={() => setHora('21:15')} />
    </>
  );
}

const telefono = (uses24hourClock: boolean): void =>
  void jest
    .mocked(getCalendars)
    .mockReturnValue([{ uses24hourClock }] as unknown as ReturnType<typeof getCalendars>);

const escribir = (texto: string): void =>
  void fireEvent.changeText(screen.getByLabelText('Empieza a las'), texto);
const escrito = (): string => screen.getByLabelText('Empieza a las').props.value;
const parte = () => screen.getByRole('button', { name: /^Empieza a las, / });
const deQue = (): string => parte().props.accessibilityLabel.replace('Empieza a las, ', '');
const cambiarDeParte = (): void => void fireEvent.press(parte());
const guardada = (): string => alCambiar.mock.lastCall?.[0];

beforeEach(() => alCambiar.mockClear());

it('con el reloj de veinticuatro se escribe como se guarda', () => {
  telefono(true);
  renderizar(<Campo de="17:30" />);

  expect(escrito()).toBe('17:30');
  expect(screen.getByText(es.hora.ayuda)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Empieza a las, / })).toBeNull();
  escribir('8');
  expect(guardada()).toBe('8');
});

describe('con el de doce', () => {
  beforeEach(() => telefono(false));

  it.each([
    ['17:30', '5:30', 'p. m.'],
    ['08:05', '8:05', 'a. m.'],
    ['00:15', '12:15', 'a. m.'],
    ['12:00', '12:00', 'p. m.'],
  ])('las %s se leen %s %s', (hora, texto, deParte) => {
    renderizar(<Campo de={hora} />);
    expect([escrito(), deQue()]).toEqual([texto, deParte]);
    expect(screen.getByText(es.hora.ayudaDeDoce)).toBeTruthy();
  });

  it('no toca lo que se está tecleando, y lo que se guarda va en la de veinticuatro', () => {
    renderizar(<Campo de="17:30" />);

    for (const [tecla, hora] of [
      ['1', '13:00'],
      ['12', '12:00'],
      ['12:4', '12:4'],
      ['12:45', '12:45'],
    ] as const) {
      escribir(tecla);
      expect([escrito(), guardada(), deQue()]).toEqual([tecla, hora, 'p. m.']);
    }
  });

  it('cambiar de parte del día no cambia lo demás', () => {
    renderizar(<Campo de="17:30" />);
    cambiarDeParte();
    expect([escrito(), deQue(), guardada()]).toEqual(['5:30', 'a. m.', '05:30']);

    escribir('12:10');
    expect(guardada()).toBe('00:10');
    cambiarDeParte();
    expect([escrito(), deQue(), guardada()]).toEqual(['12:10', 'p. m.', '12:10']);
  });

  it('se puede decir que es de la tarde antes de escribirla', () => {
    renderizar(<Campo />);
    expect(deQue()).toBe('a. m.');
    cambiarDeParte();
    expect(alCambiar).not.toHaveBeenCalled();
    expect(deQue()).toBe('p. m.');
    escribir('7');
    expect(guardada()).toBe('19:00');
  });

  it('entiende a quien escribe la de veinticuatro', () => {
    renderizar(<Campo />);
    escribir('17:30');
    expect([escrito(), deQue(), guardada()]).toEqual(['17:30', 'p. m.', '17:30']);
    cambiarDeParte();
    expect([escrito(), deQue(), guardada()]).toEqual(['5:30', 'a. m.', '05:30']);
    escribir('0:20');
    expect([deQue(), guardada()]).toEqual(['a. m.', '00:20']);
  });

  it('si la hora cambia desde fuera, enseña la nueva', () => {
    renderizar(<Campo de="08:00" />);
    escribir('9');
    fireEvent.press(screen.getByRole('button', { name: 'Desde fuera' }));
    expect([escrito(), deQue()]).toEqual(['9:15', 'p. m.']);
  });

  it('se puede usar sin ver la pantalla', () => {
    renderizar(<Campo de="17:30" />);
    const todos = interactivosDe(screen.UNSAFE_root);
    expect([sinNombre(todos), sinRol(todos), demasiadoPequenos(todos)]).toEqual([[], [], []]);
    expect(parte().props.accessibilityHint).toBe('Cambiar a a. m.');
  });
});
