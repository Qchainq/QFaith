// El arco del sol de la cabecera: adorna mientras no cruce lo que hay que leer.
import { fireEvent, screen } from '@testing-library/react-native';
import { Circle } from 'react-native-svg';

import { renderizar } from '@shared/testing/renderizar';

import { PantallaBase } from '../PantallaBase';

const TITULO = 'El buen pastor';
const DEBAJO = 'Domingo, 3 de enero, 11:00 · Salón de arriba · 35 min';

const conCabecera = (descripcion?: string) =>
  renderizar(
    <PantallaBase titulo={TITULO} {...(descripcion === undefined ? {} : { descripcion })}>
      {null}
    </PantallaBase>,
  );
const mide = (texto: string, ...anchos: number[]) =>
  fireEvent(screen.getByText(texto), 'textLayout', {
    nativeEvent: { lines: anchos.map((width) => ({ width })) },
  });
const circulos = () => screen.UNSAFE_queryAllByType(Circle).length;

it('sale junto a un título corto', () => {
  conCabecera();
  expect(circulos()).toBe(0);
  mide(TITULO, 200);
  expect(circulos()).toBe(2);
});

it('se quita si lo de debajo del título llega hasta él', () => {
  conCabecera(DEBAJO);
  mide(TITULO, 200);
  // Sin medirlo todavía no se sabe: mejor que aparezca a que se vaya.
  expect(circulos()).toBe(0);
  mide(DEBAJO, 5000);
  expect(circulos()).toBe(0);
  mide(DEBAJO, 180);
  expect(circulos()).toBe(2);
});

it('cuenta el renglón más largo, no el último', () => {
  conCabecera(DEBAJO);
  mide(TITULO, 200);
  mide(DEBAJO, 5000, 40);
  expect(circulos()).toBe(0);
});
