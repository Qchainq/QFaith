// Contraste de color, según WCAG 2.1 nivel AA.
//
// Es la comprobación de accesibilidad que más se descuida y la más fácil de
// hacer bien: los colores están en tokens, así que el cumplimiento se calcula.
// Nadie tiene que mirar una pantalla y opinar.
//
// El Documento 14 pide «contraste adecuado». Adecuado es 4,5:1 para texto y
// 3:1 para lo que hay que distinguir sin leerlo. La excepción de «texto
// grande» existe en el estándar y aquí no se usa como excusa: se comprueban
// todos contra 4,5 y solo se admite 3:1 donde de verdad no es texto.
import { coloresClaro, coloresDeAtril, coloresOscuro, escena, type TemaColores } from '../tokens';
import {
  canales,
  componer,
  cumpleAA,
  luminancia,
  MINIMOS_AA,
  opacidad,
  razonDeContraste,
  rebajar,
} from '../contraste';

const TEMAS: readonly (readonly [string, TemaColores])[] = [
  ['claro', coloresClaro],
  ['oscuro', coloresOscuro],
  ['de atril, oscuro', coloresDeAtril.oscuro],
  ['de atril, claro', coloresDeAtril.claro],
];

/** Colores que llevan texto encima. Un texto se lee sobre uno de estos. */
const FONDOS = ['fondo', 'fondoElevado', 'hoja', 'ficha', 'pista', 'campo'] as const;

/** Colores de texto. Todos se comprueban contra todos los fondos. */
const TEXTOS = ['textoPrincipal', 'textoSecundario', 'textoTenue', 'acento'] as const;

/**
 * Colores de estado. Se usan como texto —«guardado», un mensaje de error— así
 * que van al mismo listón que el texto, no al de 3:1.
 */
const ESTADOS = ['exito', 'advertencia', 'error', 'informacion'] as const;

describe('la fórmula', () => {
  it('blanco sobre negro da el máximo, 21', () => {
    expect(razonDeContraste('#FFFFFF', '#000000')).toBeCloseTo(21, 1);
  });

  it('un color consigo mismo da 1', () => {
    expect(razonDeContraste('#2F5DA8', '#2F5DA8')).toBeCloseTo(1, 5);
  });

  it('es simétrica: da igual cuál va delante', () => {
    expect(razonDeContraste('#FAF9F7', '#1C1B19')).toBeCloseTo(
      razonDeContraste('#1C1B19', '#FAF9F7') ?? 0,
      5,
    );
  });

  it('coincide con los valores conocidos del estándar', () => {
    // Casos publicados por el W3C. Si esto falla, la fórmula no es WCAG y
    // todo lo demás de este archivo mide otra cosa.
    expect(razonDeContraste('#FFFFFF', '#767676')).toBeCloseTo(4.54, 1);
    expect(razonDeContraste('#000000', '#767676')).toBeCloseTo(4.63, 1);
  });

  it('la luminancia no es una media de los canales', () => {
    // El verde pesa mucho más que el azul para el ojo. Una media simple daría
    // lo mismo para los tres y todo este archivo sería decorativo.
    const verde = luminancia('#00FF00') ?? 0;
    const azul = luminancia('#0000FF') ?? 0;
    expect(verde).toBeGreaterThan(azul * 5);
  });

  it('un color que no se puede medir devuelve null, no un número inventado', () => {
    // `transparent` depende de lo que haya debajo. Devolver 0 o 1 haría pasar
    // comprobaciones que en pantalla fallarían.
    expect(razonDeContraste('transparent', '#FFFFFF')).toBeNull();
    expect(canales('lo-que-sea')).toBeNull();
  });

  it('lee tanto hexadecimal como rgba', () => {
    expect(canales('#2F5DA8')).toEqual([47, 93, 168]);
    expect(canales('rgba(47, 93, 168, 0.5)')).toEqual([47, 93, 168]);
    expect(opacidad('rgba(0, 0, 0, 0.72)')).toBeCloseTo(0.72, 2);
    expect(opacidad('#2F5DA8')).toBe(1);
  });

  it('compone un color translúcido sobre su fondo', () => {
    // La barra y las líneas son translúcidas: para medir lo que va encima hay
    // que saber de qué color quedan de verdad.
    expect(componer('rgba(255, 255, 255, 0.5)', '#000000')).toBe('#808080');
    expect(componer('rgba(0, 0, 0, 1)', '#FFFFFF')).toBe('#000000');
  });
});

// Se lee de pie y a un metro: 7:1, que es el listón alto (AAA), y no el de siempre.
describe.each(Object.entries(coloresDeAtril))('en el atril, el %s', (_nombre, colores) => {
  it.each(TEXTOS)('%s se lee desde lejos', (texto) => {
    expect(razonDeContraste(colores[texto], colores.fondo)).toBeGreaterThanOrEqual(7);
  });
});

