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

it('se elige de un toque, y dice dónde se cambia después', () => {
  const alElegir = jest.fn();
  renderizar(<ElegirExperiencia alElegir={alElegir} />);
  expect(screen.getByRole('header', { name: pregunta.titulo })).toBeTruthy();
  expect(screen.getByText(pregunta.detalle)).toBeTruthy();
  for (const una of EXPERIENCIAS) {
    const { nombre, breve } = experiencias[una];
    const boton = screen.getByRole('button', { name: nombre });
    expect(boton.props.accessibilityHint).toBe(breve);
    fireEvent.press(boton);
  }
  expect(alElegir.mock.calls).toEqual(EXPERIENCIAS.map((una) => [una]));
  // Sin nada que hacer con ello, no se ofrece dejarlo.
  expect(screen.queryByRole('button', { name: pregunta.dejarlo })).toBeNull();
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
  renderizar(<ElegirExperiencia alElegir={jest.fn()} />);
  expect(screen.getByText(en.miInicio.experiencias.discipulado.breve)).toBeTruthy();
});
