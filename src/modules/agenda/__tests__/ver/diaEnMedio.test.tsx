import { Texto } from '@shared/components/Texto';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';
import { screen } from '@testing-library/react-native';

import { useDiaEnMedio } from '../../components/aspecto';

const HOY = '2026-12-29';
function Frase() {
  const enMedio = useDiaEnMedio(HOY);
  return <Texto>{[HOY, '2026-12-31', '2026-12-10'].map(enMedio).join(' | ')}</Texto>;
}

afterEach(async () => usarIdioma('es'));

it('en medio de una frase el día va en minúscula, salvo que su nombre lleve mayúscula', async () => {
  const { unmount } = renderizar(<Frase />);
  expect(screen.getByText('hoy | el jueves | el 10 de diciembre')).toBeTruthy();
  unmount();

  await usarIdioma('en');
  renderizar(<Frase />);
  expect(screen.getByText('today | Thursday | December 10')).toBeTruthy();
});
