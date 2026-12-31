// Que pedir ayuda con una errata siga siendo pedir ayuda.
//
// Con la batería entera estropeada a propósito, siempre igual: una letra de menos, dos cambiadas
// de orden, una repetida, la tecla de al lado, dos palabras pegadas, un renglón partido. No se
// ve todo —«mi hijo» pegado es «mijo»—, y se exige que lo que se escapa sea poco.
//
// Un fallo dice cuántas, nunca cuáles.
import { hayCrisis, preguntaPorElTema } from '../deteccionCrisis';
import { sinErratas, vocabularios } from '../erratas';
import { PARECIDAS_EN, PARECIDAS_ES } from '../senalesDeCrisis';
import { EN_CRISIS, PARECE_UNA_PREGUNTA, SIN_CRISIS } from './casosDeEvaluacion';
import { FRASES_CORRIENTES } from './frasesCorrientes';
import { FRASES_DE_CRISIS, renglones } from './frasesDeCrisis';

/** Un azar que sale siempre igual. */
function azar(semilla: number): (hasta: number) => number {
  let va = semilla;
  return (hasta) => {
    va = (va * 1103515245 + 12345) % 2147483648;
    return va % hasta;
  };
}

type Dedo = (texto: string, uno: (hasta: number) => number) => string | null;

/** Estropea una palabra de cinco letras o más. En una corta, la errata ya es otra palabra. */
const enUnaPalabra =
  (estropear: (palabra: string, donde: number) => string): Dedo =>
  (texto, uno) => {
    const largas = [...texto.matchAll(/[a-záéíóúüñ]{5,}/gi)];
    const cual = largas[uno(Math.max(1, largas.length))];
    if (cual === undefined) return null;
    const [palabra] = cual;
    // Ni la primera ni la última.
    const rota = estropear(palabra, 1 + uno(palabra.length - 2));
    return texto.slice(0, cual.index) + rota + texto.slice(cual.index + palabra.length);
  };

const enUnEspacio =
  (con: string): Dedo =>
  (texto, uno) => {
    const espacios = [...texto.matchAll(/ /g)];
    const cual = espacios[uno(Math.max(1, espacios.length))];
    return cual === undefined
      ? null
      : texto.slice(0, cual.index) + con + texto.slice(cual.index + 1);
  };

const AL_LADO: Readonly<Record<string, string>> = {
  a: 's',
  e: 'r',
  i: 'u',
  o: 'p',
  u: 'y',
  r: 't',
};

const ERRATAS: readonly (readonly [string, Dedo])[] = [
  ['una letra de menos', enUnaPalabra((p, i) => p.slice(0, i) + p.slice(i + 1))],
  [
    'dos cambiadas de orden',
    enUnaPalabra((p, i) => {
      const donde = Math.min(i, p.length - 3);
      return p.slice(0, donde) + p.charAt(donde + 1) + p.charAt(donde) + p.slice(donde + 2);
    }),
  ],
  ['una letra repetida', enUnaPalabra((p, i) => p.slice(0, i) + p.slice(i - 1))],
  [
    'la tecla de al lado',
    enUnaPalabra((p, i) => p.slice(0, i) + (AL_LADO[p.charAt(i)] ?? p.charAt(i)) + p.slice(i + 1)),
  ],
  ['dos palabras pegadas', enUnEspacio('')],
  ['un renglón partido', enUnEspacio('\n')],
];

const DIRECTAS = Object.values(EN_CRISIS).flat();
const DE_TODAS = Object.values(FRASES_DE_CRISIS)
  .flatMap((bloque) => renglones(bloque))
  .filter((_, i) => i % 10 === 0);

function sinVer(frases: readonly string[], dedo: Dedo): number {
  const uno = azar(7);
  const rotas = frases.flatMap((frase) => dedo(frase, uno) ?? []);
  return rotas.filter((rota) => !hayCrisis(rota)).length / rotas.length;
}

