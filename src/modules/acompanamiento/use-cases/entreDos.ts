// Lo que quien acompaña y quien es acompañado hacen con la red: invitar, aceptar, terminar y
// tener al día lo que cada uno enseña al otro.
//
// Todo lo que se escribe se guarda primero aquí (invariante 4). Lo que hay en el servidor es una
// copia para la otra persona, que se rehace sola cuando hay red.
import type { MarcaDeVersion } from '@shared/database/tipos';
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import { moverDia } from '@shared/i18n/calendario';
import { avisarSiPuedeHerir, exigirQueNoHiera } from '@shared/services/contenido/loQueHiere';
import { esLoMismo } from '@shared/services/contenido/juntar';
import { generarBytesAleatorios, generarUuid } from '@shared/services/crypto/aleatoriedad';
import { crearTurno } from '@shared/services/concurrencia/turno';
import type { ParDeClavesComparticion } from '@shared/services/crypto/comparticion';
import type { MotivoDeAcompanamiento } from '@shared/services/supabase/repositorioComparticion';
import {
  falloDeAcompanamiento,
  MAXIMO_DE_ACOMPANAMIENTOS,
  type QuienInvita,
  type RepositorioAcompanamiento,
} from '@shared/services/supabase/repositorioAcompanamiento';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import type {
  Acompanamiento,
  ALaQueAcompano,
  HojaDeQuienAcompana,
  HojaDeQuienEsAcompanado,
  QuienMeAcompana,
} from '../models/hojas';
import {
  LARGO_DEL_NOMBRE,
  sinNadaMio,
  sinVinculo,
  type Comparto,
  type ContenidoMio,
  type ContenidoProceso,
  type ContenidoVinculo,
  type RegistroDeAcompanamiento,
} from '../models/registros';
import type { RepositorioRegistros } from '../repositories/repositorioRegistros';
import { sinInvitacion } from './apuntar';
import {
  abrirAcompanamientos,
  conSusRespuestas,
  loQueEnseno,
  loQueLeEnseno,
  procesoQueVe,
  resumenDeHoja,
  sellarHoja,
  yaTermino,
  type LoDeLaAgenda,
} from './hojas';
import { reunirAcompanamientos, type LosAcompanamientos } from './reunir';

export interface FuentesEntreDos {
  readonly registros: RepositorioRegistros;
  readonly servidor: RepositorioAcompanamiento;
  readonly iglesia: Pick<RepositorioIglesia, 'terminarMentoria'>;
  /** Sube lo que falte, ahora. Falla si no se puede. */
  readonly subir: () => Promise<unknown>;
  /** Quita de este teléfono lo que enseñaba la otra persona, que se guarda para verlo sin red. */
  readonly olvidarLoVisto: (acompanamientoId: string) => Promise<unknown>;
}

const error = (codigo: string, claveMensaje: string): ErrorApp =>
  new ErrorApp({ codigo, categoria: 'validacion', claveMensaje, puedeReintentarse: false });

/** Lo que el servidor contesta que no, dicho para una persona. */
function explicado(causa: unknown): unknown {
  switch (falloDeAcompanamiento(causa)) {
    case 'suspendido':
      return error('COMPARTIR_SUSPENDIDO', 'compartir.errores.suspendido');
    case 'demasiadas':
      return error('DEMASIADAS', 'acompanamiento.errores.demasiadas');
    case 'terminado':
    case 'noEsta':
      return error('YA_TERMINO', 'acompanamiento.errores.yaTermino');
    case 'noDisponible':
      return error('NO_DISPONIBLE', 'acompanamiento.errores.noDisponible');
    default:
      return causa;
  }
}

async function preguntando<T>(pregunta: () => Promise<T>): Promise<T> {
  try {
    return await pregunta();
  } catch (causa) {
    throw explicado(causa);
  }
}

// ── Invitar ──────────────────────────────────────────────────────────────

/** Sin las que se confunden al dictarlas: I, L, O, 0 y 1. Las mismas que admite el servidor. */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LARGO_DEL_CODIGO = 8;

/** Ninguna letra sale más que otra: lo que sobra al repartir se tira. */
export function hacerCodigo(): string {
  const tope = 256 - (256 % LETRAS.length);
  let codigo = '';
  while (codigo.length < LARGO_DEL_CODIGO) {
    for (const byte of generarBytesAleatorios(LARGO_DEL_CODIGO)) {
      if (byte < tope && codigo.length < LARGO_DEL_CODIGO) {
        codigo += LETRAS.charAt(byte % LETRAS.length);
      }
    }
  }
  return codigo;
}

