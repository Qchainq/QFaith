// Un campo de varias líneas crece con lo que se escribe, y no lo esconde.
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { renderizar } from '@shared/testing/renderizar';

import { CampoTexto } from '../CampoTexto';

const LARGO = Array.from({ length: 12 }, (_, n) => `Línea ${n + 1}`).join('\n');

const estilo = () => StyleSheet.flatten(screen.getByLabelText('Notas').props.style);

describe('un campo de varias líneas', () => {
  it('no le pone tope al teléfono, que escondería lo que pase de ahí', () => {
    renderizar(<CampoTexto etiqueta="Notas" value={LARGO} multiline lineas={6} />);

    const campo = screen.getByLabelText('Notas');
    expect(campo.props.numberOfLines).toBeUndefined();
    expect(campo.props.rows).toBeUndefined();
    expect(estilo().maxHeight).toBeUndefined();
  });

  it('empieza con el alto de las líneas que se piden', () => {
    const { rerender } = renderizar(<CampoTexto etiqueta="Notas" multiline lineas={2} />);
    const dos = estilo().minHeight as number;
    rerender(<CampoTexto etiqueta="Notas" multiline lineas={6} />);

    expect(estilo().minHeight as number).toBeGreaterThan(dos * 1.5);
  });

  it('no se desplaza por dentro: la que sigue al cursor es la pantalla', () => {
    renderizar(<CampoTexto etiqueta="Notas" multiline />);

    expect(screen.getByLabelText('Notas').props.scrollEnabled).toBe(false);
  });

  it('el que está fijo crece hasta su tope, y desde ahí se desplaza por dentro', () => {
    renderizar(<CampoTexto etiqueta="Notas" multiline lineas={1} lineasComoMucho={6} />);

    expect(estilo().maxHeight as number).toBeGreaterThan(estilo().minHeight as number);
    expect(screen.getByLabelText('Notas').props.scrollEnabled).toBeUndefined();
  });

  it('el de una sola línea se queda como estaba', () => {
    renderizar(<CampoTexto etiqueta="Notas" />);

    expect(screen.getByLabelText('Notas').props.scrollEnabled).toBeUndefined();
  });
});
