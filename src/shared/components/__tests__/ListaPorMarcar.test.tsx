// Una lista que se escribe y se marca en la propia línea.
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import type { Paso } from '@shared/services/contenido/lider';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';

import { ListaPorMarcar } from '../ListaPorMarcar';

const paso = (texto: string, hecho = false): Paso => ({ id: texto, texto, hecho });
const alTerminar = jest.fn<void, [readonly Paso[]]>();
let puestos: readonly Paso[] = [];

function Lista({
  de = [],
  sinMarcar = false,
}: {
  readonly de?: readonly Paso[];
  readonly sinMarcar?: boolean;
}) {
  const [pasos, setPasos] = useState(de);
  puestos = pasos;
  return (
    <ListaPorMarcar
      pasos={pasos}
      alCambiar={setPasos}
      alTerminar={alTerminar}
      campo="Punto por tratar"
      anadir="Añadir"
      quitar={(texto) => `Quitar «${texto}»`}
      noCabe="No ha cabido todo"
      sinMarcar={sinMarcar}
    />
  );
}
const campos = () => screen.getAllByLabelText('Punto por tratar', { exact: true });
const linea = (cual: number) =>
  campos().filter(({ props }) => props.accessibilityRole !== 'checkbox')[cual]!;
const pulsar = (name: string, papel: 'button' | 'checkbox' = 'button') =>
  fireEvent.press(screen.getByRole(papel, { name }));
const textos = () => puestos.map(({ texto }) => texto);
const guardados = () => alTerminar.mock.calls.at(-1)?.[0].map(({ texto }) => texto);

beforeEach(() => alTerminar.mockClear());

it('se ponen varios seguidos sin soltar el teclado', () => {
  renderizar(<Lista />);
  pulsar('Añadir');
  fireEvent.changeText(linea(0), 'Presupuesto');
  fireEvent(linea(0), 'submitEditing');
  // La de antes pierde el foco cuando la nueva ya está: no se la puede llevar.
  fireEvent(linea(0), 'blur');
  expect(textos()).toEqual(['Presupuesto', '']);
  expect(guardados()).toEqual(['Presupuesto']);
  fireEvent.changeText(linea(1), 'Retiro de marzo');
  fireEvent(linea(1), 'blur');
  expect(guardados()).toEqual(['Presupuesto', 'Retiro de marzo']);
});

it('la siguiente sale debajo de la que se acaba, y no al final', () => {
  renderizar(<Lista de={[paso('Uno'), paso('Tres')]} />);
  fireEvent(linea(0), 'submitEditing');
  fireEvent.changeText(linea(1), 'Dos');
  expect(textos()).toEqual(['Uno', 'Dos', 'Tres']);
});

it('la que se deja vacía se quita, y la que se corrige se queda', () => {
  renderizar(<Lista de={[paso('Uno'), paso('Dos')]} />);
  fireEvent.changeText(linea(0), '  ');
  fireEvent(linea(0), 'blur');
  expect(textos()).toEqual(['Dos']);
  fireEvent.changeText(linea(0), 'Dos y medio');
  fireEvent(linea(0), 'blur');
  expect(guardados()).toEqual(['Dos y medio']);
});

it('se marca y se desmarca, y se dice cómo está', () => {
  const { UNSAFE_root } = renderizar(<Lista de={[paso('Uno'), paso('Dos', true)]} />);
  pulsar('Uno', 'checkbox');
  expect(puestos.map(({ hecho }) => hecho)).toEqual([true, true]);
  pulsar('Dos', 'checkbox');
  expect(
    screen
      .getAllByRole('checkbox')
      .map(({ props }) => (props.accessibilityState as { checked: boolean }).checked),
  ).toEqual([true, false]);
  const interactivos = interactivosDe(UNSAFE_root);
  for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
    expect(malos(interactivos)).toEqual([]);
  }
});

it('el aspa para quitarla sale solo en la que se escribe', () => {
  renderizar(<Lista de={[paso('Uno'), paso('Dos')]} />);
  expect(screen.queryByRole('button', { name: 'Quitar «Dos»' })).toBeNull();
  fireEvent(linea(1), 'focus');
  pulsar('Quitar «Dos»');
  expect(guardados()).toEqual(['Uno']);
});

it('una lista pegada deja cada línea en la suya, sin sus viñetas', () => {
  renderizar(<Lista de={[paso('Uno'), paso('Último')]} />);
  fireEvent.changeText(linea(0), '- Presupuesto\n\n• Retiro de marzo\n 3. 1 Juan 4:7\n');
  expect(textos()).toEqual(['Presupuesto', 'Retiro de marzo', '1 Juan 4:7', 'Último']);
  fireEvent(linea(0), 'blur');
  expect(guardados()).toEqual(textos());
});

it('un salto suelto no parte la línea, y lo que no cabe en ella se recorta', () => {
  renderizar(<Lista de={[paso('Uno')]} />);
  fireEvent.changeText(linea(0), '\n Uno  y dos');
  expect(textos()).toEqual([' Uno  y dos']);
  fireEvent.changeText(linea(0), 'a'.repeat(301));
  expect(textos()).toEqual(['a'.repeat(300)]);
});

it('no se pasa del máximo al pegar', () => {
  renderizar(<Lista de={Array.from({ length: 99 }, (_, i) => paso(`P${i}`))} />);
  fireEvent.changeText(linea(98), 'Uno\nDos\nTres');
  expect(textos().slice(97)).toEqual(['P97', 'Uno', 'Dos']);
});

it('si lo que se pega no cabe entero se dice, hasta que se escriba algo que quepa', () => {
  const avisos = () => screen.queryAllByText('No ha cabido todo').length;
  renderizar(<Lista de={[paso('Uno'), paso('Dos')]} />);
  const largas = Array.from({ length: 120 }, (_, i) => `Línea ${i}`).join('\n');
  for (const pegado of ['a'.repeat(301), `Uno\n${'a'.repeat(301)}`, largas]) {
    fireEvent.changeText(linea(0), pegado);
    expect(avisos()).toBe(1);
    // Dejar la línea no lo arregla: sigue a la vista.
    fireEvent(linea(0), 'blur');
    expect(avisos()).toBe(1);
    fireEvent.changeText(linea(0), 'a'.repeat(300));
    expect(avisos()).toBe(0);
  }
});

it('con un teclado que pone un salto en vez de avisar también se pasa a la siguiente', () => {
  renderizar(<Lista de={[paso('Uno')]} />);
  fireEvent.changeText(linea(0), 'Uno\n');
  expect(textos()).toEqual(['Uno', '']);
});

it('lo que todavía no ha pasado se escribe y se quita, y no se puede marcar', () => {
  renderizar(<Lista de={[paso('¿Qué nos llamó la atención?')]} sinMarcar />);
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.changeText(linea(0), '¿Qué nos gustó?');
  expect(textos()).toEqual(['¿Qué nos gustó?']);
  pulsar('Quitar «¿Qué nos gustó?»');
  expect(textos()).toEqual([]);
});
