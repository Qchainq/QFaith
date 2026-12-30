// Lo que ya se tenía de un pasaje sale, lo que no es suyo no, y no se tarda.
import type { NotaSermon } from '@modules/sermones/models/sermon';
import { inicializarI18n } from '@shared/i18n';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { Predicacion } from '../models/predicacion';
import {
  deLaBiblia,
  loEscritoSobre,
  seTocan,
  textoParaLosApuntes,
} from '../use-cases/loQueYaTienes';
import { bloque, ilustracion, juan10, predicacion } from './predicacionDePrueba';

const t = inicializarI18n().getFixedT('es');

const pasaje = (
  versiculoInicio: number | null,
  versiculoFin: number | null = null,
  capitulo = 10,
  libro = 'JHN',
): Referencia => ({ libro, capitulo, versiculoInicio, versiculoFin });

const nota = (cambio: Partial<NotaSermon>): NotaSermon => ({
  id: 's1',
  titulo: 'El domingo',
  texto: '',
  destacados: [],
  pasajes: [],
  sermonId: null,
  creadaEn: '2026-11-01T10:00:00.000Z',
  actualizadaEn: '2026-11-01T10:00:00.000Z',
  ...cambio,
});

it.each<[string, Referencia, Referencia, boolean]>([
  ['uno dentro del otro', pasaje(11, 16), pasaje(14), true],
  ['por la punta', pasaje(11, 16), pasaje(16, 18), true],
  ['justo después', pasaje(11, 16), pasaje(17), false],
  ['justo antes', pasaje(11, 16), pasaje(1, 10), false],
  ['el capítulo entero con cualquiera', pasaje(null), pasaje(40), true],
  ['otro capítulo', pasaje(null), pasaje(null, null, 11), false],
  ['otro libro', pasaje(3), pasaje(3, null, 10, 'LUK'), false],
])('%s', (_caso, uno, otro, seDebe) => {
  expect(seTocan(uno, otro)).toBe(seDebe);
  expect(seTocan(otro, uno)).toBe(seDebe);
});

it('de la Biblia, las notas y lo marcado que tocan, sin los capítulos dados por leídos', () => {
  const lugar = { traduccionId: 'rv', libro: 'JHN', capitulo: 10 };
  const creadoEn = '2026-11-01T10:00:00.000Z';
  const { notas, marcados } = deLaBiblia([juan10], {
    notas: [
      { id: 'vieja', ...pasaje(11), traduccionId: null, actualizadaEn: '2026-01-01' },
      { id: 'otra', ...pasaje(2), traduccionId: null, actualizadaEn: '2026-05-01' },
      { id: 'nueva', ...pasaje(null), traduccionId: null, actualizadaEn: '2026-09-01' },
    ],
    subrayados: [
      { id: 'a', ...lugar, versiculoInicio: 14, versiculoFin: 15, estilo: 'amarillo', creadoEn },
      { id: 'b', ...lugar, versiculoInicio: 30, versiculoFin: 30, estilo: 'amarillo', creadoEn },
    ],
    marcadores: [
      { id: 'c', ...lugar, versiculo: null, creadoEn },
      { id: 'd', ...lugar, versiculo: 11, creadoEn },
    ],
  });
  expect(notas.map(({ id }) => id)).toEqual(['nueva', 'vieja']);
  expect(marcados.map(({ versiculos }) => versiculos).sort()).toEqual([[11], [14, 15]]);
});

describe('lo que se escribió', () => {
  const sobre = (loEscrito: {
    readonly sermones?: readonly NotaSermon[];
    readonly predicaciones?: readonly Predicacion[];
  }) =>
    loEscritoSobre(t, [juan10], {
      sermones: [],
      predicaciones: [],
      ilustraciones: [],
      ...loEscrito,
    });

  it('una nota de un sermón, por el pasaje que lleva o por el que nombra', async () => {
    const { sermones } = await sobre({
      sermones: [
        nota({ id: 'enlazada', pasajes: [pasaje(16)] }),
        nota({ id: 'citada', texto: 'Nos llevó a Juan 10:14, y luego a otra cosa' }),
        nota({ id: 'destacada', destacados: ['En inglés: John 10:11'] }),
        nota({ id: 'de-otro', texto: 'Éramos 10, y se leyó Juan 3:16' }),
        nota({ id: 'de-otro-sitio', texto: 'Juan 10:40' }),
      ],
    });
    expect(sermones.map(({ id }) => id).sort()).toEqual(['citada', 'destacada', 'enlazada']);
  });

  it('una predicación, también si solo sale en un bloque o en los apuntes', async () => {
    const con = (id: string, cambio: Partial<Predicacion>) =>
      predicacion({ id, pasajes: [], fecha: null, ...cambio });
    const { predicaciones } = await sobre({
      predicaciones: [
        con('en-un-bloque', { bloques: [bloque('a', { pasajes: [pasaje(12)] })] }),
        con('en-el-bosquejo', { bosquejo: 'Ver Juan 10' }),
        con('en-los-apuntes', { estudio: { respuestas: [], apuntes: 'cf. Juan 10:16' } }),
        con('en-ninguno', { titulo: 'El sembrador' }),
      ],
    });
    expect(predicaciones.map(({ id }) => id).sort()).toEqual([
      'en-el-bosquejo',
      'en-los-apuntes',
      'en-un-bloque',
    ]);
  });

  it('y una ilustración. Lo más reciente, primero', async () => {
    const { ilustraciones } = await loEscritoSobre(t, [juan10], {
      sermones: [],
      predicaciones: [],
      ilustraciones: [
        ilustracion({ id: 'vieja', pasajes: [juan10], creadoEn: '2025-01-01' }),
        ilustracion({ id: 'nueva', texto: 'Para Juan 10:11', creadoEn: '2026-01-01' }),
        ilustracion({ id: 'otra' }),
      ],
    });
    expect(ilustraciones.map(({ id }) => id)).toEqual(['nueva', 'vieja']);
  });

  it('sin pasajes no hay nada que buscar', async () => {
    const todo = { sermones: [nota({})], predicaciones: [predicacion()], ilustraciones: [] };
    expect(await loEscritoSobre(t, [], todo)).toEqual({
      sermones: [],
      predicaciones: [],
      ilustraciones: [],
    });
  });

  it('con miles no se tarda', async () => {
    const largo = 'Una frase cualquiera con el número 10 dentro, y otra más detrás. '.repeat(40);
    const sermones = Array.from({ length: 3_000 }, (_, i) =>
      nota({ id: `s${i}`, texto: i % 100 === 0 ? `${largo} Juan 10:11` : largo }),
    );
    const desde = Date.now();
    const encontradas = await sobre({ sermones });
    expect(encontradas.sermones).toHaveLength(30);
    // Holgado: es para que se note si alguien lo hace diez veces más lento.
    expect(Date.now() - desde).toBeLessThan(6_000);
  });
});

it('llevarlo a los apuntes dice de dónde sale', () => {
  expect(textoParaLosApuntes(t, { texto: ' Conoce a cada una ', pasaje: pasaje(14) })).toBe(
    'Juan 10:14\nConoce a cada una',
  );
  expect(textoParaLosApuntes(t, { titulo: 'El domingo', texto: 'Una voz' })).toBe(
    'El domingo\nUna voz',
  );
});
