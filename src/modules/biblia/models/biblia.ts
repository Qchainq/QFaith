// Modelo del módulo Biblia (Documento 11, módulo 2).
//
// Es el primer módulo con **dos naturalezas** dentro. Conviene tenerlas
// separadas también en los tipos, porque las reglas son opuestas:
//
//   · El texto bíblico es público, compartido y licenciado por un tercero. No
//     pertenece a la persona y no se cifra.
//   · Lo que ella escribe sobre un pasaje es suyo, privado y cifrado.
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';

// ── Contenido público ────────────────────────────────────────────────────

export interface Traduccion {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly idioma: string;
  /** Quien la publica. Va al pie de cada capítulo. */
  readonly editor: string | null;
  readonly disponibleSinConexion: boolean;
  /** Lo demás que pide contar quien la publica: la licencia, de dónde sale. */
  readonly informacion?: string | null;
  /** Cambia cuando se corrige algo de ella. Solo sirve para comparar. */
  readonly revision: string;
}

/** Para elegir: las que se entienden, antes. Entre ellas, en el orden en que vienen. */
export const lasDeSuIdiomaPrimero = (
  traducciones: readonly Traduccion[],
  idioma: string,
): readonly Traduccion[] => [
  ...traducciones.filter((una) => una.idioma === idioma),
  ...traducciones.filter((una) => una.idioma !== idioma),
];

/**
 * De quién es el texto, con el aviso entero de quien lo publica: puede ocupar media pantalla.
 *
 * Va al pie del capítulo y en «Traducciones». Donde se cita un versículo suelto basta el
 * nombre de la traducción, y desde ahí se llega al capítulo.
 */
export const atribucionDe = ({ nombre, editor }: Traduccion): string =>
  editor === null ? nombre : `${nombre} · ${editor}`;

/**
 * Las que sirve API.Bible tienen por código el identificador que se les da allí. Su texto no
 * está en la base de datos: lo pide la función `Biblia` cada vez que hace falta.
 */
export const vieneDeFuera = ({ codigo }: Pick<Traduccion, 'codigo'>): boolean =>
  /^[0-9a-f]{16}-\d{2}$/.test(codigo);

/** Con cuáles se puede comparar la que se lee: primero, las de su mismo idioma. */
export function lasDemas(
  traducciones: readonly Traduccion[],
  actual: Traduccion,
): readonly Traduccion[] {
  const otras = traducciones.filter(({ id }) => id !== actual.id);
  return [
    ...otras.filter(({ idioma }) => idioma === actual.idioma),
    ...otras.filter(({ idioma }) => idioma !== actual.idioma),
  ];
}

export interface Libro {
  readonly codigo: string;
  readonly nombre: string;
  readonly testamento: 'antiguo' | 'nuevo';
  readonly orden: number;
  readonly capitulos: number;
}

export interface Versiculo {
  readonly libro: string;
  readonly capitulo: number;
  readonly numero: number;
  readonly texto: string;
}

/** El capítulo que se tiene abierto. */
export interface Lugar {
  readonly traduccionId: string;
  readonly libro: string;
  readonly capitulo: number;
}

/** Con qué clave se guarda lo que se escribe de un capítulo mientras no se guarda. */
export const claveDeLugar = ({ traduccionId, libro, capitulo }: Lugar): string =>
  [traduccionId, libro, capitulo].join(':');

/** La de una nota que todavía no se ha guardado: de un versículo, o del capítulo entero. */
export const claveDeNotaNueva = (lugar: Lugar, versiculo: number | null): string =>
  versiculo === null ? claveDeLugar(lugar) : `${claveDeLugar(lugar)}:${versiculo}`;

export function versiculoDeClave(clave: string): number | null {
  const versiculo = clave.split(':')[3];
  return versiculo === undefined ? null : Number(versiculo);
}

/** Un capítulo sin decir en qué traducción: se lee en la que se esté usando. */
export const claveSinTraduccion = (lugar: Omit<Lugar, 'traduccionId'>): string =>
  claveDeLugar({ traduccionId: '', ...lugar });

/** Un libro, para elegir en él el capítulo. */
export const claveDeLibro = ({ traduccionId, libro }: Omit<Lugar, 'capitulo'>): string =>
  [traduccionId, libro].join(':');
export const esClaveDeLibro = (clave: string): boolean => clave.split(':').length === 2;

export function lugarDeClave(clave: string): Lugar {
  const [traduccionId = '', libro = '', capitulo = ''] = clave.split(':');
  return { traduccionId, libro, capitulo: Number(capitulo) };
}

/**
 * El capítulo de antes y el de después. Al acabar un libro sigue el siguiente, como
 * al pasar la hoja. `null` si no hay más, o si aún no se sabe qué libros hay.
 */
