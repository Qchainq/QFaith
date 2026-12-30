// De qué tamaño se ve lo que se dice, con el teléfono en el atril y de pie.
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Bloque } from '@shared/services/contenido/predicacion';
import { espaciado } from '@shared/theme/tokens';

/** Con la letra de siempre. A un metro, menos de esto obliga a acercarse. */
const TAMANO = 28;
const ENTRE_RENGLONES = 1.4;
/** Una tableta se deja más lejos. */
const EN_TABLETA = 1.25;
const LADO_DE_TABLETA = 600;
/** Más, y no cabrían ni dos palabras por renglón. */
const LETRA_DEL_TELEFONO_COMO_MUCHO = 2;
/** Lo que ocupa una letra respecto a su tamaño, por término medio en una palabra larga. */
const ANCHO_DE_LETRA = 0.54;
/** En letras, lo que se abarca de un vistazo sin perder el renglón. */
const LETRAS_POR_RENGLON = 52;
/** Ninguna palabra es más larga: es algo que se pegó, y partirlo no estorba a nadie. */
const PALABRA_MAS_LARGA = 24;
const ENLACE = /:\/\/|^www\.|@/i;
const CON_LETRAS = /[a-z0-9\u00c0-\u024f]/i;

/**
 * En letras, la palabra más larga de todas. Un enlace, o una raya hecha a base de guiones bajos,
 * no cuentan: encogerían la letra del púlpito entero para caber en un renglón.
 */
const laMasLarga = (partes: readonly Pick<Bloque, 'titulo' | 'texto'>[]): number =>
  partes
    .flatMap(({ titulo, texto }) => `${titulo} ${texto}`.split(/\s+/))
    .filter((trozo) => !ENLACE.test(trozo))
    .flatMap((trozo) => trozo.split(/[—–\-/_.…]+/))
    .filter((palabra) => palabra.length <= PALABRA_MAS_LARGA && CON_LETRAS.test(palabra))
    .reduce((mas, { length }) => Math.max(mas, length), 1);

export interface MedidaDelAtril {
  /** Ya con todo contado: no se le suma la letra del teléfono. */
  readonly tamano: number;
  readonly alturaLinea: number;
  /** El margen de cada lado. */
  readonly lateral: number;
}

export interface LoQueSeSabeDelAtril {
  readonly partes: readonly Pick<Bloque, 'titulo' | 'texto'>[];
  /** La elegida al leer, en `LETRAS_AL_LEER`. */
  readonly letra: number;
  readonly letraDelTelefono: number;
  readonly ancho: number;
  readonly alto: number;
  /** Lo que tapa a los lados la muesca, con el teléfono tumbado. */
  readonly margenes: { readonly left: number; readonly right: number };
  /** Lo que además se pierde a cada lado, si va dentro de una tarjeta. */
  readonly deMenos?: number;
}

/**
 * La misma en todas las partes: si cambiara de una a otra, habría que volver a buscar por
 * dónde se iba. La más larga de las palabras cabe entera en un renglón.
 */
export function medidaDelAtril({
  partes,
  letra,
  letraDelTelefono,
  ancho,
  alto,
  margenes,
  deMenos = 0,
}: LoQueSeSabeDelAtril): MedidaDelAtril {
  const margen =
    Math.max(ancho < 360 ? espaciado.md : espaciado.lg, margenes.left, margenes.right) + deMenos;
  const libre = ancho - margen * 2;
  const larga = laMasLarga(partes);
  const querida =
    TAMANO *
    letra *
    Math.min(letraDelTelefono, LETRA_DEL_TELEFONO_COMO_MUCHO) *
    (Math.min(ancho, alto) >= LADO_DE_TABLETA ? EN_TABLETA : 1);
  const tamano = Math.max(18, Math.floor(Math.min(querida, libre / (larga * ANCHO_DE_LETRA))));
  const columna = Math.min(libre, tamano * LETRAS_POR_RENGLON * ANCHO_DE_LETRA);
  return {
    tamano,
    alturaLinea: Math.round(tamano * ENTRE_RENGLONES),
    lateral: (ancho - columna) / 2,
  };
}

export function useMedidaDelAtril(
  partes: readonly Pick<Bloque, 'titulo' | 'texto'>[],
  letra: number,
  deMenos = 0,
): MedidaDelAtril {
  const { width: ancho, height: alto, fontScale: letraDelTelefono } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  // Se vuelve a pintar cada segundo, y las palabras no cambian.
  return useMemo(
    () =>
      medidaDelAtril({
        partes,
        letra,
        letraDelTelefono,
        ancho,
        alto,
        margenes: { left, right },
        deMenos,
      }),
    [partes, letra, letraDelTelefono, ancho, alto, left, right, deMenos],
  );
}
