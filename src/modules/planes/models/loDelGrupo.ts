// Lo que se enseña de una lectura en grupo: con quién se lee, quién ha leído la de hoy y qué se
// lleva cada cual.
//
// También es lo que se recuerda sin conexión (`repositorioGrupoGuardado.ts`), y por eso lleva su
// esquema. Los nombres y los pensamientos son de otras personas: aquí ya van abiertos, y no
// salen de este teléfono.
//
// **No hay sitio para decir quién falta.** Ni un total con el que restar: solo quien la ha leído
// y ha querido contarlo.
import { z } from 'zod';

import {
  ALCANCES_DE_LECTURA,
  ANIMOS,
  type Animo,
  type FichaDeLectura,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';
import type { HorarioDeReunion } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { DelGrupo } from './planPropio';

// ── La lista ─────────────────────────────────────────────────────────────

/** Una ficha con los nombres de lo que señala. */
export interface LecturaDelGrupo extends FichaDeLectura {
  readonly iglesia: string;
  /** El de su grupo, si es de uno y se sabe. */
  readonly grupo: string | null;
  /** Cómo se llama quien la organiza. `null` si no se sabe, o si ya no hay nadie. */
  readonly organiza: string | null;
  /** Cuándo se reúne su grupo, si es de uno y lo ha dicho: para proponer cuándo hablar de ello. */
  readonly seReune: HorarioDeReunion | null;
}

/** Con quién se puede leer: un grupo, toda la iglesia, o quien tenga el código. */
export interface SitioDeLectura {
  readonly alcance: FichaDeLectura['alcance'];
  /** El del grupo en `group`, y el de la iglesia en los demás. */
  readonly id: string;
  /** El del grupo, o el de la iglesia. */
  readonly nombre: string;
  readonly iglesia: string;
}

export interface LecturasDelGrupo {
  readonly lecturas: readonly LecturaDelGrupo[];
  /** Vacío es que no se está en ninguna iglesia. */
  readonly sitios: readonly SitioDeLectura[];
  /** La iglesia que todavía no ha contestado, si se ha pedido entrar en alguna. */
  readonly esperando: string | null;
}

const esquemaDescanso = z.object({ desde: z.string(), hasta: z.string() });

const esquemaLectura = z.object({
  id: z.string(),
  iglesiaId: z.string(),
  grupoId: z.string().nullable(),
  alcance: z.enum(ALCANCES_DE_LECTURA),
  organizadorId: z.string().nullable(),
  titulo: z.string(),
  lecturas: z.array(z.string()).min(1),
  empieza: z.string(),
  dias: z.array(z.number()).min(1),
  descansos: z.array(esquemaDescanso),
  cerrada: z.boolean(),
  terminadaEn: z.string().nullable().default(null),
  creadaEn: z.string(),
  codigo: z.string().nullable(),
  personas: z.number(),
  participo: z.boolean(),
  comparto: z.boolean(),
  puedoRetirarla: z.boolean(),
  iglesia: z.string(),
  grupo: z.string().nullable(),
  organiza: z.string().nullable(),
  // Lo que se guardó antes de que se supiera esto sigue valiendo.
  seReune: z
    .object({
      dias: z.array(z.number()),
      hora: z.string().nullable(),
      lugar: z.string().nullable(),
    })
    .nullable()
    .default(null),
  guia: z.number().nullable().default(null),
  objetivos: z
    .array(z.object({ id: z.string(), semana: z.number(), texto: z.string() }))
    .nullable()
    .default(null),
});

export const esquemaLecturasDelGrupo: z.ZodType<LecturasDelGrupo> = z.object({
  lecturas: z.array(esquemaLectura),
  sitios: z.array(
    z.object({
      alcance: z.enum(ALCANCES_DE_LECTURA),
      id: z.string(),
      nombre: z.string(),
      iglesia: z.string(),
    }),
  ),
  esperando: z.string().nullable(),
});

// ── Una de sus lecturas ──────────────────────────────────────────────────

/** Alguien del grupo. Sin nombre si no lo ha puesto en esa iglesia. */
export interface AlguienDelGrupo {
  readonly usuarioId: string;
  readonly nombre: string | null;
  readonly soyYo: boolean;
}

export interface QuienLaHaLeido extends AlguienDelGrupo {
  readonly animo: Animo | null;
}

/** Lo que alguien se lleva de una lectura. */
export interface Pensamiento extends AlguienDelGrupo {
  readonly id: string;
  readonly texto: string;
  readonly enviadoEn: string;
}

export interface LoDeUnaLectura {
  /** Quien la ha leído y lo comparte. Yo también, si es así. */
  readonly hanLeido: readonly QuienLaHaLeido[];
  readonly pensamientos: readonly Pensamiento[];
  /** Los que han llegado y este teléfono no puede abrir. */
  readonly ilegibles: number;
  /** Quien ha cumplido el objetivo de la semana de esa lectura, y lo comparte. */
  readonly hanCumplido: readonly AlguienDelGrupo[];
}

const alguien = {
  usuarioId: z.string(),
  nombre: z.string().nullable(),
  soyYo: z.boolean(),
};

export const esquemaLoDeUnaLectura: z.ZodType<LoDeUnaLectura> = z.object({
  hanLeido: z.array(z.object({ ...alguien, animo: z.enum(ANIMOS).nullable() })),
  pensamientos: z.array(
    z.object({ ...alguien, id: z.string(), texto: z.string(), enviadoEn: z.string() }),
  ),
  ilegibles: z.number(),
  hanCumplido: z.array(z.object(alguien)).default([]),
});

// ── Lo que va en el plan de cada persona ─────────────────────────────────

/** Lo que se copia de la ficha en el plan, para saber sin red qué lee hoy el grupo. */
export const delGrupoDe = (
  ficha: Pick<FichaDeLectura, 'id' | 'empieza' | 'dias' | 'descansos' | 'comparto'>,
): DelGrupo => ({
  id: ficha.id,
  empieza: ficha.empieza,
  dias: [...ficha.dias],
  descansos: ficha.descansos.map(({ desde, hasta }) => ({ desde, hasta })),
  comparto: ficha.comparto,
});

/** El que hay en el sobre del día puede ser de otra versión: solo se usa el que se conoce. */
export const animoConocido = (animo: string | null | undefined): Animo | null =>
  ANIMOS.find((uno) => uno === animo) ?? null;

// ── Cómo se nombra lo que se abre ────────────────────────────────────────

/**
 * Lo que va detrás de `claveDelGrupo` (`clave.ts`). Con ello se llega desde Iglesia, y se vuelve
 * a lo que se dejó a medio escribir.
 */
export type DestinoDelGrupo =
  | { readonly que: 'puerta' | 'codigo' }
  /**
   * `grupoId`: ya se sabe con quién, que se viene de ese grupo. `guia`: ya se sabe qué, que se
   * viene de la ficha de un plan guiado.
   */
  | { readonly que: 'proponer'; readonly grupoId: string | null; readonly guia?: number }
  | { readonly que: 'lectura'; readonly id: string }
  | { readonly que: 'reunion'; readonly id: string }
  | { readonly que: 'escribir'; readonly id: string; readonly numero: number };

export function escribirDestino(destino: DestinoDelGrupo): string {
  switch (destino.que) {
    case 'puerta':
      return '';
    case 'codigo':
      return 'codigo';
    case 'proponer':
      return [
        'proponer',
        ...(destino.grupoId === null && destino.guia === undefined ? [] : [destino.grupoId ?? '']),
        ...(destino.guia === undefined ? [] : [destino.guia]),
      ].join(':');
    case 'lectura':
    case 'reunion':
      return `${destino.que}:${destino.id}`;
    case 'escribir':
      return `escribir:${destino.id}:${destino.numero}`;
  }
}

/** Lo que no se entienda abre la puerta. */
export function leerDestino(escrito: string): DestinoDelGrupo {
  const [que, id = '', numero = ''] = escrito.split(':');
  if (que === 'codigo') return { que };
  if (que === 'proponer') {
    const guia = Number(numero);
    return { que, grupoId: id === '' ? null : id, ...(guia > 0 ? { guia } : {}) };
  }
  if ((que === 'lectura' || que === 'reunion') && id !== '') return { que, id };
  if (que === 'escribir' && id !== '' && Number(numero) > 0) {
    return { que, id, numero: Number(numero) };
  }
  return { que: 'puerta' };
}
