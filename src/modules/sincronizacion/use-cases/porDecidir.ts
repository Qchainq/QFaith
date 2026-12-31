// Lo que la sincronización no puede resolver sola.
//
// Hay dos casos y se enseñan juntos porque para la persona son lo mismo —algo
// suyo que no ha llegado a sus otros dispositivos—:
//
//   · **Dos versiones.** Cambió lo mismo aquí y allí. Se guardan las dos y
//     elige (invariante 5).
//   · **Rechazado.** El servidor no lo ha querido y no hay otra versión con la
//     que compararlo.
import type { AlmacenLocal, ConflictoLocal, RegistroLocal } from '@shared/database/tipos';
import { cerrarConOtroId, type LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import { esTipoDeContenido, type TipoContenido } from '@shared/services/contenido/catalogo';
import {
  conSusNombres,
  deQueCuelga,
  describirContenido,
  type Dato,
  type Descripcion,
} from '@shared/services/contenido/describirContenido';
import { finanzasBajoLlave } from '@shared/services/contenido/finanzasBajoLlave';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import { leerCitaPorDecidir } from './citaPorDecidir';

export interface DependenciasPorDecidir extends LlaveDeContenido {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly claveHash: () => Uint8Array;
}

/**
 * Los que se pueden quedar por duplicado.
 *
 * Son los que la persona escribe y pueden convivir. De un hábito duplicado
 * habría que marcar dos cada día, y un día de un plan no puede existir dos
 * veces: ahí hay que elegir.
 */
// De las finanzas, ninguno: el mismo gasto dos veces se restaría dos veces.
const PUEDEN_SER_DOS: readonly TipoContenido[] = [
  'journal_entries',
  'prayers',
  'memorials',
  'bible_notes',
  'sermon_notes',
  'sermon_actions',
  'agenda_items',
  // Los dos de una misma vez se leen juntos: quedarse con ambos es sumarlos.
  'encounters',
  'people',
  'teachings',
];

/**
 * Lo mismo, donde en un tipo hay cosas distintas: de lo que se apunta de alguien sí puede haber
 * dos; de su proceso, o de con quién se comparte, solo hay uno.
 *
 * De una nota protegida, además, no se enseña qué dice cada una. Quedarse con las dos es la
 * única forma de no perder nada a ciegas.
 */
const TAMBIEN: ReadonlySet<string | undefined> = new Set([
  'acompanamiento_avance',
  'acompanamiento_nota',
]);

export interface VersionParaElegir {
  readonly contenido: Descripcion;
  /** Solo los datos que no coinciden con los de la otra: el resto distrae. */
  readonly datosDistintos: readonly Dato[];
  readonly borradaEn: string | null;
  /** Cuándo se tocó. `null` si no se sabe: los conflictos de antes no lo guardaban. */
  readonly cuando: string | null;
}

export interface DosVersiones {
  readonly clase: 'dosVersiones';
  readonly id: string;
  /** Cuál es la otra. Si llega una más nueva, ya no es la misma pregunta. */
  readonly versionRemota: number;
  readonly tipo: TipoContenido;
  /** De qué hábito o de qué petición cuelga. */
  readonly de: string | null;
  readonly local: VersionParaElegir;
  readonly remota: VersionParaElegir;
  /** Si elegir una significa perder algo que la persona escribió. */
  readonly cambiaLoEscrito: boolean;
  readonly puedenSerDos: boolean;
  /** La otra no llegó de otro teléfono: es lo que había aquí al guardar encima. */
  readonly otraDeAqui: boolean;
}

export interface Rechazado {
  readonly clase: 'rechazado';
  readonly id: string;
  readonly tipo: TipoContenido;
  readonly de: string | null;
  readonly contenido: Descripcion;
}

export type PorDecidir = DosVersiones | Rechazado;

const esNotaProtegida = ({ queEs }: Descripcion): boolean => queEs === 'acompanamiento_nota';

const loEscrito = ({ titulo, texto, lista, escritos, enlazado }: Descripcion): string =>
  JSON.stringify([titulo, texto, lista, escritos, enlazado]);

const mismoDato = (uno: Dato, otro: Dato | undefined): boolean =>
  JSON.stringify(uno.valor) === JSON.stringify(otro?.valor);

const distintosDe = (propia: Descripcion, otra: Descripcion): readonly Dato[] =>
  propia.datos.filter(
    (dato) =>
      !mismoDato(
        dato,
        otra.datos.find((candidato) => candidato.campo === dato.campo),
      ),
  );

async function compararVersiones(
  dependencias: DependenciasPorDecidir,
  conflicto: ConflictoLocal,
  tipo: TipoContenido,
  registro: RegistroLocal,
): Promise<Omit<DosVersiones, 'de'>> {
  // La de aquí es la del registro y no la que se guardó al chocar: ha podido
  // seguir escribiendo.
  const local = await conSusNombres(
    dependencias,
    describirContenido(dependencias, { ...registro, tipo }),
  );
  const remota = await conSusNombres(
    dependencias,
    describirContenido(dependencias, {
      tipo,
      id: registro.id,
      sobre: conflicto.sobreRemoto,
      metadatos: conflicto.metadatosRemotos ?? registro.metadatos,
    }),
  );
  const borradaAlli = conflicto.eliminadoRemotoEn ?? null;
  const cambiaLoEscrito =
    !local.legible ||
    !remota.legible ||
    loEscrito(local) !== loEscrito(remota) ||
    // Lo que dice va en otro sobre, y no se sabe si es lo mismo.
    esNotaProtegida(local);

  return {
    clase: 'dosVersiones',
    id: conflicto.id,
    versionRemota: conflicto.versionRemota,
    tipo,
    local: {
      contenido: local,
      datosDistintos: distintosDe(local, remota),
      borradaEn: registro.eliminadoEn,
      cuando: registro.actualizadoEn,
    },
    remota: {
      contenido: remota,
      datosDistintos: distintosDe(remota, local),
      borradaEn: borradaAlli,
      cuando: conflicto.actualizadoRemotoEn ?? null,
    },
    cambiaLoEscrito,
    puedenSerDos:
      (PUEDEN_SER_DOS.includes(tipo) || TAMBIEN.has(local.queEs)) &&
      cambiaLoEscrito &&
      // Para duplicar la de aquí hay que poder abrirla.
      local.legible &&
      registro.eliminadoEn === null &&
      borradaAlli === null,
    otraDeAqui: conflicto.otraDeAqui === true,
  };
}

export async function listarPorDecidir(
  dependencias: DependenciasPorDecidir,
): Promise<readonly PorDecidir[]> {
  const { motor, almacen } = dependencias;
  const lista: PorDecidir[] = [];
  const conflictos = await motor.conflictosPendientes();
  const rechazados = await motor.rechazadosPendientes();
  const bajoLlave =
    [...conflictos, ...rechazados].some(({ tipoEntidad }) => tipoEntidad === 'finance_records') &&
    (await finanzasBajoLlave(dependencias));
  /** De unas finanzas con llave no se dice nada hasta que se identifica. */
  const conSuLlave = (tipo: TipoContenido, contenido: Descripcion): Descripcion =>
    bajoLlave && tipo === 'finance_records' ? { ...contenido, protegida: true } : contenido;

  for (const conflicto of conflictos) {
    const registro = await almacen.obtener(conflicto.tipoEntidad, conflicto.entidadId);
    if (registro === null || !esTipoDeContenido(conflicto.tipoEntidad)) continue;
    const tipo = conflicto.tipoEntidad;
    const dos = await compararVersiones(dependencias, conflicto, tipo, registro);
    lista.push({
      ...dos,
      local: { ...dos.local, contenido: conSuLlave(tipo, dos.local.contenido) },
      remota: { ...dos.remota, contenido: conSuLlave(tipo, dos.remota.contenido) },
      de: await deQueCuelga(dependencias, registro),
    });
  }

  for (const registro of rechazados) {
    if (!esTipoDeContenido(registro.tipoEntidad)) continue;
    const tipo = registro.tipoEntidad;
    lista.push({
      clase: 'rechazado',
      id: registro.id,
      tipo,
      de: await deQueCuelga(dependencias, registro),
      contenido: conSuLlave(tipo, describirContenido(dependencias, { ...registro, tipo })),
    });
  }

  return lista;
}

export type Decision =
  | {
      readonly clase: 'dosVersiones';
      readonly id: string;
      /** La que se tenía delante al elegir. */
      readonly versionRemota: number;
      readonly quedarseCon: 'local' | 'remota' | 'ambas';
    }
  | {
      readonly clase: 'rechazado';
      readonly id: string;
      readonly tipo: TipoContenido;
      readonly hacer: 'reintentar' | 'borrar';
    };

/**
 * Aplica lo elegido. Devuelve `false` si no se ha hecho nada porque la otra versión ha
 * cambiado desde que se enseñó: hay que volver a mirarla.
 */
export async function decidir(
  dependencias: DependenciasPorDecidir,
  decision: Decision,
): Promise<boolean> {
  const { motor } = dependencias;

  if (decision.clase === 'rechazado') {
    await (decision.hacer === 'reintentar'
      ? motor.registrarReintento(decision.tipo, decision.id)
      : motor.registrarEliminacionLocal(decision.tipo, decision.id));
    return true;
  }

  const cual = { conflictoId: decision.id, versionRemota: decision.versionRemota };
  const recordarSusDias = await leerCitaPorDecidir(dependencias, decision.id);
  if (decision.quedarseCon !== 'ambas') {
    const decidido = await motor.resolverConflicto({
      ...cual,
      eleccion: decision.quedarseCon === 'local' ? 'conservar_local' : 'conservar_remoto',
    });
    if (decidido) await recordarSusDias(decision.quedarseCon);
    return decidido;
  }

  const conCopia = await prepararCopia(dependencias, decision.id);
  const decidido = await motor.resolverConflicto({
    ...cual,
    eleccion: 'conservar_ambas',
    ...conCopia,
  });
  if (decidido) await recordarSusDias('ambas', conCopia.copia?.id);
  return decidido;
}

/** La versión de aquí, cerrada otra vez para vivir con un identificador nuevo. */
async function prepararCopia(dependencias: DependenciasPorDecidir, conflictoId: string) {
  const conflicto = (await dependencias.motor.conflictosPendientes()).find(
    (candidato) => candidato.id === conflictoId,
  );
  // Ya se decidió: el motor no hará nada, y aquí tampoco hay nada que copiar.
  if (conflicto === undefined || !esTipoDeContenido(conflicto.tipoEntidad)) return {};

  const registro = await dependencias.almacen.obtener(conflicto.tipoEntidad, conflicto.entidadId);
  const id = generarUuid();
  const sobre =
    registro === null
      ? null
      : cerrarConOtroId(
          dependencias,
          { tipo: conflicto.tipoEntidad, id: registro.id, sobre: registro.sobre },
          id,
        );
  return sobre === null ? {} : { copia: { id, sobre } };
}
