// Casos de uso de Iglesia y comunidad: pertenecer, grupos, eventos y
// acompañamiento. Compartir una petición está en `compartirPeticion`.
//
// Entrar en cualquier sitio son siempre dos actos de dos personas: una lo pide y
// otra contesta. Lo impone el servidor (migración 0026); aquí solo se pide.
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import { diaDe } from '@shared/i18n/fechas';
import type {
  FilaEvento,
  FilaGrupo,
  FilaIglesia,
  FilaMembresia,
  FilaMentoria,
  RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';
import { leerHorario } from '@shared/services/supabase/repositorioOrganizarIglesia';

import {
  esLiderazgo,
  esquemaCodigoIglesia,
  ROLES_IGLESIA,
  TIPOS_GRUPO,
  type Evento,
  type Grupo,
  type Iglesia,
  type Membresia,
  type Mentoria,
  type Persona,
  type RolIglesia,
  type Solicitud,
  type TipoGrupo,
} from '../models/iglesia';
import { codigoDeLoEscrito, nombreValido } from './loQueSeEscribe';

function errorApp(codigo: string, claveMensaje: string): ErrorApp {
  return new ErrorApp({ codigo, categoria: 'validacion', claveMensaje, puedeReintentarse: false });
}

const aRol = (valor: string): RolIglesia => ROLES_IGLESIA.find((rol) => rol === valor) ?? 'visitor';
const aTipoGrupo = (valor: string): TipoGrupo =>
  TIPOS_GRUPO.find((tipo) => tipo === valor) ?? 'grupo';

export const aIglesia = (fila: FilaIglesia): Iglesia => ({
  id: fila.id,
  nombre: fila.name,
  slug: fila.slug,
  descripcion: fila.description,
  ciudad: fila.city,
  pais: fila.country_code,
});

export const aMembresia = (fila: FilaMembresia): Membresia => ({
  id: fila.id,
  iglesiaId: fila.church_id,
  usuarioId: fila.user_id,
  rol: aRol(fila.role),
  estado:
    fila.membership_status === 'active' ||
    fila.membership_status === 'inactive' ||
    fila.membership_status === 'left'
      ? fila.membership_status
      : 'pending',
  desde: fila.joined_at,
  nombre: fila.display_name,
});

export function aGrupo(
  fila: FilaGrupo,
  mio: Grupo['mio'],
  nombres: ReadonlyMap<string, string>,
): Grupo {
  const lleva = fila.leader_user_id ?? null;
  return {
    id: fila.id,
    iglesiaId: fila.church_id,
    nombre: fila.name,
    descripcion: fila.description,
    tipo: aTipoGrupo(fila.group_type),
    horario: leerHorario(fila.meeting_schedule ?? null),
    quienLoLleva: lleva === null ? null : { usuarioId: lleva, nombre: nombres.get(lleva) ?? null },
    mio,
  };
}

const aEvento = (
  fila: FilaEvento,
  suyo: Pick<Evento, 'grupo' | 'inscrito' | 'plazasLibres'>,
): Evento => ({
  ...suyo,
  id: fila.id,
  iglesiaId: fila.church_id,
  titulo: fila.title,
  descripcion: fila.description,
  lugar: fila.location,
  comienzaEn: fila.starts_at,
  terminaEn: fila.ends_at,
  aforo: fila.capacity,
  requiereInscripcion: fila.registration_required,
  estado: fila.status === 'cancelled' || fila.status === 'finished' ? fila.status : 'scheduled',
});

export const aMentoria = (fila: FilaMentoria, nombre: string | null): Mentoria => ({
  id: fila.id,
  iglesiaId: fila.church_id,
  mentorId: fila.mentor_user_id,
  acompanadoId: fila.mentee_user_id,
  estado:
    fila.status === 'active' || fila.status === 'ended' || fila.status === 'rejected'
      ? fila.status
      : 'pending',
  nombre,
});

/** Cómo se llaman estas personas. Quien no ha puesto nombre no está en el mapa. */
export async function nombresPorPersona(
  repositorio: RepositorioIglesia,
  usuarioIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const filas = await repositorio.nombresDe([...new Set(usuarioIds)]);
  return new Map(
    filas.flatMap(({ user_id, display_name }) =>
      display_name === null ? [] : [[user_id, display_name] as const],
    ),
  );
}

// ── Pertenencia ──────────────────────────────────────────────────────────

export interface IglesiaConRol {
  readonly iglesia: Iglesia;
  readonly membresia: Membresia;
}

export async function misIglesias(
  repositorio: RepositorioIglesia,
  usuarioId: string,
): Promise<readonly IglesiaConRol[]> {
  const membresias = (await repositorio.misMembresias(usuarioId))
    .map(aMembresia)
    .filter((membresia) => membresia.estado !== 'left');

  const iglesias = await repositorio.iglesiasPorId(
    membresias.map((membresia) => membresia.iglesiaId),
  );
  const porId = new Map(iglesias.map((fila) => [fila.id, aIglesia(fila)]));

  return membresias.flatMap((membresia) => {
    const iglesia = porId.get(membresia.iglesiaId);
    return iglesia === undefined ? [] : [{ iglesia, membresia }];
  });
}

export async function buscarIglesia(
  repositorio: RepositorioIglesia,
  codigo: string,
): Promise<Iglesia | null> {
  const validado = esquemaCodigoIglesia.safeParse(codigoDeLoEscrito(codigo));
  if (!validado.success) {
    throw errorApp('CODIGO_IGLESIA_INVALIDO', 'iglesia.errores.codigoInvalido');
  }
  const fila = await repositorio.buscarPorCodigo(validado.data);
  return fila === null ? null : aIglesia(fila);
}

// ── Vida institucional ───────────────────────────────────────────────────

export async function gruposDe(
  repositorio: RepositorioIglesia,
  parametros: { readonly iglesiaId: string; readonly usuarioId: string },
): Promise<readonly Grupo[]> {
  const [grupos, mios] = await Promise.all([
    repositorio.grupos(parametros.iglesiaId),
    repositorio.misGrupos(parametros.usuarioId),
  ]);
  const porGrupo = new Map(
    mios.map((fila) => [fila.group_id, { membresiaId: fila.id, dentro: fila.status === 'active' }]),
  );
  const nombres = await nombresPorPersona(
    repositorio,
    grupos.flatMap(({ leader_user_id: lleva }) => (lleva ? [lleva] : [])),
  );
  return grupos.map((fila) => aGrupo(fila, porGrupo.get(fila.id) ?? null, nombres));
}

export async function eventosDe(
  repositorio: RepositorioIglesia,
  parametros: { readonly iglesiaId: string; readonly usuarioId: string },
): Promise<readonly Evento[]> {
  const [eventos, inscripciones] = await Promise.all([
    repositorio.eventos(parametros.iglesiaId),
    repositorio.misInscripciones(parametros.usuarioId),
  ]);
  const libres = await plazasPorEvento(repositorio, parametros.iglesiaId, eventos);
  const grupos = await gruposQueLosPonen(repositorio, eventos);
  const inscrito = new Set(inscripciones.map((fila) => fila.event_id));
  return (
    eventos
      .map((fila) =>
        aEvento(fila, {
          grupo: grupos.find(({ id }) => id === fila.group_id) ?? null,
          inscrito: inscrito.has(fila.id),
          plazasLibres: libres.get(fila.id) ?? null,
        }),
      )
      // Que se cancele algo a lo que no se iba no es noticia para nadie.
      .filter((evento) => evento.estado !== 'cancelled' || evento.inscrito)
  );
}

/** Solo se pregunta si alguno tiene aforo, y no saberlo no puede esconder los eventos. */
async function plazasPorEvento(
  repositorio: RepositorioIglesia,
  iglesiaId: string,
  eventos: readonly FilaEvento[],
): Promise<ReadonlyMap<string, number>> {
  if (eventos.every(({ capacity }) => capacity === null)) return new Map();
  try {
    const filas = await repositorio.plazasLibres(iglesiaId);
    return new Map(filas.map(({ event_id, libres }) => [event_id, libres]));
  } catch {
    return new Map();
  }
}

/** Como las plazas: es para saber de quién es, y sin ello el evento se ve igual. */
async function gruposQueLosPonen(
  repositorio: RepositorioIglesia,
  eventos: readonly FilaEvento[],
): Promise<readonly { readonly id: string; readonly nombre: string }[]> {
  const ids = new Set(eventos.flatMap(({ group_id }) => (group_id ? [group_id] : [])));
  try {
    return (await repositorio.gruposPorId([...ids])).map(({ id, name }) => ({ id, nombre: name }));
  } catch {
    return [];
  }
}

/**
 * Los que no han terminado. Sin hora de acabar, los de hoy siguen hasta que acabe el día:
 * quien llega tarde a la cena todavía la busca.
 *
 * El servidor los da todos, también los pasados: la agenda los necesita.
 */
export function proximos(eventos: readonly Evento[], ahora: Date): readonly Evento[] {
  const hoy = diaDe(ahora.toISOString());
  return eventos.filter(({ comienzaEn, terminaEn }) =>
    terminaEn === null ? diaDe(comienzaEn) >= hoy : new Date(terminaEn) > ahora,
  );
}

// ── Acompañamiento ───────────────────────────────────────────────────────

const laOtra = (fila: FilaMentoria, usuarioId: string): string =>
  fila.mentor_user_id === usuarioId ? fila.mentee_user_id : fila.mentor_user_id;

/** Los que están en marcha y los que esperan contestación. */
export async function misMentorias(
  repositorio: RepositorioIglesia,
  usuarioId: string,
): Promise<readonly Mentoria[]> {
  const abiertas = (await repositorio.mentorias(usuarioId)).filter(
    ({ status }) => status === 'active' || status === 'pending',
  );
  const nombres = await nombresPorPersona(
    repositorio,
    abiertas.map((fila) => laOtra(fila, usuarioId)),
  );
  return abiertas.map((fila) => aMentoria(fila, nombres.get(laOtra(fila, usuarioId)) ?? null));
}

/** A quién se le puede pedir que acompañe: quien tiene un encargo en la iglesia. */
export async function quienesPuedenAcompanar(
  repositorio: RepositorioIglesia,
  parametros: { readonly iglesiaId: string; readonly usuarioId: string },
): Promise<readonly Persona[]> {
  return (await repositorio.quienesSirven(parametros.iglesiaId))
    .filter((fila) => fila.user_id !== parametros.usuarioId)
    .map((fila) => ({
      usuarioId: fila.user_id,
      nombre: fila.display_name,
      rol: aRol(fila.role),
    }));
}

/** Quién lleva la iglesia: de quien más puede a quien menos. */
export async function quienesLaLlevan(
  repositorio: RepositorioIglesia,
  iglesiaId: string,
): Promise<readonly Persona[]> {
  return (await repositorio.quienesSirven(iglesiaId))
    .map((fila) => ({
      usuarioId: fila.user_id,
      nombre: fila.display_name,
      rol: aRol(fila.role),
    }))
    .filter(({ rol }) => esLiderazgo(rol))
    .sort((una, otra) => ROLES_IGLESIA.indexOf(otra.rol) - ROLES_IGLESIA.indexOf(una.rol));
}

// ── Lo que toca contestar ────────────────────────────────────────────────

/**
 * Quien ha pedido entrar o que se le acompañe.
 *
 * El servidor solo enseña las solicitudes de lo que se lidera. Preguntar por las de
 * una iglesia que no se lidera sería pedirle una lista vacía.
 */
export async function solicitudesPara(
  repositorio: RepositorioIglesia,
  usuarioId: string,
): Promise<readonly Solicitud[]> {
  const lideradas = (await misIglesias(repositorio, usuarioId)).filter(
    ({ membresia }) => membresia.estado === 'active' && esLiderazgo(membresia.rol),
  );
  const [deIglesia, deGrupo, mentorias] = await Promise.all([
    Promise.all(
      lideradas.map(async ({ iglesia }) =>
        (await repositorio.solicitudesDeIngreso(iglesia.id))
          .filter((fila) => fila.user_id !== usuarioId)
          .map((fila): Solicitud => ({
            id: fila.id,
            clase: 'iglesia',
            iglesiaId: iglesia.id,
            nombre: fila.display_name,
            donde: iglesia.nombre,
          })),
      ),
    ),
    repositorio.solicitudesDeGrupo(usuarioId),
    misMentorias(repositorio, usuarioId),
  ]);

  const [grupos, nombres] = await Promise.all([
    repositorio.gruposPorId([...new Set(deGrupo.map((fila) => fila.group_id))]),
    nombresPorPersona(
      repositorio,
      deGrupo.map((fila) => fila.user_id),
    ),
  ]);
  const delGrupo = new Map(grupos.map((fila) => [fila.id, fila]));

  return [
    ...deIglesia.flat(),
    ...deGrupo.map((fila): Solicitud => ({
      id: fila.id,
      clase: 'grupo',
      iglesiaId: delGrupo.get(fila.group_id)?.church_id ?? null,
      nombre: nombres.get(fila.user_id) ?? null,
      donde: delGrupo.get(fila.group_id)?.name ?? '',
    })),
    ...mentorias
      .filter((una) => una.estado === 'pending' && una.mentorId === usuarioId)
      .map(({ id, nombre }): Solicitud => ({
        id,
        clase: 'acompanamiento',
        iglesiaId: null,
        nombre,
        donde: '',
      })),
  ];
}

// ── Lo que se puede hacer ────────────────────────────────────────────────

/**
 * Todo lo que se pulsa en Iglesia es lo mismo: pedirle una cosa al servidor y
 * volver a mirar cómo ha quedado.
 */
export type AccionDeIglesia =
  | { readonly hacer: 'pedirEntrar'; readonly iglesiaId: string; readonly nombre: string }
  | { readonly hacer: 'cambiarNombre'; readonly membresiaId: string; readonly nombre: string }
  /** Es un derecho, no una petición: no necesita permiso de nadie. */
  | { readonly hacer: 'salir'; readonly membresiaId: string }
  | { readonly hacer: 'pedirGrupo'; readonly grupoId: string }
  | { readonly hacer: 'salirDelGrupo'; readonly membresiaId: string }
  | { readonly hacer: 'apuntarse'; readonly eventoId: string }
  | { readonly hacer: 'desapuntarse'; readonly eventoId: string }
  | {
      readonly hacer: 'pedirAcompanamiento';
      readonly iglesiaId: string;
      readonly mentorId: string;
    }
  | { readonly hacer: 'terminarAcompanamiento'; readonly mentoriaId: string }
  | {
      readonly hacer: 'contestar';
      readonly solicitud: Pick<Solicitud, 'id' | 'clase'>;
      readonly aceptar: boolean;
    };

export async function hacerEnLaIglesia(
  repositorio: RepositorioIglesia,
  usuarioId: string,
  accion: AccionDeIglesia,
): Promise<void> {
  switch (accion.hacer) {
    case 'pedirEntrar':
      await repositorio.solicitarIngreso({
        iglesiaId: accion.iglesiaId,
        usuarioId,
        nombre: nombreValido(accion.nombre),
      });
      return;
    case 'cambiarNombre':
      await repositorio.cambiarNombre({
        membresiaId: accion.membresiaId,
        usuarioId,
        nombre: nombreValido(accion.nombre),
      });
      return;
    case 'salir':
      await repositorio.abandonar({ membresiaId: accion.membresiaId, usuarioId });
      return;
    case 'pedirGrupo':
      await repositorio.pedirGrupo({ grupoId: accion.grupoId, usuarioId });
      return;
    case 'salirDelGrupo':
      await repositorio.salirDelGrupo({ membresiaId: accion.membresiaId, usuarioId });
      return;
    case 'apuntarse':
      try {
        await repositorio.inscribirse({ eventoId: accion.eventoId, usuarioId });
      } catch (causa) {
        // Lo cuenta el servidor: lo que se veía aquí ya no era así.
        if (esErrorApp(causa) && causa.codigo === 'REST_409') {
          throw errorApp('EVENTO_LLENO', 'iglesia.errores.eventoLleno');
        }
        throw causa;
      }
      return;
    case 'desapuntarse':
      await repositorio.anularInscripcion({ eventoId: accion.eventoId, usuarioId });
      return;
    case 'pedirAcompanamiento':
      await repositorio.pedirMentoria({
        iglesiaId: accion.iglesiaId,
        mentorId: accion.mentorId,
        usuarioId,
      });
      return;
    case 'terminarAcompanamiento':
      await repositorio.terminarMentoria({ mentoriaId: accion.mentoriaId, usuarioId });
      return;
    case 'contestar': {
      const { id, clase } = accion.solicitud;
      if (clase === 'iglesia') await repositorio.responderIngreso(id, accion.aceptar);
      else if (clase === 'grupo') await repositorio.responderGrupo(id, accion.aceptar);
      else await repositorio.responderMentoria(id, accion.aceptar);
    }
  }
}
