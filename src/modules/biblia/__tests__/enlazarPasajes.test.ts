// Enlazar un pasaje a lo que se escribe, sin tener ninguna traducción a mano.
import i18n, { inicializarI18n } from '@shared/i18n';
import es from '@shared/i18n/locales/es.json';
import { MAXIMO_DE_PASAJES, referenciaLegible } from '@shared/services/contenido/referencia';

import { LIBROS_COMUNES } from '../models/libros';
import {
  pasajesAlGuardar,
  pasajesPorAnadir,
  referenciasEscritas,
} from '../use-cases/enlazarPasajes';

beforeAll(async () => {
  await inicializarI18n();
  await i18n.changeLanguage('es');
});

const JUAN = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };
const t = i18n.t.bind(i18n);

it('están los 66 libros, los mismos que tienen nombre', () => {
  expect(LIBROS_COMUNES.map(({ codigo }) => codigo).sort()).toEqual(
    Object.keys(es.biblia.libros).sort(),
  );
  // Los capítulos de una Biblia de 66 libros. Si se cambia uno, no cuadra.
  expect(LIBROS_COMUNES.reduce((suma, { capitulos }) => suma + capitulos, 0)).toBe(1189);
});

it('lo que se escribe se entiende tal como luego se enseña', () => {
  const [uno] = referenciasEscritas(t, 'juan 3:16-18');
  expect(uno).toEqual({ ...JUAN, versiculoFin: 18 });
  expect(referenciasEscritas(t, referenciaLegible(t, uno!))).toEqual([uno]);
});

it('en el idioma de la persona', async () => {
  await i18n.changeLanguage('en');
  expect(referenciasEscritas(t, 'john 3:16')).toEqual([JUAN]);
  await i18n.changeLanguage('es');
});

it('y si ahí no es nada, en el otro', async () => {
  expect(referenciasEscritas(t, 'john 3:16')).toEqual([JUAN]);
  await i18n.changeLanguage('en');
  expect(referenciasEscritas(t, 'Juan 3:16')).toEqual([JUAN]);
  expect(referenciasEscritas(t, 'Salmo 23')).toHaveLength(1);
  // En el suyo primero: «Jo 1» es John, y no Josué.
  expect(referenciasEscritas(t, 'joh 1').map(({ libro }) => libro)).toEqual(['JHN']);
  await i18n.changeLanguage('es');
});

it('el que ya está no se ofrece otra vez', () => {
  expect(pasajesPorAnadir(t, { pasajes: [], pasaje: 'juan 3:16' })).toEqual([JUAN]);
  expect(pasajesPorAnadir(t, { pasajes: [JUAN], pasaje: 'juan 3:16' })).toEqual([]);
  // Otro versículo del mismo capítulo es otro.
  expect(pasajesPorAnadir(t, { pasajes: [JUAN], pasaje: 'juan 3:17' })).toHaveLength(1);
  expect(pasajesPorAnadir(t, { pasajes: [JUAN], pasaje: 'juan 3:16-18' })).toHaveLength(1);
});

describe('al guardar', () => {
  it('sin nada a medias, los que había', () => {
    expect(pasajesAlGuardar(t, { pasajes: [JUAN], pasaje: '  ' })).toEqual([JUAN]);
  });

  it('lo escrito sin llegar a añadirlo también cuenta, y una sola vez', () => {
    expect(pasajesAlGuardar(t, { pasajes: [], pasaje: 'Juan 3:16' })).toEqual([JUAN]);
    expect(pasajesAlGuardar(t, { pasajes: [JUAN], pasaje: 'Juan 3:16' })).toEqual([JUAN]);
  });

  it.each(['el del domingo', 'ju 1', 'Juan 40'])('«%s» no se tira sin decirlo', (pasaje) => {
    expect(() => pasajesAlGuardar(t, { pasajes: [JUAN], pasaje })).toThrow(
      expect.objectContaining({ claveMensaje: 'biblia.enlazar.sinReconocer' }),
    );
  });
});

it('caben los que hagan falta para orar', () => {
  expect(MAXIMO_DE_PASAJES).toBeGreaterThanOrEqual(20);
});
