// Organizar la iglesia: crearla, dar encargos, llevar grupos, eventos y sermones.
//
// Leer la vida de la iglesia como miembro, pedir entrar y contestar a quien lo pide está en
// `repositorioIglesia`. Aquí está lo que hace quien tiene un encargo, y **quién puede qué lo
// decide el servidor** (migración 0039): lo que no le toca a alguien vuelve con un mensaje que
// ya se puede enseñar. Hasta que esa migración está puesta, todo dice que aún no está disponible.
//
// Como en `repositorioIglesia`, aquí no hay nada privado de nadie, y no lo puede haber: de una
// persona, el nombre que puso para esa iglesia, su encargo y desde cuándo.
import { z } from 'zod';

import { ErrorApp, esErrorApp, type CategoriaError } from '@shared/errores/erroresApp';

import type { Motivo } from './repositorioComparticion';
import type { ClienteRest, RespuestaRest } from './rest';

// ── Lo que admite el servidor ────────────────────────────────────────────

/** Coincide con `church_role`. */
export const ENCARGOS = [
  'visitor',
  'member',
  'mentor',
  'leader',
  'pastor',
  'administrator',
] as const;
export type Encargo = (typeof ENCARGOS)[number];

export const CLASES_DE_GRUPO = [
  'grupo',
  'mentoria',
  'discipulado',
  'escuela',
  'ministerio',
] as const;
export type ClaseDeGrupo = (typeof CLASES_DE_GRUPO)[number];

/** Cuántas letras caben. Lo que se pase vuelve como `noVale`. */
export const LARGOS = {
  nombreDeIglesia: 80,
  ciudad: 80,
  descripcionDeIglesia: 500,
  direccion: 200,
  correo: 254,
  web: 500,
  nombreDeGrupo: 80,
  descripcionDeGrupo: 500,
  lugarDeReunion: 120,
  tituloDeEvento: 120,
  descripcionDeEvento: 2000,
  lugarDeEvento: 200,
  tituloDeSermon: 200,
  quienPredico: 80,
  resumenDeSermon: 5000,
  pasaje: 120,
} as const;

export const MAXIMO_DE_IGLESIAS = 3;
/** Contando la primera: medio año. */
export const MAXIMO_DE_SEMANAS = 26;
export const MAXIMO_DE_PLAZAS = 100_000;
export const MAXIMO_DE_PASAJES = 20;
/** Los que se puede marcar quién vino. Después solo queda quién vino, y no se cambia. */
export const DIAS_CON_LISTA = 7;

// ── Lo que se manda y lo que contesta ────────────────────────────────────

export interface DatosDeIglesia {
  readonly nombre: string;
  readonly ciudad: string | null;
  /** Dos letras, como `ES`. */
  readonly pais: string | null;
  readonly descripcion: string | null;
  /** De qué hora son sus reuniones: `America/Guayaquil`. */
  readonly zona: string;
  readonly direccion: string | null;
  readonly correo: string | null;
  /** Solo `https`. */
  readonly web: string | null;
}

export interface FichaDeIglesia extends DatosDeIglesia {
  readonly id: string;
  readonly codigo: string;
}

export type IglesiaNueva = Omit<DatosDeIglesia, 'direccion' | 'correo' | 'web'> & {
  readonly codigo: string;
  /** Con qué nombre se verá en ella a quien la crea. */
  readonly miNombre: string;
};

/** Con el código cogido no se ha creado ni cambiado nada, y se propone uno que está libre. */
export type CodigoCogido = { readonly cogido: true; readonly propuesta: string };
export type IglesiaCreada =
  { readonly cogido: false; readonly id: string; readonly codigo: string } | CodigoCogido;
export type CodigoCambiado = { readonly cogido: false; readonly codigo: string } | CodigoCogido;

export interface PersonaDeIglesia {
  readonly membresiaId: string;
  readonly usuarioId: string;
  /** Falta si no lo ha puesto. */
  readonly nombre: string | null;
  readonly encargo: Encargo;
  readonly desde: string | null;
}