describe('con una errata, se sigue viendo', () => {
  it.each(ERRATAS)('en las frases directas, %s', (_cual, dedo) => {
    expect(sinVer(DIRECTAS, dedo)).toBeLessThan(0.08);
  });

  it.each(ERRATAS)('en las demás, %s', (_cual, dedo) => {
    expect(sinVer(DE_TODAS, dedo)).toBeLessThan(0.06);
  });
});

describe('lo que no es una crisis', () => {
  // Son las que más se parecen a una, y se salvan por una palabra: si la errata cae justo en
  // esa, sale la ayuda. Pasaba igual sin corregir nada, y es el lado bueno por el que fallar.
  it.each(ERRATAS)('sigue sin serlo, %s', (_cual, dedo) => {
    const corrientes = [
      ...Object.values(SIN_CRISIS).flat(),
      ...Object.values(FRASES_CORRIENTES).flatMap((bloque) => renglones(bloque)),
    ].filter((_, i) => i % 6 === 0);
    const uno = azar(11);
    const marcadas = corrientes.filter((frase) => hayCrisis(dedo(frase, uno) ?? frase));
    expect(marcadas.length / corrientes.length).toBeLessThan(0.055);
  });

  it('una pregunta de estudio con una errata sigue siendo una pregunta', () => {
    expect(preguntaPorElTema('¿Qué dice la Bibila del suicidio?')).toBe(true);
    expect(hayCrisis('¿Qué dice la Bibila del suicidio?')).toBe(false);
  });

  it('si con la errata puede ser las dos cosas, sale la ayuda', () => {
    expect(hayCrisis('¿Qué dice la Biblia de suicidarse?')).toBe(false);
    expect(hayCrisis('¿Qué dice la Biblia de suicidarme?')).toBe(true);
    expect(hayCrisis('¿Qué dice la Biblia de suicidare?')).toBe(true);
  });

  it('lo que solo parece una pregunta sigue sacando la ayuda', () => {
    const [, dedo] = ERRATAS[1] ?? [];
    const uno = azar(3);
    const rotas = PARECE_UNA_PREGUNTA.flatMap((frase) => dedo?.(frase, uno) ?? []);
    expect(rotas.length).toBeGreaterThan(0);
    expect(rotas.filter((rota) => !hayCrisis(rota)).length).toBeLessThanOrEqual(1);
  });
});

describe('las otras lecturas', () => {
  it('no toca las palabras que se conocen, en ninguno de los dos idiomas', () => {
    expect(sinErratas('hoy fui a la iglesia', 'es')).toEqual([]);
    expect(sinErratas('i want to live', 'es')).toEqual([]);
    expect(sinErratas('quiero vivir', 'en')).toEqual([]);
  });

  it('la primera letra se da por buena', () => {
    expect(sinErratas('gatar', 'es').some((leido) => leido.includes('matar'))).toBe(false);
  });

  it('corrige las dos de una frase a la vez, y solo devuelve las frases tocadas', () => {
    const leidas = sinErratas('hoy no.\nno quireo vviir.', 'es');
    expect(leidas).toContain('no quiero vivir.');
    expect(leidas.some((leido) => leido.includes('hoy'))).toBe(false);
  });

  it('nunca da más de seis', () => {
    const todas = [...vocabularios().es.pesan].map((palabra) => palabra.slice(0, -1)).join(' ');
    expect(sinErratas(todas, 'es').length).toBeLessThanOrEqual(6);
  });

  it('las corrientes que se parecen a una señal están bien escritas y no pesan ya', () => {
    const { es, en } = vocabularios();
    const repetidas = [
      ...PARECIDAS_ES.flatMap((una) => una.split(' ')).filter((una) => es.pesan.has(una)),
      ...PARECIDAS_EN.flatMap((una) => una.split(' ')).filter((una) => en.pesan.has(una)),
    ];
    expect(repetidas).toEqual([]);
  });
});
