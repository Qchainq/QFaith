// Iglesia, grupos, eventos, mentorías y comparticiones.
//
// Va por PostgREST y no por el motor de sincronización porque nada de esto es
// contenido cifrado del usuario: son datos institucionales compartidos. Lo que
// una persona comparte con otras está en `repositorioComparticion`.
//
// **Este archivo nunca lee contenido privado.** No hay un método para traer
// el diario de un miembro, ni sus oraciones, ni su memorial. No existe porque
// no hay política que lo permita, y tenerlo aquí «por si acaso» sería el
// primer paso para que alguien la añada.
import type { ClienteRest } from './rest';

export interface FilaIglesia {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly city: string | null;
  readonly country_code: string | null;
}

export interface FilaMembresia {
  readonly id: string;
  readonly church_id: string;
  readonly user_id: string;
  readonly role: string;
  readonly membership_status: string;
  readonly joined_at: string | null;
  /** Cómo quiere que le vean en esa iglesia. */
  readonly display_name: string | null;
}

/** Alguien de una iglesia, con el nombre que ha puesto para ella. */
export type FilaPersona = Pick<FilaMembresia, 'church_id' | 'user_id' | 'role' | 'display_name'>;

export interface FilaMembresiaDeGrupo {
  readonly id: string;
  readonly group_id: string;
  readonly user_id: string;
  readonly status: string;
}

export interface FilaGrupo {
  readonly id: string;
  readonly church_id: string;
  readonly name: string;
  readonly description: string | null;
  readonly group_type: string;
  /** Lo entiende `leerHorario`. */
  readonly meeting_schedule?: unknown;
  readonly leader_user_id?: string | null;
}

export interface FilaEvento {
  readonly id: string;
  readonly church_id: string;
  /** El del grupo que lo pone. Vacío si es de toda la iglesia. */
  readonly group_id?: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly location: string | null;
  readonly starts_at: string;
  readonly ends_at: string | null;
  readonly capacity: number | null;
  readonly registration_required: boolean;
  readonly status: string;
}

/** Cuántas plazas quedan en un evento con aforo. Nunca quién las ocupa. */
export interface FilaPlazas {
  readonly event_id: string;
  readonly libres: number;
}

export interface FilaInscripcion {
  readonly id: string;
  readonly event_id: string;
  readonly user_id: string;
  readonly status: string;
}

export interface FilaMentoria {
  readonly id: string;
  /** Vacía si la iglesia ya no existe. */
  readonly church_id: string | null;
  readonly mentor_user_id: string;
  readonly mentee_user_id: string;
  readonly status: string;
}

export interface FilaSermon {
  readonly id: string;
  readonly church_id: string | null;
  readonly title: string | null;
  readonly speaker_name: string | null;
  readonly sermon_date: string | null;
  readonly public_summary: string | null;
  readonly bible_references: unknown;
  readonly audio_path: string | null;
  readonly video_url: string | null;
  readonly publication_status: string;
}

const COL_IGLESIA = 'id,name,slug,description,city,country_code';
const COL_MEMBRESIA = 'id,church_id,user_id,role,membership_status,joined_at,display_name';
const COL_PERSONA = 'church_id,user_id,role,display_name';
const COL_MEMBRESIA_GRUPO = 'id,group_id,user_id,status';
const COL_GRUPO = 'id,church_id,name,description,group_type,meeting_schedule,leader_user_id';
const COL_EVENTO =
  'id,church_id,group_id,title,description,location,starts_at,ends_at,capacity,' +
  'registration_required,status';
const COL_INSCRIPCION = 'id,event_id,user_id,status';
const COL_MENTORIA = 'id,church_id,mentor_user_id,mentee_user_id,status';
const COL_SERMON =
  'id,church_id,title,speaker_name,sermon_date,public_summary,bible_references,' +
  'audio_path,video_url,publication_status';