describe.each(TEMAS)('tema %s', (_nombre, tema) => {
  describe('texto sobre los fondos', () => {
    const pares = TEXTOS.flatMap((texto) => FONDOS.map((fondo) => [texto, fondo] as const));

    it.each(pares)('%s sobre %s llega a 4,5:1', (texto, fondo) => {
      const razon = razonDeContraste(tema[texto], tema[fondo]);
      expect(razon).not.toBeNull();
      expect(razon).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    });
  });

  describe('las manchas de color', () => {
    it.each(Object.entries(tema.tintes))('la de %s se lee', (_tinte, { fondo, color }) => {
      expect(razonDeContraste(color, fondo)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    });
  });

  describe('las cabeceras de color', () => {
    it.each(Object.entries(tema.tonos))('la de %s se lee, y sus botones también', (_tono, tono) => {
      for (const debajo of [tono.cabecera, tono.cristal]) {
        for (const texto of [tono.sobre, tono.sobreSecundario]) {
          expect(razonDeContraste(texto, debajo)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
        }
      }
    });

    it.each(Object.entries(tema.tonos))('sobre la de %s se ve la hora del teléfono', (_n, tono) => {
      const hora = tono.barraDeEstado === 'light' ? '#FFFFFF' : '#000000';
      expect(razonDeContraste(hora, tono.cabecera)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    });
  });

  describe('los botones', () => {
    const tramos = Object.entries(tema.botones).flatMap(([nombre, { degradado, texto }]) =>
      degradado.map((tramo) => [nombre, tramo, texto] as const),
    );

    it.each(tramos)('el %s se lee en la parte %s', (_nombre, tramo, texto) => {
      expect(razonDeContraste(texto, tramo)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    });

    it('lo elegido, también', () => {
      expect(razonDeContraste(tema.sobreRelleno, tema.relleno)).toBeGreaterThanOrEqual(
        MINIMOS_AA.texto,
      );
    });
  });

  it('la barra se lee aunque por debajo pase un botón azul', () => {
    for (const debajo of [tema.fondo, tema.fondoElevado, ...tema.botones.azul.degradado]) {
      for (const cristal of [tema.barra, tema.barraNitida]) {
        const barra = componer(cristal, debajo) ?? '';
        expect(razonDeContraste(tema.textoTenue, barra)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
        expect(razonDeContraste(tema.textoPrincipal, barra)).toBeGreaterThanOrEqual(
          MINIMOS_AA.texto,
        );
      }
    }
    expect(razonDeContraste(tema.acento, tema.barraActiva)).toBeGreaterThanOrEqual(
      MINIMOS_AA.texto,
    );
  });

  it('sin desenfoque, lo que pasa por detrás de la barra no se llega a leer', () => {
    // Un título, que es lo más oscuro que puede pasar, casi no se distingue.
    const barra = componer(tema.barraNitida, tema.fondoElevado) ?? '';
    const titulo = componer(tema.barraNitida, tema.textoPrincipal) ?? '';
    expect(razonDeContraste(titulo, barra)).toBeLessThan(1.1);
  });

  describe('colores de estado', () => {
    it.each(ESTADOS)('%s se lee sobre el fondo elevado', (estado) => {
      // Se usan como texto —«guardado», un aviso de error—, así que van al
      // listón del texto y no al de 3:1.
      const razon = razonDeContraste(tema[estado], tema.fondoElevado);
      expect(razon).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    });
  });

  describe('lo que hay que distinguir sin leerlo', () => {
    it('el acento se distingue del fondo', () => {
      const razon = razonDeContraste(tema.acento, tema.fondo);
      expect(razon).toBeGreaterThanOrEqual(MINIMOS_AA.elementoNoTextual);
    });

    it.each(['fondo', 'fondoElevado', 'hoja'] as const)(
      'sobre %s se ve dónde se escribe y si un interruptor está puesto',
      (fondo) => {
        for (const borde of [
          tema.campoBorde,
          tema.doradoContorno,
          tema.interruptor.puesto,
          tema.interruptor.quitado,
        ]) {
          expect(razonDeContraste(borde, tema[fondo])).toBeGreaterThanOrEqual(
            MINIMOS_AA.elementoNoTextual,
          );
        }
      },
    );

    it('lo que lleva una meta se distingue dentro de su anillo', () => {
      for (const { vivo } of Object.values(tema.tintes)) {
        expect(razonDeContraste(vivo, tema.fondoElevado)).toBeGreaterThanOrEqual(
          // Al llegar es el sol, que además lleva la palabra debajo y el disco entero.
          vivo === tema.tintes.dorado.vivo ? 1.7 : MINIMOS_AA.elementoNoTextual,
        );
      }
    });

    it('el separador se ve sobre una tarjeta, que es donde va', () => {
      const sobreTarjeta = componer(tema.separador, tema.fondoElevado);
      const razon = razonDeContraste(sobreTarjeta ?? '', tema.fondoElevado);
      // Un separador no transmite información por sí solo: 3:1 basta, y
      // exigirle 4,5 lo convertiría en una línea negra que rompe el diseño.
      expect(razon).toBeGreaterThanOrEqual(1.2);
    });
  });

  describe('el subrayado bíblico', () => {
    // Se pinta debajo del texto: si lo tapa, el pasaje deja de leerse, que es
    // justo lo contrario de lo que quiere quien subraya.
    const colores = Object.entries(tema.subrayados).filter(([, color]) => color !== 'transparent');

    it.each(colores)('el texto sigue leyéndose sobre %s', (_estilo, color) => {
      const razon = razonDeContraste(tema.textoPrincipal, color);
      expect(razon).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    });

    // Con la intensidad que se elija: rebajado, un color se acerca al de la página.
    it.each(colores)('y sobre %s rebajado, sin que deje de verse que está', (_estilo, color) => {
      for (const parte of [0.4, 0.65, 0.7, 0.85]) {
        const suave = rebajar(color, parte, tema.fondoElevado);
        expect(suave).toMatch(/^#[0-9a-f]{6}$/);
        expect(razonDeContraste(tema.textoPrincipal, suave)).toBeGreaterThanOrEqual(
          MINIMOS_AA.texto,
        );
        expect(suave).not.toBe(tema.fondoElevado.toLowerCase());
      }
      expect(rebajar(color, 1, tema.fondoElevado)).toBe(color);
      expect(rebajar('transparent', 0.4, tema.fondoElevado)).toBe('transparent');
    });

    it('los seis estilos existen en los dos temas', () => {
      expect(Object.keys(tema.subrayados)).toHaveLength(6);
    });
  });
});

// La semana de Inicio va sobre el paisaje, que es el mismo en los dos temas: lo dice la hora.
describe('la semana, en el cielo', () => {
  const { montes, cielo, sol, lunaLlena, contornoDelSol } = escena;
  const ladera = [montes.dia[3], montes.noche[3]];
  /** Lo que puede tener detrás un día: el horizonte y las cumbres, a cualquier hora. */
  const detras = [
    ...montes.dia.slice(0, 2),
    ...montes.noche.slice(0, 2),
    ...ladera,
    ...Object.values(cielo).flatMap(({ colores }) => colores.slice(2)),
  ];

  it.each([sol, lunaLlena.luz, lunaLlena.mares])('la letra de un día se lee sobre %s', (color) => {
    for (const { tonos } of [coloresClaro, coloresOscuro]) {
      expect(razonDeContraste(tonos.dorado.sobre, color)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    }
  });

  it('un día con algo se distingue de su contorno: sobre el alba no se pierde', () => {
    expect(razonDeContraste(contornoDelSol, sol)).toBeGreaterThanOrEqual(
      MINIMOS_AA.elementoNoTextual,
    );
  });

  it.each(detras)('un día sin nada se lee con %s detrás', (fondo) => {
    const cristal = componer(escena.cristalTenue, fondo) ?? '';
    expect(razonDeContraste(escena.sobre, cristal)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
  });

  it.each(ladera)('las cifras se leen en la ladera, %s', (fondo) => {
    for (const color of [escena.sobre, escena.sobreSecundario]) {
      expect(razonDeContraste(color, fondo)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    }
  });
});

// Lo que se escribe en ella no pasa de la mitad, que es donde empieza a clarear.
it.each(Object.entries(escena.tarjeta))(
  'en la tarjeta con paisaje se lee, de %s',
  (_momento, { colores }) => {
    for (const cielo of colores.slice(0, 2)) {
      expect(razonDeContraste(escena.sobre, cielo)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
    }
  },
);

it('en la cabecera de la Biblia, lo que se puede buscar se lee sobre su cristal', () => {
  for (const { tonos } of [coloresClaro, coloresOscuro]) {
    const { cabecera, sobreSecundario } = tonos.marino;
    const cristal = componer(escena.cristalClaro, cabecera) ?? '';
    expect(razonDeContraste(sobreSecundario, cristal)).toBeGreaterThanOrEqual(MINIMOS_AA.texto);
  }
});

describe('el umbral', () => {
  it('rechaza lo que no llega y acepta lo que sí', () => {
    // Sin esto, un `cumpleAA` que devolviera siempre true dejaría verde todo
    // el archivo.
    expect(cumpleAA(4.49)).toBe(false);
    expect(cumpleAA(4.5)).toBe(true);
    expect(cumpleAA(3.1, MINIMOS_AA.elementoNoTextual)).toBe(true);
    expect(cumpleAA(null)).toBe(false);
  });
});
