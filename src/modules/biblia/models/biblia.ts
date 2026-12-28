// Modelo del módulo Biblia (Documento 11, módulo 2).
//
// Es el primer módulo con **dos naturalezas** dentro. Conviene tenerlas
// separadas también en los tipos, porque las reglas son opuestas:
//
//   · El texto bíblico es público, compartido y licenciado por un tercero. No
//     pertenece a la persona y no se cifra.
//   · Lo que ella escribe sobre un pasaje es suyo, privado y cifrado.
import { z } from 'zod';

// ── Contenido público ────────────────────────────────────────────────────

export interface Traduccion {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly idioma: string;
  /** Quien la publica. Va al pie de cada capítulo. */
  readonly editor: string | null;
  readonly disponibleSinConexion: boolean;
  /** Cambia cuando se corrige algo de ella. Solo sirve para comparar. */
  readonly revision: string;
}

/** De quién es el texto. Tiene que verse allí donde se enseñe. */
export const atribucionDe = ({ nombre, editor }: Traduccion): string =>
  editor === null ? nombre : `${nombre} · ${editor}`;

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

/** Un capítulo sin decir en qué traducción: se lee en la que se esté usando. */
export const claveSinTraduccion = (lugar: Omit<Lugar, 'traduccionId'>): string =>
  claveDeLugar({ traduccionId: '', ...lugar });

export function lugarDeClave(clave: string): Lugar {
  const [traduccionId = '', libro = '', capitulo = ''] = clave.split(':');
  return { traduccionId, libro, capitulo: Number(capitulo) };
}

/**
 * El capítulo de antes y el de después. Al acabar un libro sigue el siguiente, como
 * al pasar la hoja. `null` si no hay más, o si aún no se sabe qué libros hay.
 */
export function vecinosDe(
  libros: readonly Libro[],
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

export interface BorradorNota extends Referencia {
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

/** Lo que se ha subrayado en un capítulo, junto. */
export interface CapituloSubrayado extends Lugar {
  readonly subrayados: readonly Subrayado[];
}

/** Los versículos favoritos de un capítulo, en orden de lectura. */
export interface CapituloFavorito extends Lugar {
  readonly versiculos: readonly number[];
}

/** Los versículos que tienen algún subrayado, sin repetir y en orden de lectura. */
export const versiculosMarcados = (subrayados: readonly Subrayado[]): readonly number[] =>
  [
    ...new Set(
      subrayados.flatMap(({ versiculoInicio, versiculoFin }) =>
        Array.from({ length: versiculoFin - versiculoInicio + 1 }, (_, i) => versiculoInicio + i),
      ),
    ),
  ].sort((a, b) => a - b);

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
   * Nulo cuando se marca el capítulo entero, para seguir leyendo por él. Con versículo,
   * es un favorito.
   */
  readonly versiculo: number | null;
  readonly creadoEn: string;
}

/** Cuántos se ofrecen para seguir leyendo. Con más, habría que buscar. */
const MAXIMO_PARA_SEGUIR = 3;

/**
 * Por dónde seguir leyendo: lo último que se guardó de cada libro. Lo de antes no se
 * quita —lo decide quien lo puso—, y se ve al elegir capítulo.
 *
 * `marcadores` viene del más reciente al más antiguo. Sin traducción, valen todas.
 */
export function dondeSeguir(
  marcadores: readonly Marcador[],
  traduccionId: string | null,
): readonly Marcador[] {
  const libros = new Set<string>();
  return marcadores
    .filter((uno) => {
      // Un favorito es para volver a él, no para seguir leyendo.
      if (uno.versiculo !== null) return false;
      if (traduccionId !== null && uno.traduccionId !== traduccionId) return false;
      if (libros.has(uno.libro)) return false;
      libros.add(uno.libro);
      return true;
    })
    .slice(0, MAXIMO_PARA_SEGUIR);
}

/** Qué capítulos de un libro tienen marcador. */
export const capitulosMarcados = (
  marcadores: readonly Marcador[],
  donde: Omit<Lugar, 'capitulo'>,
): ReadonlySet<number> =>
  new Set(
    marcadores
      .filter(
        (uno) =>
          uno.versiculo === null &&
          uno.traduccionId === donde.traduccionId &&
          uno.libro === donde.libro,
      )
      .map(({ capitulo }) => capitulo),
  );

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

/** ¿Este subrayado toca este versículo? Sirve para pintarlo. */
export const cubreVersiculo = (subrayado: Subrayado, versiculo: number): boolean =>
  versiculo >= subrayado.versiculoInicio && versiculo <= subrayado.versiculoFin;

/**
 * Subrayados que tocan un versículo, en el orden en que se pintan.
 *
 * Los solapados no se funden —eso perdería lo que la persona marcó y la nota
 * de uno de los dos—, así que puede haber varios sobre el mismo versículo. Se
 * devuelven del más antiguo al más reciente, para que lo último que marcó
 * quede encima, como con dos rotuladores sobre papel.
 */
export const subrayadosDe = (
  subrayados: readonly Subrayado[],
  versiculo: number,
): readonly Subrayado[] =>
  subrayados
    .filter((subrayado) => cubreVersiculo(subrayado, versiculo))
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