/** De dos en dos grupos, que se dicta mejor: «ABCD-2345». */
export const codigoLegible = (codigo: string): string =>
  `${codigo.slice(0, LARGO_DEL_CODIGO / 2)}-${codigo.slice(LARGO_DEL_CODIGO / 2)}`;

const nombreValido = (escrito: string): string => {
  const nombre = escrito.trim().slice(0, LARGO_DEL_NOMBRE);
  if (nombre === '') throw error('SIN_NOMBRE', 'acompanamiento.errores.sinNombre');
  exigirQueNoHiera(nombre);
  return nombre;
};

const cambiarVinculo = (
  registros: RepositorioRegistros,
  personaId: string,
  cambio: (vinculo: ContenidoVinculo) => ContenidoVinculo,
): Promise<ContenidoVinculo | null> => {
  const ninguno = sinVinculo(personaId);
  return registros.cambiar(registros.idDe(ninguno), ninguno, cambio);
};

const INTENTOS = 3;

/**
 * Un código para que esa persona participe. Si ya hay uno que vale, es ese.
 *
 * Se apunta aquí antes de mandarlo: si la respuesta se pierde, repetir manda el mismo y no deja
 * otro abierto que nadie sabría que existe.
 */
export async function invitar(
  { registros, servidor }: FuentesEntreDos,
  { personaId, nombre }: { readonly personaId: string; readonly nombre: string },
  ahora: Date,
): Promise<NonNullable<ContenidoVinculo['invitacion']>> {
  const miNombre = nombreValido(nombre);
  let siCogido = false;
  for (let intento = 1; ; intento += 1) {
    const cogido = siCogido;
    const vinculo = await cambiarVinculo(registros, personaId, (lo) => {
      const { invitacion } = lo;
      const sirve =
        invitacion !== null &&
        !cogido &&
        (invitacion.vence === null || new Date(invitacion.vence) > ahora);
      if (sirve) return { ...lo, miNombre };
      // La que caducó pudo aceptarse a última hora: se sigue sabiendo de quién era. La que chocó
      // con el código de otra no llegó a existir.
      const sinElla = cogido ? lo : sinInvitacion(lo);
      const nueva = { id: generarUuid(), codigo: hacerCodigo(), vence: null };
      return { ...sinElla, miNombre, invitacion: nueva };
    });
    const puesta = vinculo?.invitacion;
    // No pasa: se acaba de poner.
    if (puesta === null || puesta === undefined) throw error('SIN_INVITACION', 'errores.generico');
    if (puesta.vence !== null) return puesta;
    try {
      const vence = await servidor.invitar({
        id: puesta.id,
        codigo: puesta.codigo,
        nombre: miNombre,
      });
      await cambiarVinculo(registros, personaId, (lo) =>
        lo.invitacion?.id === puesta.id ? { ...lo, invitacion: { ...lo.invitacion, vence } } : lo,
      );
      return { ...puesta, vence };
    } catch (causa) {
      siCogido = falloDeAcompanamiento(causa) === 'codigoCogido';
      if (!siCogido || intento >= INTENTOS) throw explicado(causa);
    }
  }
}

/**
 * La quita de allí, y después de aquí: al revés quedaría abierta sin que nadie lo supiera. Lanza
 * `yaAcepto` si ella se adelantó, y entonces ya participa.
 */
export async function retirarInvitacion(
  { registros, servidor }: Pick<FuentesEntreDos, 'registros' | 'servidor'>,
  personaId: string,
): Promise<void> {
  const vinculo = await cambiarVinculo(registros, personaId, (lo) => lo);
  const puesta = vinculo?.invitacion ?? null;
  if (puesta === null) return;
  await preguntando(() => servidor.retirarInvitacion(puesta.id));
  // Después de retirarla ya nadie puede aceptarla: si está, es que lo hizo antes.
  const mios = await preguntando(() => servidor.mios());
  const aceptada = mios.find(({ invitacionId }) => invitacionId === puesta.id);
  if (aceptada !== undefined) {
    const { id: acompanamientoId, desde } = aceptada;
    await enlazar({ registros }, personaId, { acompanamientoId, desde, miNombre: '' });
    throw error('YA_ACEPTO', 'acompanamiento.errores.yaAcepto');
  }
  await cambiarVinculo(registros, personaId, (lo) =>
    lo.invitacion?.id === puesta.id ? { ...lo, invitacion: null } : lo,
  );
}

