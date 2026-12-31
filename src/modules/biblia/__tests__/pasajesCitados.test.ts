// Los pasajes que se reconocen en una respuesta del acompañante.
import i18next, { type TFunction } from 'i18next';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import { pasajesCitados } from '../use-cases/pasajesCitados';

const enIdioma = async (idioma: 'es' | 'en'): Promise<TFunction> => {
  const traductor = i18next.createInstance();
  await traductor.init({
    lng: idioma,
    resources: { es: { translation: es }, en: { translation: en } },
  });
  return traductor.t;
};
const vistos = (t: TFunction, texto: string): readonly string[] =>
  pasajesCitados(t, texto).map(({ libro, capitulo, versiculoInicio, versiculoFin }) =>
    [libro, capitulo, versiculoInicio, versiculoFin]
      .filter((parte) => parte !== undefined && parte !== null)
      .join(' '),
  );

describe('en español', () => {
  let t: TFunction;
  beforeAll(async () => void (t = await enIdioma('es')));

  it.each([
    ['Como dice Juan 3:16, y nada más.', ['JHN 3 16']],
    ['Lee el Salmo 23 despacio.', ['PSA 23']],
    ['En Salmos 27:13-14 se espera.', ['PSA 27 13 14']],
    // Acaba en otro capítulo: se va a donde empieza, y no a uno que no existe.
    ['Isaías 52:13–53:12 habla del siervo.', ['ISA 52 13']],
    // Sin confundir el libro con otro que acaba igual.
    ['«1 Juan 4:8»', ['1JN 4 8']],
    ['Está en juan 3 y también en Romanos 8:28.', ['JHN 3', 'ROM 8 28']],
  ])('%s', (texto, esperado) => expect(vistos(t, texto)).toEqual(esperado));

  it('ni una abreviatura, ni un nombre, ni un capítulo que no existe', () => {
    expect(vistos(t, 'Juan tiene 3 hijos. Is 53 personas. Juan 40. Marcos llegó.')).toEqual([]);
  });

  it('el mismo dos veces es uno, y de muchos solo los primeros', () => {
    expect(vistos(t, 'Juan 3:16. Y otra vez Juan 3:16.')).toEqual(['JHN 3 16']);
    expect(vistos(t, 'Juan 1, Juan 2, Juan 3 y Juan 4.')).toHaveLength(3);
  });
});

it('también en el idioma que no es el del teléfono', async () => {
  const t = await enIdioma('en');
  expect(vistos(t, 'Lee el Salmo 23 y luego 1 Juan 4:8.')).toEqual(['PSA 23', '1JN 4 8']);
});

it('y en inglés', async () => {
  expect(vistos(await enIdioma('en'), 'See Psalm 23 and 1 John 4:8.')).toEqual([
    'PSA 23',
    '1JN 4 8',
  ]);
});
