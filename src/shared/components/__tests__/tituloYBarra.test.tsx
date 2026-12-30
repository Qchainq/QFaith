// Los dos bordes de una pantalla: el título que se toca, arriba, y lo que se ve por detrás de
// la barra, abajo.
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { fireEvent, screen } from '@testing-library/react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, useWindowDimensions } from 'react-native';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { estiloPlano } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { BARRA_PESTANAS } from '@shared/theme/dimensiones';
import { coloresClaro } from '@shared/theme/tokens';

import { Desplazable } from '../Desplazable';
import { PantallaBase, type PropsPantallaBase } from '../PantallaBase';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const enPantallaDe = (width: number, fontScale = 1): void =>
  void jest.mocked(useWindowDimensions).mockReturnValue({
    width,
    height: 844,
    fontScale,
    scale: 2,
  });
beforeEach(() => enPantallaDe(390));

describe('el título que se toca', () => {
  const alPulsar = jest.fn();
  const nada = () => undefined;
  /** Como la lectura: volver a un lado, y dos botones al otro. */
  const lectura = (titulo: string, cambio: Partial<PropsPantallaBase> = {}) => (
    <PantallaBase
      titulo={titulo}
      forma="centrada"
      alVolver={nada}
      alPulsarTitulo={{ pista: 'Ver los capítulos', abierto: false, alPulsar }}
      botones={[
        { icono: 'letra', etiqueta: 'La letra', alPulsar: nada },
        { icono: 'editar', etiqueta: 'Una nota', alPulsar: nada },
      ]}
      {...cambio}
    />
  );
  const deTodos = ({ biblia }: typeof es | typeof en): string[] =>
    Object.values(biblia.libros).map((nombre) => `${nombre} 28`);

  // Los márgenes, los dos botones y el de volver, los huecos y la flecha.
  it.each([
    [390, 1, 390 - 40 - 88 - 44 - 16 - 22, 13],
    [390, 1.6, 390 - 40 - 88 - 44 - 16 - 22, 18],
    [320, 1, 320 - 32 - 88 - 44 - 16 - 22, 11],
  ])('a %s con la letra a %s, cualquier libro en su renglón', (ancho, escala, sitio, minimo) => {
    enPantallaDe(ancho, escala);
    for (const titulo of [...deTodos(es), ...deTodos(en)]) {
      renderizar(lectura(titulo));
      const { numberOfLines, style } = screen.getByText(titulo).props;
      const { fontSize } = estiloPlano(style) as { fontSize: number };
      expect(numberOfLines).toBe(1);
      expect(anchoEscrito(titulo, 'titular') * fontSize * escala).toBeLessThanOrEqual(sitio + 0.01);
      expect(fontSize * escala).toBeGreaterThan(minimo);
      screen.unmount();
    }
  });

  it('es un encabezado, y dice que se toca', () => {
    renderizar(lectura('Rut 3'));
    const titulo = screen.getByRole('header', { name: 'Rut 3' });
    expect(titulo.props.accessibilityHint).toBe('Ver los capítulos');
    fireEvent.press(titulo);
    expect(alPulsar).toHaveBeenCalledTimes(1);
  });

  it('donde no hay nada que ver se escribe igual, sin su flecha', () => {
    const comoSeVe = () => {
      const { fontFamily, fontSize } = estiloPlano(screen.getByText('Rut 3').props.style);
      return { fontFamily, fontSize };
    };
    const { rerender } = renderizar(lectura('Rut 3'));
    const antes = comoSeVe();
    rerender(lectura('Rut 3', { alPulsarTitulo: null }));
    expect(comoSeVe()).toEqual(antes);
    const titulo = screen.getByRole('header', { name: 'Rut 3' });
    expect(titulo.props.accessibilityHint).toBeUndefined();
  });
});

describe('detrás de la barra', () => {
  const conBarra = (cambio: Partial<PropsPantallaBase> = {}) => (
    <BottomTabBarHeightContext.Provider value={BARRA_PESTANAS.alto}>
      <PantallaBase titulo="Biblia" {...cambio}>
        <Desplazable>
          <Text>una fila</Text>
        </Desplazable>
      </PantallaBase>
    </BottomTabBarHeightContext.Provider>
  );
  const velos = () => screen.UNSAFE_queryAllByType(LinearGradient);

  it('no asoma nada: se desvanece antes, y no estorba al dedo', () => {
    renderizar(conBarra());
    const [velo, ...otros] = velos();
    expect(otros).toEqual([]);
    const { colors, locations, style } = velo!.props;
    const { height, pointerEvents } = estiloPlano(style) as { height: number } & Record<
      string,
      unknown
    >;
    expect(pointerEvents).toBe('none');
    const { fondo } = coloresClaro;
    expect(colors).toEqual([`${fondo}00`, fondo, fondo]);
    // Opaco desde el borde de la barra, que no está pegada abajo.
    const opacoDesdeAbajo = height * (1 - locations[1]);
    expect(opacoDesdeAbajo).toBeGreaterThan(BARRA_PESTANAS.alto);
    // Y lo último de la lista, subido del todo, queda por encima: el velo no lo toca.
    const lista = screen.getByText('una fila').parent!.parent!;
    let nodo: typeof lista | null = lista;
    while (nodo !== null && nodo.props.contentContainerStyle === undefined) nodo = nodo.parent;
    const { paddingBottom } = estiloPlano(nodo!.props.contentContainerStyle) as {
      paddingBottom: number;
    };
    expect(paddingBottom).toBeGreaterThanOrEqual(height - 0.01);
  });

  it('sin barra no hay nada que tapar', () => {
    renderizar(conBarra({ sinPestanas: true }));
    expect(velos()).toEqual([]);
  });
});
