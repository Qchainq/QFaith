import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { avisarSiPuedeHerir, eraEseAviso, exigirQueNoHiera } from '../loQueHiere';

const hiere = (texto: string): boolean => {
  try {
    exigirQueNoHiera(texto);
    return false;
  } catch (causa) {
    return eraEseAviso(causa);
  }
};

describe('lo que puede herir a quien lo lea', () => {
  it.each([
    'Eres una mierda',
    'HIJO DE PUTA',
    'vaya cabrón',
    'puuuuta',
    '¡Maricón!',
    'Sois todos unos subnormales.',
    'you are a bitch',
    'Fucking church',
    'Te voy a matar',
    'ojalá te mueras…',
    'I’ll kill you',
    'kill yourself',
  ])('se encuentra «%s»', (texto) => expect(hiere(texto)).toBe(true));

  it.each([
    // Otras palabras que las llevan dentro, o que sin tilde se confunden.
    'Diputados y computadoras',
    'El Cono Sur, un helado de cono',
    'Scunthorpe, shiitake and Dickens',
    // De lo que se pide oración, y no se puede callar.
    'Oren por mi hijo, que quiere dejar la pornografía',
    'Fui víctima de una violación',
    'Mi esposo me insulta y me pega',
    'I was called names at work',
    // Duras, pero de la Biblia o de cada día.
    'Rahab la ramera, y Jefté, hijo de una ramera',
    'Decid a aquella zorra',
    'Balaam’s ass spoke',
    'Fui tonto y me siento idiota',
    'Pray for hell week',
    'Mi perro va a morir',
    '',
  ])('no se señala «%s»', (texto) => expect(hiere(texto)).toBe(false));

  it('la Biblia entera se puede compartir', () => {
    const versiculos = readFileSync(
      join(__dirname, '../../../../../supabase/biblia/rv1909.csv'),
      'utf8',
    ).split('\n');
    expect(versiculos.length).toBeGreaterThan(31000);
    expect(versiculos.filter(hiere)).toEqual([]);
  });

  it('el error no repite lo escrito ni dice qué palabra era', () => {
    try {
      exigirQueNoHiera('una mierda para Marta');
    } catch (causa) {
      expect(JSON.stringify(causa, Object.getOwnPropertyNames(causa))).not.toMatch(
        /mierda para|Marta/,
      );
    }
    expect.assertions(1);
  });

  it('al enviarlo a unas personas se avisa una vez, y decide quien lo escribe', () => {
    const texto = 'En casa me llaman puta. Oren por mí.';
    expect(() => avisarSiPuedeHerir(texto, false)).toThrow();
    expect(() => avisarSiPuedeHerir(texto, true)).not.toThrow();
    expect(() => avisarSiPuedeHerir('Oren por mí.', false)).not.toThrow();
  });
});