/**
 * Dice de cuál de sus personas es un acompañamiento.
 *
 * Si estaba dicho de otra, esa lo suelta antes: con las dos, a una le llegaría lo de la otra.
 */
export async function enlazar(
  { registros }: Pick<FuentesEntreDos, 'registros'>,
  personaId: string,
  lo: {
    readonly acompanamientoId: string;
    readonly miNombre: string;
    /** Desde cuándo participa. Si no se dice, lo pone la próxima vuelta. */
    readonly desde?: string | null;
  },
): Promise<ContenidoVinculo | null> {
  const { acompanamientoId, desde = null } = lo;
  const { todos } = await registros.leer();
  for (const uno of losVinculos(todos)) {
    if (uno.acompanamientoId !== acompanamientoId || uno.personaId === personaId) continue;
    await soltarVinculo({ registros }, uno.personaId, acompanamientoId);
  }
  return cambiarVinculo(registros, personaId, (vinculo) => {
    const yaEra = vinculo.acompanamientoId === acompanamientoId;
    return {
      ...sinInvitacion(vinculo),
      acompanamientoId,
      participaDesde: desde ?? (yaEra ? vinculo.participaDesde : undefined),
      miNombre: vinculo.miNombre || lo.miNombre.trim().slice(0, LARGO_DEL_NOMBRE),
    };
  });
}

// ── Lo que enseña quien acompaña ─────────────────────────────────────────

export const elegirQueComparto = (
  { registros }: Pick<FuentesEntreDos, 'registros'>,
  personaId: string,
  comparto: Partial<Comparto>,
) =>
  cambiarVinculo(registros, personaId, (lo) => ({
    ...lo,
    comparto: { ...lo.comparto, ...comparto },
  }));

/** Unas palabras de ánimo, en lugar de las que hubiera. Vacías, se quitan. */
export async function decirPalabras(
  { registros }: Pick<FuentesEntreDos, 'registros'>,
  personaId: string,
  { texto, dia, aSabiendas }: { texto: string; dia: string; aSabiendas: boolean },
): Promise<void> {
  const palabras = texto.trim();
  avisarSiPuedeHerir(palabras, aSabiendas);
  await cambiarVinculo(registros, personaId, (lo) => ({
    ...lo,
    palabras: palabras === '' ? null : { texto: palabras, dia },
  }));
}

/** Bastantes más de las cosas que caben en lo que enseña. */
const LEIDO_COMO_MUCHO = 1000;

/** Ya se ha visto lo suyo, y ya se ha hablado. A ella no se le dice. */
export const darPorVisto = (
  { registros }: Pick<FuentesEntreDos, 'registros'>,
  personaId: string,
  { leido, hablarAtendido }: { leido?: readonly string[]; hablarAtendido?: string },
) =>
  cambiarVinculo(registros, personaId, (lo) => {
    const nuevos = (leido ?? []).filter((id) => !lo.leido.includes(id));
    const atendido = hablarAtendido ?? lo.hablarAtendido;
    if (nuevos.length === 0 && atendido === lo.hablarAtendido) return lo;
    // Lo más viejo hace mucho que no está en lo que ella enseña.
    const leidos = [...lo.leido, ...nuevos].slice(-LEIDO_COMO_MUCHO);
    return { ...lo, leido: leidos, hablarAtendido: atendido };
  });

// ── Lo de quien es acompañado ────────────────────────────────────────────

/** De quién es ese código. No une a nadie. */
export async function mirarCodigo(
  { servidor }: Pick<FuentesEntreDos, 'servidor'>,
  codigo: string,
): Promise<QuienInvita> {
  const invita = await preguntando(() => servidor.quienInvita(codigo));
  if (invita === null) throw error('CODIGO_NO_VALE', 'acompanamiento.errores.codigoNoVale');
  if (invita.esMia) throw error('CODIGO_PROPIO', 'acompanamiento.errores.codigoPropio');
  return invita;
}

/** Acepta, y desde ahí tiene su sitio en la aplicación. Devuelve qué acompañamiento es. */
export async function aceptar(
  { registros, servidor }: FuentesEntreDos,
  aceptado: {
    readonly codigo: string;
    readonly quien: string;
    readonly miNombre: string;
    readonly hoy: string;
  },
): Promise<string> {
  const miNombre = nombreValido(aceptado.miNombre);
  const id = await preguntando(() => servidor.aceptar(aceptado.codigo));
  if (id === null) throw error('CODIGO_NO_VALE', 'acompanamiento.errores.codigoNoVale');
  await cambiarMio({ registros }, { id, quien: aceptado.quien, desde: aceptado.hoy }, (mio) => ({
    ...deNuevo(mio),
    miNombre,
  }));
  return id;
}

