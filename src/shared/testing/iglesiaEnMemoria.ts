// Una iglesia con varias personas, sin red. Para las pruebas.
//
// Hace lo que hacen las políticas de las migraciones 0026 y 0027, que tienen sus propias
// pruebas en SQL: aquí está solo lo justo para que las pantallas se encuentren con
// las mismas respuestas.
import { ErrorApp } from '@shared/errores/erroresApp';
import type {
  Camino,
  CopiaSellada,
  FilaRecibida,
  Motivo,
  RepositorioComparticion,
} from '@shared/services/supabase/repositorioComparticion';
import type {
  FilaEvento,
  FilaGrupo,
  FilaIglesia,
  FilaInscripcion,
  FilaMembresia,
  FilaMembresiaDeGrupo,
  FilaMentoria,
  FilaSermon,
  RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';

import { crearLoDeOrganizar } from './organizarEnMemoria';

type Editable<T> = { -readonly [K in keyof T]: T[K] };

interface FilaCopia extends FilaRecibida {
  readonly recipient_user_id: string;
  readonly expires_at: string | null;
}

export const errorDeRed = (): ErrorApp =>
  new ErrorApp({
    codigo: 'RED_NO_DISPONIBLE',
    categoria: 'conectividad',
    claveMensaje: 'errores.sinConexion',
    puedeReintentarse: true,
  });

const denegado = (): ErrorApp =>
  new ErrorApp({
    codigo: 'REST_403',
    categoria: 'autenticacion',
    claveMensaje: 'errores.autenticacion',
    puedeReintentarse: false,
  });

const respuesta = (estado: 404 | 409): ErrorApp =>
  new ErrorApp({
    codigo: `REST_${estado}`,
    categoria: 'servidor',
    claveMensaje: 'errores.servidor',
    puedeReintentarse: false,
  });

export const LIDERAN = ['leader', 'pastor', 'administrator'];

export function crearIglesiaEnMemoria() {
  let cuenta = 0;
  const nuevoId = (que: string): string => `${que}-${(cuenta += 1)}`;

  const datos = {
    iglesias: [
      {
        id: 'iglesia-1',
        name: 'Iglesia de prueba',
        slug: 'iglesia-de-prueba',
        description: null,
        city: 'Madrid',
        country_code: 'ES',
      },
    ] as FilaIglesia[],
    membresias: [] as Editable<FilaMembresia>[],
    grupos: [] as FilaGrupo[],
    deGrupo: [] as Editable<FilaMembresiaDeGrupo>[],
    mentorias: [] as Editable<FilaMentoria>[],
    eventos: [] as FilaEvento[],
    inscripciones: [] as FilaInscripcion[],
    sermones: [] as FilaSermon[],
    /** Claves públicas, por persona. */
    claves: new Map<string, string>(),
    /** Peticiones que están en el servidor. */
    nube: new Set<string>(),
    copias: [] as FilaCopia[],
    bloqueos: [] as { readonly de: string; readonly a: string }[],
    quitadas: new Set<string>(),
    avisos: [] as { readonly de: string; readonly sobre: string; readonly motivo: Motivo }[],
    suspendidas: new Set<string>(),
  };
  const organizar = crearLoDeOrganizar(datos);

  const ocupadas = (eventoId: string): number =>
    datos.inscripciones.filter((una) => una.event_id === eventoId).length;

  const bloqueada = (de: string, a: string): boolean =>
    datos.bloqueos.some((uno) => uno.de === de && uno.a === a);

  const estaDentro = (usuarioId: string, iglesiaId: string): boolean =>
    datos.membresias.some(
      (una) =>
        una.user_id === usuarioId &&
        una.church_id === iglesiaId &&
        una.membership_status === 'active',
    );
  const lidera = (usuarioId: string, iglesiaId: string): boolean =>
    datos.membresias.some(
      (una) =>
        una.user_id === usuarioId &&
        una.church_id === iglesiaId &&
        una.membership_status === 'active' &&
        LIDERAN.includes(una.role),
    );
  const estaEnGrupo = (usuarioId: string, grupoId: string): boolean =>
    datos.deGrupo.some(
      (una) => una.user_id === usuarioId && una.group_id === grupoId && una.status === 'active',
    );
  const lideraGrupo = (usuarioId: string, grupoId: string): boolean => {
    const grupo = datos.grupos.find((uno) => uno.id === grupoId);
    return (
      grupo !== undefined &&
      (lidera(usuarioId, grupo.church_id) || grupo.leader_user_id === usuarioId)
    );
  };

  /** `fn_llega_por`. */
  const llega = ({ via, id }: Camino, de: string, a: string): boolean => {
    if (de === a || datos.suspendidas.has(de)) return false;
    if (via === 'group') return estaEnGrupo(de, id) && estaEnGrupo(a, id);
    if (via === 'mentor') {
      return datos.mentorias.some(
        (una) =>
          una.id === id &&
          una.status === 'active' &&
          una.mentee_user_id === de &&
          una.mentor_user_id === a,
      );
    }
    return (
      estaDentro(de, id) &&
      estaDentro(a, id) &&
      (via === 'church' ||
        datos.membresias.some(
          (una) => una.user_id === a && una.church_id === id && una.role === 'pastor',
        ))
    );
  };
  const camino = (fila: FilaCopia): Camino => ({
    via: fila.shared_via as Camino['via'],
    id: fila.shared_via_id,
  });

  /** Lo que ve y puede hacer una persona. */
  const para = (yo: string) => {
    const iglesia: RepositorioIglesia = {
      buscarPorCodigo: async (slug) => datos.iglesias.find((una) => una.slug === slug) ?? null,
      misMembresias: async () => datos.membresias.filter((una) => una.user_id === yo),
      iglesiasPorId: async (ids) => datos.iglesias.filter((una) => ids.includes(una.id)),
      solicitarIngreso: async ({ iglesiaId, usuarioId, nombre }) => {
        const mia = datos.membresias.find(
          (una) => una.user_id === usuarioId && una.church_id === iglesiaId,
        );
        if (mia !== undefined) {
          if (mia.membership_status !== 'active') mia.membership_status = 'pending';
          mia.display_name = nombre;
          return mia;
        }
        const nueva: FilaMembresia = {
          id: nuevoId('membresia'),
          church_id: iglesiaId,
          user_id: usuarioId,
          role: 'member',
          membership_status: 'pending',
          joined_at: null,
          display_name: nombre,
        };
        datos.membresias.push(nueva);
        return nueva;
      },
      abandonar: async ({ membresiaId, usuarioId }) => {
        const mia = datos.membresias.find((una) => una.id === membresiaId);
        if (mia === undefined || mia.user_id !== usuarioId) throw denegado();
        mia.membership_status = 'left';
        mia.display_name = null;
        datos.copias = datos.copias.filter(
          (una) =>
            una.owner_user_id !== yo ||
            !['church', 'pastor'].includes(una.shared_via) ||
            una.shared_via_id !== mia.church_id,
        );
        const suyos = datos.eventos.filter((uno) => uno.church_id === mia.church_id);
        datos.inscripciones = datos.inscripciones.filter(
          (una) => una.user_id !== yo || !suyos.some((uno) => uno.id === una.event_id),
        );
        return mia;
      },
      cambiarNombre: async ({ membresiaId, usuarioId, nombre }) => {
        const mia = datos.membresias.find(
          (una) => una.id === membresiaId && una.user_id === usuarioId,
        );
        if (mia !== undefined) mia.display_name = nombre;
      },
      solicitudesDeIngreso: async (iglesiaId) =>
        lidera(yo, iglesiaId)
          ? datos.membresias.filter(
              (una) => una.church_id === iglesiaId && una.membership_status === 'pending',
            )
          : [],
      responderIngreso: async (id, aceptar) => {
        const fila = datos.membresias.find((una) => una.id === id);
        if (fila === undefined || !lidera(yo, fila.church_id)) throw denegado();
        fila.membership_status = aceptar ? 'active' : 'inactive';
      },
      nombresDe: async (ids) =>
        datos.membresias.filter(
          (una) =>
            ids.includes(una.user_id) &&
            una.membership_status === 'active' &&
            estaDentro(yo, una.church_id),
        ),
      quienesSirven: async (iglesiaId) =>
        estaDentro(yo, iglesiaId)
          ? datos.membresias.filter(
              (una) =>
                una.church_id === iglesiaId &&
                una.membership_status === 'active' &&
                !['visitor', 'member'].includes(una.role),
            )
          : [],
      grupos: async (iglesiaId) => datos.grupos.filter((uno) => uno.church_id === iglesiaId),
      gruposPorId: async (ids) => datos.grupos.filter((uno) => ids.includes(uno.id)),
      misGrupos: async (usuarioId) =>
        datos.deGrupo.filter((una) => una.user_id === usuarioId && una.status !== 'left'),
      solicitudesDeGrupo: async (usuarioId) =>
        datos.deGrupo.filter(
          (una) =>
            una.status === 'pending' && una.user_id !== usuarioId && lideraGrupo(yo, una.group_id),
        ),
      pedirGrupo: async ({ grupoId, usuarioId }) => {
        const mia = datos.deGrupo.find(
          (una) => una.group_id === grupoId && una.user_id === usuarioId,
        );
        if (mia !== undefined) mia.status = 'pending';
        else {
          datos.deGrupo.push({
            id: nuevoId('en-grupo'),
            group_id: grupoId,
            user_id: usuarioId,
            status: 'pending',
          });
        }
      },
      salirDelGrupo: async ({ membresiaId, usuarioId }) => {
        const mia = datos.deGrupo.find((una) => una.id === membresiaId);
        if (mia === undefined || mia.user_id !== usuarioId) throw denegado();
        mia.status = 'left';
        datos.copias = datos.copias.filter(
          (una) =>
            una.owner_user_id !== yo ||
            una.shared_via !== 'group' ||
            una.shared_via_id !== mia.group_id,
        );
      },
      responderGrupo: async (id, aceptar) => {
        const fila = datos.deGrupo.find((una) => una.id === id);
        if (fila === undefined || !lideraGrupo(yo, fila.group_id)) throw denegado();
        fila.status = aceptar ? 'active' : 'left';
      },
      eventos: async (iglesiaId) => datos.eventos.filter((uno) => uno.church_id === iglesiaId),
      plazasLibres: async (iglesiaId) =>
        estaDentro(yo, iglesiaId)
          ? datos.eventos.flatMap(({ id, church_id, capacity }) =>
              church_id === iglesiaId && capacity !== null
                ? [{ event_id: id, libres: Math.max(0, capacity - ocupadas(id)) }]
                : [],
            )
          : [],
      misInscripciones: async (usuarioId) =>
        datos.inscripciones.filter((una) => una.user_id === usuarioId),
      inscribirse: async ({ eventoId, usuarioId }) => {
        const evento = datos.eventos.find((uno) => uno.id === eventoId);
        if (evento !== undefined && ocupadas(eventoId) >= (evento.capacity ?? Infinity)) {
          throw respuesta(409);
        }
        const nueva: FilaInscripcion = {
          id: nuevoId('inscripcion'),
          event_id: eventoId,
          user_id: usuarioId,
          status: 'registered',
        };
        datos.inscripciones.push(nueva);
        return nueva;
      },
      anularInscripcion: async ({ eventoId, usuarioId }) => {
        datos.inscripciones = datos.inscripciones.filter(
          (una) => una.event_id !== eventoId || una.user_id !== usuarioId,
        );
        return null;
      },
      mentorias: async (usuarioId) =>
        datos.mentorias.filter(
          (una) =>
            una.mentee_user_id === usuarioId ||
            (una.mentor_user_id === usuarioId &&
              !(una.status === 'pending' && bloqueada(yo, una.mentee_user_id))),
        ),
      pedirMentoria: async ({ iglesiaId, mentorId, usuarioId }) => {
        datos.mentorias.push({
          id: nuevoId('mentoria'),
          church_id: iglesiaId,
          mentor_user_id: mentorId,
          mentee_user_id: usuarioId,
          status: 'pending',
        });
      },
      responderMentoria: async (id, aceptar) => {
        const fila = datos.mentorias.find((una) => una.id === id);
        if (fila === undefined || fila.mentor_user_id !== yo) throw denegado();
        fila.status = aceptar ? 'active' : 'rejected';
      },
      terminarMentoria: async ({ mentoriaId }) => {
        const fila = datos.mentorias.find((una) => una.id === mentoriaId);
        if (fila === undefined) throw denegado();
        fila.status = 'ended';
        datos.copias = datos.copias.filter((una) => una.shared_via_id !== mentoriaId);
        return fila;
      },
      sermones: async (iglesiaId) =>
        datos.sermones.filter(
          (uno) => uno.church_id === iglesiaId && uno.publication_status === 'published',
        ),
    };

    /** La copia recibida de la que parte todo, o el 404 del servidor. */
    const recibida = (copiaId: string): FilaCopia => {
      const fila = datos.copias.find((una) => una.id === copiaId && una.recipient_user_id === yo);
      if (fila === undefined) throw respuesta(404);
      return fila;
    };
    const dejarDeRecibir = (otra: string): void => {
      if (!bloqueada(yo, otra)) datos.bloqueos.unshift({ de: yo, a: otra });
      for (const una of datos.mentorias) {
        const dos = [una.mentor_user_id, una.mentee_user_id];
        if (dos.includes(yo) && dos.includes(otra)) una.status = 'ended';
      }
      datos.copias = datos.copias.filter(
        (una) => una.owner_user_id !== yo || una.recipient_user_id !== otra,
      );
    };

    const comparticion: RepositorioComparticion = {
      publicarClave: async ({ usuarioId, publicaBase64 }) => {
        if (usuarioId !== yo) throw denegado();
        datos.claves.set(usuarioId, publicaBase64);
      },
      destinatarios: async (por) => {
        if (datos.suspendidas.has(yo)) throw denegado();
        return [
          ...new Set([
            ...datos.membresias.map((una) => una.user_id),
            ...datos.deGrupo.map((una) => una.user_id),
            ...datos.mentorias.map((una) => una.mentor_user_id),
          ]),
        ]
          .filter((otra) => llega(por, yo, otra) && !bloqueada(yo, otra))
          .sort()
          .slice(0, 501)
          .map((otra) => ({ user_id: otra, public_key: datos.claves.get(otra) ?? null }));
      },
      estaEnLaNube: async (peticionId) => datos.nube.has(peticionId),
      compartir: async ({ peticionId, usuarioId, camino: por, copias, caducaEn }) => {
        const vale = (copia: CopiaSellada): boolean =>
          llega(por, yo, copia.destinatarioId) && !bloqueada(yo, copia.destinatarioId);
        if (usuarioId !== yo || !datos.nube.has(peticionId) || !copias.every(vale)) {
          throw denegado();
        }
        datos.copias.push(
          ...copias.map((copia): FilaCopia => ({
            id: nuevoId('copia'),
            prayer_id: peticionId,
            owner_user_id: yo,
            recipient_user_id: copia.destinatarioId,
            shared_via: por.via,
            shared_via_id: por.id,
            encrypted_shared_payload: copia.cargaCifrada,
            encrypted_content_key: copia.efimeraPublica,
            nonce: copia.nonce,
            expires_at: caducaEn,
            created_at: new Date().toISOString(),
          })),
        );
      },
      copiasDe: async ({ peticionId, usuarioId }) =>
        datos.copias.filter(
          (una) => una.prayer_id === peticionId && una.owner_user_id === usuarioId,
        ),
      retirar: async ({ peticionId, usuarioId, camino: por }) => {
        datos.copias = datos.copias.filter(
          (una) =>
            una.prayer_id !== peticionId ||
            una.owner_user_id !== usuarioId ||
            una.shared_via !== por.via ||
            una.shared_via_id !== por.id,
        );
      },
      recibidas: async (usuarioId) =>
        datos.copias
          .filter(
            (una) =>
              usuarioId === yo &&
              una.recipient_user_id === yo &&
              (una.expires_at === null || new Date(una.expires_at) > new Date()) &&
              llega(camino(una), una.owner_user_id, yo) &&
              !bloqueada(yo, una.owner_user_id) &&
              !datos.quitadas.has(una.id),
          )
          .reverse(),
      sinRecibirDe: async () => datos.bloqueos.filter((uno) => uno.de === yo).map((uno) => uno.a),
      quitarDeMiLista: async (copias) => {
        for (const una of datos.copias) {
          if (copias.includes(una.id) && una.recipient_user_id === yo) datos.quitadas.add(una.id);
        }
      },
      dejarDeRecibir: async (copiaId) => dejarDeRecibir(recibida(copiaId).owner_user_id),
      volverARecibir: async (personaId) => {
        datos.bloqueos = datos.bloqueos.filter((uno) => uno.de !== yo || uno.a !== personaId);
      },
      avisarDeAbuso: async ({ copiaId, motivo, dejarDeRecibir: tambien }) => {
        const fila = recibida(copiaId);
        datos.avisos.push({ de: yo, sobre: fila.owner_user_id, motivo });
        for (const una of datos.copias) {
          if (una.prayer_id === fila.prayer_id && una.recipient_user_id === yo) {
            datos.quitadas.add(una.id);
          }
        }
        if (tambien) dejarDeRecibir(fila.owner_user_id);
      },
    };

    return { iglesia, comparticion, organizar: organizar.para(yo) };
  };

  return {
    datos,
    /** Lo que solo sabe quien organiza: los datos enteros, quién vino, los avisos. */
    aparte: organizar.aparte,
    para,
    /** Mete a alguien en la iglesia, ya aceptado. */
    entra: (
      usuarioId: string,
      nombre: string | null,
      role = 'member',
      iglesiaId = 'iglesia-1',
    ): void => {
      datos.membresias.push({
        id: nuevoId('membresia'),
        church_id: iglesiaId,
        user_id: usuarioId,
        role,
        membership_status: 'active',
        joined_at: '2026-01-01T00:00:00.000Z',
        display_name: nombre,
      });
    },
    grupo: (id: string, name: string, ...personas: readonly string[]): void => {
      datos.grupos.push({
        id,
        church_id: 'iglesia-1',
        name,
        description: null,
        group_type: 'grupo',
      });
      for (const usuarioId of personas) {
        datos.deGrupo.push({
          id: nuevoId('en-grupo'),
          group_id: id,
          user_id: usuarioId,
          status: 'active',
        });
      }
    },
  };
}

export type IglesiaEnMemoria = ReturnType<typeof crearIglesiaEnMemoria>;
