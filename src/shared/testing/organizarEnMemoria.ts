// Organizar la iglesia, sin red. Para las pruebas.
//
// Hace lo que hacen las funciones de la migración 0039, que tienen sus propias pruebas en SQL:
// aquí está lo justo para que las pantallas se encuentren con las mismas respuestas.
import type { Motivo } from '@shared/services/supabase/repositorioComparticion';
import type {
  FilaEvento,
  FilaGrupo,
  FilaIglesia,
  FilaInscripcion,
  FilaMembresia,
  FilaMembresiaDeGrupo,
} from '@shared/services/supabase/repositorioIglesia';
import {
  crearRepositorioOrganizarIglesia,
  ENCARGOS,
  leerHorario,
  type DatosDeIglesia,
  type EventoDeIglesia,
  type FalloDeOrganizar,
  type GrupoDeIglesia,
  type PersonaDeIglesia,
  type RepositorioOrganizarIglesia,
  type SermonDeIglesia,
  type SobreQueSeAvisa,
} from '@shared/services/supabase/repositorioOrganizarIglesia';
import { crearClienteRest } from '@shared/services/supabase/rest';

type Editable<T> = { -readonly [K in keyof T]: T[K] };

export interface DatosParaOrganizar {
  readonly iglesias: FilaIglesia[];
  readonly membresias: Editable<FilaMembresia>[];
  readonly grupos: FilaGrupo[];
  readonly deGrupo: (Editable<FilaMembresiaDeGrupo> & { role?: string })[];
  readonly eventos: (FilaEvento & { group_id?: string | null; series_id?: string | null })[];
  inscripciones: Editable<FilaInscripcion>[];
  readonly suspendidas: ReadonlySet<string>;
}

const CODIGO_DE: Record<FalloDeOrganizar, readonly [number, string]> = {
  noTeToca: [403, '42501'],
  suspendido: [403, 'PT403'],
  noEsta: [404, 'PT404'],
  faltaQuienAdministre: [409, 'PT409'],
  yaNo: [410, 'PT410'],
  noCabeMas: [413, 'PT413'],
  yaAdministras: [422, 'PT422'],
  demasiadasHoy: [429, 'PT429'],
  noVale: [400, '22023'],
  noDisponible: [404, 'PGRST202'],
};

/** El mismo error que daría el repositorio de verdad con esa respuesta del servidor. */
export async function falloAlOrganizar(cual: FalloDeOrganizar): Promise<never> {
  const [estado, codigo] = CODIGO_DE[cual];
  const responde = async () =>
    ({ status: estado, text: async () => JSON.stringify({ code: codigo }) }) as Response;
  await crearRepositorioOrganizarIglesia(
    crearClienteRest({
      transporte: responde as typeof fetch,
      proveerToken: async () => 'token-de-prueba',
      url: 'https://ejemplo.supabase.co',
      claveAnonima: 'anonima',
    }),
  ).cerrar('ninguna');
  throw new Error('tenía que haber fallado');
}

/** Un servidor sin la migración 0039: leer lo de siempre funciona, y lo demás no está. */
export function sinOrganizar(suyo: RepositorioOrganizarIglesia): RepositorioOrganizarIglesia {
  const noEsta = (): Promise<never> => falloAlOrganizar('noDisponible');
  return {
    ...(Object.fromEntries(
      Object.keys(suyo).map((que) => [que, noEsta]),
    ) as unknown as RepositorioOrganizarIglesia),
    disponible: async () => false,
    personas: suyo.personas,
    grupos: suyo.grupos,
    personasDelGrupo: suyo.personasDelGrupo,
    iglesia: suyo.iglesia,
  };
}

