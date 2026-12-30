// El sonido con el que avisa la aplicación, hecho desde cero.
//
// Se calcula en vez de grabarse o descargarse: así no hay derechos de nadie, y quien quiera
// cambiarlo cambia una nota. Escribe `assets/sonido/amanecer.wav`, que es el que va dentro de
// la aplicación. Con una carpeta, deja ahí también los otros que se probaron:
//
//   node scripts/sonido-de-aviso.mjs [carpeta]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MUESTRAS = 44_100;
/** Por debajo de lo más alto que cabe: algún altavoz raspa si se llega. */
const TOPE = 0.7;

const NOTA = { D4: 293.66, A4: 440, D5: 587.33, G5: 783.99, A5: 880, D6: 1174.66, E6: 1318.51 };

/** Cada armónico: a cuántas veces la nota, cuánto suena y cuánto tarda en apagarse. */
const LAMINA = [
  [1, 1, 0.85],
  [1.003, 0.35, 0.8],
  [2, 0.2, 0.4],
  [3, 0.07, 0.22],
  // El toque del dedo en la lámina: se va enseguida, y es lo que hace que no parezca un pitido.
  [5.4, 0.12, 0.035],
];
/** Los de una campana pequeña, que no son múltiplos exactos. */
const CAMPANA = [
  [0.5, 0.32, 1.5],
  [1, 0.8, 1.1],
  [1.2, 0.2, 0.7],
  [1.5, 0.16, 0.5],
  [2, 0.3, 0.5],
  [2.67, 0.1, 0.22],
  [4.1, 0.07, 0.08],
];

const sumar = (pista, desde, valorEn) => {
  for (let i = Math.round(desde * MUESTRAS); i < pista.length; i += 1) {
    pista[i] += valorEn(i / MUESTRAS - desde);
  }
};

function tocar(pista, { nota, en, fuerza, armonicos, ataque = 0.005 }) {
  for (const [veces, cuanto, caida] of armonicos) {
    const giro = 2 * Math.PI * nota * veces;
    sumar(pista, en, (t) => {
      const entrada = t < ataque ? 0.5 - 0.5 * Math.cos((Math.PI * t) / ataque) : 1;
      return fuerza * cuanto * entrada * Math.exp(-t / caida) * Math.sin(giro * t);
    });
  }
}

/** Un colchón que asoma despacio por debajo, como la claridad antes del sol. */
const fondo = (pista, notas, fuerza) => {
  for (const nota of notas) {
    sumar(
      pista,
      0,
      (t) =>
        fuerza *
        Math.sin(Math.PI * Math.min(1, t / 2.4)) ** 2 *
        Math.sin(2 * Math.PI * nota * t + Math.sin(2 * Math.PI * 0.7 * t) * 0.3),
    );
  }
};

/** Una sala pequeña: cuatro ecos que se repiten, cada vez más apagados, y dos que los mezclan. */
function conSala(seco, cuanto) {
  const eco = new Float64Array(seco.length);
  for (const retardo of [0.0297, 0.0371, 0.0411, 0.0437]) {
    const vuelta = new Float64Array(Math.round(retardo * MUESTRAS));
    const queda = 10 ** ((-3 * retardo) / 1.3);
    let apagado = 0;
    for (let i = 0; i < seco.length; i += 1) {
      const sitio = i % vuelta.length;
      const sale = vuelta[sitio];
      apagado = sale * 0.7 + apagado * 0.3;
      vuelta[sitio] = seco[i] + apagado * queda;
      eco[i] += sale / 4;
    }
  }
  for (const retardo of [0.005, 0.0017]) {
    const vuelta = new Float64Array(Math.round(retardo * MUESTRAS));
    for (let i = 0; i < eco.length; i += 1) {
      const sitio = i % vuelta.length;
      const guardado = vuelta[sitio];
      const entra = eco[i] + guardado * 0.6;
      vuelta[sitio] = entra;
      eco[i] = guardado - entra * 0.6;
    }
  }
  return seco.map((valor, i) => valor + eco[i] * cuanto);
}

const SONIDOS = {
  /** Sube abriéndose y se posa un paso más abajo. */
  amanecer: (pista) => {
    fondo(pista, [NOTA.D4, NOTA.A4], 0.05);
    const deLamina = (nota, en, fuerza) => tocar(pista, { nota, en, fuerza, armonicos: LAMINA });
    deLamina(NOTA.D5, 0, 0.8);
    deLamina(NOTA.A5, 0.16, 0.75);
    deLamina(NOTA.E6, 0.34, 0.62);
    deLamina(NOTA.D6, 0.66, 0.6);
  },
  /** Dos toques de una campana pequeña. */
  campana: (pista) => {
    tocar(pista, { nota: NOTA.G5, en: 0, fuerza: 0.8, armonicos: CAMPANA });
    tocar(pista, { nota: NOTA.D6, en: 0.42, fuerza: 0.6, armonicos: CAMPANA });
  },
  /** Una escala rápida hacia arriba, como pasar la mano por un arpa. */
  arpa: (pista) => {
    const escala = [NOTA.D5, 659.26, 739.99, NOTA.A5, 987.77, NOTA.D6];
    escala.forEach((nota, i) =>
      tocar(pista, {
        nota,
        en: i * 0.075,
        fuerza: 0.45 + i * 0.06,
        ataque: 0.002,
        armonicos: [1, 2, 3, 4, 5].map((n) => [n, 1 / n ** 1.6, 0.75 / n]),
      }),
    );
  },
};

function hacer(poner, segundos = 2.8) {
  const pista = new Float64Array(Math.round(segundos * MUESTRAS));
  poner(pista);
  const lleno = conSala(pista, 0.55);
  const final = 0.5 * MUESTRAS;
  const mayor = lleno.reduce((alto, valor) => Math.max(alto, Math.abs(valor)), 0);
  // Se aprietan un poco los picos: en el altavoz de un teléfono se oye más sin sonar más fuerte.
  return lleno.map((valor, i) => {
    const salida = Math.min(1, (lleno.length - 1 - i) / final);
    return (Math.tanh((valor / mayor) * 1.1) / Math.tanh(1.1)) * TOPE * salida ** 2;
  });
}

/** Un WAV de un canal y 16 bits: lo entienden los avisos de iPhone y los de Android. */
function comoWav(pista) {
  const datos = Buffer.alloc(44 + pista.length * 2);
  datos.write('RIFF', 0);
  datos.writeUInt32LE(36 + pista.length * 2, 4);
  datos.write('WAVEfmt ', 8);
  datos.writeUInt32LE(16, 16);
  datos.writeUInt16LE(1, 20);
  datos.writeUInt16LE(1, 22);
  datos.writeUInt32LE(MUESTRAS, 24);
  datos.writeUInt32LE(MUESTRAS * 2, 28);
  datos.writeUInt16LE(2, 32);
  datos.writeUInt16LE(16, 34);
  datos.write('data', 36);
  datos.writeUInt32LE(pista.length * 2, 40);
  pista.forEach((valor, i) => datos.writeInt16LE(Math.round(valor * 32_767), 44 + i * 2));
  return datos;
}

const guardar = (carpeta, nombre) => {
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, `${nombre}.wav`), comoWav(hacer(SONIDOS[nombre])));
};

guardar(join(RAIZ, 'assets/sonido'), 'amanecer');
const aparte = process.argv[2];
if (aparte !== undefined) for (const nombre of Object.keys(SONIDOS)) guardar(aparte, nombre);
