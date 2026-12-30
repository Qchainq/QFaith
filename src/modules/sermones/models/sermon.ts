// Modelo de Sermones (Documento 11 y Documento 12, tablas 26 a 28).
//
// El módulo tiene dos mitades con dueños distintos y este archivo las
// mantiene separadas: `Sermon` es institucional y va en claro; `NotaSermon` y
// `AccionSermon` son de quien las escribe y van cifradas.
//
// La frontera no es un detalle de implementación: es lo que permite tomar
// notas con libertad durante una predicación. **Nadie de la iglesia las lee,
// ni siquiera quien predicó.**
import { z } from 'zod';

import { comoSeEscribe, esquemaAvisoEscrito } from '@modules/notificaciones/models/aviso';
import type { ConMarca } from '@shared/database/tipos';
import { esDia, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { rotuloDe } from '@shared/services/contenido/describirContenido';
import {
  esquemaReferencia,
  MAXIMO_DE_PASAJES,
  pasajesGuardados,
} from '@shared/services/contenido/referencia';
import { avisoGuardado, type Aviso } from '@shared/services/notificaciones/aviso';

export const ESTADOS_PUBLICACION = ['draft', 'published', 'archived'] as const;
export type EstadoPublicacion = (typeof ESTADOS_PUBLICACION)[number];

export interface Sermon {
  readonly id: string;
  /** Iglesia que lo publicó, o `null` si es un sermón guardado por la persona. */
  readonly iglesiaId: string | null;
  readonly titulo: string | null;
  readonly predicador: string | null;
  readonly fecha: string | null;
  readonly resumen: string | null;
  readonly referencias: readonly string[];
  readonly audio: string | null;
  readonly video: string | null;
  readonly estado: EstadoPublicacion;
}

/** Lo que viaja cifrado de una nota. */
export const esquemaContenidoNota = z.object({
  /** De qué se predicó. Las primeras notas se guardaban sin él. */
  titulo: z.string().max(200).default(''),
  texto: z.string(),
  destacados: z.array(z.string().max(300)).max(50),
  pasajes: pasajesGuardados,
});

export type ContenidoNota = z.infer<typeof esquemaContenidoNota>;

export interface NotaSermon extends ContenidoNota {
  readonly id: string;
  readonly sermonId: string | null;
  readonly creadaEn: string;
  readonly actualizadaEn: string;
}

/** Lo que viaja cifrado de una acción. El texto lo dice todo. */
export const esquemaContenidoAccion = z.object({
  texto: z.string().max(300),
  aviso: avisoGuardado,
});

export interface AccionSermon {
  readonly id: string;
  readonly notaId: string | null;
  readonly texto: string;
  readonly fechaLimite: string | null;
  readonly completadaEn: string | null;
  readonly aviso: Aviso | null;
}

export interface BorradorNota extends ContenidoNota, ConMarca {
  readonly id?: string;
  readonly sermonId?: string | null;
}

/** Lo que hay en el formulario, tal como se escribe. */
export const esquemaFormularioNota = z.object({
  titulo: z.string(),
  texto: z.string(),
  destacados: z.array(z.string()),
  pasajes: pasajesGuardados,
  /** El que se está escribiendo y todavía no se ha añadido. */
  pasaje: z.string(),
  /** El sermón que se escucha. No se cambia, pero sin él la nota quedaría suelta. */
  sermonId: z.string().nullable(),
});

export type FormularioNota = z.infer<typeof esquemaFormularioNota>;

export const esquemaBorradorNota = z
  .object({
    titulo: z.string().trim().max(200, 'sermones.errores.temaLargo'),
    texto: z.string().trim(),
    destacados: z
      .array(z.string().trim().min(1).max(300, 'sermones.errores.fraseLarga'))
      .max(50, 'sermones.errores.demasiadasFrases'),
    pasajes: z.array(esquemaReferencia).max(MAXIMO_DE_PASAJES, 'biblia.errores.demasiadosPasajes'),
  })
  // Solo el tema ya dice algo: en mitad de una predicación, a veces no da para más.
  .refine(({ titulo, texto, destacados }) => titulo + texto + destacados.join('') !== '', {
    message: 'sermones.errores.notaVacia',
  });

export const esquemaBorradorAccion = z.object({
  texto: z
    .string()
    .trim()
    .min(1, 'sermones.errores.accionVacia')
    .max(300, 'sermones.errores.accionLarga'),
  fechaLimite: z.string().refine(esDia, 'sermones.errores.fechaInvalida').nullable(),
});

/** Con qué se abre el formulario de algo que proponerse, que no es el de una nota. */
export const CLAVE_ACCION = 'accion';
const DE_UNA_ACCION = `${CLAVE_ACCION}:`;
const DE_UNA_NOTA = `${CLAVE_ACCION}-de:`;

export const claveDeAccion = (id: string): string => DE_UNA_ACCION + id;
/** El de una nueva. Cada nota tiene la suya a medias: la de una no puede acabar en otra. */
export const claveDeAccionNueva = (notaId: string | null): string =>
  notaId === null ? CLAVE_ACCION : DE_UNA_NOTA + notaId;
export const esClaveDeAccionNueva = (clave: string): boolean =>
  clave === CLAVE_ACCION || clave.startsWith(DE_UNA_NOTA);
export const esClaveDeAccion = (clave: string): boolean =>
  esClaveDeAccionNueva(clave) || clave.startsWith(DE_UNA_ACCION);
export const accionDeClave = (clave: string): string => clave.slice(DE_UNA_ACCION.length);
/** De qué nota sale una nueva, o `null` si de ninguna. */
export const notaDeClave = (clave: string): string | null =>
  clave.startsWith(DE_UNA_NOTA) ? clave.slice(DE_UNA_NOTA.length) : null;

/** Lo que hay en ese formulario, tal como se escribe. */
export const esquemaFormularioAccion = z.object({
  texto: z.string(),
  fecha: z.string(),
  aviso: esquemaAvisoEscrito,
});

export type FormularioAccion = z.infer<typeof esquemaFormularioAccion>;

export function formularioDeAccion(accion: AccionSermon | undefined): FormularioAccion {
  const fecha = accion?.fechaLimite ?? '';
  return {
    texto: accion?.texto ?? '',
    fecha,
    // Con un día puesto, lo natural es que se recuerde ese día.
    aviso: comoSeEscribe(accion?.aviso ?? null, {
      fecha,
      cuando: fecha === '' ? 'cadaDia' : 'unDia',
    }),
  };
}

/** Con qué nombre se reconoce una nota: su tema, el del sermón o por dónde empieza. */
export function rotuloDeNota(
  { titulo, texto, destacados }: Pick<NotaSermon, 'titulo' | 'texto' | 'destacados'>,
  delSermon: string | null = null,
): string {
  return (
    titulo ||
    delSermon ||
    (rotuloDe({ titulo: '', texto: texto || (destacados[0] ?? ''), protegida: false }) ?? '')
  );
}

/**
 * Cambia para cuándo es. Si el recordatorio iba a ser ese mismo día, va con él: si no,
 * sonaría en el que se acaba de quitar.
 */
export function conFechaLimite(
  { fecha: antes, aviso }: Pick<FormularioAccion, 'fecha' | 'aviso'>,
  fecha: string,
): Pick<FormularioAccion, 'fecha' | 'aviso'> {
  if (aviso.fecha !== antes) return { fecha, aviso };
  const propuesto = fecha === '' ? 'cadaDia' : 'unDia';
  return {
    fecha,
    aviso: { ...aviso, fecha, cuando: aviso.activo ? aviso.cuando : propuesto },
  };
}

export interface BorradorAccion extends ConMarca {
  readonly id?: string;
  readonly notaId?: string | null;
  readonly texto: string;
  readonly fechaLimite?: string | null;
  /** `null` lo quita. Sin decirlo, se queda como estaba. */
  readonly aviso?: Aviso | null;
}

/**
 * Acciones pendientes, las más urgentes primero.
 *
 * Las que no tienen fecha van al final: no se les inventa una para poder
 * ordenarlas, igual que en el Memorial.
 */
export function pendientesPrimero(acciones: readonly AccionSermon[]): readonly AccionSermon[] {
  return [...acciones]
    .filter((accion) => accion.completadaEn === null)
    .sort((a, b) => {
      if (a.fechaLimite === null && b.fechaLimite === null) return 0;
      if (a.fechaLimite === null) return 1;
      if (b.fechaLimite === null) return -1;
      return a.fechaLimite.localeCompare(b.fechaLimite);
    });
}

/** Las que ya se hicieron, la última primero. */
export const yaHechas = (acciones: readonly AccionSermon[]): readonly AccionSermon[] =>
  acciones
    .filter((accion) => accion.completadaEn !== null)
    .sort((a, b) => (b.completadaEn ?? '').localeCompare(a.completadaEn ?? ''));

/** Lo que se hizo esta semana sigue a la vista, con lo pendiente. Lo demás, si se pide. */
export function repartirHechas(
  acciones: readonly AccionSermon[],
  hoy: string,
): { readonly recientes: readonly AccionSermon[]; readonly anteriores: readonly AccionSermon[] } {
  const desde = moverDia(hoy, -6);
  const hechas = yaHechas(acciones);
  const esReciente = ({ completadaEn }: AccionSermon) => diaDe(completadaEn ?? '') >= desde;
  return {
    recientes: hechas.filter(esReciente),
    anteriores: hechas.filter((accion) => !esReciente(accion)),
  };
}