export function vecinosDe(
  libros: readonly Pick<Libro, 'codigo' | 'capitulos'>[],
  lugar: Lugar,
): { readonly anterior: Lugar | null; readonly siguiente: Lugar | null } {
  const { traduccionId, capitulo } = lugar;
  const posicion = libros.findIndex(({ codigo }) => codigo === lugar.libro);
  const libro = libros[posicion];
  if (libro === undefined) return { anterior: null, siguiente: null };

  const deAntes = libros[posicion - 1];
  const deDespues = libros[posicion + 1];
  const en = (codigo: string, numero: number): Lugar => ({
    traduccionId,
    libro: codigo,
    capitulo: numero,
  });

  return {
    anterior:
      capitulo > 1
        ? en(libro.codigo, capitulo - 1)
        : deAntes === undefined
          ? null
          : en(deAntes.codigo, deAntes.capitulos),
    siguiente:
      capitulo < libro.capitulos
        ? en(libro.codigo, capitulo + 1)
        : deDespues === undefined
          ? null
          : en(deDespues.codigo, 1),
  };
}

/** Dónde está una nota. Se guarda en claro para poder situarla sin descifrar. */
export interface Referencia {
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculoInicio: number | null;
  readonly versiculoFin: number | null;
}

// ── Contenido privado ────────────────────────────────────────────────────

/** Lo que viaja cifrado de una nota bíblica. */
export const esquemaContenidoNota = z.object({ texto: z.string() });
export type ContenidoNota = z.infer<typeof esquemaContenidoNota>;

export interface NotaBiblica extends ContenidoNota, Referencia {
  readonly id: string;
  readonly traduccionId: string | null;
  readonly creadaEn: string;
  readonly actualizadaEn: string;
}

/**
 * Lo que se tiene delante al abrir una nota ya escrita. Lleva de qué pasaje es: si se
 * borra desde otro teléfono mientras se edita, se puede guardar como nueva.
 */
export const esquemaNotaAbierta = z.object({
  texto: z.string(),
  traduccionId: z.string().nullable(),
  libro: z.string(),
  capitulo: z.number(),
  versiculoInicio: z.number().nullable(),
  versiculoFin: z.number().nullable(),
});
export type NotaAbierta = z.infer<typeof esquemaNotaAbierta>;

export interface BorradorNota extends Referencia, ConMarca {
  readonly id?: string;
  readonly texto: string;
  readonly traduccionId?: string | null;
}

export const esquemaBorradorNota = z.object({
  texto: z.string().trim().min(1, 'biblia.errores.notaVacia'),
  libro: z.string().min(1),
  capitulo: z.number().int().positive(),
  versiculoInicio: z.number().int().positive().nullable(),
  versiculoFin: z.number().int().positive().nullable(),
});

// ── Subrayados y marcadores ──────────────────────────────────────────────
//
// Van aquí y no en un módulo aparte porque subrayar y marcar son parte de
// leer, no otra cosa. Comparten la referencia con las notas y se pintan sobre
// el mismo capítulo.

/**
 * Estilos de subrayado. Los del Design System y ninguno más.
 *
 * Coincide exactamente con la restricción de la migración 0018: si aquí se
 * añadiera uno y allí no, el subrayado se guardaría en local y el servidor lo
 * rechazaría al sincronizar, mucho después y lejos de donde se causó.
 */
export const ESTILOS_SUBRAYADO = [
  'amarillo',
  'verde',
  'azul',
  'rosa',
  'naranja',
  'subrayado',
] as const;
export type EstiloSubrayado = (typeof ESTILOS_SUBRAYADO)[number];

/** Lo que viaja cifrado de un subrayado: lo que escribió al marcarlo. */
export const esquemaContenidoSubrayado = z.object({ nota: z.string().default('') });

export interface Subrayado {
  readonly id: string;
  readonly traduccionId: string;
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculoInicio: number;
  readonly versiculoFin: number;
  readonly estilo: EstiloSubrayado;
  /** Descifrada. Vacía si no escribió nada, que es lo normal. */
  readonly nota: string;
  readonly creadoEn: string;
}

/** «3, 5-7», como en cualquier cita. Los números, en orden. */
export function versiculosLegibles(numeros: readonly number[]): string {
  const tramos: { desde: number; hasta: number }[] = [];
  for (const numero of numeros) {
    const ultimo = tramos[tramos.length - 1];
    if (ultimo?.hasta === numero - 1) ultimo.hasta = numero;
    else tramos.push({ desde: numero, hasta: numero });
  }
  return tramos
    .map(({ desde, hasta }) => (desde === hasta ? `${desde}` : `${desde}-${hasta}`))
    .join(', ');
}

export interface BorradorSubrayado {
  readonly traduccionId: string;
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculoInicio: number;
  readonly versiculoFin: number;
  readonly estilo: EstiloSubrayado;
  readonly nota?: string;
}

export interface Marcador {
  readonly id: string;
  readonly traduccionId: string;
  readonly libro: string;
  readonly capitulo: number;
  /**
   * Nulo cuando es el capítulo entero, que se ha dado por leído. Con versículo, es un
   * favorito.
   */
  readonly versiculo: number | null;
  readonly creadoEn: string;
}

