// La guía: lo grave está, en los dos idiomas, y al lado hay alguien con quien hablar.
import { screen } from '@testing-library/react-native';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { GUIA } from '../../components/Guia';
import { VistaGuia } from '../../screens/vistas/VistaGuia';
import { pulsar } from '../deDosMontado';

const { guia } = es.acompanamiento;
const textosDe = (de: object): readonly string[] =>
  Object.values(de).flatMap((uno: unknown) =>
    typeof uno === 'string' ? [uno] : textosDe(uno as object),
  );

it('lo grave está a la vista, y cada apartado se abre con todo lo que dice', async () => {
  renderizar(<VistaGuia alVolver={jest.fn()} />);
  expect(screen.getByText(guia.peligro.titulo)).toBeTruthy();
  const graves = GUIA.find(({ grupo }) => grupo === 'grave')?.apartados ?? [];
  expect(graves.map(({ id }) => id)).toEqual(['abuso', 'suicidio', 'autoridad']);
  for (const { id } of graves) {
    const { titulo, puntos } = guia.apartados[id];
    await pulsar(new RegExp(titulo.replace(/[?¿().]/g, '\\$&')));
    for (const punto of Object.values(puntos)) expect(screen.getByText(punto)).toBeTruthy();
  }
});

it('la guía enseña todo lo que hay escrito para ella', () => {
  const enseñados = GUIA.flatMap(({ apartados }) =>
    apartados.map(({ id, puntos }) => [id, [...puntos].sort()]),
  );
  const escritos = Object.entries(guia.apartados).map(([id, { puntos }]) => [
    id,
    Object.keys(puntos).sort(),
  ]);
  expect(new Map(enseñados as [string, string[]][])).toEqual(
    new Map(escritos as [string, string[]][]),
  );
});

it('quien acompaña también puede hablar con alguien ahora', async () => {
  renderizar(<VistaGuia alVolver={jest.fn()} />);
  await pulsar(es.ayuda.ahora.titulo);
  expect(await screen.findByRole('button', { name: es.comun.cerrar })).toBeTruthy();
});

it.each([
  ['es', es.acompanamiento.guia],
  ['en', en.acompanamiento.guia],
])('no hay ningún teléfono escrito (%s): el de otro país haría perder tiempo', (_idioma, textos) =>
  expect(textosDe(textos).filter((texto) => /\d{2,}/.test(texto))).toEqual([]),
);
