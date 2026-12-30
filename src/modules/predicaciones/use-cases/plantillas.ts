// Las formas con las que se puede arrancar un bosquejo vacío.
//
// Cada una pone sus bloques, con una frase de ayuda en cada uno y los minutos repartidos. No
// dicen qué predicar: son huecos con un nombre, y se cambian, se mueven y se quitan.
import type { TFunction } from 'i18next';

import type { Bloque, ClaseDeBloque } from '@shared/services/contenido/predicacion';
import type { Referencia } from '@shared/services/contenido/referencia';

import { bloqueNuevo } from './bloques';
import { repartirMinutos } from './duracion';

/** En este orden se ofrecen. */
export const PLANTILLAS = [
  'versiculo',
  'tresPuntos',
  'historia',
  'grupo',
  'devocional',
  'enBlanco',
] as const;
export type Plantilla = (typeof PLANTILLAS)[number];

interface Hueco {
  readonly clase: ClaseDeBloque;
  /** El código de su ayuda: `predicaciones.guias.…`. */
  readonly guia: string;
  /** Cuánto le toca del tiempo, frente a los demás. */
  readonly peso: number;
  /** Lleva los pasajes de la predicación. */
  readonly conElPasaje?: true;
}

const LA_LECTURA: Hueco = { clase: 'lectura', guia: 'lectura', peso: 2, conElPasaje: true };

const HUECOS: Readonly<Record<Exclude<Plantilla, 'versiculo'>, readonly Hueco[]>> = {
  tresPuntos: [
    { clase: 'introduccion', guia: 'abrir', peso: 3 },
    LA_LECTURA,
    { clase: 'punto', guia: 'primerPunto', peso: 6 },
    { clase: 'punto', guia: 'segundoPunto', peso: 6 },
    { clase: 'punto', guia: 'tercerPunto', peso: 6 },
    { clase: 'aplicacion', guia: 'aplicar', peso: 4 },
    { clase: 'conclusion', guia: 'cerrar', peso: 3 },
  ],
  historia: [
    { clase: 'introduccion', guia: 'escena', peso: 4 },
    LA_LECTURA,
    { clase: 'explicacion', guia: 'nudo', peso: 7 },
    { clase: 'explicacion', guia: 'giro', peso: 6 },
    { clase: 'aplicacion', guia: 'nuestraHistoria', peso: 5 },
    { clase: 'conclusion', guia: 'volverALaEscena', peso: 3 },
  ],
  grupo: [
    { clase: 'introduccion', guia: 'romperElHielo', peso: 5 },
    LA_LECTURA,
    { clase: 'punto', guia: 'queDice', peso: 8 },
    { clase: 'punto', guia: 'queSignifica', peso: 8 },
    { clase: 'aplicacion', guia: 'queHacemos', peso: 8 },
    { clase: 'conclusion', guia: 'orarJuntos', peso: 5 },
  ],
  devocional: [
    LA_LECTURA,
    { clase: 'explicacion', guia: 'unaSolaCosa', peso: 4 },
    { clase: 'aplicacion', guia: 'paraHoy', peso: 3 },
    { clase: 'conclusion', guia: 'oracionBreve', peso: 1 },
  ],
  enBlanco: [{ clase: 'libre', guia: 'enBlanco', peso: 1 }],
};

/** Más partes que estas no caben en una predicación. */
const TROZOS_COMO_MUCHO = 5;

/**
 * Un pasaje en trozos seguidos, casi iguales. Uno del que no se sabe dónde acaba no se
 * puede partir.
 *
 * `ultimoVersiculo` es el del capítulo, para cuando el pasaje es entero.
 */
export function partirPasaje(
  pasaje: Referencia,
  ultimoVersiculo: number | null = null,
): readonly Referencia[] {
  const inicio = pasaje.versiculoInicio ?? 1;
  const fin = pasaje.versiculoInicio === null ? ultimoVersiculo : (pasaje.versiculoFin ?? inicio);
  if (fin === null || fin <= inicio) return [pasaje];
  const cuantos = fin - inicio + 1;
  const trozos = Math.min(TROZOS_COMO_MUCHO, Math.max(2, Math.round(cuantos / 3)));
  const corte = (i: number): number => inicio + Math.floor((cuantos * i) / trozos);
  return Array.from({ length: Math.min(trozos, cuantos) }, (_, i) => ({
    ...pasaje,
    versiculoInicio: corte(i),
    versiculoFin: corte(i + 1) - 1 === corte(i) ? null : corte(i + 1) - 1,
  }));
}

/** Versículo a versículo: cada trozo del pasaje, en su bloque y con su cita. */
function huecosDelPasaje(
  pasajes: readonly Referencia[],
  ultimoVersiculo: number | null,
): readonly (Hueco & { readonly pasajes?: readonly Referencia[] })[] {
  const [primero] = pasajes;
  const trozos = primero === undefined ? [] : partirPasaje(primero, ultimoVersiculo);
  const partes =
    trozos.length > 1 ? trozos.map((uno) => [uno]) : Array.from({ length: 3 }, () => []);
  return [
    { clase: 'introduccion', guia: 'situar', peso: 3 },
    LA_LECTURA,
    ...partes.map((suyos) => ({
      clase: 'explicacion' as const,
      guia: 'estosVersiculos',
      peso: 5,
      pasajes: suyos,
    })),
    { clase: 'aplicacion', guia: 'aplicar', peso: 4 },
    { clase: 'conclusion', guia: 'cerrar', peso: 3 },
  ];
}

export function bloquesDePlantilla(
  plantilla: Plantilla,
  {
    minutos,
    pasajes = [],
    ultimoVersiculo = null,
  }: {
    /** Lo que se quiere que dure. Sin saberlo, los minutos se quedan sin poner. */
    readonly minutos: number | null;
    readonly pasajes?: readonly Referencia[];
    /** El último del capítulo del primer pasaje, si se tiene su texto delante. */
    readonly ultimoVersiculo?: number | null;
  },
): readonly Bloque[] {
  const huecos: readonly (Hueco & { readonly pasajes?: readonly Referencia[] })[] =
    plantilla === 'versiculo' ? huecosDelPasaje(pasajes, ultimoVersiculo) : HUECOS[plantilla];
  // En blanco no hay nada que repartir: todo el tiempo es del único que hay, hasta que haya más.
  const reparto =
    plantilla === 'enBlanco'
      ? [null]
      : repartirMinutos(
          minutos,
          huecos.map(({ peso }) => peso),
        );
  return huecos.map(({ clase, guia, conElPasaje, pasajes: suyos }, i) =>
    bloqueNuevo(clase, {
      guia,
      minutos: reparto[i] ?? null,
      pasajes: conElPasaje === true ? pasajes : (suyos ?? []),
    }),
  );
}

/**
 * La frase que ayuda a llenar un bloque: la que le puso su forma, o la de su clase.
 *
 * Una versión más nueva puede traer una guía que esta no conoce: vale la de la clase.
 */
export const ayudaDelBloque = (t: TFunction, { clase, guia }: Bloque): string => {
  const deSuClase = t(`predicaciones.bloques.${clase}.ayuda`);
  return guia === '' ? deSuClase : t(`predicaciones.guias.${guia}`, { defaultValue: deSuClase });
};