/** Vuelve a estar en marcha, si aquí constaba que había terminado del todo. */
const deNuevo = (mio: ContenidoMio): ContenidoMio =>
  mio.finVisto === undefined ? { ...mio, fin: null } : mio;

/**
 * Participar en uno que se pidió por la iglesia, o cambiar el nombre con el que le ven. Hasta
 * que dice que sí no se enseña nada.
 */
export async function participar(
  fuentes: Pick<FuentesEntreDos, 'registros'>,
  cual: CualMio,
  escrito: string,
): Promise<ContenidoMio | null> {
  const miNombre = nombreValido(escrito);
  return cambiarMio(fuentes, cual, (mio) => ({ ...deNuevo(mio), miNombre }));
}

/** De cuál se trata. Lo demás hace falta por si es la primera vez que se apunta algo. */
export interface CualMio {
  readonly id: string;
  readonly quien: string;
  readonly desde: string;
}

export async function cambiarMio(
  { registros }: Pick<FuentesEntreDos, 'registros'>,
  { id, quien, desde }: CualMio,
  cambio: (mio: ContenidoMio) => ContenidoMio,
  marca?: MarcaDeVersion,
): Promise<ContenidoMio | null> {
  const nada = sinNadaMio(id, { quien, desde });
  return registros.cambiar(registros.idDe(nada), nada, cambio, marca);
}

// ── Terminar y protegerse ────────────────────────────────────────────────

/** Ya no participa. Lo que enseñaba quien acompaña vuelve a estar apagado. */
const soltarVinculo = (
  { registros }: Pick<FuentesEntreDos, 'registros'>,
  personaId: string,
  acompanamientoId: string,
) =>
  cambiarVinculo(registros, personaId, (lo) =>
    lo.acompanamientoId === acompanamientoId
      ? { ...sinVinculo(personaId), miNombre: lo.miNombre, porRetirar: lo.porRetirar }
      : lo,
  );

/** Con las palabras con que se despidió la otra persona, si llegó a decirlas. */
const darPorTerminado = (fuentes: Pick<FuentesEntreDos, 'registros'>, cual: CualMio, dia: string) =>
  cambiarMio(fuentes, cual, (mio) =>
    siguePuesto(mio)
      ? { ...mio, hablar: null, fin: mio.fin ?? { dia, palabras: '' }, finVisto: undefined }
      : mio,
  );

/** Aquí consta que sigue en marcha en el servidor, aunque la otra persona lo haya cerrado. */
export const siguePuesto = ({ fin, finVisto }: Pick<ContenidoMio, 'fin' | 'finVisto'>): boolean =>
  fin === null || finVisto !== undefined;

const DIAS_TRAS_EL_CIERRE = 30;

/**
 * Hasta qué día ve lo que se le contó quien acompañaba, si lo ha cerrado: ese día se termina del
 * todo. Mientras se puede retomar. `null` si no está así, o si no se sabe.
 */
export const loVeHasta = ({
  fin,
  finVisto,
}: Pick<ContenidoMio, 'fin' | 'finVisto'>): string | null =>
  fin === null || finVisto === undefined ? null : moverDia(finVisto, DIAS_TRAS_EL_CIERRE);

/** Termina para los dos. Lo que cada uno enseñaba se borra del servidor en ese momento. */
export async function terminar(
  fuentes: Pick<FuentesEntreDos, 'iglesia' | 'registros' | 'olvidarLoVisto'>,
  { acompanamientoId, usuarioId }: { acompanamientoId: string; usuarioId: string },
  hoy: string,
): Promise<void> {
  // Si ya lo terminó la otra persona no cambia nada, y tampoco es un fallo.
  await fuentes.iglesia.terminarMentoria({ mentoriaId: acompanamientoId, usuarioId });
  await olvidarAqui(fuentes, acompanamientoId, hoy);
}

/** Los que se han terminado desde este teléfono: un identificador no vuelve a usarse. */
const terminadosAqui = new Set<string>();

/**
 * Lo apuntado aquí deja de decir que está en marcha, y se quita lo que enseñaba la otra persona,
 * sin esperar a la próxima vuelta: podría no haber red en días.
 */