/** Cuándo y dónde se reúne un grupo. Cualquiera de las tres cosas puede no saberse. */
export interface HorarioDeReunion {
  /** De 1, lunes, a 7, domingo. */
  readonly dias: readonly number[];
  /** `19:30`, en la hora de allí. */
  readonly hora: string | null;
  readonly lugar: string | null;
}

export interface GrupoDeIglesia {
  readonly id: string;
  readonly iglesiaId: string;
  readonly nombre: string;
  readonly clase: ClaseDeGrupo;
  readonly descripcion: string | null;
  readonly horario: HorarioDeReunion | null;
  readonly quienLoLleva: string | null;
}

type DatosDeGrupo = Pick<GrupoDeIglesia, 'nombre' | 'clase' | 'descripcion' | 'horario'>;
export type GrupoNuevo = GrupoDeIglesia;
export type CambioDeGrupo = DatosDeGrupo & { readonly grupoId: string };

export interface PersonaDelGrupo {
  /** Para contestarle o sacarla. */
  readonly membresiaId: string;
  readonly usuarioId: string;
  readonly loLleva: boolean;
  /** Ha pedido entrar y espera. */
  readonly espera: boolean;
}

export interface DatosDeEvento {
  readonly titulo: string;
  readonly descripcion: string | null;
  readonly lugar: string | null;
  readonly comienzaEn: string;
  readonly terminaEn: string | null;
  readonly aforo: number | null;
  readonly requiereInscripcion: boolean;
}

export interface EventoDeIglesia extends DatosDeEvento {
  readonly id: string;
  readonly iglesiaId: string;
  /** `null` si es de toda la iglesia. */
  readonly grupoId: string | null;
  /** La comparten los de «cada semana». `null` en los sueltos. */
  readonly serieId: string | null;
  readonly cancelado: boolean;
}

export type EventoNuevo = DatosDeEvento & {
  /** Lo pone el teléfono: repetir la petición con el mismo no crea otro. */
  readonly id: string;
  readonly iglesiaId: string;
  readonly grupoId: string | null;
  /** Cuántas veces, una por semana. Una, si no se repite. */
  readonly semanas: number;
};

export interface QuienViene {
  readonly usuarioId: string;
  readonly nombre: string | null;
  readonly vino: boolean;
}

export interface CuantosVienen {
  readonly eventoId: string;
  readonly apuntadas: number;
  readonly vinieron: number;
}

export interface DatosDeSermon {
  /** Lo pone el teléfono. Con el de uno que ya está, lo cambia. */
  readonly id: string;
  readonly iglesiaId: string;
  readonly titulo: string;
  readonly quienPredico: string | null;
  /** `2026-12-27`. */
  readonly fecha: string | null;
  /** Como se leen: `Mateo 18:21-35`. */
  readonly pasajes: readonly string[];
  readonly resumen: string | null;
  readonly video: string | null;
  readonly audio: string | null;
}

export const ESTADOS_DE_SERMON = ['draft', 'published', 'archived'] as const;

export interface SermonDeIglesia extends DatosDeSermon {
  /** `draft` y `archived` solo los ve quien lidera. */
  readonly estado: (typeof ESTADOS_DE_SERMON)[number];
}

/** De qué se puede avisar. Coincide con `abuse_reports.content_type`. */
export const SOBRE_QUE_SE_AVISA = ['church', 'church_group', 'church_event', 'sermon'] as const;
export type SobreQueSeAvisa = (typeof SOBRE_QUE_SE_AVISA)[number];

// ── Por qué no ha podido ser ─────────────────────────────────────────────

const NO_VALE = 'noVale';
const NO_DISPONIBLE = 'noDisponible';

const POR_CODIGO = {
  '42501': 'noTeToca',
  PT403: 'suspendido',
  PT404: 'noEsta',
  PT409: 'faltaQuienAdministre',
  PT410: 'yaNo',
  PT413: 'noCabeMas',
  PT422: 'yaAdministras',
  PT429: 'demasiadasHoy',
  '22001': NO_VALE,
  '22007': NO_VALE,
  '22008': NO_VALE,
  '22023': NO_VALE,
  '22P02': NO_VALE,
  '23502': NO_VALE,
  '23514': NO_VALE,
  // La función, la tabla o una columna: el servidor todavía no tiene la migración 0039.
  PGRST202: NO_DISPONIBLE,
  PGRST205: NO_DISPONIBLE,
  '42703': NO_DISPONIBLE,
} as const;

