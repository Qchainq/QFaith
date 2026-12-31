// La pregunta que Inicio hace una sola vez.
import { fireEvent, screen } from '@testing-library/react-native';

import { EXPERIENCIAS } from '@modules/agenda/models/organizacion';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { ElegirExperiencia } from '../components/ElegirExperiencia';

const { pregunta, experiencias } = es.miInicio;
beforeEach(() => usarIdioma('es'));

it('se elige de un toque, y en voz alta se dice entera', () => {
  const alElegir = jest.fn();
  renderizar(<ElegirExperiencia alElegir={alElegir} alDejarlo={jest.fn()} />);
  expect(screen.getByRole('header', { name: pregunta.titulo })).toBeTruthy();
  expect(screen.getByText(pregunta.detalle)).toBeTruthy();
  for (const una of EXPERIENCIAS) {
    const { corto, nombre, breve } = experiencias[una];
    expect(screen.getByText(corto)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: `${nombre}. ${breve}` }));
  }
  expect(alElegir.mock.calls).toEqual(EXPERIENCIAS.map((una) => [una]));
});

it('se puede no elegir', () => {
  const [alElegir, alDejarlo] = [jest.fn(), jest.fn()];
  renderizar(<ElegirExperiencia alElegir={alElegir} alDejarlo={alDejarlo} />);
  fireEvent.press(screen.getByRole('button', { name: pregunta.dejarlo }));
  expect(alDejarlo).toHaveBeenCalledTimes(1);
  expect(alElegir).not.toHaveBeenCalled();

  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);
});

it('en inglés', async () => {
  await usarIdioma('en');
  renderizar(<ElegirExperiencia alElegir={jest.fn()} alDejarlo={jest.fn()} />);
  expect(screen.getByText(en.miInicio.experiencias.discipulado.corto)).toBeTruthy();
});