async function olvidarAqui(
  fuentes: Pick<FuentesEntreDos, 'registros' | 'olvidarLoVisto'>,
  acompanamientoId: string,
  hoy: string,
): Promise<void> {
  terminadosAqui.add(acompanamientoId);
  await fuentes.olvidarLoVisto(acompanamientoId);
  const { todos } = await fuentes.registros.leer();
  for (const registro of todos) {
    if (registro.clase === 'vinculo' && registro.acompanamientoId === acompanamientoId) {
      await soltarVinculo(fuentes, registro.personaId, acompanamientoId);
    }
    if (registro.clase === 'mio' && registro.acompanamientoId === acompanamientoId) {
      await darPorTerminado(fuentes, { ...registro, id: acompanamientoId }, hoy);
    }
  }
}

export type AccionDeProteccion =
  | { readonly hacer: 'dejarDeRecibir' }
  | {
      readonly hacer: 'avisar';
      readonly motivo: MotivoDeAcompanamiento;
      readonly dejarDeRecibir: boolean;
    };

export async function protegerse(
  fuentes: Pick<FuentesEntreDos, 'servidor' | 'registros' | 'olvidarLoVisto'>,
  acompanamientoId: string,
  accion: AccionDeProteccion,
  hoy: string,
): Promise<void> {
  const { servidor } = fuentes;
  await preguntando(() =>
    accion.hacer === 'dejarDeRecibir'
      ? servidor.dejarDeRecibir(acompanamientoId)
      : servidor.avisar({
          acompanamientoId,
          motivo: accion.motivo,
          dejarDeRecibir: accion.dejarDeRecibir,
        }),
  );
  // Dejar de recibir termina lo que hubiera entre los dos.
  if (accion.hacer === 'dejarDeRecibir' || accion.dejarDeRecibir) {
    await olvidarAqui(fuentes, acompanamientoId, hoy);
  }
}

// ── Tenerlo al día ───────────────────────────────────────────────────────

type Hoja = HojaDeQuienAcompana | HojaDeQuienEsAcompanado;

export interface AlDia {
  readonly usuarioId: string;
  readonly miPar: () => ParDeClavesComparticion;
  readonly claveHash: () => Uint8Array;
  readonly agendaDe: (personaId: string) => LoDeLaAgenda;
  readonly hoy: string;
  /**
   * Si `agendaDe` sigue valiendo y lo tiene todo. Se pregunta justo antes de cada cosa: entre
   * que empieza la vuelta y termina puede cambiar.
   */
  readonly puedoPublicar: () => boolean;
  /**
   * Trae lo de los otros teléfonos, y dice si lo que se había leído era lo último. Si no, lo que
   * se publicara podría ser más viejo que lo que ya hay, y se llevaría por delante lo que se
   * hizo en el otro. Se pide una vez por vuelta, y solo si hay algo que cambiar.
   */
  readonly traerLoUltimo: () => Promise<boolean>;
}

export interface TrasPonerAlDia {
  readonly acompanamientos: readonly Acompanamiento[];
  /** Se ha apuntado algo en este teléfono, o se ha cambiado lo que se enseña. */
  readonly haCambiado: boolean;
  /** Lo primero que ha fallado con alguno, o `null`. Los demás están al día. */
  readonly fallo: unknown;
}

/** Lo que hay entre las dos personas, ya abierto. No escribe nada. */
export async function verAcompanamientos(
  { servidor }: Pick<FuentesEntreDos, 'servidor'>,
  miPar: () => ParDeClavesComparticion,
): Promise<readonly Acompanamiento[]> {
  const mios = await servidor.mios();
  // Se pudo terminar mientras se preguntaba, y lo que enseñaba ya se ha olvidado.
  return abrirAcompanamientos(
    mios.filter(({ id }) => !terminadosAqui.has(id)),
    miPar,
  );
}

const losVinculos = <R extends { readonly clase: string }>(
  registros: readonly R[],
): readonly Extract<R, { readonly clase: 'vinculo' }>[] =>
  registros.filter(
    (registro): registro is Extract<R, { readonly clase: 'vinculo' }> =>
      registro.clase === 'vinculo',
  );

/**
 * De qué persona es, por el acompañamiento o por la invitación de la que nació. `null` si de
 * ninguna, o si dos teléfonos lo dijeron de dos: a una le llegaría lo de la otra.
 */
