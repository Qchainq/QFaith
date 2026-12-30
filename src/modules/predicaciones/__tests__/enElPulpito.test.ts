// Lo que se tiene delante al hablar: qué partes, de qué tamaño, por dónde se va y cuánto queda.
import { inicializarI18n } from '@shared/i18n';
import { esquemaVez, LARGO_DE_COMO_FUE } from '@shared/services/contenido/predicacion';

import { comoSeVen } from '../components/aspectoDelBloque';
import { medidaDelAtril, type LoQueSeSabeDelAtril } from '../components/letraDelAtril';
import {
  claveDelPulpito,
  leerClaveDelPulpito,
  leerClaveDeParte,
  leerClaveDeIlustracion,
} from '../models/clave';
import { empezar, irABloque, pausar, seEstabaDando } from '../models/cronometro';
import { ponerVez } from '../use-cases/despues';
import {
  cuantasSinEscribir,
  loLlenoDe,
  loQueQueda,
  partesParaDar,
  pasajesParaDar,
  posicionDe,
  segundosPrevistos,
  SOLO_LA_IDEA,
} from '../use-cases/pulpito';
import { comprobarTaller, tallerDe } from '../use-cases/taller';
import { bloque, juan10, predicacion } from './predicacionDePrueba';

describe('las partes que se dan', () => {
  const conHuecos = predicacion({
    bloques: [
      bloque('a'),
      bloque('b', { clase: 'llamado', texto: '  ' }),
      bloque('c', { clase: 'libre', texto: '' }),
      bloque('d', { clase: 'libre', texto: '', minutos: 5 }),
    ],
  });

  it('la que está sin escribir también sale, menos una hoja en blanco sin nada que decir', () => {
    expect(partesParaDar(conHuecos).map(({ id }) => id)).toEqual(['a', 'b', 'd']);
    expect(cuantasSinEscribir(conHuecos)).toBe(2);
  });

  it('y se pueden dejar fuera', () => {
    expect(partesParaDar(conHuecos, { conVacias: false }).map(({ id }) => id)).toEqual(['a']);
  });

  it('sin escribir se ve por su nombre, en grande y sin repetirlo', () => {
    const { t } = inicializarI18n();
    expect(comoSeVen(t, partesParaDar(conHuecos)).map((una) => [una.nombre, una.titulo])).toEqual([
      ['Punto', ''],
      ['', 'Llamado'],
      ['', 'Texto libre'],
    ]);
  });

  it('con una forma recién puesta y nada escrito, se tienen la idea y los pasajes', () => {
    const soloHuecos = predicacion({ bloques: [bloque('a', { texto: '' })] });
    expect(partesParaDar(soloHuecos)).toMatchObject([{ id: SOLO_LA_IDEA }]);
    expect(cuantasSinEscribir(soloHuecos)).toBe(0);
  });

  it('sin bosquejo se tienen la idea y los pasajes', () => {
    expect(partesParaDar(predicacion())).toMatchObject([
      { id: SOLO_LA_IDEA, titulo: 'El buen pastor', texto: 'Conoce a cada una', pasajes: [juan10] },
    ]);
    expect(partesParaDar(predicacion({ idea: ' ', pasajes: [] }))).toEqual([]);
  });

  it('un bosquejo escrito de una vez, como antes, también se da', () => {
    expect(partesParaDar(predicacion({ bosquejo: 'Una voz entre muchas' }))).toMatchObject([
      { texto: 'Una voz entre muchas' },
    ]);
  });

  it('si la parte por la que se iba ya no está, se empieza por la primera', () => {
    const partes = [bloque('a'), bloque('b')];
    expect(posicionDe(partes, 'b')).toBe(1);
    expect(posicionDe(partes, 'otra')).toBe(0);
  });

  it('un pasaje que sale en varias partes se prepara una vez', () => {
    const otro = { ...juan10, versiculoInicio: 1, versiculoFin: 6 };
    const partes = [bloque('a', { pasajes: [juan10, otro] }), bloque('b', { pasajes: [otro] })];
    expect(pasajesParaDar(predicacion(), partes)).toEqual([juan10, otro]);
  });
});

describe('el tiempo', () => {
  it('es el que se quería o, sin decirlo, el que suman las partes', () => {
    const partes = [bloque('a', { minutos: 4 }), bloque('b', { minutos: 8 })];
    expect(segundosPrevistos({ minutos: 30 }, partes)).toBe(1800);
    expect(segundosPrevistos({ minutos: null }, partes)).toBe(720);
    expect(segundosPrevistos({ minutos: null }, [])).toBeNull();
  });

  it.each([
    [0, { quedan: 30 }],
    [60, { quedan: 29 }],
    [61, { quedan: 29 }],
    [1799, { quedan: 1 }],
    [1800, { quedan: 0 }],
    // Un minuto de cortesía: «+0 min» no diría nada.
    [1859, { quedan: 0 }],
    [1860, { deMas: 1 }],
    [2100, { deMas: 5 }],
  ])('a los %i segundos de 30 minutos se dice %j', (segundos, dice) => {
    expect(loQueQueda(1800, segundos * 1000)).toEqual(dice);
  });

  it('la línea de una parte se llena y ahí se queda', () => {
    const parte = bloque('a', { minutos: 4 });
    expect(loLlenoDe(parte, 60_000)).toBe(0.25);
    expect(loLlenoDe(parte, 999_000)).toBe(1);
  });

  it('una parte con solo un título, y sin minutos, no tiene línea', () => {
    expect(loLlenoDe(bloque('a', { titulo: '', texto: '' }), 60_000)).toBeNull();
  });
});

