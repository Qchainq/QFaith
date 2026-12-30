// Lo del Design System que hace falta para escribir algo largo por partes.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { createRef, useEffect } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, type FlatList } from 'react-native';

import { demasiadoPequenos, interactivosDe } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { espaciado } from '@shared/theme/tokens';

import { BotonDeIcono } from '../BotonDeIcono';
import { CampoTexto } from '../CampoTexto';
import { CapaEncima } from '../CapaEncima';
import { Lista } from '../Lista';
import { TarjetaPulsable } from '../TarjetaPulsable';

describe('un botón que es solo su dibujo', () => {
  it('dice qué hace, y tiene sitio para el dedo', () => {
    const alPulsar = jest.fn();
    const { root } = renderizar(
      <BotonDeIcono icono="subir" etiqueta="Subir: Punto 2" alPulsar={alPulsar} />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Subir: Punto 2' }));
    expect(alPulsar).toHaveBeenCalledTimes(1);
    expect(demasiadoPequenos(interactivosDe(root))).toEqual([]);
  });

  it('inactivo sigue estando, se dice y no hace nada', () => {
    const alPulsar = jest.fn();
    renderizar(
      <BotonDeIcono destacado inactivo icono="bajar" etiqueta="Bajar" alPulsar={alPulsar} />,
    );
    const boton = screen.getByRole('button', { name: 'Bajar' });
    expect(boton.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(boton);
    expect(alPulsar).not.toHaveBeenCalled();
  });
});

it('en una hoja, el título de una parte es menor que el de la hoja y mayor que lo que dice', () => {
  const tamano = (enLaHoja: 'titulo' | 'parte' | 'detalle'): number => {
    const { unmount } = renderizar(<CampoTexto etiqueta="Campo" enLaHoja={enLaHoja} />);
    const { fontSize } = StyleSheet.flatten(screen.getByLabelText('Campo').props.style);
    unmount();
    return fontSize as number;
  };
  expect(tamano('titulo')).toBeGreaterThan(tamano('parte'));
  expect(tamano('parte')).toBeGreaterThan(tamano('detalle'));
});

it('una tarjeta puede decir algo más después de su nombre', () => {
  renderizar(
    <TarjetaPulsable etiqueta="El pozo" pista="Está en «La luz»" alPulsar={() => undefined}>
      <Text>El pozo</Text>
    </TarjetaPulsable>,
  );
  expect(screen.getByRole('button', { name: 'El pozo' }).props.accessibilityHint).toBe(
    'Está en «La luz»',
  );
});

describe('una lista en la que se escribe', () => {
  it('se puede llevar a un sitio desde fuera', () => {
    const lista = createRef<FlatList<string>>();
    renderizar(<Lista ref={lista} data={['a']} renderItem={({ item }) => <Text>{item}</Text>} />);
    expect(typeof lista.current?.scrollToOffset).toBe('function');
  });

  it('al volver a pintarla no quita ni pone nada: ni los huecos ni lo que hay dentro', () => {
    const montados = jest.fn();
    function Uno({ que }: { readonly que: string }) {
      useEffect(() => montados(que), [que]);
      return <TextInput accessibilityLabel={que} />;
    }
    const lista = (extra: number) => (
      <Lista data={['a', 'b']} extraData={extra} renderItem={({ item }) => <Uno que={item} />} />
    );
    const { rerender, root } = renderizar(lista(1));
    const elHueco = () =>
      root.find(
        ({ type, props }) =>
          String(type) === 'View' && StyleSheet.flatten(props.style)?.height === espaciado.md,
      );
    const antes = [screen.getByLabelText('a'), elHueco()];
    rerender(lista(2));
    expect(montados).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('a')).toBe(antes[0]);
    expect(elHueco()).toBe(antes[1]);
  });
});

it('una hoja con un campo sube con el teclado, y no se queda debajo', async () => {
  const oyentes = new Map<string, (evento: unknown) => void>();
  const escuchar = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    cual: string,
    oyente: (evento: unknown) => void,
  ) => {
    oyentes.set(cual, oyente);
    return { remove: () => undefined };
  }) as unknown as typeof Keyboard.addListener);
  const { root } = renderizar(
    <CapaEncima
      comoHoja
      titulo="Pasajes"
      alCerrar={() => undefined}
      arriba={47}
      abajo={100}
      lateral={20}
      contenido={<TextInput accessibilityLabel="Pasaje" />}
    />,
  );
  const [capa] = root.findAll(
    ({ type, props }) => String(type) === 'View' && props.accessibilityViewIsModal === true,
  );
  const sube = () => StyleSheet.flatten(capa!.props.style).paddingBottom as number | undefined;
  await act(async () =>
    capa!.props.onLayout({
      persist: () => undefined,
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
    }),
  );
  const teclado = { screenX: 0, screenY: 508, width: 390, height: 336 };
  await act(async () =>
    oyentes.forEach((oyente) =>
      oyente({ endCoordinates: teclado, duration: 0, easing: 'keyboard' }),
    ),
  );
  // Lo de la barra de abajo ya lo dejaba libre la hoja: solo sube lo que falta.
  expect(sube()).toBe(236);
  escuchar.mockRestore();
});
