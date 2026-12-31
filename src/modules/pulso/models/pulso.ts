// Modelo del Pulso Espiritual (Documento 6).
//
// Nueve estados y ninguno más. La lista es cerrada por una razón que no es
// técnica: con texto libre, alguien acabaría escribiendo su diagnóstico
// médico en un campo que viaja en claro. Con nueve códigos, lo peor que puede
// saber el servidor es que hoy alguien eligió «ansioso».
//
// **Ningún estado es malo.** No hay puntuación, no hay racha, no hay
// «llevas tres días triste». La respuesta sirve para preparar una lectura y
// una oración, no para medir a nadie (invariante 12).
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

export const ESTADOS_PULSO = [
  'enPaz',
  'agradecido',
  'ansioso',
  'triste',
  'cansado',
  'tentado',
  'confundido',
  'necesitoDireccion',
  'alejadoDeDios',
] as const;

export type EstadoPulso = (typeof ESTADOS_PULSO)[number];

/**
 * Estados que suelen acompañar a un momento difícil.
 *
 * No sirve para clasificar a nadie ni aparece en ninguna estadística: solo
 * decide si el acompañamiento que se ofrece incluye recordar que hablar con
 * una persona ayuda. La distinción vive aquí y no en la pantalla para que no
 * se reinvente distinta en otro sitio.
 */
const DIFICILES: readonly EstadoPulso[] = [
  'ansioso',
  'triste',
  'tentado',
  'confundido',
  'alejadoDeDios',
];

export const esDificil = (estado: EstadoPulso): boolean => DIFICILES.includes(estado);

/**
 * Cómo se está después de leer, pensar y orar, si se quiere decir.
 *
 * Decide con qué se cierra ese rato, y nada más: no se compara con lo de otros días ni se
 * cuenta en ningún sitio. Va dentro del sobre: el servidor no lo sabe.
 */
export const DESPUES = ['mejor', 'igual', 'pesa'] as const;
export type Despues = (typeof DESPUES)[number];

/** Lo que viaja cifrado: el «por qué», si la persona quiere escribirlo, y cómo está después. */
export const esquemaContenidoPulso = z.object({
  nota: z.string().max(2000, 'pulso.errores.notaLarga'),
  despues: z.enum(DESPUES).optional().catch(undefined),
});

/** Lo que hay en el formulario. El estado va en claro al guardarlo; aquí, no. */
export const esquemaFormularioPulso = z.object({
  estado: z.enum(ESTADOS_PULSO).nullable(),
  nota: z.string(),
});

export type FormularioPulso = z.infer<typeof esquemaFormularioPulso>;

export interface Pulso {
  readonly id: string;
  /** Día al que corresponde, en formato `AAAA-MM-DD`. */
  readonly fecha: string;
  readonly estado: EstadoPulso;
  /** De 1 a 5, opcional. Nunca se agrega ni se promedia. */
  readonly intensidad: number | null;
  readonly nota: string;
  /** Hay una nota que aquí no se puede abrir. No es lo mismo que no tenerla. */
  readonly ilegible: boolean;
  /** `null` si no lo ha dicho. Tampoco se sabe si no se abre. */
  readonly despues: Despues | null;
  readonly creadoEn: string;
}

export interface BorradorPulso extends ConMarca {
  readonly fecha: string;
  readonly estado: EstadoPulso;
  readonly intensidad?: number | null;
  readonly nota?: string;
}

/**
 * Acompañamiento que se ofrece según el estado.
 *
 * La lectura y lo que se puede memorizar son pasajes, para poder abrirlos. Lo demás son
 * **claves de i18n**, no texto: lo que se muestra pasa por traducción y por revisión, como
 * todo lo que lee el usuario. Y son siempre las mismas en cada estado porque el Documento 6
 * lo pide así y porque una respuesta que varía cada día invita a volver a mirar, que es
 * justo lo que no se busca.
 */
export interface Acompanamiento {
  readonly lectura: Referencia;
  /** Un versículo corto, y distinto de lo que ya se propone leer cuando eso es uno solo. */
  readonly memorizar: Referencia;
  readonly claveReflexion: string;
  /** Una pregunta para quedarse pensando. No se contesta en ningún sitio. */
  readonly clavePregunta: string;
  readonly claveOracion: string;
  readonly claveAccion: string;
  /** Lo mismo, tan corto como se apuntaría en una agenda. */
  readonly clavePaso: string;
  /** Lo que se propone es escribir: se puede hacer aquí mismo, en el diario. */
  readonly seEscribe: boolean;
  /**
   * Recordar que hablar con alguien ayuda.
   *
   * No es Modo Crisis —eso lo decide el servicio de IA sobre lo que la
   * persona escribe, no sobre un botón que pulsó—. Es una sugerencia
   * tranquila, sin alarma y sin diagnóstico.
   */
  readonly sugerirHablarConAlguien: boolean;
}

const pasaje = (
  libro: string,
  capitulo: number,
  versiculoInicio: number | null = null,
  versiculoFin: number | null = null,
): Referencia => ({ libro, capitulo, versiculoInicio, versiculoFin });

const LECTURAS: Readonly<Record<EstadoPulso, Referencia>> = {
  enPaz: pasaje('PSA', 23),
  agradecido: pasaje('PSA', 103),
  ansioso: pasaje('PHP', 4, 6, 7),
  triste: pasaje('PSA', 34, 18),
  cansado: pasaje('MAT', 11, 28),
  tentado: pasaje('1CO', 10, 13),
  confundido: pasaje('PRO', 3, 5, 6),
  necesitoDireccion: pasaje('PSA', 25, 4, 5),
  alejadoDeDios: pasaje('LUK', 15, 11, 24),
};

const PARA_MEMORIZAR: Readonly<Record<EstadoPulso, Referencia>> = {
  enPaz: pasaje('JHN', 14, 27),
  agradecido: pasaje('PSA', 103, 2),
  ansioso: pasaje('1PE', 5, 7),
  triste: pasaje('MAT', 5, 4),
  cansado: pasaje('ISA', 40, 29),
  tentado: pasaje('HEB', 4, 16),
  confundido: pasaje('JAS', 1, 5),
  necesitoDireccion: pasaje('PSA', 119, 105),
  alejadoDeDios: pasaje('JER', 31, 3),
};

const SE_ESCRIBEN: readonly EstadoPulso[] = ['enPaz', 'ansioso', 'confundido'];

export function acompanamientoDe(estado: EstadoPulso): Acompanamiento {
  return {
    lectura: LECTURAS[estado],
    memorizar: PARA_MEMORIZAR[estado],
    claveReflexion: `pulso.acompanamiento.${estado}.reflexion`,
    clavePregunta: `pulso.acompanamiento.${estado}.pregunta`,
    claveOracion: `pulso.acompanamiento.${estado}.oracion`,
    claveAccion: `pulso.acompanamiento.${estado}.accion`,
    clavePaso: `pulso.acompanamiento.${estado}.paso`,
    seEscribe: SE_ESCRIBEN.includes(estado),
    sugerirHablarConAlguien: esDificil(estado),
  };
}

/** Día de hoy en formato `AAAA-MM-DD`, según el reloj que se le pase. */
export const fechaDeHoy = (ahora: Date = new Date()): string =>
  `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(
    ahora.getDate(),
  ).padStart(2, '0')}`;