/**
 *   · `noTeToca`: es de otro encargo. También si se lo han quitado mientras miraba.
 *   · `suspendido`: esa persona tiene suspendido compartir, y esto lo leería mucha gente.
 *   · `noEsta`: se retiró, esa persona se fue, o no es de su iglesia.
 *   · `faltaQuienAdministre`: es la única persona que administra, y antes hay que nombrar a otra.
 *   · `yaNo`: el evento se canceló o pasó, el grupo se cerró, o la lista tiene más de una semana.
 *   · `noCabeMas`: en esa iglesia ya se ha puesto lo que cabe en un día, o en total (0042).
 *   · `yaAdministras`: administra tres iglesias.
 *   · `demasiadasHoy`: ha creado tres hoy.
 *   · `noVale`: algo no cabe o no tiene la forma que toca.
 *   · `noDisponible`: el servidor aún no sabe organizar iglesias.
 */
export type FalloDeOrganizar = (typeof POR_CODIGO)[keyof typeof POR_CODIGO];

const COMO_SE_DICE: Record<FalloDeOrganizar, readonly [CategoriaError, string]> = {
  noTeToca: ['permisos', 'iglesia.organizar.errores.noTeToca'],
  suspendido: ['permisos', 'compartir.errores.suspendido'],
  noEsta: ['validacion', 'iglesia.organizar.errores.noEsta'],
  faltaQuienAdministre: ['validacion', 'iglesia.organizar.errores.faltaQuienAdministre'],
  yaNo: ['validacion', 'iglesia.organizar.errores.yaNo'],
  noCabeMas: ['validacion', 'iglesia.organizar.errores.noCabeMas'],
  yaAdministras: ['validacion', 'iglesia.organizar.errores.yaAdministras'],
  demasiadasHoy: ['validacion', 'iglesia.organizar.errores.demasiadasHoy'],
  noVale: ['validacion', 'iglesia.organizar.errores.noVale'],
  noDisponible: ['servidor', 'iglesia.organizar.errores.noDisponible'],
};

/** Por qué dijo que no el servidor. `null` si es otra cosa: sin red, sin sesión, un fallo. */
export function falloDeOrganizar(causa: unknown): FalloDeOrganizar | null {
  if (!esErrorApp(causa)) return null;
  const codigo = causa.contexto.codigoPostgrest;
  return typeof codigo === 'string' && codigo in POR_CODIGO
    ? POR_CODIGO[codigo as keyof typeof POR_CODIGO]
    : null;
}

// ── Cómo se lee lo que contesta ──────────────────────────────────────────

const texto = z.string().nullable();

const COL_IGLESIA =
  'id,name,slug,description,city,country_code,timezone,address,contact_email,website_url';
const esquemaIglesia = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    description: texto,
    city: texto,
    country_code: texto,
    timezone: z.string(),
    address: texto,
    contact_email: texto,
    website_url: texto,
  })
  .transform((fila): FichaDeIglesia => ({
    id: fila.id,
    codigo: fila.slug,
    nombre: fila.name,
    ciudad: fila.city,
    pais: fila.country_code,
    descripcion: fila.description,
    zona: fila.timezone,
    direccion: fila.address,
    correo: fila.contact_email,
    web: fila.website_url,
  }));

const COL_PERSONA = 'id,user_id,role,display_name,joined_at';
const esquemaPersona = z
  .object({
    id: z.string(),
    user_id: z.string(),
    // Uno que esta versión no conoce no da ningún permiso, y no puede dejar sin la lista entera.
    role: z.enum(ENCARGOS).catch('visitor'),
    display_name: texto,
    joined_at: texto,
  })
  .transform((fila): PersonaDeIglesia => ({
    membresiaId: fila.id,
    usuarioId: fila.user_id,
    nombre: fila.display_name,
    encargo: fila.role,
    desde: fila.joined_at,
  }));

