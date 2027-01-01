// Leer juntos: proponer, encontrar, unirse, y que el grupo vea por dónde se va si se quiere.
//
// Cada persona lee con su propio plan, cifrado y en su teléfono, que es el que manda sobre lo
// suyo. Lo que hay en el servidor es lo que se tiene en común: qué se lee y desde cuándo. Por
// eso el orden es siempre el mismo: primero el servidor, y solo si ha dicho que sí, el plan. Al
// revés quedaría un plan de un grupo que no lo sabe.
//
// Nada de lo que se escribe allí se guarda para después: o sale, o se dice que no ha salido. La
// única cosa que se pone al día sola es lo leído (`ponerAlDiaMiAvance`), y porque ya está a
// salvo en el plan.
//
// Se puede leer con gente de la iglesia, y también con la pareja, la familia o unos amigos, sin que
// haya iglesia ninguna (migración 0050). Allí cada persona dice cómo quiere que la vean.
import { misIglesias } from '@modules/iglesia/use-cases/gestionIglesia';
import { esLiderazgo } from '@modules/iglesia/models/iglesia';
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import { diaDe } from '@shared/i18n/fechas';
import { exigirQueNoHiera } from '@shared/services/contenido/loQueHiere';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import type { Motivo } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import {
  falloDeLectura,
  type Animo,
  type FalloDeLectura,
  type FichaDeLectura,
  type FichaSinIglesia,
  type LecturaNueva,
  type LecturaPorCodigo,
  type MarcaMia,
  type Participante,
  type RepositorioLecturaEnGrupo,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';
import { leerHorario } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { dondeVaElGrupo } from '../models/grupo';
import {
  animoConocido,
  delGrupoDe,
  pideNombre,
  SIN_IGLESIA,
  type AlguienDelGrupo,
  type LecturaDelGrupo,
  type LecturasDelGrupo,
  type SitioDeLectura,
} from '../models/loDelGrupo';
import { estaViva, type DiaCompletado, type Inscripcion } from '../models/plan';
import type { PlanPropio } from '../models/planPropio';
import type { RepositorioSeguimiento } from '../repositories/repositorioSeguimiento';
import { planConEstasLecturas } from './crearPlan';
import { cuantasSemanasTiene } from './guiaDelGrupo';

/** Lo que se sabe de los planes propios. */
type Seguimiento = Pick<
  RepositorioSeguimiento,
  | 'inscripciones'
  | 'crearPropio'
  | 'saltarA'
  | 'cambiarGrupo'
  | 'diasDe'
  | 'ponerAnimo'
  | 'marcarObjetivo'
  | 'retirar'
>;

export interface FuentesDelGrupo {
  readonly grupo: RepositorioLecturaEnGrupo;
  readonly iglesia: RepositorioIglesia;
  readonly seguimiento: Seguimiento;
}

/**
 * Lo mismo, y si el servidor dice que no, con palabras que se entiendan.
 *
 * El código se conserva: quien llama puede seguir preguntando por él (`falloDeLectura`).
 *
 * @param mejor Un motivo que aquí se puede decir mejor: «demasiadas» son códigos o lecturas.
 */
export async function explicando<T>(
  accion: Promise<T>,
  mejor: { readonly [F in FalloDeLectura]?: string } = {},
): Promise<T> {
  try {
    return await accion;
  } catch (causa) {
    const fallo = falloDeLectura(causa);
    if (fallo === null || !esErrorApp(causa)) throw causa;
    throw new ErrorApp({
      codigo: causa.codigo,
      categoria: 'validacion',
      claveMensaje: `planes.grupo.errores.${mejor[fallo] ?? fallo}`,
      puedeReintentarse: false,
      contexto: causa.contexto,
    });
  }
}

/** Cómo quiero que me vean, listo para enviar. Ahí no hay iglesia que lo diga: hace falta. */
function comoMeVen(nombre: string | undefined): string {
  const limpio = nombre?.trim() ?? '';
  if (limpio === '') {
    throw new ErrorApp({
      codigo: 'SIN_NOMBRE_EN_LA_LECTURA',
      categoria: 'validacion',
      claveMensaje: 'planes.grupo.errores.sinTuNombre',
      puedeReintentarse: false,
    });
  }
  exigirQueNoHiera(limpio);
  return limpio;
}

// ── Qué hay ──────────────────────────────────────────────────────────────

/** Tantos caben en una dirección. */
const NOMBRES_DE_UNA_VEZ = 100;

/**
 * Cómo se llaman en esa iglesia. En otra pueden llamarse de otra manera, y aquí se lee con la
 * gente de esta.
 */
export async function nombresEn(
  iglesia: Pick<RepositorioIglesia, 'nombresDe'>,
  iglesiaId: string,
  usuarioIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const todos = [...new Set(usuarioIds)];
  const nombres = new Map<string, string>();
  for (let desde = 0; desde < todos.length; desde += NOMBRES_DE_UNA_VEZ) {
    const filas = await iglesia.nombresDe(todos.slice(desde, desde + NOMBRES_DE_UNA_VEZ));
    for (const { church_id, user_id, display_name } of filas) {
      if (church_id === iglesiaId && display_name !== null) nombres.set(user_id, display_name);
    }
  }
  return nombres;
}

/**
 * Cómo se llama cada persona de esa lectura: en su iglesia o, si no es de ninguna, como haya
 * querido decir en ella.
 */
export async function nombresEnLaLectura(
  { grupo, iglesia }: Pick<FuentesDelGrupo, 'grupo' | 'iglesia'>,
  { id, iglesiaId }: Pick<FichaDeLectura, 'id' | 'iglesiaId'>,
  usuarioIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (iglesiaId !== null) return nombresEn(iglesia, iglesiaId, usuarioIds);
  if (usuarioIds.length === 0) return new Map();
  return deParticipantes(await explicando(grupo.participantes(id, true)));
}

const deParticipantes = (personas: readonly Participante[]): ReadonlyMap<string, string> =>
  new Map(
    personas.flatMap(({ usuarioId, nombre }) =>
      nombre === null ? [] : [[usuarioId, nombre] as const],
    ),
  );

/** Las que no son de una iglesia. `null` si el servidor todavía no admite leer sin ella. */
async function lasDeSinIglesia(
  grupo: RepositorioLecturaEnGrupo,
): Promise<readonly FichaSinIglesia[] | null> {
  try {
    return await grupo.lecturasSinIglesia();
  } catch (causa) {
    if (falloDeLectura(causa) === 'noDisponible') return null;
    throw causa;
  }
}

/**
 * Las lecturas en las que se está y a las que se puede unir, y con quién se podría empezar una.
 */
export async function verLecturas(
  { grupo, iglesia }: Pick<FuentesDelGrupo, 'grupo' | 'iglesia'>,
  usuarioId: string,
): Promise<LecturasDelGrupo> {
  const mias = await misIglesias(iglesia, usuarioId);
  const activas = mias.filter(({ membresia }) => membresia.estado === 'active');
  const esperando =
    mias.find(({ membresia }) => membresia.estado === 'pending')?.iglesia.nombre ?? null;
  const hayIglesia = activas.length > 0;
  const [entreNosotros, fichas, gruposMios] = await Promise.all([
    lasDeSinIglesia(grupo),
    hayIglesia ? explicando(grupo.lecturas()) : [],
    hayIglesia ? iglesia.misGrupos(usuarioId) : [],
  ]);
  const dentro = gruposMios
    .filter(({ status }) => status === 'active')
    .map(({ group_id }) => group_id);
  const deQueGrupos = fichas.flatMap(({ grupoId }) => (grupoId === null ? [] : [grupoId]));
  const grupos = await iglesia.gruposPorId([...new Set([...dentro, ...deQueGrupos])]);

  const nombres = new Map<string, ReadonlyMap<string, string>>();
  for (const { iglesia: una } of activas) {
    const quienes = fichas.flatMap(({ iglesiaId, organizadorId }) =>
      iglesiaId === una.id && organizadorId !== null ? [organizadorId] : [],
    );
    nombres.set(una.id, await nombresEn(iglesia, una.id, quienes));
  }

  const nombreDeIglesia = (id: string | null): string =>
    activas.find((una) => una.iglesia.id === id)?.iglesia.nombre ?? '';
  return {
    lecturas: [
      ...(entreNosotros ?? []).map(({ ficha, organiza }) => sinIglesia(ficha, organiza)),
      ...fichas.map((ficha): LecturaDelGrupo => {
        const suyo = grupos.find(({ id }) => id === ficha.grupoId);
        return {
          ...ficha,
          iglesia: nombreDeIglesia(ficha.iglesiaId),
          grupo: suyo?.name ?? null,
          seReune: leerHorario(suyo?.meeting_schedule ?? null),
          organiza: nombres.get(ficha.iglesiaId ?? '')?.get(ficha.organizadorId ?? '') ?? null,
        };
      }),
    ],
    sitios: [
      ...(entreNosotros === null ? [] : [SIN_IGLESIA]),
      ...grupos
        .filter(({ id, church_id }) => dentro.includes(id) && nombreDeIglesia(church_id) !== '')
        .map(({ id, name, church_id }): SitioDeLectura => ({
          alcance: 'group',
          id,
          nombre: name,
          iglesia: nombreDeIglesia(church_id),
        })),
      ...activas
        .filter(({ membresia }) => esLiderazgo(membresia.rol))
        .map(({ iglesia: una }): SitioDeLectura => ({
          alcance: 'church',
          id: una.id,
          nombre: una.nombre,
          iglesia: una.nombre,
        })),
      ...activas.map(({ iglesia: una }): SitioDeLectura => ({
        alcance: 'invited',
        id: una.id,
        nombre: una.nombre,
        iglesia: una.nombre,
      })),
    ],
    esperando,
  };
}

/** Una de unas personas que se han invitado: ni iglesia, ni grupo, ni reunión. */
const sinIglesia = (ficha: FichaDeLectura, organiza: string | null): LecturaDelGrupo => ({
  ...ficha,
  iglesia: null,
  grupo: null,
  seReune: null,
  organiza,
});

/** Lo que hay detrás de un código, con los nombres puestos. */
export type EncontradaPorCodigo =
  | Exclude<LecturaPorCodigo, { readonly clase: 'encontrada' }>
  | { readonly clase: 'encontrada'; readonly lectura: LecturaDelGrupo };

export async function buscarPorCodigo(
  { grupo, iglesia }: Pick<FuentesDelGrupo, 'grupo' | 'iglesia'>,
  codigo: string,
): Promise<EncontradaPorCodigo> {
  const hallada = await explicando(grupo.porCodigo(codigo), {
    demasiadas: 'demasiadosCodigos',
  });
  if (hallada.clase !== 'encontrada') return hallada;
  // El servidor solo lo dice a quien ya participa, y para unirse hay que volver a decirlo.
  const ficha = { ...hallada.ficha, codigo: hallada.ficha.codigo ?? codigo };
  const { iglesiaId, organizadorId } = ficha;
  if (iglesiaId === null) {
    return { clase: 'encontrada', lectura: sinIglesia(ficha, hallada.organiza) };
  }
  const nombres = await nombresEn(
    iglesia,
    iglesiaId,
    organizadorId === null ? [] : [organizadorId],
  );
  return {
    clase: 'encontrada',
    lectura: {
      ...sinIglesia(ficha, nombres.get(organizadorId ?? '') ?? null),
      iglesia: hallada.iglesia,
    },
  };
}

/** Quiénes participan, por su nombre. No dice nada de lo que ha leído cada cual. */
export async function quienesLeen(
  { grupo, iglesia }: Pick<FuentesDelGrupo, 'grupo' | 'iglesia'>,
  { id, iglesiaId }: Pick<FichaDeLectura, 'id' | 'iglesiaId'>,
  usuarioId: string,
): Promise<readonly AlguienDelGrupo[]> {
  const personas = await explicando(grupo.participantes(id, iglesiaId === null));
  const nombres =
    iglesiaId === null
      ? deParticipantes(personas)
      : await nombresEn(
          iglesia,
          iglesiaId,
          personas.map((una) => una.usuarioId),
        );
  return (
    personas
      .map((una) => ({
        usuarioId: una.usuarioId,
        nombre: nombres.get(una.usuarioId) ?? null,
        soyYo: una.usuarioId === usuarioId,
      }))
      // Por el nombre, y quien no lo ha puesto al final. El orden en que llegaron no se enseña.
      .sort((a, b) =>
        a.nombre === null || b.nombre === null
          ? Number(a.nombre === null) - Number(b.nombre === null)
          : a.nombre.localeCompare(b.nombre),
      )
  );
}

// ── El plan de cada persona ──────────────────────────────────────────────

/** El plan con el que leo esa lectura: el que está en marcha, o el último que hubo. */
export function miPlanDe(
  inscripciones: readonly Inscripcion[],
  lecturaId: string,
): Inscripcion | null {
  const suyos = inscripciones.filter(({ propio }) => propio?.grupo?.id === lecturaId);
  return suyos.find(estaViva) ?? suyos[0] ?? null;
}

const mismasLecturas = (una: readonly string[], otra: readonly string[]): boolean =>
  una.length === otra.length && una.every((lectura, i) => lectura === otra[i]);

/**
 * El plan en marcha con el que se leía esa lectura antes de salirse de ella. Quien vuelve sigue
 * con él, y no empieza otro igual al lado.
 *
 * Tiene que ser el de esa. Uno personal con las mismas lecturas —dos personas que leen Marcos en
 * un mes— no es del grupo: cogerlo le movería el sitio a quien lo lleva, y enseñaría a los demás
 * lo que leyó por su cuenta.
 */
export const elQueYaLlevaba = (
  inscripciones: readonly Inscripcion[],
  { id, lecturas }: Pick<FichaDeLectura, 'id' | 'lecturas'>,
): Inscripcion | null =>
  inscripciones.find(
    (una) =>
      estaViva(una) &&
      una.propio !== null &&
      una.propio.grupo === null &&
      una.propio.dejeDe === id &&
      // Fuera del grupo se pudo repartir de otra manera, y entonces ya no es la misma.
      mismasLecturas(una.propio.lecturas, lecturas),
  ) ?? null;

/** Por dónde se empieza al unirse a una que ya va por la mitad. */
export type DesdeDonde = 'conElGrupo' | 'principio';

/**
 * El plan de quien participa. Si ya lo tenía es el mismo, por donde lo llevaba.
 *
 * Sirve también a quien participa y no lo tiene: se unió en otro teléfono que no ha
 * sincronizado, o lo borró.
 */
async function ponerMiPlan(
  seguimiento: Seguimiento,
  parametros: {
    readonly ficha: FichaDeLectura;
    readonly comparto: boolean;
    readonly desde: DesdeDonde;
    readonly hoy: string;
  },
): Promise<Inscripcion> {
  const { ficha, comparto, desde, hoy } = parametros;
  // Quien empieza por el principio ya ha dicho a qué ritmo va.
  const delGrupo = { ...delGrupoDe(ficha), comparto, aMiRitmo: desde === 'principio' };
  const todas = await seguimiento.inscripciones();
  const llevaba = elQueYaLlevaba(todas, ficha);
  const plan =
    miPlanDe(todas, ficha.id) === null && llevaba !== null
      ? await seguimiento.cambiarGrupo(llevaba.id, delGrupo)
      : await seguimiento.crearPropio({
          ...planConEstasLecturas({
            nombre: ficha.titulo,
            lecturas: ficha.lecturas,
            // Lo de antes de hoy no le pasó a quien llega hoy.
            empieza: ficha.empieza < hoy ? hoy : ficha.empieza,
            grupo: delGrupo,
          }),
          // Aunque esta versión no lo conozca: al actualizarla, el plan ya sabrá cuál es.
          ...(ficha.guia === null ? {} : { guia: ficha.guia }),
        });
  if (desde === 'principio') return plan;
  const donde = dondeVaElGrupo(ficha, hoy);
  // Solo hacia delante: a quien volvió y ya iba por más allá no se le quita su sitio.
  return donde.clase === 'terminado' || donde.numero <= plan.diaActual
    ? plan
    : seguimiento.saltarA(plan.id, donde.numero);
}

export interface Propuesta {
  /** De `idDePropuesta`: repetir el envío no crea otra. */
  readonly id: string;
  readonly sitio: Pick<SitioDeLectura, 'alcance' | 'id'>;
  /** El de `planEnProyecto` o el de `propioDeLaCasa`, como si fuera para una sola persona. */
  readonly plan: PlanPropio;
  readonly comparto: boolean;
  /** Cómo quiere que la vean quien la propone. Hace falta cuando no es de una iglesia. */
  readonly nombre?: string | undefined;
  /**
   * Las que se intentaron antes desde el mismo formulario y no contestaron. Alguna pudo entrar, y
   * lo que se quiere ahora es esta: se retiran antes.
   */
  readonly enVezDe?: readonly string[];
}

/**
 * El identificador de lo que se propone. Sale de lo que lleva y de `formulario`, que es distinto
 * cada vez que se abre.
 *
 * Con uno fijo, si la respuesta se perdía y se cambiaba el día antes de repetirlo, el servidor
 * contestaba con la primera, y el plan de aquí se quedaba con lo segundo: dos calendarios para la
 * misma lectura.
 */
export const idDePropuesta = (
  formulario: string,
  { sitio, plan, comparto, nombre: miNombre }: Omit<Propuesta, 'id' | 'enVezDe'>,
): string => {
  const { nombre, lecturas, empieza, dias, guia = null } = plan;
  const deTodas = [sitio.alcance, sitio.id, nombre, lecturas, empieza, dias, comparto, guia];
  const loQueSeManda = miNombre === undefined ? deTodas : [...deTodas, miNombre];
  return generarUuidDesde(`propuesta/${formulario}/${JSON.stringify(loQueSeManda)}`);
};

/** Empieza una lectura en grupo, y el plan de quien la propone. */
export async function proponerLectura(
  { grupo, seguimiento }: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  { id, sitio, plan, comparto, nombre, enVezDe = [] }: Propuesta,
): Promise<{ readonly inscripcionId: string; readonly codigo: string | null }> {
  exigirQueNoHiera(plan.nombre);
  const donde: LecturaNueva['donde'] =
    sitio.id === null
      ? { alcance: 'invited', iglesiaId: null, nombre: comoMeVen(nombre) }
      : sitio.alcance === 'group'
        ? { alcance: 'group', grupoId: sitio.id }
        : { alcance: sitio.alcance, iglesiaId: sitio.id };
  for (const otra of enVezDe) {
    try {
      await grupo.retirar(otra);
    } catch (causa) {
      // Lo normal: no llegó a entrar.
      if (falloDeLectura(causa) !== 'noEsta') throw causa;
    }
  }
  const { empieza, dias, lecturas, guia = null } = plan;
  const { codigo } = await explicando(
    grupo.crear({ id, donde, titulo: plan.nombre, lecturas, empieza, dias, comparto, guia }),
    {
      noTeToca: 'noPuedesProponer',
      demasiadas: 'demasiadasLecturas',
      // Leer juntos sí se puede: lo que el servidor no conoce aún es un plan guiado.
      ...(guia === null ? {} : { noDisponible: 'guiadoNoDisponible' }),
    },
  );
  const { id: inscripcionId } = await seguimiento.crearPropio({
    ...plan,
    grupo: { id, empieza, dias: [...dias], descansos: [], comparto },
  });
  return { inscripcionId, codigo };
}

export interface Union {
  readonly ficha: FichaDeLectura;
  readonly comparto: boolean;
  readonly desde: DesdeDonde;
  readonly hoy: string;
  /** Cómo quiere que la vean quien se une. Hace falta cuando no es de una iglesia. */
  readonly nombre?: string | undefined;
}

/** Entra en la lectura y pone su plan. Estando dentro, solo pone el plan que faltaba. */
export async function unirseALectura(
  { grupo, seguimiento }: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  { ficha, comparto, desde, hoy, nombre }: Union,
): Promise<{ readonly inscripcionId: string }> {
  const { id: lecturaId, codigo } = ficha;
  const entreNosotros = pideNombre({ id: ficha.iglesiaId });
  // Estando dentro ya se tiene uno, y para cambiarlo hay su sitio.
  const deMi = entreNosotros && !ficha.participo ? { nombre: comoMeVen(nombre) } : {};
  await explicando(
    grupo.unirse({ lecturaId, codigo, comparto, ...deMi }),
    entreNosotros ? { noCabe: 'noCabenMas' } : {},
  );
  const { id } = await ponerMiPlan(seguimiento, { ficha, comparto, desde, hoy });
  return { inscripcionId: id };
}

/** El plan deja de ser del grupo y sigue siendo de quien lo lleva. No se pierde nada leído. */
export async function seguirPorMiCuenta(
  { seguimiento }: Pick<FuentesDelGrupo, 'seguimiento'>,
  lecturaId: string,
): Promise<void> {
  for (const { id, propio } of await seguimiento.inscripciones()) {
    if (propio?.grupo?.id === lecturaId) await seguimiento.cambiarGrupo(id, null);
  }
}

/** Salir se puede siempre. Lo que se compartía se borra allí. */
export async function salirDeLectura(
  fuentes: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  lecturaId: string,
): Promise<void> {
  await explicando(fuentes.grupo.salir(lecturaId));
  await seguirPorMiCuenta(fuentes, lecturaId);
}

/**
 * Enciende o apaga que las demás personas vean lo que se va leyendo.
 *
 * Al apagarlo se borra del servidor lo que hubiera. Al encenderlo sube lo ya leído.
 */
export async function compartirMiAvance(
  fuentes: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  parametros: {
    readonly lecturaId: string;
    readonly comparto: boolean;
    readonly usuarioId: string;
  },
): Promise<void> {
  const { lecturaId, comparto } = parametros;
  await explicando(fuentes.grupo.compartirAvance({ lecturaId, comparto }));
  for (const { id, propio } of await fuentes.seguimiento.inscripciones()) {
    if (propio?.grupo?.id === lecturaId) {
      await fuentes.seguimiento.cambiarGrupo(id, { ...propio.grupo, comparto });
    }
  }
}

/**
 * Borra el plan y sale de la lectura, si eso es lo que se quiere. Por ese orden: sin red no se
 * ha salido de nada, y el plan sigue donde estaba.
 */
export async function salirYBorrarElPlan(
  fuentes: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  { inscripcionId, lecturaId }: { readonly inscripcionId: string; readonly lecturaId: string },
): Promise<void> {
  await salirDeLectura(fuentes, lecturaId);
  await fuentes.seguimiento.retirar(inscripcionId);
}

// ── A qué ritmo ──────────────────────────────────────────────────────────

export interface RitmoPorElegir {
  readonly inscripcionId: string;
  /** Por cuál va el grupo. `null` es seguir a mi ritmo. */
  readonly conElGrupo: number | null;
}

/**
 * Ir por la misma que el grupo, o seguir a otro ritmo. Se queda dicho en el plan, para no
 * volver a preguntarlo cada vez que se entre.
 */
export async function elegirRitmo(
  seguimiento: Pick<Seguimiento, 'inscripciones' | 'saltarA' | 'cambiarGrupo'>,
  { inscripcionId, conElGrupo }: RitmoPorElegir,
): Promise<void> {
  if (conElGrupo !== null) await seguimiento.saltarA(inscripcionId, conElGrupo);
  const suyo = (await seguimiento.inscripciones()).find(({ id }) => id === inscripcionId);
  const grupo = suyo?.propio?.grupo;
  const aMiRitmo = conElGrupo === null;
  if (!grupo || (grupo.aMiRitmo ?? false) === aMiRitmo) return;
  await seguimiento.cambiarGrupo(inscripcionId, { ...grupo, aMiRitmo });
}

// ── Poner al día ─────────────────────────────────────────────────────────

/**
 * Copia en los planes lo que haya cambiado en sus lecturas: un descanso, sobre todo. Devuelve
 * si ha cambiado algo.
 *
 * El plan guarda lo suyo para saber sin red qué lee hoy el grupo.
 */
export async function ponerAlDiaLosPlanes(
  seguimiento: Pick<Seguimiento, 'inscripciones' | 'cambiarGrupo'>,
  lecturas: readonly LecturaDelGrupo[],
): Promise<boolean> {
  let cambia = false;
  for (const { id, propio } of await seguimiento.inscripciones()) {
    const grupo = propio?.grupo;
    if (!grupo) continue;
    const ficha = lecturas.find((una) => una.id === grupo.id && una.participo);
    if (ficha === undefined) continue;
    // A qué ritmo va cada cual no lo sabe el servidor.
    const { aMiRitmo } = grupo;
    const ahora = { ...delGrupoDe(ficha), ...(aMiRitmo === undefined ? {} : { aMiRitmo }) };
    if (JSON.stringify(ahora) === JSON.stringify(grupo)) continue;
    await seguimiento.cambiarGrupo(id, ahora);
    cambia = true;
  }
  return cambia;
}

/** Lo que ya no se puede apuntar allí no impide apuntar lo de otro grupo. */
const YA_NO_SE_APUNTA: ReadonlySet<FalloDeLectura | null> = new Set<FalloDeLectura>([
  'noEsta',
  'noComparto',
]);

/**
 * Lo leído de una lectura, aunque se lleve en dos planes: uno que se borró y ha vuelto de la
 * papelera cuando ya se había puesto otro.
 *
 * Leída en cualquiera de los dos, está leída. Mirando cada uno por su lado, uno la pondría y el
 * otro la quitaría, y así cada vez.
 */
function juntarDias(planes: readonly (readonly DiaCompletado[])[]): readonly DiaCompletado[] {
  const juntos = new Map<number, DiaCompletado>();
  for (const dia of planes.flat()) {
    const ya = juntos.get(dia.numero);
    const diceMas = dia.completadoEn !== null && dia.animo !== null && ya?.animo === null;
    if (ya === undefined || ya.completadoEn === null || diceMas) juntos.set(dia.numero, dia);
  }
  return [...juntos.values()];
}

/**
 * Sube lo que se ha leído y todavía no está allí, y quita lo que se desmarcó.
 *
 * Solo de las lecturas en las que se comparte el avance. Compara con lo que hay, así que se
 * puede repetir cuantas veces haga falta y no hace falta ninguna cola.
 */
export async function ponerAlDiaMiAvance(
  { grupo, seguimiento }: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  usuarioId: string,
): Promise<void> {
  const planesDe = new Map<string, Inscripcion[]>();
  for (const inscripcion of await seguimiento.inscripciones()) {
    const deCual = inscripcion.propio?.grupo;
    if (deCual?.comparto !== true) continue;
    planesDe.set(deCual.id, [...(planesDe.get(deCual.id) ?? []), inscripcion]);
  }
  for (const [lecturaId, planes] of planesDe) {
    try {
      const alli = new Map(
        (await grupo.misMarcas({ lecturaId, usuarioId })).map((una) => [una.numero, una]),
      );
      const dias = juntarDias(await Promise.all(planes.map(({ id }) => seguimiento.diasDe(id))));
      const marcas = dias.flatMap(({ numero, completadoEn, animo }): readonly MarcaMia[] => {
        if (completadoEn === null) return [];
        const suya = alli.get(numero);
        const elegido = animoConocido(animo);
        // El que se quitó se quita allí al momento, con red. Aquí solo puede faltar.
        if (suya !== undefined && (elegido === null || elegido === suya.animo)) return [];
        const leida = diaDe(completadoEn);
        return [elegido === null ? { numero, leida } : { numero, leida, animo: elegido }];
      });
      if (marcas.length > 0) await grupo.marcar({ lecturaId, marcas });
      // De una leída en otro teléfono que aún no ha llegado aquí no hay nada: esa no se toca.
      for (const { numero, completadoEn } of dias) {
        if (completadoEn === null && alli.has(numero)) await grupo.desmarcar({ lecturaId, numero });
      }
      await subirMisObjetivos(grupo, { lecturaId, usuarioId }, planes);
    } catch (causa) {
      if (!YA_NO_SE_APUNTA.has(falloDeLectura(causa))) throw causa;
    }
  }
}

/**
 * Las semanas cuyo objetivo se ha cumplido y el grupo todavía no sabe. Solo pone: las que faltan
 * aquí pueden ser de otro teléfono. Quitarlo es de `decirDelObjetivo`.
 */
async function subirMisObjetivos(
  grupo: RepositorioLecturaEnGrupo,
  cual: { readonly lecturaId: string; readonly usuarioId: string },
  planes: readonly Inscripcion[],
): Promise<void> {
  const cumplidos = new Set(
    planes.flatMap(({ objetivos = [], propio }) => {
      if (!propio?.grupo) return [];
      const { lecturas, guia = null, grupo: suyo } = propio;
      const hay = cuantasSemanasTiene({ lecturas, guia, dias: suyo.dias });
      return objetivos.filter((semana) => semana <= hay);
    }),
  );
  if (cumplidos.size === 0) return;
  try {
    const alli = await grupo.misObjetivos(cual);
    const semanas = [...cumplidos].filter((semana) => !alli.includes(semana));
    if (semanas.length > 0) await grupo.marcarObjetivos({ lecturaId: cual.lecturaId, semanas });
  } catch (causa) {
    // Un servidor que aún no sabe de objetivos no es motivo para volver a intentarlo cada rato.
    if (falloDeLectura(causa) !== 'noDisponible') throw causa;
  }
}

// ── Llevarla ─────────────────────────────────────────────────────────────

/** Lo que se hace con una lectura ya en marcha. */
export type AccionSobreUnaLectura =
  | { readonly hacer: 'compartir'; readonly comparto: boolean }
  | { readonly hacer: 'salir' }
  /** Ya no está en el servidor, o no se quiere seguir con el grupo: el plan se queda. */
  | { readonly hacer: 'seguirPorMiCuenta' }
  /** Lo que viene es de quien organiza. */
  | { readonly hacer: 'descanso'; readonly desde: string; readonly hasta: string }
  | { readonly hacer: 'quitarDescanso'; readonly desde: string }
  | { readonly hacer: 'renombrar'; readonly titulo: string }
  /** El objetivo de una semana. Con `null` vuelve el del plan o, si no hay, ninguno. */
  | { readonly hacer: 'objetivo'; readonly semana: number; readonly texto: string | null }
  | { readonly hacer: 'terminar' }
  /** De una de invitación. Con el código que tenía ya no puede volver. */
  | { readonly hacer: 'sacar'; readonly personaId: string }
  /** El mío, donde no hay iglesia de la que sacarlo. */
  | { readonly hacer: 'ponermeNombre'; readonly nombre: string }
  /** Lo que ha escrito quien organiza hace daño. Lo puede decir cualquiera que participe. */
  | { readonly hacer: 'avisarDeObjetivo'; readonly objetivoId: string; readonly motivo: Motivo }
  /** También de quien lidera la iglesia, aunque no participe. */
  | { readonly hacer: 'retirar' };

export async function hacerEnLaLectura(
  fuentes: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  usuarioId: string,
  lecturaId: string,
  accion: AccionSobreUnaLectura,
): Promise<void> {
  const { grupo } = fuentes;
  switch (accion.hacer) {
    case 'compartir':
      return compartirMiAvance(fuentes, { lecturaId, comparto: accion.comparto, usuarioId });
    case 'salir':
      return salirDeLectura(fuentes, lecturaId);
    case 'seguirPorMiCuenta':
      return seguirPorMiCuenta(fuentes, lecturaId);
    case 'descanso':
      return explicando(
        grupo.ponerDescanso({ lecturaId, desde: accion.desde, hasta: accion.hasta }),
        { noCabe: 'noCabenDescansos' },
      );
    case 'quitarDescanso':
      return explicando(grupo.quitarDescanso({ lecturaId, desde: accion.desde }));
    case 'renombrar':
      exigirQueNoHiera(accion.titulo);
      return explicando(grupo.renombrar({ lecturaId, titulo: accion.titulo.trim() }));
    case 'objetivo': {
      const { semana } = accion;
      const texto = accion.texto?.trim() ?? null;
      if (texto !== null) exigirQueNoHiera(texto);
      return explicando(grupo.ponerObjetivo({ lecturaId, semana, texto }), {
        noDisponible: 'objetivosNoDisponibles',
      });
    }
    case 'avisarDeObjetivo':
      return explicando(
        grupo.avisarDeObjetivo({ objetivoId: accion.objetivoId, motivo: accion.motivo }),
      );
    case 'terminar':
      return explicando(grupo.terminar(lecturaId));
    case 'sacar':
      return explicando(grupo.sacar({ lecturaId, personaId: accion.personaId }));
    case 'ponermeNombre':
      return explicando(grupo.ponermeNombre({ lecturaId, nombre: comoMeVen(accion.nombre) }));
    case 'retirar':
      await explicando(grupo.retirar(lecturaId));
      return seguirPorMiCuenta(fuentes, lecturaId);
  }
}

export interface ObjetivoPorDecir {
  readonly inscripcionId: string;
  readonly semana: number;
  readonly cumplido: boolean;
  /** La lectura en la que se comparte el avance con ese plan. `null` si no es de un grupo, o no. */
  readonly loVeEl: string | null;
}

/**
 * El objetivo de una semana: cumplido, o se vuelve a dejar sin decir. Ponerlo no necesita red: se
 * queda en el plan, y sube con lo leído (`ponerAlDiaMiAvance`).
 *
 * Quitarlo de donde lo está viendo el grupo sí, por lo mismo que un ánimo.
 */
export async function decirDelObjetivo(
  { grupo, seguimiento }: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  { inscripcionId, semana, cumplido, loVeEl }: ObjetivoPorDecir,
): Promise<void> {
  if (!cumplido && loVeEl !== null) {
    try {
      await grupo.desmarcarObjetivo({ lecturaId: loVeEl, semana });
    } catch (causa) {
      const fallo = falloDeLectura(causa);
      if (fallo !== 'noDisponible' && !YA_NO_SE_APUNTA.has(fallo)) throw causa;
    }
  }
  await seguimiento.marcarObjetivo(inscripcionId, semana, cumplido);
}

export interface AnimoPorPoner {
  readonly lecturaId: string;
  readonly inscripcionId: string;
  readonly numero: number;
  /** El día en que se leyó. */
  readonly leida: string;
  readonly animo: Animo | null;
}

/**
 * El ánimo que acompaña a una lectura. Ponerlo no necesita red: se queda en el sobre del día y
 * sube cuando la haya.
 *
 * Quitarlo sí, porque ya lo está viendo el grupo. Si no se pudiera, se diría que se ha quitado
 * algo que las demás personas siguen leyendo.
 */
export async function cambiarAnimo(
  { grupo, seguimiento }: Pick<FuentesDelGrupo, 'grupo' | 'seguimiento'>,
  { lecturaId, inscripcionId, numero, leida, animo }: AnimoPorPoner,
): Promise<void> {
  if (animo === null) {
    try {
      await grupo.marcar({ lecturaId, marcas: [{ numero, leida, animo: null }] });
    } catch (causa) {
      // Si allí ya no hay nada suyo, tampoco hay ánimo que quitar.
      if (!YA_NO_SE_APUNTA.has(falloDeLectura(causa))) throw causa;
    }
  }
  await seguimiento.ponerAnimo({ inscripcionId, numero, animo });
}