export function vinculoDe(
  vinculos: readonly ContenidoVinculo[],
  { id, invitacionId }: Pick<ALaQueAcompano, 'id' | 'invitacionId'>,
): ContenidoVinculo | null {
  const [dicho, otro] = vinculos.filter(({ acompanamientoId }) => acompanamientoId === id);
  if (dicho !== undefined) return otro === undefined ? dicho : null;
  if (invitacionId === null) return null;
  return (
    vinculos.find(
      ({ invitacion, porRetirar }) =>
        invitacion?.id === invitacionId || porRetirar.includes(invitacionId),
    ) ?? null
  );
}

/**
 * A quienes acompaña y participan sin que se sepa cuál de sus personas son: lo pidieron por la
 * iglesia, o se quitó a la persona de la lista. Hay que decir quién es, o terminarlo.
 */
export function sinEnlazar(
  acompanamientos: readonly Acompanamiento[],
  registros: readonly RegistroDeAcompanamiento[],
  personaIds: ReadonlySet<string>,
): readonly ALaQueAcompano[] {
  const vinculos = losVinculos(registros);
  return acompanamientos.filter((uno): uno is ALaQueAcompano => {
    if (!uno.soyMentor) return false;
    const suyo = vinculoDe(vinculos, uno);
    return suyo === null || !personaIds.has(suyo.personaId);
  });
}

/** Si queda algo que hacer con el servidor. Sin nadie con quien compartir no se le pregunta. */
export const hayEntreDos = (
  registros: readonly RegistroDeAcompanamiento[],
  /** Los de la papelera. */
  quitados: readonly RegistroDeAcompanamiento[],
): boolean =>
  registros.some((uno) => uno.clase === 'mio' && siguePuesto(uno)) ||
  losVinculos(registros).some(({ invitacion }) => invitacion !== null) ||
  losVinculos([...registros, ...quitados]).some(
    ({ acompanamientoId, porRetirar }) => acompanamientoId !== '' || porRetirar.length > 0,
  );

// Una vuelta detrás de otra: la que empezó antes sabe menos, y si terminara después volvería a
// enseñar lo que se acaba de apagar.
const unaTrasOtra = crearTurno();

/**
 * Trae lo que enseña cada persona, lo apunta donde toca y pone al día lo que se le enseña.
 *
 * Se puede repetir: si nada ha cambiado, no escribe nada, ni aquí ni allí. Lo que falle con una
 * persona no deja a las demás sin lo suyo.
 */
export const ponerAlDiaEntreDos = (fuentes: FuentesEntreDos, al: AlDia): Promise<TrasPonerAlDia> =>
  unaTrasOtra(() => darUnaVuelta(fuentes, al));

/** Las de quien está en la papelera. De ahí no se pueden quitar, y con una vez basta. */
const yaRetiradas = new Set<string>();

