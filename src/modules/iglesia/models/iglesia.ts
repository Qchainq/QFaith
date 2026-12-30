// Modelo del módulo Iglesia (Documento 8 y Documento 12, tablas 32 a 38).
//
// Todo lo de este archivo viaja en claro, y por eso importa lo que **no**
// está: no hay campo para el estado espiritual de un miembro, ni para notas
// del pastor sobre alguien, ni para estadísticas de participación personal.
// «Cuántos miembros están ansiosos» no es un dato que este modelo pueda
// representar, y esa imposibilidad es deliberada.
import { z } from 'zod';

import type { HorarioDeReunion } from '@shared/services/supabase/repositorioOrganizarIglesia';

/** Coincide con el enum `church_role` del esquema. */
export const ROLES_IGLESIA = [
  'visitor',
  'member',
  'mentor',
  'leader',
  'pastor',
  'administrator',
] as const;
export type RolIglesia = (typeof ROLES_IGLESIA)[number];

/** Roles que administran la vida institucional. Nunca leen nada privado. */
export const ROLES_LIDERAZGO: readonly RolIglesia[] = ['leader', 'pastor', 'administrator'];

export const ESTADOS_MEMBRESIA = ['pending', 'active', 'inactive', 'left'] as const;
export type EstadoMembresia = (typeof ESTADOS_MEMBRESIA)[number];

export const TIPOS_GRUPO = ['grupo', 'mentoria', 'discipulado', 'escuela', 'ministerio'] as const;
export type TipoGrupo = (typeof TIPOS_GRUPO)[number];

export interface Iglesia {
  readonly id: string;
  readonly nombre: string;
  readonly slug: string;
  readonly descripcion: string | null;
  readonly ciudad: string | null;
  readonly pais: string | null;
}

export interface Membresia {
  readonly id: string;
  readonly iglesiaId: string;
  readonly usuarioId: string;
  readonly rol: RolIglesia;
  readonly estado: EstadoMembresia;
  readonly desde: string | null;
  /** Cómo se le ve en esa iglesia. Lo elige cada persona, y puede faltar. */
  readonly nombre: string | null;
}

/** Alguien de la iglesia, con el nombre que ha puesto para ella. */
export interface Persona {
  readonly usuarioId: string;
  readonly nombre: string | null;
  readonly rol: RolIglesia;
}

export interface Grupo {
  readonly id: string;
  readonly iglesiaId: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly tipo: TipoGrupo;
  /** Cuándo y dónde se reúne, si se ha dicho. */
  readonly horario: HorarioDeReunion | null;
  readonly quienLoLleva: { readonly usuarioId: string; readonly nombre: string | null } | null;
  /** Si se está dentro o se ha pedido entrar. `null`, ninguna de las dos. */
  readonly mio: { readonly membresiaId: string; readonly dentro: boolean } | null;
}

export interface Evento {
  readonly id: string;
  readonly iglesiaId: string;
  /** El grupo que lo pone. `null` si es de toda la iglesia. */
  readonly grupo: { readonly id: string; readonly nombre: string } | null;
  readonly titulo: string;
  readonly descripcion: string | null;
  readonly lugar: string | null;
  readonly comienzaEn: string;
  readonly terminaEn: string | null;
  readonly aforo: number | null;
  /** Cuántas quedan. `null` si no hay aforo, o si no se ha podido saber. */
  readonly plazasLibres: number | null;
  readonly requiereInscripcion: boolean;
  readonly estado: 'scheduled' | 'cancelled' | 'finished';
  /** Si el usuario actual está inscrito. Nunca dice quién más lo está. */
  readonly inscrito: boolean;
}

export interface Mentoria {
  readonly id: string;
  readonly iglesiaId: string | null;
  readonly mentorId: string;
  readonly acompanadoId: string;
  readonly estado: 'pending' | 'active' | 'ended' | 'rejected';
  /** Cómo se llama la otra persona. */
  readonly nombre: string | null;
}

/** Algo que otra persona ha pedido y toca contestar. */
export interface Solicitud {
  readonly id: string;
  readonly clase: 'iglesia' | 'grupo' | 'acompanamiento';
  /** De cuál es. `null` en un acompañamiento, que es entre dos personas. */
  readonly iglesiaId: string | null;
  readonly nombre: string | null;
  /** La iglesia o el grupo. En un acompañamiento no hay nada que nombrar. */
  readonly donde: string;
}

/** Lo que cabe en el nombre. Coincide con `church_memberships.display_name`. */
export const MAXIMO_NOMBRE = 80;

export const esquemaNombre = z
  .string()
  .trim()
  .min(1, 'iglesia.errores.nombreVacio')
  .max(MAXIMO_NOMBRE, 'iglesia.errores.nombreLargo');

export const esquemaCodigoIglesia = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,60}$/, 'iglesia.errores.codigoInvalido');

/** ¿Este rol administra la vida institucional? Nunca implica leer nada privado. */
export const esLiderazgo = (rol: RolIglesia): boolean => ROLES_LIDERAZGO.includes(rol);