const esquemaHorario = z.object({
  dias: z.array(z.number().int().min(1).max(7)),
  hora: texto,
  lugar: texto,
});

/** Antes de la 0039 se escribía a mano y sin forma fija: lo que no se entienda no se sabe. */
export const leerHorario = (escrito: unknown): HorarioDeReunion | null =>
  esquemaHorario.nullable().catch(null).parse(escrito);

const COL_GRUPO = 'id,church_id,name,description,group_type,meeting_schedule,leader_user_id';
const esquemaGrupo = z
  .object({
    id: z.string(),
    church_id: z.string(),
    name: z.string(),
    description: texto,
    group_type: z.enum(CLASES_DE_GRUPO).catch('grupo'),
    meeting_schedule: z.unknown(),
    leader_user_id: texto,
  })
  .transform((fila): GrupoDeIglesia => ({
    id: fila.id,
    iglesiaId: fila.church_id,
    nombre: fila.name,
    clase: fila.group_type,
    descripcion: fila.description,
    horario: leerHorario(fila.meeting_schedule),
    quienLoLleva: fila.leader_user_id,
  }));

const COL_DEL_GRUPO = 'id,user_id,role,status';
const esquemaDelGrupo = z
  .object({ id: z.string(), user_id: z.string(), role: z.string(), status: z.string() })
  .transform((fila): PersonaDelGrupo => ({
    membresiaId: fila.id,
    usuarioId: fila.user_id,
    loLleva: fila.role === 'leader',
    espera: fila.status === 'pending',
  }));

const COL_EVENTO =
  'id,church_id,group_id,series_id,title,description,location,starts_at,ends_at,capacity,' +
  'registration_required,status';
const esquemaEvento = z
  .object({
    id: z.string(),
    church_id: z.string(),
    group_id: texto,
    series_id: texto,
    title: z.string(),
    description: texto,
    location: texto,
    starts_at: z.string(),
    ends_at: texto,
    capacity: z.number().nullable(),
    registration_required: z.boolean(),
    status: z.string(),
  })
  .transform((fila): EventoDeIglesia => ({
    id: fila.id,
    iglesiaId: fila.church_id,
    grupoId: fila.group_id,
    serieId: fila.series_id,
    titulo: fila.title,
    descripcion: fila.description,
    lugar: fila.location,
    comienzaEn: fila.starts_at,
    terminaEn: fila.ends_at,
    aforo: fila.capacity,
    requiereInscripcion: fila.registration_required,
    cancelado: fila.status === 'cancelled',
  }));

const COL_SERMON =
  'id,church_id,title,speaker_name,sermon_date,bible_references,public_summary,video_url,' +
  'audio_path,publication_status';
const esquemaSermon = z
  .object({
    id: z.string(),
    church_id: z.string(),
    title: texto,
    speaker_name: texto,
    sermon_date: texto,
    bible_references: z.array(z.string()).nullable().catch(null),
    public_summary: texto,
    video_url: texto,
    audio_path: texto,
    publication_status: z.enum(ESTADOS_DE_SERMON).catch('draft'),
  })
  .transform((fila): SermonDeIglesia => ({
    id: fila.id,
    iglesiaId: fila.church_id,
    titulo: fila.title ?? '',
    quienPredico: fila.speaker_name,
    fecha: fila.sermon_date,
    pasajes: fila.bible_references ?? [],
    resumen: fila.public_summary,
    video: fila.video_url,
    audio: fila.audio_path,
    estado: fila.publication_status,
  }));

const esquemaCreada = z.union([
  z
    .object({ id: z.string(), slug: z.string() })
    .transform((fila): IglesiaCreada => ({ cogido: false, id: fila.id, codigo: fila.slug })),
  z
    .object({ suggestion: z.string() })
    .transform((fila): IglesiaCreada => ({ cogido: true, propuesta: fila.suggestion })),
]);
const esquemaCodigo = z.union([
  z
    .object({ slug: z.string() })
    .transform((fila): CodigoCambiado => ({ cogido: false, codigo: fila.slug })),
  z
    .object({ suggestion: z.string() })
    .transform((fila): CodigoCambiado => ({ cogido: true, propuesta: fila.suggestion })),
]);