describe('volver a ella al abrir la aplicación', () => {
  const CERO = Date.parse('2027-01-10T11:00:00.000Z');
  const alCabo = (minutos: number) => CERO + minutos * 60_000;
  const dando = empezar({ predicacionId: 'p1', para: 'pulpito', bloqueId: 'a' }, CERO);

  it('si se estaba dando hace un momento, se vuelve, también en pausa', () => {
    expect(seEstabaDando(dando, alCabo(35))).toBe(true);
    expect(seEstabaDando(pausar(dando, alCabo(10)), alCabo(20))).toBe(true);
    expect(seEstabaDando(irABloque(dando, 'b', alCabo(50)), alCabo(100))).toBe(true);
  });

  it('un ensayo, o lo que se dejó abierto hace rato, no se pone delante de nadie', () => {
    expect(seEstabaDando({ ...dando, para: 'ensayo' }, alCabo(1))).toBe(false);
    expect(seEstabaDando(dando, alCabo(60))).toBe(false);
  });

  it('se nombra desde fuera sin confundirse con otra cosa', () => {
    expect(leerClaveDelPulpito(claveDelPulpito('p1'))).toBe('p1');
    expect(leerClaveDelPulpito('p1')).toBeNull();
    expect(leerClaveDeParte(claveDelPulpito('p1'))).toBeNull();
    expect(leerClaveDeIlustracion(claveDelPulpito('p1'))).toBeNull();
  });
});

describe('de qué tamaño se ve', () => {
  const medida = (cambio: Partial<LoQueSeSabeDelAtril> = {}) =>
    medidaDelAtril({
      partes: [{ titulo: 'Una voz', texto: 'Conoce a cada una' }],
      letra: 1,
      letraDelTelefono: 1,
      ancho: 390,
      alto: 844,
      margenes: { left: 0, right: 0 },
      ...cambio,
    });

  it('se lee a un metro, y crece con la letra elegida y con la del teléfono', () => {
    expect(medida().tamano).toBe(28);
    expect(medida({ letra: 1.4 }).tamano).toBe(39);
    expect(medida({ letraDelTelefono: 1.6 }).tamano).toBe(44);
    expect(medida({ letraDelTelefono: 3 }).tamano).toBe(56);
    expect(medida({ ancho: 820, alto: 1180 }).tamano).toBe(35);
  });

  it('la palabra más larga cabe entera, en la pantalla más estrecha y con la letra más grande', () => {
    const larga = 'desafortunadamente';
    const { tamano, lateral } = medida({
      partes: [{ titulo: '', texto: `Y ${larga} no salió` }],
      letra: 1.8,
      letraDelTelefono: 2,
      ancho: 320,
      alto: 568,
    });
    expect(larga.length * tamano * 0.54).toBeLessThanOrEqual(320 - lateral * 2 + 1);
    expect(tamano).toBeGreaterThanOrEqual(18);
  });

  it('un enlace pegado en una parte no encoge la letra, y se sigue pudiendo cambiar', () => {
    const con = (texto: string, letra = 1) =>
      medida({ letra, partes: [{ titulo: 'Una voz', texto: `Conoce a cada una. ${texto}` }] });
    for (const pegado of [
      'https://ejemplo.org/apuntes/el-buen-pastor?parte=2&idioma=es',
      'www.ejemplo.org/pastor',
      'alguien.inventado@ejemplo.org',
      '______________________________',
      'x'.repeat(60),
    ]) {
      expect(con(pegado).tamano).toBe(28);
      expect(con(pegado, 1.4).tamano).toBe(39);
    }
    // Dos frases que se escribieron sin el espacio son dos palabras.
    expect(con('misericordia.Desafortunado').tamano).toBe(con('misericordia').tamano);
  });

  it('tumbado, el renglón no se hace interminable, y no se mete bajo la muesca', () => {
    const { tamano, lateral } = medida({
      ancho: 1180,
      alto: 820,
      margenes: { left: 47, right: 47 },
    });
    expect((1180 - lateral * 2) / (tamano * 0.54)).toBeLessThanOrEqual(53);
    expect(medida({ ancho: 844, alto: 390, margenes: { left: 47, right: 0 } }).lateral).toBe(47);
  });
});

describe('las veces que se ha dado', () => {
  const vez = (id: string, fecha: string) =>
    esquemaVez.parse({ id, fecha, lugar: '', minutos: null, comoFue: '', cambiaria: '' });

  it('corregir una no la apunta dos veces, y quedan por orden de día', () => {
    const veces = [vez('a', '2026-03-01'), vez('b', '2026-06-01')];
    expect(ponerVez(veces, { ...vez('b', '2026-01-01'), minutos: 30 })).toEqual([
      { ...vez('b', '2026-01-01'), minutos: 30 },
      vez('a', '2026-03-01'),
    ]);
  });

  it('lo que no cabe en «Cómo fue» se dice antes de guardar', () => {
    const larga = { ...vez('a', '2026-03-01'), comoFue: 'a'.repeat(LARGO_DE_COMO_FUE + 1) };
    // Mientras se escribe no se quita nada.
    expect(ponerVez([], larga)).toEqual([larga]);
    const habia = tallerDe(predicacion());
    expect(() => comprobarTaller({ ...habia, veces: [larga] }, habia)).toThrow();
  });
});
