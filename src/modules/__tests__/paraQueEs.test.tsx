// La portada de un módulo dice para qué es, con la misma frase que en Explorar: contada de dos
// formas distintas, parecerían dos cosas.
import { screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import { PANTALLAS_DE_VER } from '@modules/agenda/__tests__/ver/pantallasDeVer';
import { PantallaListaPredicaciones } from '@modules/predicaciones/screens/PantallaListaPredicaciones';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const conLetra = (fontScale: number): void =>
  void jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width: 390, height: 844, scale: 2, fontScale });
beforeEach(() => conLetra(1));

const { paraQue } = es.explorar;
const [[, agenda]] = PANTALLAS_DE_VER;
const nada = (): undefined => undefined;

it('la Agenda, y con la letra grande deja ese sitio para el día', () => {
  const { unmount } = renderizar(agenda());
  expect(screen.getByText(paraQue.agenda)).toBeTruthy();
  unmount();

  conLetra(1.6);
  renderizar(agenda());
  expect(screen.getByRole('header', { name: es.agenda.titulo })).toBeTruthy();
  expect(screen.queryByText(paraQue.agenda)).toBeNull();
});

it('las predicaciones, también antes de preparar la primera', () => {
  renderizar(
    <PantallaListaPredicaciones
      predicaciones={[]}
      ilegibles={0}
      ahora={new Date('2026-12-29T08:00:00.000Z')}
      seVen={{ sinFecha: 5, yaDadas: 5 }}
      alVerMas={nada}
      alCrear={nada}
      alAbrir={nada}
      alAbrirSerie={nada}
      alVerIlustraciones={nada}
    />,
  );
  expect(screen.getByText(paraQue.predicaciones)).toBeTruthy();
});