export function crearRepositorioIglesia(rest: ClienteRest) {
  function exigir<T>(
    respuesta: { estado: number; filas: readonly T[]; codigo: string | null },
    contexto: string,
  ): readonly T[] {
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, contexto);
    return respuesta.filas;
  }

  /**
   * Busca una iglesia por su código. Es lo único visible sin pertenecer.
   *
   * Desde la migración 0039 las iglesias no se pueden listar, y se pregunta con una función.
   * Con un servidor que aún no la tiene, se busca en la tabla como antes.
   */
  async function buscarPorCodigo(slug: string): Promise<FilaIglesia | null> {
    const respuesta = await rest.peticion<FilaIglesia>({
      metodo: 'POST',
      ruta: '/rpc/iglesia_por_codigo',
      cuerpo: { p_codigo: slug },
    });
    if (respuesta.codigo !== 'PGRST202') {
      return exigir(respuesta, 'buscar:churches')[0] ?? null;
    }
    const enLaTabla = await rest.peticion<FilaIglesia>({
      metodo: 'GET',
      ruta: `/churches?slug=eq.${encodeURIComponent(slug)}&select=${COL_IGLESIA}`,
    });
    return exigir(enLaTabla, 'buscar:churches')[0] ?? null;
  }

  async function misMembresias(usuarioId: string): Promise<readonly FilaMembresia[]> {
    const respuesta = await rest.peticion<FilaMembresia>({
      metodo: 'GET',
      ruta: `/church_memberships?user_id=eq.${usuarioId}&select=${COL_MEMBRESIA}`,
    });
    return exigir(respuesta, 'leer:church_memberships');
  }

  async function iglesiasPorId(ids: readonly string[]): Promise<readonly FilaIglesia[]> {
    if (ids.length === 0) return [];
    const respuesta = await rest.peticion<FilaIglesia>({
      metodo: 'GET',
      ruta: `/churches?id=in.(${ids.join(',')})&select=${COL_IGLESIA}`,
    });
    return exigir(respuesta, 'leer:churches');
  }

  /**
   * Solicita entrar en una iglesia.
   *
   * Queda `pending` diga lo que diga esta petición: lo impone el servidor
   * (migración 0026). Unirse no es un acto unilateral, y el rol no se pide.
   */
  async function solicitarIngreso(parametros: {
    readonly iglesiaId: string;
    readonly usuarioId: string;
    readonly nombre: string;
  }): Promise<FilaMembresia> {
    const respuesta = await rest.peticion<FilaMembresia>({
      metodo: 'POST',
      ruta: `/church_memberships?on_conflict=church_id,user_id&select=${COL_MEMBRESIA}`,
      cuerpo: {
        church_id: parametros.iglesiaId,
        user_id: parametros.usuarioId,
        membership_status: 'pending',
        display_name: parametros.nombre,
      },
      prefer: 'resolution=merge-duplicates,return=representation',
    });

    const fila = exigir(respuesta, 'crear:church_memberships')[0];
    if (fila === undefined) {
      throw rest.comoError(
        { estado: respuesta.estado, filas: [], codigo: 'SIN_FILA' },
        'crear:church_memberships',
      );
    }
    return fila;
  }

  /** Abandonar la iglesia. Es un derecho del usuario, sin permiso de nadie. */
  async function abandonar(parametros: {
    readonly membresiaId: string;
    readonly usuarioId: string;
  }): Promise<FilaMembresia | null> {
    const respuesta = await rest.peticion<FilaMembresia>({
      metodo: 'PATCH',
      ruta:
        `/church_memberships?id=eq.${parametros.membresiaId}` +
        `&user_id=eq.${parametros.usuarioId}&select=${COL_MEMBRESIA}`,
      cuerpo: { membership_status: 'left' },
      prefer: 'return=representation',
    });
    return exigir(respuesta, 'abandonar:church_memberships')[0] ?? null;
  }

  /** Con qué nombre le ven en esa iglesia. */
  async function cambiarNombre(parametros: {
    readonly membresiaId: string;
    readonly usuarioId: string;
    readonly nombre: string;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'PATCH',
        ruta: `/church_memberships?id=eq.${parametros.membresiaId}&user_id=eq.${parametros.usuarioId}`,
        cuerpo: { display_name: parametros.nombre },
        prefer: 'return=minimal',
      }),
      'nombrar:church_memberships',
    );
  }

  /** Quien ha pedido entrar. A quien no lidera esa iglesia no le llega ninguna. */
  async function solicitudesDeIngreso(iglesiaId: string): Promise<readonly FilaMembresia[]> {
    const respuesta = await rest.peticion<FilaMembresia>({
      metodo: 'GET',
      ruta:
        `/church_memberships?church_id=eq.${iglesiaId}&membership_status=eq.pending` +
        `&select=${COL_MEMBRESIA}&order=updated_at.asc`,
    });
    return exigir(respuesta, 'leer:church_memberships');
  }

  /**
   * Contesta a una solicitud que siga pendiente.
   *
   * Si mientras tanto la persona la retiró, o contestó otra, no cambia nada.
   */
  async function responder(
    tabla: 'church_memberships' | 'group_memberships' | 'mentor_relationships',
    id: string,
    respuesta: string,
  ): Promise<void> {
    const columna = tabla === 'church_memberships' ? 'membership_status' : 'status';
    exigir(
      await rest.peticion({
        metodo: 'PATCH',
        ruta: `/${tabla}?id=eq.${id}&${columna}=eq.pending`,
        cuerpo: { [columna]: respuesta },
        prefer: 'return=minimal',
      }),
      `responder:${tabla}`,
    );
  }

  const responderIngreso = (membresiaId: string, aceptar: boolean): Promise<void> =>
    responder('church_memberships', membresiaId, aceptar ? 'active' : 'inactive');

  /** Cómo se llaman estas personas en las iglesias que se tienen en común con ellas. */
  async function nombresDe(usuarioIds: readonly string[]): Promise<readonly FilaPersona[]> {
    if (usuarioIds.length === 0) return [];
    const respuesta = await rest.peticion<FilaPersona>({
      metodo: 'GET',
      ruta:
        `/church_memberships?user_id=in.(${usuarioIds.join(',')})` +
        `&membership_status=eq.active&select=${COL_PERSONA}`,
    });
    return exigir(respuesta, 'leer:church_memberships');
  }

  /** Quien tiene un encargo en la iglesia: mentores, líderes, pastores. */
  async function quienesSirven(iglesiaId: string): Promise<readonly FilaPersona[]> {
    const respuesta = await rest.peticion<FilaPersona>({
      metodo: 'GET',
      ruta:
        `/church_memberships?church_id=eq.${iglesiaId}&membership_status=eq.active` +
        `&role=not.in.(visitor,member)&select=${COL_PERSONA}&order=display_name.asc`,
    });
    return exigir(respuesta, 'leer:church_memberships');
  }

  async function grupos(iglesiaId: string): Promise<readonly FilaGrupo[]> {
    const respuesta = await rest.peticion<FilaGrupo>({
      metodo: 'GET',
      ruta: `/church_groups?church_id=eq.${iglesiaId}&status=eq.active&select=${COL_GRUPO}`,
    });
    return exigir(respuesta, 'leer:church_groups');
  }

  /** De esos, los que siguen abiertos: en uno cerrado no se comparte ni se entra. */
  async function gruposPorId(ids: readonly string[]): Promise<readonly FilaGrupo[]> {
    if (ids.length === 0) return [];
    const respuesta = await rest.peticion<FilaGrupo>({
      metodo: 'GET',
      ruta: `/church_groups?id=in.(${ids.join(',')})&status=eq.active&select=${COL_GRUPO}`,
    });
    return exigir(respuesta, 'leer:church_groups');
  }

  /** Los grupos en los que está, y los que ha pedido. */
  async function misGrupos(usuarioId: string): Promise<readonly FilaMembresiaDeGrupo[]> {
    const respuesta = await rest.peticion<FilaMembresiaDeGrupo>({
      metodo: 'GET',
      ruta:
        `/group_memberships?user_id=eq.${usuarioId}&status=in.(pending,active)` +
        `&select=${COL_MEMBRESIA_GRUPO}`,
    });
    return exigir(respuesta, 'leer:group_memberships');
  }

  /** Quien ha pedido entrar en un grupo. A quien no lo lidera no le llega ninguna. */
  async function solicitudesDeGrupo(usuarioId: string): Promise<readonly FilaMembresiaDeGrupo[]> {
    const respuesta = await rest.peticion<FilaMembresiaDeGrupo>({
      metodo: 'GET',
      ruta:
        `/group_memberships?status=eq.pending&user_id=neq.${usuarioId}` +
        `&select=${COL_MEMBRESIA_GRUPO}&order=updated_at.asc`,
    });
    return exigir(respuesta, 'leer:group_memberships');
  }

  async function pedirGrupo(parametros: {
    readonly grupoId: string;
    readonly usuarioId: string;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'POST',
        ruta: '/group_memberships?on_conflict=group_id,user_id',
        cuerpo: {
          group_id: parametros.grupoId,
          user_id: parametros.usuarioId,
          status: 'pending',
        },
        prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      'crear:group_memberships',
    );
  }

  async function salirDelGrupo(parametros: {
    readonly membresiaId: string;
    readonly usuarioId: string;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'PATCH',
        ruta:
          `/group_memberships?id=eq.${parametros.membresiaId}` +
          `&user_id=eq.${parametros.usuarioId}`,
        cuerpo: { status: 'left' },
        prefer: 'return=minimal',
      }),
      'salir:group_memberships',
    );
  }

  const responderGrupo = (membresiaId: string, aceptar: boolean): Promise<void> =>
    responder('group_memberships', membresiaId, aceptar ? 'active' : 'left');

  /** También los cancelados: quien iba a ir tiene que saberlo. */
  async function eventos(iglesiaId: string): Promise<readonly FilaEvento[]> {
    const respuesta = await rest.peticion<FilaEvento>({
      metodo: 'GET',
      ruta:
        `/church_events?church_id=eq.${iglesiaId}&status=in.(scheduled,cancelled)` +
        // El servidor da mil como mucho. Si no caben, que falten los antiguos y no los que vienen.
        `&select=${COL_EVENTO}&order=starts_at.desc`,
    });
    return [...exigir(respuesta, 'leer:church_events')].reverse();
  }

  async function plazasLibres(iglesiaId: string): Promise<readonly FilaPlazas[]> {
    const respuesta = await rest.peticion<FilaPlazas>({
      metodo: 'POST',
      ruta: '/rpc/plazas_libres',
      cuerpo: { p_church_id: iglesiaId },
    });
    return exigir(respuesta, 'contar:plazas_libres');
  }

  async function misInscripciones(usuarioId: string): Promise<readonly FilaInscripcion[]> {
    const respuesta = await rest.peticion<FilaInscripcion>({
      metodo: 'GET',
      ruta:
        `/event_registrations?user_id=eq.${usuarioId}&status=eq.registered` +
        `&select=${COL_INSCRIPCION}`,
    });
    return exigir(respuesta, 'leer:event_registrations');
  }

  async function inscribirse(parametros: {
    readonly eventoId: string;
    readonly usuarioId: string;
  }): Promise<FilaInscripcion | null> {
    const respuesta = await rest.peticion<FilaInscripcion>({
      metodo: 'POST',
      ruta: `/event_registrations?on_conflict=event_id,user_id&select=${COL_INSCRIPCION}`,
      cuerpo: {
        event_id: parametros.eventoId,
        user_id: parametros.usuarioId,
        status: 'registered',
      },
      prefer: 'resolution=merge-duplicates,return=representation',
    });
    return exigir(respuesta, 'crear:event_registrations')[0] ?? null;
  }

  async function anularInscripcion(parametros: {
    readonly eventoId: string;
    readonly usuarioId: string;
  }): Promise<FilaInscripcion | null> {
    const respuesta = await rest.peticion<FilaInscripcion>({
      metodo: 'PATCH',
      ruta:
        `/event_registrations?event_id=eq.${parametros.eventoId}` +
        `&user_id=eq.${parametros.usuarioId}&select=${COL_INSCRIPCION}`,
      cuerpo: { status: 'cancelled' },
      prefer: 'return=representation',
    });
    return exigir(respuesta, 'anular:event_registrations')[0] ?? null;
  }

  async function mentorias(usuarioId: string): Promise<readonly FilaMentoria[]> {
    const respuesta = await rest.peticion<FilaMentoria>({
      metodo: 'GET',
      ruta:
        `/mentor_relationships?or=(mentor_user_id.eq.${usuarioId},mentee_user_id.eq.${usuarioId})` +
        `&select=${COL_MENTORIA}`,
    });
    return exigir(respuesta, 'leer:mentor_relationships');
  }

  /** Pide a alguien que le acompañe. Hasta que lo acepte no significa nada. */
  async function pedirMentoria(parametros: {
    readonly iglesiaId: string;
    readonly mentorId: string;
    readonly usuarioId: string;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'POST',
        ruta: '/mentor_relationships',
        cuerpo: {
          church_id: parametros.iglesiaId,
          mentor_user_id: parametros.mentorId,
          mentee_user_id: parametros.usuarioId,
        },
        prefer: 'return=minimal',
      }),
      'crear:mentor_relationships',
    );
  }

  const responderMentoria = (mentoriaId: string, aceptar: boolean): Promise<void> =>
    responder('mentor_relationships', mentoriaId, aceptar ? 'active' : 'rejected');

  /**
   * Termina una mentoría.
   *
   * El acompañado puede hacerlo siempre y sin explicaciones. Es el mismo
   * principio que revocar una compartición: lo que se concede voluntariamente
   * se retira igual de fácil.
   */
  async function terminarMentoria(parametros: {
    readonly mentoriaId: string;
    readonly usuarioId: string;
  }): Promise<FilaMentoria | null> {
    const respuesta = await rest.peticion<FilaMentoria>({
      metodo: 'PATCH',
      ruta:
        `/mentor_relationships?id=eq.${parametros.mentoriaId}` +
        `&or=(mentor_user_id.eq.${parametros.usuarioId},mentee_user_id.eq.${parametros.usuarioId})` +
        `&select=${COL_MENTORIA}`,
      cuerpo: { status: 'ended', ended_at: new Date().toISOString() },
      prefer: 'return=representation',
    });
    return exigir(respuesta, 'terminar:mentor_relationships')[0] ?? null;
  }

  /**
   * Los sermones que una iglesia ha publicado.
   *
   * La política deja que el liderazgo vea también sus borradores. Aquí no se piden:
   * saldrían entre los demás como si ya los viera todo el mundo. Quien los prepara los
   * tiene en `repositorioOrganizarIglesia`.
   */
  async function sermones(iglesiaId: string): Promise<readonly FilaSermon[]> {
    const respuesta = await rest.peticion<FilaSermon>({
      metodo: 'GET',
      ruta:
        `/sermons?church_id=eq.${iglesiaId}&publication_status=eq.published&select=${COL_SERMON}` +
        '&order=sermon_date.desc.nullslast',
    });
    return exigir(respuesta, 'leer:sermons');
  }

  return {
    buscarPorCodigo,
    misMembresias,
    iglesiasPorId,
    solicitarIngreso,
    abandonar,
    cambiarNombre,
    solicitudesDeIngreso,
    responderIngreso,
    nombresDe,
    quienesSirven,
    grupos,
    gruposPorId,
    misGrupos,
    solicitudesDeGrupo,
    pedirGrupo,
    salirDelGrupo,
    responderGrupo,
    eventos,
    plazasLibres,
    misInscripciones,
    inscribirse,
    anularInscripcion,
    mentorias,
    pedirMentoria,
    responderMentoria,
    terminarMentoria,
    sermones,
  };
}

export type RepositorioIglesia = ReturnType<typeof crearRepositorioIglesia>;