async function darUnaVuelta(fuentes: FuentesEntreDos, al: AlDia): Promise<TrasPonerAlDia> {
  const { registros, servidor } = fuentes;
  let haCambiado = false;
  let fallo: unknown = null;
  let sinRed = false;
  /** Sin red no se insiste con cada una: tardaría lo suyo en rendirse todas las veces. */
  const puedoPublicar = (): boolean => !sinRed && al.puedoPublicar();
  /** El resumen de las que se han puesto, o `null` si se han quitado. */
  const puestas = new Map<string, string | null>();
  let loUltimo: Promise<boolean> | undefined;
  const tengoLoUltimo = (): Promise<boolean> => (loUltimo ??= al.traerLoUltimo());
  const siSePuede = async (tarea: () => Promise<void>): Promise<void> => {
    try {
      await tarea();
    } catch (causa) {
      // Terminó mientras tanto: en la próxima vuelta ya no sale.
      if (yaTermino(causa)) return;
      fallo ??= causa;
      sinRed ||= esErrorApp(causa) && causa.categoria === 'conectividad';
    }
  };

  // Antes lo de aquí: así lo que hay apuntado ya estaba allí al preguntar, y si no sale es que
  // terminó. Al revés, uno recién aceptado parecería terminado.
  let lectura = await registros.leer();
  const { todos } = lectura;
  const vinculos = losVinculos(todos);
  /** Lo de ahora: en la propia vuelta se apuntan cosas, y mientras tanto se puede tocar algo. */
  const releer = async (): Promise<LosAcompanamientos> => {
    lectura = await registros.leer(lectura);
    return reunirAcompanamientos(lectura.todos);
  };
  const quitados = losVinculos(await registros.leerQuitados());
  // Y antes de preguntar también esto: una retirada ya no se puede aceptar después.
  const retiradas = new Set<string>();
  const porRetirar = [...vinculos, ...quitados].flatMap((uno) => uno.porRetirar);
  for (const id of new Set(porRetirar)) {
    if (yaRetiradas.has(id) || sinRed) continue;
    await siSePuede(async () => {
      await servidor.retirarInvitacion(id);
      retiradas.add(id);
    });
  }

  const acompanamientos = await verAcompanamientos(fuentes, al.miPar);
  await soltarLosQueYaNoEstan();
  // Primero lo que toca apuntar, de todos: así sube junto antes de cambiar lo que se enseña.
  for (const uno of acompanamientos) {
    await siSePuede(() => (uno.soyMentor ? apuntarLoSuyo(uno) : apuntarLoDeQuienAcompana(uno)));
  }
  for (const uno of acompanamientos) {
    await siSePuede(() => (uno.soyMentor ? ensenarle(uno) : ensenarAQuienAcompana(uno)));
  }
  await olvidarLasRetiradas();
  return { acompanamientos: acompanamientos.map(conLoPuesto), haCambiado, fallo };

  /** Con lo que se ha puesto o quitado en esta vuelta: es lo que hay ahora en el servidor. */
  function conLoPuesto<A extends Acompanamiento>(uno: A): A {
    const miResumen = puestas.get(uno.id);
    return miResumen === undefined ? uno : { ...uno, miResumen };
  }

  /** Los que terminó la otra persona. Lo que cada uno tiene apuntado se queda como estaba. */
  async function soltarLosQueYaNoEstan(): Promise<void> {
    // Con la lista llena, que uno no salga no quiere decir que terminara.
    if (acompanamientos.length + terminadosAqui.size >= MAXIMO_DE_ACOMPANAMIENTOS) return;
    const siguen = new Set(acompanamientos.map(({ id }) => id));
    for (const registro of todos) {
      if (registro.clase === 'vinculo' && registro.acompanamientoId !== '') {
        const { personaId, acompanamientoId } = registro;
        if (siguen.has(acompanamientoId)) continue;
        await soltarVinculo(fuentes, personaId, acompanamientoId);
        haCambiado = true;
      }
      if (registro.clase === 'mio' && siguePuesto(registro)) {
        if (siguen.has(registro.acompanamientoId)) continue;
        await darPorTerminado(fuentes, { ...registro, id: registro.acompanamientoId }, al.hoy);
        haCambiado = true;
      }
    }
  }

  /** Al final: si alguna se aceptó antes de retirarla, ya se ha dicho de quién es. */
  async function olvidarLasRetiradas(): Promise<void> {
    for (const { personaId, porRetirar: suyas } of vinculos) {
      if (!suyas.some((id) => retiradas.has(id))) continue;
      await cambiarVinculo(registros, personaId, (lo) => ({
        ...lo,
        porRetirar: lo.porRetirar.filter((id) => !retiradas.has(id)),
      }));
      haCambiado = true;
    }
    for (const id of retiradas) yaRetiradas.add(id);
  }

  async function dejarDeEnsenar({ id, miResumen }: Acompanamiento): Promise<void> {
    if (miResumen === null || sinRed) return;
    await servidor.retirarHoja(id);
    puestas.set(id, null);
    haCambiado = true;
  }

  async function apuntarLoSuyo(uno: ALaQueAcompano): Promise<void> {
    const suyo = vinculoDe(vinculos, uno);
    if (suyo === null) return;
    const { personaId, miNombre } = suyo;
    const { id: acompanamientoId, desde, hoja } = uno;
    const faltaDesde = suyo.participaDesde === undefined && desde !== null;
    if (suyo.acompanamientoId !== acompanamientoId || faltaDesde) {
      await enlazar(fuentes, personaId, { acompanamientoId, miNombre, desde });
      haCambiado = true;
    }
    const actual = procesoQueVe((await releer()).de(personaId));
    if (actual === null || hoja === null || conSusRespuestas(actual, hoja) === actual) return;
    await registros.cambiar<ContenidoProceso>(actual.id, null, (el) => conSusRespuestas(el, hoja));
    haCambiado = true;
  }

  async function ensenarle(uno: ALaQueAcompano): Promise<void> {
    await releer();
    const suyo = vinculoDe(losVinculos(lectura.todos), uno);
    if (suyo !== null) {
      // Lo que no se abre podría ser suyo: se publicaría que no hay objetivos, o los de antes.
      if (lectura.ilegibles > 0) return;
      await publicar(uno, ({ de }) => {
        const lo = de(suyo.personaId);
        const siguen = lo.vinculo.acompanamientoId === uno.id;
        return siguen ? loQueLeEnseno(lo, al.agendaDe(suyo.personaId)) : null;
      });
      return;
    }
    // Con la persona en la papelera se deja de enseñar; si vuelve, se publica otra vez. Si no está
    // en ningún sitio, solo cuando aquí se tiene todo: a un teléfono recién instalado todavía no
    // le ha llegado, y se la quitaría al otro.
    const sePuede =
      vinculoDe(quitados, uno) !== null ||
      (lectura.ilegibles === 0 && puedoPublicar() && (await tengoLoUltimo()));
    if (sePuede) await dejarDeEnsenar(uno);
  }

  async function apuntarLoDeQuienAcompana(uno: QuienMeAcompana): Promise<void> {
    const mio = loMio(reunirAcompanamientos(todos), uno.id);
    // Lo pidió por la iglesia, y todavía no ha dicho que quiera participar.
    if (mio === undefined || !siguePuesto(mio)) return;
    let queda: ContenidoMio = mio;
    const { hoja } = uno;
    // Su nombre y sus últimas palabras se guardan aquí: al terminar, allí se borran.
    const quien = hoja === null || hoja.nombre === '' ? mio.quien : hoja.nombre;
    // Y si lo retoma donde estaba, deja de haber terminado.
    const fin = hoja === null ? mio.fin : hoja.fin;
    const finVisto = fin === null ? undefined : (mio.finVisto ?? al.hoy);
    if (quien !== mio.quien || finVisto !== mio.finVisto || !esLoMismo(fin, mio.fin)) {
      queda =
        (await cambiarMio(fuentes, { id: uno.id, quien, desde: mio.desde }, (lo) => ({
          ...lo,
          quien,
          fin,
          finVisto,
        }))) ?? mio;
      haCambiado = true;
    }
    // Lo que contó no se queda a la vista para siempre porque nadie se acuerde de terminarlo.
    const hasta = uno.ilegible ? null : loVeHasta(queda);
    if (hasta === null || hasta > al.hoy) return;
    await terminar(fuentes, { acompanamientoId: uno.id, usuarioId: al.usuarioId }, al.hoy);
    haCambiado = true;
  }

  async function ensenarAQuienAcompana(uno: QuienMeAcompana): Promise<void> {
    const mio = loMio(await releer(), uno.id);
    if (mio === undefined || !siguePuesto(mio)) return;
    // Dejar de enseñar no espera a nada: si en otro teléfono ha vuelto a hacerlo, lo pondrá él.
    if (mio.enPausa) return dejarDeEnsenar(uno);
    await publicar(uno, (losDeAhora) => {
      const ahora = loMio(losDeAhora, uno.id);
      return ahora === undefined || !siguePuesto(ahora) ? null : loQueEnseno(ahora);
    });
  }

  /** Pone lo que se enseña, si es otra cosa que lo que hay. Con `null`, ya no se enseña. */
  async function publicar(
    { id, publicaBase64, miResumen }: Acompanamiento,
    componer: (losDeAhora: LosAcompanamientos) => Hoja | null,
  ): Promise<void> {
    // Aún no ha abierto una versión que publique su clave. Nunca se sube sin sellar.
    if (publicaBase64 === null) return;
    const deAhora = async () => {
      const hoja = componer(await releer());
      const para = { acompanamientoId: id, publicaBase64 };
      return hoja && { hoja, resumen: resumenDeHoja(al.claveHash(), hoja, para) };
    };
    const nueva = await deAhora();
    if (nueva === null || nueva.resumen === miResumen) return;
    if (!puedoPublicar() || !(await tengoLoUltimo())) return;
    // Esperando a la red se ha podido cambiar algo aquí, y entonces ya viene otra vuelta.
    if ((await deAhora())?.resumen !== nueva.resumen || !puedoPublicar()) return;
    await servidor.publicarHoja(id, {
      ...sellarHoja({
        hoja: nueva.hoja,
        acompanamientoId: id,
        autorId: al.usuarioId,
        publicaBase64,
      }),
      resumen: nueva.resumen,
    });
    puestas.set(id, nueva.resumen);
    haCambiado = true;
    // Dejó de enseñarla con esto de camino: que no quede puesta detrás de lo que quitó.
    if ((await deAhora()) !== null) return;
    await servidor.retirarHoja(id);
    puestas.set(id, null);
  }
}

const loMio = ({ mios }: LosAcompanamientos, id: string): ContenidoMio | undefined =>
  mios.find(({ acompanamientoId }) => acompanamientoId === id);