/** Un capítulo de un libro, en la traducción que sea. */
export type Capitulo = Omit<Lugar, 'traduccionId'>;

/**
 * Lo leído de un libro. Da igual en qué traducción: cambiar de una a otra no es volver a
 * empezar.
 */
export const capitulosLeidos = (
  marcadores: readonly Marcador[],
  libro: string,
): ReadonlySet<number> =>
  new Set(
    marcadores
      .filter((uno) => uno.versiculo === null && uno.libro === libro)
      .map(({ capitulo }) => capitulo),
  );

/**
 * Por dónde se iba: lo último que se ha tenido abierto o, si ya se dio por leído, lo que
 * sigue. `null` si no se ha abierto nada, o si es de un libro que esta traducción no trae.
 */
export function porDondeSeguir(parametros: {
  readonly traduccionId: string;
  readonly libros: readonly Pick<Libro, 'codigo' | 'capitulos'>[];
  readonly ultimo: Capitulo | null;
  readonly marcadores: readonly Marcador[];
}): Lugar | null {
  const { traduccionId, libros, ultimo, marcadores } = parametros;
  if (ultimo === null || !libros.some(({ codigo }) => codigo === ultimo.libro)) return null;
  const { libro, capitulo } = ultimo;
  const aqui = { traduccionId, libro, capitulo };
  if (!capitulosLeidos(marcadores, libro).has(capitulo)) return aqui;
  return vecinosDe(libros, aqui).siguiente ?? aqui;
}

/** Por qué se propone ese libro a quien no ha leído ninguno. */
export type PorqueEmpezarAqui = 'elMasCorto' | 'laVidaDeJesus' | 'elPrimero';

const PARA_EMPEZAR: readonly (readonly [string, PorqueEmpezarAqui])[] = [
  ['MRK', 'elMasCorto'],
  ['JHN', 'laVidaDeJesus'],
];

/**
 * Por dónde se propone empezar: por un Evangelio, si la traducción lo trae. `null` si no trae
 * ningún libro.
 */
export function porDondeEmpezar(
  libros: readonly Pick<Libro, 'codigo'>[],
): (Capitulo & { readonly porque: PorqueEmpezarAqui }) | null {
  for (const [libro, porque] of PARA_EMPEZAR) {
    if (libros.some(({ codigo }) => codigo === libro)) return { libro, capitulo: 1, porque };
  }
  const [primero] = libros;
  return primero === undefined ? null : { libro: primero.codigo, capitulo: 1, porque: 'elPrimero' };
}

export const esEstiloSubrayado = (valor: unknown): valor is EstiloSubrayado =>
  typeof valor === 'string' && (ESTILOS_SUBRAYADO as readonly string[]).includes(valor);

/**
 * Ordena un rango que llega al revés.
 *
 * Seleccionar del versículo 8 al 3 arrastrando hacia arriba es tan normal como
 * hacerlo al revés, y el esquema exige que el final no sea menor que el
 * principio. Corregirlo aquí evita un error que la persona no entendería:
 * para ella marcó el mismo trozo.
 */
export function ordenarRango(
  inicio: number,
  fin: number,
): {
  readonly versiculoInicio: number;
  readonly versiculoFin: number;
} {
  return inicio <= fin
    ? { versiculoInicio: inicio, versiculoFin: fin }
    : { versiculoInicio: fin, versiculoFin: inicio };
}

type EnUnRango = Pick<Subrayado, 'versiculoInicio' | 'versiculoFin' | 'creadoEn'>;

/** ¿Este subrayado toca este versículo? Sirve para pintarlo. */
export const cubreVersiculo = (
  { versiculoInicio, versiculoFin }: Pick<EnUnRango, 'versiculoInicio' | 'versiculoFin'>,
  versiculo: number,
): boolean => versiculo >= versiculoInicio && versiculo <= versiculoFin;

/**
 * Subrayados que tocan un versículo, en el orden en que se pintan.
 *
 * Los solapados no se funden —eso perdería lo que la persona marcó y la nota
 * de uno de los dos—, así que puede haber varios sobre el mismo versículo. Se
 * devuelven del más antiguo al más reciente, para que lo último que marcó
 * quede encima, como con dos rotuladores sobre papel.
 */
export const subrayadosDe = <T extends EnUnRango>(
  subrayados: readonly T[],
  versiculo: number,
): readonly T[] =>
  subrayados
    .filter((subrayado) => cubreVersiculo(subrayado, versiculo))
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

/** Las notas que hablan de un versículo. Las del capítulo entero no son de ninguno. */
export const notasDeVersiculo = <T extends Referencia>(
  notas: readonly T[],
  versiculo: number,
): readonly T[] =>
  notas.filter(
    ({ versiculoInicio, versiculoFin }) =>
      versiculoInicio !== null &&
      cubreVersiculo({ versiculoInicio, versiculoFin: versiculoFin ?? versiculoInicio }, versiculo),
  );