export function crearLoDeOrganizar(datos: DatosParaOrganizar) {
  /** Lo que solo ve quien organiza. */
  const aparte = {
    fichas: new Map<string, Omit<DatosDeIglesia, 'nombre' | 'ciudad' | 'pais' | 'descripcion'>>(),
    vinieron: new Set<string>(),
    sermones: [] as SermonDeIglesia[],
    avisosDeIglesia: [] as {
      readonly de: string;
      readonly sobre: SobreQueSeAvisa;
      readonly id: string;
      readonly motivo: Motivo;
    }[],
  };
  let cuenta = 0;
  const nuevoId = (que: string): string => `${que}-nueva-${(cuenta += 1)}`;

  const suya = (yo: string, iglesiaId: string | undefined) =>
    datos.membresias.find(
      (una) =>
        una.user_id === yo && una.church_id === iglesiaId && una.membership_status === 'active',
    );
  const lidera = (yo: string, iglesiaId: string | undefined): boolean =>
    ['leader', 'pastor', 'administrator'].includes(suya(yo, iglesiaId)?.role ?? '');
  const lleva = (yo: string, grupo: FilaGrupo | undefined): boolean =>
    grupo !== undefined &&
    (lidera(yo, grupo.church_id) ||
      (grupo.leader_user_id === yo && suya(yo, grupo.church_id) !== undefined));

  const para = (yo: string): RepositorioOrganizarIglesia => {
    const exigir = async (vale: boolean, si: FalloDeOrganizar = 'noTeToca'): Promise<void> => {
      if (!vale) await falloAlOrganizar(si);
    };
    const membresia = async (id: string): Promise<Editable<FilaMembresia>> =>
      datos.membresias.find((una) => una.id === id && una.membership_status === 'active') ??
      falloAlOrganizar('noEsta');
    const grupoDe = async (id: string): Promise<Editable<FilaGrupo>> =>
      datos.grupos.find((uno) => uno.id === id) ?? falloAlOrganizar('noEsta');
    const eventoQueOrganizo = async (id: string): Promise<Editable<(typeof datos.eventos)[0]>> => {
      const evento = datos.eventos.find((uno) => uno.id === id);
      if (evento === undefined) return falloAlOrganizar('noEsta');
      const grupo = datos.grupos.find((uno) => uno.id === evento.group_id);
      await exigir(lidera(yo, evento.church_id) || lleva(yo, grupo));
      return evento;
    };
    const cambiarEn = <T extends object>(fila: T, cambio: Partial<T>): void =>
      void Object.assign(fila, cambio);
    /** Y los de después de la misma serie, si se piden. */
    const conLosSiguientes = (
      evento: FilaEvento & { series_id?: string | null },
      tambien: boolean,
    ) =>
      datos.eventos.filter(
        (otro) =>
          otro.id === evento.id ||
          (tambien &&
            typeof evento.series_id === 'string' &&
            otro.series_id === evento.series_id &&
            otro.starts_at >= evento.starts_at),
      );
    const cogido = (slug: string, salvo?: string): boolean =>
      datos.iglesias.some((una) => una.slug === slug && una.id !== salvo);
    const propuesta = (slug: string): string => {
      let numero = 2;
      while (cogido(`${slug}-${numero}`)) numero += 1;
      return `${slug}-${numero}`;
    };

    return {
      disponible: async () => true,
      iglesia: async (id) => {
        const fila = datos.iglesias.find((una) => una.id === id);
        if (fila === undefined || suya(yo, id) === undefined) return null;
        const ficha = aparte.fichas.get(id);
        return {
          id,
          codigo: fila.slug,
          nombre: fila.name,
          ciudad: fila.city,
          pais: fila.country_code,
          descripcion: fila.description,
          zona: ficha?.zona ?? 'UTC',
          direccion: ficha?.direccion ?? null,
          correo: ficha?.correo ?? null,
          web: ficha?.web ?? null,
        };
      },
      crear: async (nueva) => {
        const mia = datos.iglesias.find(
          (una) => una.slug === nueva.codigo && una.name === nueva.nombre,
        );
        if (mia !== undefined && suya(yo, mia.id)?.role === 'administrator') {
          return { cogido: false, id: mia.id, codigo: mia.slug };
        }
        if (cogido(nueva.codigo)) return { cogido: true, propuesta: propuesta(nueva.codigo) };
        const id = nuevoId('iglesia');
        datos.iglesias.push({
          id,
          name: nueva.nombre,
          slug: nueva.codigo,
          description: nueva.descripcion,
          city: nueva.ciudad,
          country_code: nueva.pais,
        });
        aparte.fichas.set(id, { zona: nueva.zona, direccion: null, correo: null, web: null });
        datos.membresias.push({
          id: nuevoId('membresia'),
          church_id: id,
          user_id: yo,
          role: 'administrator',
          membership_status: 'active',
          joined_at: new Date().toISOString(),
          display_name: nueva.miNombre,
        });
        return { cogido: false, id, codigo: nueva.codigo };
      },
      cambiar: async (id, cambio) => {
        await exigir(['pastor', 'administrator'].includes(suya(yo, id)?.role ?? ''));
        const fila = datos.iglesias.find((una) => una.id === id);
        if (fila === undefined) return;
        const { nombre, ciudad, pais, descripcion, ...ficha } = cambio;
        cambiarEn(fila, {
          name: nombre,
          city: ciudad,
          country_code: pais,
          description: descripcion,
        });
        aparte.fichas.set(id, ficha);
      },
      cambiarCodigo: async (id, codigo) => {
        await exigir(['pastor', 'administrator'].includes(suya(yo, id)?.role ?? ''));
        if (cogido(codigo, id)) return { cogido: true, propuesta: propuesta(codigo) };
        const fila = datos.iglesias.find((una) => una.id === id);
        if (fila !== undefined) cambiarEn(fila, { slug: codigo });
        return { cogido: false, codigo };
      },
      cerrar: async (id) => {
        await exigir(suya(yo, id)?.role === 'administrator');
        for (const una of datos.membresias) {
          if (una.church_id === id) una.membership_status = 'left';
        }
      },
      personas: async (iglesiaId) =>
        suya(yo, iglesiaId) === undefined
          ? []
          : datos.membresias.flatMap((una): PersonaDeIglesia[] =>
              una.church_id !== iglesiaId || una.membership_status !== 'active'
                ? []
                : [
                    {
                      membresiaId: una.id,
                      usuarioId: una.user_id,
                      nombre: una.display_name,
                      encargo: ENCARGOS.find((uno) => uno === una.role) ?? 'visitor',
                      desde: una.joined_at,
                    },
                  ],
            ),
      darEncargo: async (id, encargo) => {
        const fila = await membresia(id);
        const mio = suya(yo, fila.church_id)?.role;
        await exigir(mio === 'administrator' || mio === 'pastor' || fila.user_id === yo);
        const quedan = datos.membresias.some(
          (una) =>
            una.id !== id &&
            una.church_id === fila.church_id &&
            una.role === 'administrator' &&
            una.membership_status === 'active',
        );
        await exigir(
          fila.role !== 'administrator' || encargo === 'administrator' || quedan,
          'faltaQuienAdministre',
        );
        fila.role = encargo;
      },
      sacar: async (id) => {
        const fila = await membresia(id);
        await exigir(['administrator', 'pastor'].includes(suya(yo, fila.church_id)?.role ?? ''));
        cambiarEn(fila, { membership_status: 'inactive', role: 'member', display_name: null });
      },
      grupos: async (iglesiaId) =>
        datos.grupos
          .filter((uno) => uno.church_id === iglesiaId)
          .map((fila): GrupoDeIglesia => ({
            id: fila.id,
            iglesiaId,
            nombre: fila.name,
            clase: fila.group_type as GrupoDeIglesia['clase'],
            descripcion: fila.description,
            horario: leerHorario(fila.meeting_schedule ?? null),
            quienLoLleva: fila.leader_user_id ?? null,
          }))
          .sort((uno, otro) => uno.nombre.localeCompare(otro.nombre)),
      personasDelGrupo: async (grupoId) =>
        datos.deGrupo
          .filter((una) => una.group_id === grupoId && una.status !== 'left')
          .map((una) => ({
            membresiaId: una.id,
            usuarioId: una.user_id,
            loLleva: datos.grupos.find(({ id }) => id === grupoId)?.leader_user_id === una.user_id,
            espera: una.status === 'pending',
          })),
      crearGrupo: async (nuevo) => {
        await exigir(lidera(yo, nuevo.iglesiaId));
        if (datos.grupos.some(({ id }) => id === nuevo.id)) return;
        datos.grupos.push({
          id: nuevo.id,
          church_id: nuevo.iglesiaId,
          name: nuevo.nombre,
          description: nuevo.descripcion,
          group_type: nuevo.clase,
          meeting_schedule: nuevo.horario,
          leader_user_id: null,
        });
        if (nuevo.quienLoLleva !== null) {
          await para(yo).ponerQuienLoLleva(nuevo.id, nuevo.quienLoLleva);
        }
      },
      cambiarGrupo: async (cambio) => {
        const fila = await grupoDe(cambio.grupoId);
        await exigir(lleva(yo, fila));
        cambiarEn(fila, {
          name: cambio.nombre,
          description: cambio.descripcion,
          group_type: cambio.clase,
          meeting_schedule: cambio.horario,
        });
      },
      cerrarGrupo: async (id) => {
        const fila = await grupoDe(id);
        await exigir(lidera(yo, fila.church_id));
        datos.grupos.splice(datos.grupos.indexOf(fila), 1);
      },
      ponerQuienLoLleva: async (id, usuarioId) => {
        const fila = await grupoDe(id);
        await exigir(lidera(yo, fila.church_id));
        await exigir(usuarioId === null || suya(usuarioId, fila.church_id) !== undefined, 'noEsta');
        fila.leader_user_id = usuarioId;
        if (usuarioId === null) return;
        const suyaDelGrupo = datos.deGrupo.find(
          (una) => una.group_id === id && una.user_id === usuarioId,
        );
        if (suyaDelGrupo !== undefined) suyaDelGrupo.status = 'active';
        else {
          datos.deGrupo.push({
            id: nuevoId('en-grupo'),
            group_id: id,
            user_id: usuarioId,
            status: 'active',
          });
        }
      },
      sacarDelGrupo: async (id) => {
        const fila = datos.deGrupo.find((una) => una.id === id);
        if (fila === undefined) return falloAlOrganizar('noEsta');
        await exigir(lleva(yo, await grupoDe(fila.group_id)));
        fila.status = 'left';
      },
      eventos: async (iglesiaId) =>
        datos.eventos
          .filter((uno) => uno.church_id === iglesiaId)
          .map((fila): EventoDeIglesia => ({
            id: fila.id,
            iglesiaId,
            grupoId: fila.group_id ?? null,
            serieId: fila.series_id ?? null,
            titulo: fila.title,
            descripcion: fila.description,
            lugar: fila.location,
            comienzaEn: fila.starts_at,
            terminaEn: fila.ends_at,
            aforo: fila.capacity,
            requiereInscripcion: fila.registration_required,
            cancelado: fila.status === 'cancelled',
          }))
          .sort((uno, otro) => (uno.comienzaEn < otro.comienzaEn ? -1 : 1)),
      crearEvento: async (nuevo) => {
        await exigir(!datos.suspendidas.has(yo), 'suspendido');
        await exigir(
          lidera(yo, nuevo.iglesiaId) ||
            lleva(
              yo,
              datos.grupos.find(({ id }) => id === nuevo.grupoId),
            ),
        );
        if (datos.eventos.some(({ id }) => id === nuevo.id)) return;
        const semanas = (instante: string, cuantas: number): string => {
          const cuando = new Date(instante);
          cuando.setDate(cuando.getDate() + cuantas * 7);
          return cuando.toISOString();
        };
        for (let semana = 0; semana < nuevo.semanas; semana += 1) {
          datos.eventos.push({
            id: semana === 0 ? nuevo.id : `${nuevo.id}-${semana}`,
            church_id: nuevo.iglesiaId,
            group_id: nuevo.grupoId,
            series_id: nuevo.semanas > 1 ? nuevo.id : null,
            title: nuevo.titulo,
            description: nuevo.descripcion,
            location: nuevo.lugar,
            starts_at: semanas(nuevo.comienzaEn, semana),
            ends_at: nuevo.terminaEn === null ? null : semanas(nuevo.terminaEn, semana),
            capacity: nuevo.aforo,
            registration_required: nuevo.requiereInscripcion,
            status: 'scheduled',
          });
        }
      },
      cambiarEvento: async (cambio) => {
        const evento = await eventoQueOrganizo(cambio.eventoId);
        await exigir(evento.status === 'scheduled', 'yaNo');
        const seMueve =
          new Date(cambio.comienzaEn).getTime() - new Date(evento.starts_at).getTime();
        for (const uno of conLosSiguientes(evento, cambio.yLosSiguientes)) {
          cambiarEn(uno, {
            title: cambio.titulo,
            description: cambio.descripcion,
            location: cambio.lugar,
            capacity: cambio.aforo,
            registration_required: cambio.requiereInscripcion,
            starts_at: new Date(new Date(uno.starts_at).getTime() + seMueve).toISOString(),
            ends_at: cambio.terminaEn,
          });
        }
      },
      cancelarEvento: async (id, yLosSiguientes) => {
        const evento = await eventoQueOrganizo(id);
        for (const uno of conLosSiguientes(evento, yLosSiguientes)) {
          cambiarEn(uno, { status: 'cancelled' });
        }
      },
      quienViene: async (eventoId) => {
        const evento = await eventoQueOrganizo(eventoId);
        return datos.inscripciones
          .filter((una) => una.event_id === eventoId)
          .map(({ id, user_id }) => ({
            usuarioId: user_id,
            nombre: suya(user_id, evento.church_id)?.display_name ?? null,
            vino: aparte.vinieron.has(id),
          }));
      },
      marcarAsistencia: async ({ eventoId, usuarioId, vino }) => {
        await eventoQueOrganizo(eventoId);
        const fila = datos.inscripciones.find(
          (una) => una.event_id === eventoId && una.user_id === usuarioId,
        );
        if (fila === undefined) return falloAlOrganizar('noEsta');
        if (vino) aparte.vinieron.add(fila.id);
        else aparte.vinieron.delete(fila.id);
      },
      cuantosVienen: async (iglesiaId) =>
        datos.eventos
          .filter(
            (uno) =>
              uno.church_id === iglesiaId &&
              (lidera(yo, iglesiaId) ||
                lleva(
                  yo,
                  datos.grupos.find(({ id }) => id === uno.group_id),
                )),
          )
          .map(({ id }) => {
            const suyas = datos.inscripciones.filter((una) => una.event_id === id);
            return {
              eventoId: id,
              apuntadas: suyas.length,
              vinieron: suyas.filter((una) => aparte.vinieron.has(una.id)).length,
            };
          }),
      sermones: async (iglesiaId) =>
        aparte.sermones.filter(
          (uno) =>
            uno.iglesiaId === iglesiaId && (uno.estado === 'published' || lidera(yo, iglesiaId)),
        ),
      guardarSermon: async (sermon, publicado) => {
        await exigir(lidera(yo, sermon.iglesiaId));
        await exigir(!datos.suspendidas.has(yo), 'suspendido');
        const estado = publicado ? 'published' : 'draft';
        const estaba = aparte.sermones.find(({ id }) => id === sermon.id);
        if (estaba === undefined) aparte.sermones.push({ ...sermon, estado });
        else cambiarEn(estaba, { ...sermon, estado });
      },
      retirarSermon: async (id) => {
        const sermon = aparte.sermones.find((uno) => uno.id === id);
        if (sermon === undefined) return falloAlOrganizar('noEsta');
        await exigir(lidera(yo, sermon.iglesiaId));
        cambiarEn(sermon, { estado: 'archived' });
      },
      avisarDeAbuso: async (aviso) => {
        aparte.avisosDeIglesia.push({ de: yo, ...aviso });
      },
    };
  };

  return { aparte, para };
}