const esquemaQuienViene = z
  .object({ user_id: z.string(), display_name: texto, attended: z.boolean() })
  .transform((fila): QuienViene => ({
    usuarioId: fila.user_id,
    nombre: fila.display_name,
    vino: fila.attended,
  }));
const esquemaCuantos = z
  .object({ event_id: z.string(), registered: z.number(), attended: z.number() })
  .transform((fila): CuantosVienen => ({
    eventoId: fila.event_id,
    apuntadas: fila.registered,
    vinieron: fila.attended,
  }));

/** Los días van en orden y sin repetir. Sin nada que decir, no hay horario. */
function comoHorario(horario: HorarioDeReunion | null): HorarioDeReunion | null {
  if (horario === null) return null;
  const dias = [...new Set(horario.dias)].sort((uno, otro) => uno - otro);
  const lugar = horario.lugar?.trim() || null;
  return dias.length === 0 && horario.hora === null && lugar === null
    ? null
    : { dias, hora: horario.hora, lugar };
}

/** Más no contesta de una vez. */
const POR_PAGINA = 1000;

export function crearRepositorioOrganizarIglesia(rest: ClienteRest) {
  const noEntendida = (operacion: string): ErrorApp =>
    new ErrorApp({
      codigo: 'RESPUESTA_NO_ENTENDIDA',
      categoria: 'servidor',
      claveMensaje: 'errores.servidor',
      puedeReintentarse: false,
      contexto: { operacion },
    });

  /** Comprobado fila a fila. Lo que no se entiende es un fallo, y no una lista más corta. */
  function exigir<T>(
    respuesta: RespuestaRest<unknown>,
    operacion: string,
    esquema: z.ZodType<T>,
  ): readonly T[] {
    if (respuesta.estado >= 400) {
      const error = rest.comoError(respuesta, operacion);
      const fallo = falloDeOrganizar(error);
      if (fallo === null) throw error;
      const [categoria, claveMensaje] = COMO_SE_DICE[fallo];
      throw new ErrorApp({
        codigo: error.codigo,
        categoria,
        claveMensaje,
        puedeReintentarse: false,
        contexto: error.contexto,
      });
    }
    const leidas = z.array(esquema).safeParse(respuesta.filas);
    // Sin el error de zod: lleva dentro lo que no ha entendido.
    if (!leidas.success) throw noEntendida(operacion);
    return leidas.data;
  }

  const preguntar = async <T>(
    funcion: string,
    cuerpo: unknown,
    esquema: z.ZodType<T>,
  ): Promise<readonly T[]> =>
    exigir(
      await rest.peticion({ metodo: 'POST', ruta: `/rpc/${funcion}`, cuerpo }),
      `llamar:${funcion}`,
      esquema,
    );

  /** Las que siempre contestan una fila. */
  async function preguntarUna<T>(
    funcion: string,
    cuerpo: unknown,
    esquema: z.ZodType<T>,
  ): Promise<T> {
    const [una] = await preguntar(funcion, cuerpo, esquema);
    if (una === undefined) throw noEntendida(`llamar:${funcion}`);
    return una;
  }

  const llamar = async (funcion: string, cuerpo: unknown): Promise<void> => {
    await preguntar(funcion, cuerpo, z.unknown());
  };

  const leer = async <T>(
    tabla: string,
    filtros: string,
    esquema: z.ZodType<T>,
  ): Promise<readonly T[]> =>
    exigir(
      await rest.peticion({ metodo: 'GET', ruta: `/${tabla}?${filtros}` }),
      `leer:${tabla}`,
      esquema,
    );

  /**
   * Todas, aunque no quepan en una respuesta. Se sigue desde la última y no por la posición: si
   * alguien sale mientras tanto, por la posición se saltaría a otra persona.
   */
  async function leerTodas<T extends { readonly membresiaId: string }>(
    tabla: string,
    filtros: string,
    esquema: z.ZodType<T>,
  ): Promise<readonly T[]> {
    const todas: T[] = [];
    for (;;) {
      const ultima = todas.at(-1);
      const desde = ultima === undefined ? '' : `&id=gt.${ultima.membresiaId}`;
      const pagina = await leer(
        tabla,
        `${filtros}${desde}&order=id.asc&limit=${POR_PAGINA}`,
        esquema,
      );
      todas.push(...pagina);
      if (pagina.length < POR_PAGINA) return todas;
    }
  }

  /**
   * Si el servidor ya sabe organizar iglesias. Se pregunta antes de abrir un formulario: saberlo
   * al guardar es haberlo escrito para nada.
   */
  async function disponible(): Promise<boolean> {
    try {
      // Sin código no encuentra ninguna, y no hace nada más.
      await llamar('iglesia_por_codigo', { p_codigo: '' });
      return true;
    } catch (causa) {
      if (falloDeOrganizar(causa) === 'noDisponible') return false;
      throw causa;
    }
  }

  // ── La iglesia ──

  /** Todos sus datos. `null` si ya no se está en ella. */
  async function iglesia(iglesiaId: string): Promise<FichaDeIglesia | null> {
    try {
      const [ficha] = await preguntar('ficha_de_iglesia', { p_iglesia: iglesiaId }, esquemaIglesia);
      return ficha ?? null;
    } catch (causa) {
      const fallo = falloDeOrganizar(causa);
      if (fallo === 'noEsta') return null;
      if (fallo !== 'noDisponible') throw causa;
    }
    // Con un servidor que aún no tiene la migración 0042, se lee en la tabla.
    const filas = await leer(
      'churches',
      `id=eq.${iglesiaId}&select=${COL_IGLESIA}`,
      esquemaIglesia,
    );
    return filas[0] ?? null;
  }

  /** Repetirlo con el mismo código y el mismo nombre contesta la que ya se creó. */
  const crear = (nueva: IglesiaNueva): Promise<IglesiaCreada> =>
    preguntarUna(
      'crear_iglesia',
      {
        p_nombre: nueva.nombre,
        p_ciudad: nueva.ciudad,
        p_pais: nueva.pais,
        p_descripcion: nueva.descripcion,
        p_zona: nueva.zona,
        p_codigo: nueva.codigo,
        p_mi_nombre: nueva.miNombre,
      },
      esquemaCreada,
    );

  /** Van todos: lo que se mande vacío se queda vacío. Se parte de `iglesia()`. */
  const cambiar = (iglesiaId: string, datos: DatosDeIglesia): Promise<void> =>
    llamar('cambiar_iglesia', {
      p_iglesia: iglesiaId,
      p_nombre: datos.nombre,
      p_ciudad: datos.ciudad,
      p_pais: datos.pais,
      p_descripcion: datos.descripcion,
      p_zona: datos.zona,
      p_direccion: datos.direccion,
      p_correo: datos.correo,
      p_web: datos.web,
    });

  /** El de antes deja de valer en ese momento. Nadie más lo puede coger. */
  const cambiarCodigo = (iglesiaId: string, codigo: string): Promise<CodigoCambiado> =>
    preguntarUna('cambiar_codigo', { p_iglesia: iglesiaId, p_codigo: codigo }, esquemaCodigo);

  /** No tiene vuelta atrás: sale todo el mundo y se cancela lo que haya por delante. */
  const cerrar = (iglesiaId: string): Promise<void> =>
    llamar('cerrar_iglesia', { p_iglesia: iglesiaId });

  // ── Las personas ──

  /** Quienes están dentro, sin orden. Las que esperan están en `solicitudesDeIngreso`. */
  const personas = (iglesiaId: string): Promise<readonly PersonaDeIglesia[]> =>
    leerTodas(
      'church_memberships',
      `church_id=eq.${iglesiaId}&membership_status=eq.active&select=${COL_PERSONA}`,
      esquemaPersona,
    );

  /** `member` es quitárselo. */
  const darEncargo = (membresiaId: string, encargo: Exclude<Encargo, 'visitor'>): Promise<void> =>
    llamar('dar_encargo', { p_membresia: membresiaId, p_rol: encargo });

  /** Podrá volver a pedir entrar. */
  const sacar = (membresiaId: string): Promise<void> =>
    llamar('sacar_de_la_iglesia', { p_membresia: membresiaId });

  // ── Los grupos ──

  /** Los que siguen abiertos. Los ve cualquiera de la iglesia. */
  const grupos = (iglesiaId: string): Promise<readonly GrupoDeIglesia[]> =>
    leer(
      'church_groups',
      `church_id=eq.${iglesiaId}&status=eq.active&select=${COL_GRUPO}&order=name.asc,id.asc`,
      esquemaGrupo,
    );

  /**
   * Quién está en el grupo y quién ha pedido entrar. Cómo se llaman lo dice `personas`.
   *
   * A quien está en él le salen quienes están; a quien no, nadie.
   */
  const personasDelGrupo = (grupoId: string): Promise<readonly PersonaDelGrupo[]> =>
    leerTodas(
      'group_memberships',
      `group_id=eq.${grupoId}&status=in.(pending,active)&select=${COL_DEL_GRUPO}`,
      esquemaDelGrupo,
    );

  /** El `id` lo pone el teléfono: repetir la petición con el mismo no crea otro. */
  const crearGrupo = (nuevo: GrupoNuevo): Promise<void> =>
    llamar('crear_grupo', {
      p_id: nuevo.id,
      p_iglesia: nuevo.iglesiaId,
      p_nombre: nuevo.nombre,
      p_tipo: nuevo.clase,
      p_descripcion: nuevo.descripcion,
      p_horario: comoHorario(nuevo.horario),
      p_quien: nuevo.quienLoLleva,
    });

  /** Van todos los datos. Quien solo lleva el grupo manda el nombre y la clase como estaban. */
  const cambiarGrupo = (cambio: CambioDeGrupo): Promise<void> =>
    llamar('cambiar_grupo', {
      p_grupo: cambio.grupoId,
      p_nombre: cambio.nombre,
      p_tipo: cambio.clase,
      p_descripcion: cambio.descripcion,
      p_horario: comoHorario(cambio.horario),
    });

  /** Se retira lo compartido en él y se cancelan sus eventos. Quien leía en grupo puede acabar. */
  const cerrarGrupo = (grupoId: string): Promise<void> =>
    llamar('cerrar_grupo', { p_grupo: grupoId });

  /** `null`, nadie. Quien lo llevaba sigue en el grupo; quien lo va a llevar entra si no estaba. */
  const ponerQuienLoLleva = (grupoId: string, usuarioId: string | null): Promise<void> =>
    llamar('poner_quien_lo_lleva', { p_grupo: grupoId, p_persona: usuarioId });

  /** Con la `membresiaId` de `personasDelGrupo`, que no es la de la iglesia. */
  const sacarDelGrupo = (membresiaId: string): Promise<void> =>
    llamar('sacar_del_grupo', { p_membresia: membresiaId });

  // ── Los eventos ──

  /** También los cancelados y los pasados, de antes a después. Los ve cualquiera de la iglesia. */
  async function eventos(iglesiaId: string): Promise<readonly EventoDeIglesia[]> {
    const filas = await leer(
      'church_events',
      `church_id=eq.${iglesiaId}&status=in.(scheduled,cancelled)&select=${COL_EVENTO}` +
        // Si no caben todos, que falten los antiguos.
        `&order=starts_at.desc,id.desc&limit=${POR_PAGINA}`,
      esquemaEvento,
    );
    return [...filas].reverse();
  }

  const datosDeEvento = (datos: DatosDeEvento) => ({
    p_titulo: datos.titulo,
    p_descripcion: datos.descripcion,
    p_lugar: datos.lugar,
    p_empieza: datos.comienzaEn,
    p_termina: datos.terminaEn,
    p_plazas: datos.aforo,
    p_con_inscripcion: datos.requiereInscripcion,
  });

  /** Con varias semanas, a la misma hora de la iglesia aunque por medio cambie la hora. */
  const crearEvento = (nuevo: EventoNuevo): Promise<void> =>
    llamar('crear_evento', {
      p_id: nuevo.id,
      p_iglesia: nuevo.iglesiaId,
      p_grupo: nuevo.grupoId,
      ...datosDeEvento(nuevo),
      p_semanas: nuevo.semanas,
    });

  /** Van todos los datos. A los siguientes solo les llega lo que se haya cambiado en este. */
  const cambiarEvento = (
    cambio: DatosDeEvento & { readonly eventoId: string; readonly yLosSiguientes: boolean },
  ): Promise<void> =>
    llamar('cambiar_evento', {
      p_evento: cambio.eventoId,
      p_y_los_siguientes: cambio.yLosSiguientes,
      ...datosDeEvento(cambio),
    });

  /** Quien se había apuntado lo sigue viendo, cancelado. */
  const cancelarEvento = (eventoId: string, yLosSiguientes: boolean): Promise<void> =>
    llamar('cancelar_evento', { p_evento: eventoId, p_y_los_siguientes: yLosSiguientes });

  /** Por orden de nombre. Pasados `DIAS_CON_LISTA`, solo quienes vinieron. */
  const quienViene = (eventoId: string): Promise<readonly QuienViene[]> =>
    preguntar('quien_viene', { p_evento: eventoId }, esquemaQuienViene);

  const marcarAsistencia = (parametros: {
    readonly eventoId: string;
    readonly usuarioId: string;
    readonly vino: boolean;
  }): Promise<void> =>
    llamar('marcar_asistencia', {
      p_evento: parametros.eventoId,
      p_persona: parametros.usuarioId,
      p_vino: parametros.vino,
    });

  /** De los eventos que organiza quien pregunta. Los demás no salen. */
  const cuantosVienen = (iglesiaId: string): Promise<readonly CuantosVienen[]> =>
    preguntar('cuantos_vienen', { p_iglesia: iglesiaId }, esquemaCuantos);

  // ── Los sermones ──

  /** A quien lidera también le salen los borradores y los retirados. */
  const sermones = (iglesiaId: string): Promise<readonly SermonDeIglesia[]> =>
    leer(
      'sermons',
      `church_id=eq.${iglesiaId}&select=${COL_SERMON}&order=sermon_date.desc.nullslast,id.asc`,
      esquemaSermon,
    );

  /** Lo crea o lo cambia. Sirve también para publicar uno retirado. */
  const guardarSermon = (sermon: DatosDeSermon, publicado: boolean): Promise<void> =>
    llamar('guardar_sermon', {
      p_id: sermon.id,
      p_iglesia: sermon.iglesiaId,
      p_titulo: sermon.titulo,
      p_quien: sermon.quienPredico,
      p_fecha: sermon.fecha,
      p_pasajes: sermon.pasajes,
      p_resumen: sermon.resumen,
      p_video: sermon.video,
      p_audio: sermon.audio,
      p_publicado: publicado,
    });

  /** Deja de verse. Las notas que cada persona tomó siguen siendo suyas. */
  const retirarSermon = (sermonId: string): Promise<void> =>
    llamar('retirar_sermon', { p_sermon: sermonId });

  // ── Avisar ──

  /** De una iglesia, también quien solo la ha encontrado por su código. */
  const avisarDeAbuso = (parametros: {
    readonly sobre: SobreQueSeAvisa;
    readonly id: string;
    readonly motivo: Motivo;
  }): Promise<void> =>
    llamar('avisar_de_la_iglesia', {
      p_clase: parametros.sobre,
      p_id: parametros.id,
      p_motivo: parametros.motivo,
    });

  return {
    disponible,
    iglesia,
    crear,
    cambiar,
    cambiarCodigo,
    cerrar,
    personas,
    darEncargo,
    sacar,
    grupos,
    personasDelGrupo,
    crearGrupo,
    cambiarGrupo,
    cerrarGrupo,
    ponerQuienLoLleva,
    sacarDelGrupo,
    eventos,
    crearEvento,
    cambiarEvento,
    cancelarEvento,
    quienViene,
    marcarAsistencia,
    cuantosVienen,
    sermones,
    guardarSermon,
    retirarSermon,
    avisarDeAbuso,
  };
}

export type RepositorioOrganizarIglesia = ReturnType<typeof crearRepositorioOrganizarIglesia>;
