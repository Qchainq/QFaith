// El número que se pone con dos botones, o escribiéndolo.
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { Contador } from '@shared/components/Contador';
import { renderizar } from '@shared/testing/renderizar';

const TITULO = '¿Cuántas veces?';
const alCambiar = jest.fn<undefined, [number]>();

function Prueba({ alEmpezar = 3, maximo = 10 }: { alEmpezar?: number; maximo?: number }) {
  const [valor, setValor] = useState(alEmpezar);
  return (
    <Contador
      titulo={TITULO}
      unidad="veces"
      valor={valor}
      maximo={maximo}
      alCambiar={(cuantos) => {
        alCambiar(cuantos);
        setValor(cuantos);
      }}
    />
  );
}
const boton = (cual: 'más' | 'menos') =>
  screen.getByRole('button', { name: `Uno ${cual}: ${TITULO}` });
const campo = () => screen.getByLabelText(TITULO);

beforeEach(() => alCambiar.mockClear());

it('sube y baja de uno en uno, y se para en los dos extremos', () => {
  renderizar(<Prueba alEmpezar={2} maximo={3} />);
  fireEvent.press(boton('más'));
  expect(campo().props.value).toBe('3');
  expect(boton('más')).toBeDisabled();

  fireEvent.press(boton('menos'));
  fireEvent.press(boton('menos'));
  expect(campo().props.value).toBe('1');
  expect(boton('menos')).toBeDisabled();
});

it('uno grande se escribe, y mientras está vacío no cambia nada', () => {
  renderizar(<Prueba maximo={1000} />);
  fireEvent.changeText(campo(), '');
  expect(campo().props.value).toBe('');
  expect(alCambiar).not.toHaveBeenCalled();
  fireEvent.changeText(campo(), '120');
  expect(alCambiar).toHaveBeenLastCalledWith(120);
});

it('lo que no es un número que valga se queda en el de antes al salir', () => {
  renderizar(<Prueba />);
  fireEvent.changeText(campo(), '0');
  fireEvent.changeText(campo(), '99');
  fireEvent.changeText(campo(), 'dos');
  expect(alCambiar).not.toHaveBeenCalled();
  fireEvent(campo(), 'blur');
  expect(campo().props.value).toBe('3');
});
