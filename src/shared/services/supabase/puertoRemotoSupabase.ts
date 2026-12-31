// Implementación de `PuertoRemoto` contra Supabase.
//
// El motor de sincronización no sabe que Supabase existe: habla con la
// interfaz. Todo lo que este archivo hace es traducir entre el modelo del
// motor y las filas de PostgREST, y garantizar dos cosas que el motor da por
// supuestas:
//
//   · El control de concurrencia optimista. Cada escritura lleva el filtro
//     `version=eq.<versión sobre la que se basó>`. Si otro dispositivo
//     escribió primero, la fila ya no coincide, PostgREST devuelve cero
//     filas y aquí se convierte en conflicto. Sin ese filtro, el último en
//     escribir borraría el trabajo del otro sin que nadie se enterara
//     (invariante 5).
//
//   · La idempotencia. Reenviar un cambio cuya respuesta se perdió no debe
//     duplicar nada ni marcar un conflicto falso. Antes de dar por perdida
//     una escritura se comprueba si en realidad ya había llegado.
import { z } from 'zod';

import { configuracion } from '@shared/constants/configuracion';
import type { Metadatos, OperacionSincronizacion, ValorMetadato } from '@shared/database/tipos';
import { TIPO_DEL_DUENO } from '@shared/services/contenido/catalogo';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import { faltaElSobre, mismaVersion } from '@shared/services/sync/fusion';
import type {
  Adjuntos,
  CambioEntrante,
  CambioSaliente,
  PuertoRemoto,
  Referencia,
  ResultadoCambio,
} from '@shared/services/sync/puertoRemoto';

import { crearClienteRest, type OpcionesRest, type RespuestaRest } from './rest';

/**
 * Qué tabla respalda cada tipo de entidad y qué columnas suyas son metadatos
 * en claro.
 *
 * Los metadatos son lo único que el servidor puede leer: sirven para ordenar
 * y filtrar sin descifrar. Todo lo demás viaja dentro de `encrypted_payload`.
 *
 * **Añadir una entidad obliga a añadir su entrada aquí.** Un tipo sin entrada
 * no se puede enviar, y su error corta la ronda entera: dejaría de
 * sincronizarse todo lo demás. Hay una prueba que compara esta tabla con los
 * tipos que guardan los módulos.
 */
interface MapeoEntidad {
  readonly tabla: string;
  readonly columnasMetadatos: readonly string[];
  /**
   * Dónde guarda la tabla el sobre cifrado. Sin declarar, en las columnas
   * comunes, que es lo normal.
   *
   *   · `ninguno`: la tabla no tiene nada privado y no reserva sitio para él.
   *   · `{ enColumna }`: entero y serializado en una sola columna, porque las
   *     comunes describen otra cosa.
   */
  readonly sobre?: 'ninguno' | { readonly enColumna: string };
  /**
   * Las columnas del sobre son posteriores a la tabla: puede que el servidor no las tenga
   * todavía. Mientras no estén se trabaja sin ellas, como antes de que las hubiera.
   *
   * Lo que sin sobre no diría nada espera en el teléfono: es lo que no lleva puesta la
   * columna `salvoSinColumna`.
   */
  readonly sobreTardio?: { readonly salvoSinColumna: string };
  /** Las columnas que nombran a algo que la tabla exige que exista. Ver `Referencia`. */
  readonly referencias?: readonly Referencia[];
  /**
   * La tabla es posterior a la aplicación: puede que el servidor no la tenga todavía.
   * Mientras no esté no hay nada que traer de ella, y lo demás se sigue sincronizando.
   * Lo que se escriba espera en el teléfono.
   */
  readonly puedeFaltar?: true;
}

export const MAPEO_ENTIDADES: Readonly<Record<string, MapeoEntidad>> = {
  journal_entries: {
    tabla: 'journal_entries',
    columnasMetadatos: ['entry_type', 'entry_date', 'is_favorite', 'is_ark_protected'],
  },
  prayers: {
    tabla: 'prayers',
    columnasMetadatos: [
      'status',
      'visibility',
      'category_code',
      'reminder_enabled',
      'next_reminder_at',
      'answered_at',
      'archived_at',
    ],
  },
  prayer_updates: {
    tabla: 'prayer_updates',
    // La petición a la que pertenece es lo único que el servidor necesita
    // saber: el texto del avance va dentro del sobre.
    columnasMetadatos: ['prayer_id'],
    referencias: [{ columna: 'prayer_id', tipo: 'prayers' }],
  },
  habits: {
    tabla: 'habits',
    columnasMetadatos: [
      'category_code',
      'frequency',
      'schedule_config',
      'start_date',
      'end_date',
      'reminder_enabled',
      'reminder_time',
      'is_active',
      'sort_order',
    ],
  },
  habit_logs: {
    tabla: 'habit_logs',
    columnasMetadatos: ['habit_id', 'completion_date', 'completed', 'completed_at'],
    referencias: [{ columna: 'habit_id', tipo: 'habits' }],
  },
  ai_conversations: {
    tabla: 'ai_conversations',
    columnasMetadatos: ['conversation_type', 'provider_reference_hash'],
  },
  ai_messages: {
    tabla: 'ai_messages',
    // `safety_category` sube siempre vacía: que hubo una crisis va dentro del sobre. Se
    // sigue leyendo por los mensajes de antes.
    columnasMetadatos: ['conversation_id', 'role', 'safety_category'],
    referencias: [{ columna: 'conversation_id', tipo: 'ai_conversations' }],
  },
  life_library_items: {
    tabla: 'life_library_items',
    // Solo la referencia al registro de origen. De qué trata va cifrado.
    columnasMetadatos: ['source_type', 'source_id', 'occurred_at', 'is_favorite'],
  },
  bible_notes: {
    tabla: 'bible_notes',
    // La referencia queda en claro para poder mostrar la nota junto a su
    // pasaje sin descargar y descifrar todas las notas de la persona.
    columnasMetadatos: [
      'translation_id',
      'book_code',
      'chapter_number',
      'verse_start',
      'verse_end',
    ],
    referencias: [{ columna: 'translation_id', opcional: true }],
  },
  spiritual_pulses: {
    tabla: 'spiritual_pulses',
    // El estado va en claro para que el servidor pueda preparar el
    // acompañamiento; la nota, que es donde se cuenta algo, va en el sobre.
    columnasMetadatos: ['pulse_date', 'mood_code', 'intensity'],
  },
  sermon_notes: {
    tabla: 'sermon_notes',
    // Solo de qué sermón es. El texto de la nota va dentro del sobre.
    columnasMetadatos: ['sermon_id'],
    referencias: [{ columna: 'sermon_id', opcional: true }],
  },
  sermon_actions: {
    tabla: 'sermon_actions',
    // La fecha va en claro porque la necesita el recordatorio; el texto no.
    columnasMetadatos: ['sermon_note_id', 'due_date', 'completed_at', 'reminder_enabled'],
    referencias: [{ columna: 'sermon_note_id', tipo: 'sermon_notes', opcional: true }],
  },
  memorials: {
    tabla: 'memorials',
    // La petición de origen y la fecha del recuerdo son lo único que el
    // servidor ve: el relato entero va dentro del sobre.
    columnasMetadatos: ['prayer_id', 'occurred_on', 'is_favorite'],
    referencias: [{ columna: 'prayer_id', tipo: 'prayers', opcional: true }],
  },
  bible_highlights: {
    tabla: 'bible_highlights',
    // La referencia y el color, para pintar un capítulo sin descifrar. Lo que
    // la persona escribió al subrayar va en el sobre.
    columnasMetadatos: [
      'translation_id',
      'book_code',
      'chapter_number',
      'verse_start',
      'verse_end',
      'highlight_style',
    ],
  },
  bible_bookmarks: {
    tabla: 'bible_bookmarks',
    columnasMetadatos: ['translation_id', 'book_code', 'chapter_number', 'verse_number'],
    sobre: 'ninguno',
  },
  user_reading_plans: {
    tabla: 'user_reading_plans',
    // Por dónde va, y cuál es si es del catálogo. En uno a medida `plan_id` es nulo: cómo se
    // llama, qué se lee y cuándo van en el sobre (migración 0037).
    columnasMetadatos: ['plan_id', 'started_at', 'current_day', 'completed_at', 'status'],
    sobreTardio: { salvoSinColumna: 'plan_id' },
  },
  reading_progress: {
    tabla: 'reading_progress',
    // Qué día y cuándo. La reflexión va en el sobre.
    columnasMetadatos: ['user_plan_id', 'day_number', 'completed_at'],
    referencias: [{ columna: 'user_plan_id', tipo: 'user_reading_plans' }],
  },
  private_media: {
    tabla: 'private_media',
    // Aquí la clave, la versión y el resumen son los del archivo, no los de la
    // ficha. Lo único privado de la ficha es el nombre original, y su sobre va
    // entero en su columna.
    columnasMetadatos: [
      'owner_type',
      'owner_id',
      'storage_path',
      'encrypted_file_key',
      'file_nonce',
      'mime_type',
      'file_size_bytes',
      'content_hash',
      'upload_status',
      'key_id',
      'encryption_version',
    ],
    sobre: { enColumna: 'encrypted_original_name' },
  },
  agenda_items: {
    tabla: 'agenda_items',
    // Ni el día ni la hora: a qué horas se reúne alguien, y cada cuánto, ya es contar su
    // vida. Solo cuándo se marcó una tarea.
    columnasMetadatos: ['completed_at'],
    puedeFaltar: true,
  },
  // De estos, nada: hablan de otras personas (migración 0031).
  encounters: { tabla: 'encounters', columnasMetadatos: [], puedeFaltar: true },
  people: { tabla: 'people', columnasMetadatos: [], puedeFaltar: true },
  teachings: { tabla: 'teachings', columnasMetadatos: [], puedeFaltar: true },
  // Tampoco de qué es una meta, ni si se cumplió (migración 0041).
  goals: { tabla: 'goals', columnasMetadatos: [], puedeFaltar: true },
  // Ni qué es cada fila: diría quién prepara su semana (migración 0046).
  agenda_plans: { tabla: 'agenda_plans', columnasMetadatos: [], puedeFaltar: true },
  // Tampoco qué es cada una: diría de cuántas personas se guardan notas (migración 0047).
  accompaniment_records: {
    tabla: 'accompaniment_records',
    columnasMetadatos: [],
    puedeFaltar: true,
  },
  // Ni qué es cada una: diría quién tiene deudas y quién da (migración 0048).
  finance_records: { tabla: 'finance_records', columnasMetadatos: [], puedeFaltar: true },
};

/**
 * De qué se sabe hasta dónde se ha leído. Ver `crearAlmacenSqlite`.
 *
 * El sobre que una tabla no tenía cuenta aparte: lo que se bajó sin saber pedirlo hay que
 * pedirlo otra vez al actualizar la aplicación.
 */
export const TIPOS_SINCRONIZADOS: readonly string[] = Object.entries(MAPEO_ENTIDADES).flatMap(
  ([tipo, { sobreTardio }]) => (sobreTardio === undefined ? [tipo] : [tipo, `${tipo}+sobre`]),
);

const REFERENCIAS = Object.fromEntries(
  Object.entries(MAPEO_ENTIDADES).map(([tipo, { referencias = [] }]) => [tipo, referencias]),
);

/** Los que el servidor devuelve siempre sin sobre, porque no tienen dónde ponerlo. */
const SIN_SOBRE = Object.entries(MAPEO_ENTIDADES)
  .filter(([, { sobre }]) => sobre === 'ninguno')
  .map(([tipo]) => tipo);

const ADJUNTOS: Adjuntos = {
  tipo: 'private_media',
  columnaClase: 'owner_type',
  columnaId: 'owner_id',
  claseDe: Object.fromEntries(Object.entries(TIPO_DEL_DUENO).map(([clase, tipo]) => [tipo, clase])),
  alVolver: { upload_status: 'pending' },
};

const COLUMNAS_COMUNES = [
  'id',
  'user_id',
  'version',
  'sync_revision',
  'created_at',
  'updated_at',
  'deleted_at',
  'last_modified_device_id',
] as const;

const COLUMNAS_DE_SOBRE = [
  'encrypted_payload',
  'encryption_version',
  'key_id',
  'nonce',
  'content_hash',
] as const;

/**
 * Lo que ya cumplió su plazo en la papelera y no existe en ninguna tabla.
 *
 * Sin esta lista, un teléfono que estuvo un mes apagado seguiría enseñando
 * algo que se borró en los demás.
 */
const TABLA_DE_PURGAS = 'purged_records';

/** La bitácora: una línea por cada cambio, con su revisión. */
const TABLA_DE_CAMBIOS = 'sync_change_log';

interface FilaPurga {
  readonly entity_type: string;
  readonly entity_id: string;
  readonly revision: number;
}

/** Lo que contestan Postgres y PostgREST cuando se nombra una columna que no existe. */
const FALTA_UNA_COLUMNA: ReadonlySet<string> = new Set(['42703', 'PGRST204']);

/** Lo que recibe el dispositivo cuando no hay nada cifrado que abrir. */
const SOBRE_VACIO: SobreCifrado = {
  encryptedPayload: '',
  encryptionVersion: 1,
  keyId: '',
  nonce: '',
  contentHash: '',
};

const esquemaSobre = z.object({
  encryptedPayload: z.string(),
  encryptionVersion: z.number(),
  keyId: z.string(),
  nonce: z.string(),
  contentHash: z.string(),
});

interface FilaRemota {
  readonly id: string;
  readonly version: number;
  readonly sync_revision: number;
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly deleted_at: string | null;
  readonly last_modified_device_id?: string | null;
  // No todas las tablas las tienen: ver `MapeoEntidad.sobre`.
  readonly encrypted_payload?: string | null;
  readonly encryption_version?: number;
  readonly key_id?: string | null;
  readonly nonce?: string | null;
  readonly content_hash?: string | null;
  readonly [columna: string]: ValorMetadato | undefined;
}

function mapeoDe(tipoEntidad: string): MapeoEntidad {
  const mapeo = MAPEO_ENTIDADES[tipoEntidad];
  if (mapeo === undefined) {
    throw new Error(`Tipo de entidad sin mapeo: ${tipoEntidad}`);
  }
  return mapeo;
}

function columnasDeSobre(mapeo: MapeoEntidad): readonly string[] {
  if (mapeo.sobre === undefined) return COLUMNAS_DE_SOBRE;
  return mapeo.sobre === 'ninguno' ? [] : [mapeo.sobre.enColumna];
}

/** Todas las columnas que se leen y se escriben de una tabla. */
export const columnasDe = (mapeo: MapeoEntidad): readonly string[] => [
  ...COLUMNAS_COMUNES,
  ...columnasDeSobre(mapeo),
  ...mapeo.columnasMetadatos,
];

const seleccion = (mapeo: MapeoEntidad): string => columnasDe(mapeo).join(',');

/**
 * Cómo viaja el sobre hacia la tabla.
 *
 * Vacío no viaja: es que aquí no se sabe de ninguno, y no que haya que quitar el de allí.
 */
function filaDeSobre(sobre: SobreCifrado, mapeo: MapeoEntidad): Record<string, ValorMetadato> {
  if (mapeo.sobre === 'ninguno' || sobre.encryptedPayload === '') return {};
  if (mapeo.sobre !== undefined) return { [mapeo.sobre.enColumna]: JSON.stringify(sobre) };
  return {
    encrypted_payload: sobre.encryptedPayload,
    encryption_version: sobre.encryptionVersion,
    key_id: sobre.keyId,
    nonce: sobre.nonce,
    content_hash: sobre.contentHash,
  };
}

function sobreEnColumna(valor: ValorMetadato | undefined): SobreCifrado {
  if (typeof valor !== 'string') return SOBRE_VACIO;
  try {
    const leido = esquemaSobre.safeParse(JSON.parse(valor));
    return leido.success ? leido.data : SOBRE_VACIO;
  } catch {
    // El resto de la fila sigue valiendo: un archivo sin nombre se abre igual.
    return SOBRE_VACIO;
  }
}

function sobreDe(fila: FilaRemota, mapeo: MapeoEntidad): SobreCifrado {
  if (mapeo.sobre === 'ninguno') return SOBRE_VACIO;
  if (mapeo.sobre !== undefined) return sobreEnColumna(fila[mapeo.sobre.enColumna]);
  return {
    // Hay tablas donde escribir es opcional: sin texto, la columna es nula.
    encryptedPayload: fila.encrypted_payload ?? '',
    encryptionVersion: fila.encryption_version ?? 1,
    keyId: fila.key_id ?? '',
    nonce: fila.nonce ?? '',
    contentHash: fila.content_hash ?? '',
  };
}

function metadatosDe(fila: FilaRemota, mapeo: MapeoEntidad): Metadatos {
  const metadatos: Record<string, ValorMetadato> = {};
  for (const columna of mapeo.columnasMetadatos) {
    const valor = fila[columna];
    if (valor !== undefined) {
      metadatos[columna] = valor;
    }
  }
  return metadatos;
}

/** Solo importa si está borrado, no cuándo: la fecha la pone el servidor. */
const BORRADO = 'borrado';

/**
 * ¿Lo que tiene el servidor es justo lo que acabamos de mandar?
 *
 * Se mira el texto **y** los datos. Con solo el texto, que otro dispositivo
 * marcara la oración como respondida parecería cosa nuestra: se daría por
 * enviado lo de aquí y no llegaría ni lo uno ni lo otro.
 */
function traeLoMismo(remota: FilaRemota, cambio: CambioSaliente, mapeo: MapeoEntidad): boolean {
  const deAqui = {
    sobre: cambio.sobre,
    metadatos: cambio.metadatos,
    eliminadoEn: cambio.operacion === 'delete' ? BORRADO : null,
  };
  const deAlli = {
    sobre: sobreDe(remota, mapeo),
    metadatos: metadatosDe(remota, mapeo),
    eliminadoEn: remota.deleted_at,
  };
  if (mapeo.sobre !== 'ninguno' && faltaElSobre(deAqui, deAlli)) return false;
  return mismaVersion(deAqui, deAlli);
}

/**
 * Un instante escrito como los de aquí. El servidor los da con otra zona y otros
 * decimales, y al ordenarlos junto a los de aquí, como texto, saldrían donde no toca.
 */
function instanteDe(valor: string | undefined): string | null {
  const instante = new Date(valor ?? '');
  return Number.isNaN(instante.getTime()) ? null : instante.toISOString();
}

function cambioEntranteDe(fila: FilaRemota, tipoEntidad: string): CambioEntrante {
  const mapeo = mapeoDe(tipoEntidad);
  // El borrado es siempre lógico: una fila con `deleted_at` es una baja que
  // los demás dispositivos deben retirar de su vista.
  const operacion: OperacionSincronizacion = fila.deleted_at !== null ? 'delete' : 'update';
  return {
    id: fila.id,
    tipoEntidad,
    operacion,
    revision: fila.sync_revision,
    version: fila.version,
    sobre: sobreDe(fila, mapeo),
    metadatos: metadatosDe(fila, mapeo),
    eliminadoEn: fila.deleted_at,
    creadoEn: instanteDe(fila.created_at),
    actualizadoEn: instanteDe(fila.updated_at),
  };
}

export interface OpcionesPuertoSupabase extends OpcionesRest {
  readonly usuarioId: string;
  /** Inyectable para que las pruebas no dependan del reloj real. */
  readonly ahora?: () => string;
}

export function crearPuertoRemotoSupabase(opciones: OpcionesPuertoSupabase): PuertoRemoto {
  const rest = crearClienteRest(opciones);
  const ahora = opciones.ahora ?? (() => new Date().toISOString());

  /**
   * Pide unas filas y, si la tabla aún no tiene las columnas del sobre, las pide sin ellas.
   *
   * No se recuerda que faltaban: la migración puede llegar en cualquier momento, y desde
   * entonces lo que se escribe ahí hay que verlo.
   */
  async function conElSobreQueHaya(
    mapeo: MapeoEntidad,
    pedir: (mapeo: MapeoEntidad) => Promise<RespuestaRest<FilaRemota>>,
  ): Promise<RespuestaRest<FilaRemota>> {
    const respuesta = await pedir(mapeo);
    if (mapeo.sobreTardio === undefined || !FALTA_UNA_COLUMNA.has(respuesta.codigo ?? '')) {
      return respuesta;
    }
    return pedir({ ...mapeo, sobre: 'ninguno' });
  }

  /** Lo mismo al escribir. Lo que sin el sobre no diría nada no sale así: espera. */
  const escribir = (
    cambio: CambioSaliente,
    pedir: (mapeo: MapeoEntidad) => Promise<RespuestaRest<FilaRemota>>,
  ): Promise<RespuestaRest<FilaRemota>> => {
    const mapeo = mapeoDe(cambio.tipoEntidad);
    const { salvoSinColumna } = mapeo.sobreTardio ?? {};
    return salvoSinColumna !== undefined && (cambio.metadatos[salvoSinColumna] ?? null) === null
      ? pedir(mapeo)
      : conElSobreQueHaya(mapeo, pedir);
  };

  function filaDe(cambio: CambioSaliente, mapeo: MapeoEntidad): Record<string, ValorMetadato> {
    const fila: Record<string, ValorMetadato> = {
      id: cambio.id,
      user_id: opciones.usuarioId,
      ...filaDeSobre(cambio.sobre, mapeo),
      last_modified_device_id: cambio.dispositivoId,
    };
    for (const columna of mapeo.columnasMetadatos) {
      const valor = cambio.metadatos[columna];
      if (valor !== undefined) {
        fila[columna] = valor;
      }
    }
    return fila;
  }

  async function leerRemota(tipoEntidad: string, id: string): Promise<FilaRemota | null> {
    const mapeo = mapeoDe(tipoEntidad);
    const respuesta = await conElSobreQueHaya(mapeo, (conCual) =>
      rest.peticion({
        metodo: 'GET',
        ruta: `/${mapeo.tabla}?id=eq.${encodeURIComponent(id)}&select=${seleccion(conCual)}`,
      }),
    );
    if (respuesta.estado >= 400) {
      throw rest.comoError(respuesta, `leer:${mapeo.tabla}`);
    }
    return respuesta.filas[0] ?? null;
  }

  /**
   * Decide qué hacer cuando una escritura no afectó a ninguna fila.
   *
   * Puede ser un conflicto real o el reenvío de algo que ya llegó: si la
   * respuesta se perdió, el motor lo reintenta y la fila remota ya trae
   * nuestro cambio. Distinguirlos importa, porque marcar un conflicto falso
   * obliga al usuario a resolver algo que nunca ocurrió.
   */
  async function desenlaceSinFilas(cambio: CambioSaliente): Promise<ResultadoCambio> {
    const mapeo = mapeoDe(cambio.tipoEntidad);
    const remota = await leerRemota(cambio.tipoEntidad, cambio.id);

    if (remota === null) {
      // Al crear, que esté duplicado y no lo encontremos significa que lo que
      // se repite no es el identificador sino otra cosa que la tabla exige
      // única. Reintentarlo daría siempre lo mismo.
      if (cambio.operacion === 'create') {
        return { estado: 'rechazado', id: cambio.id, motivo: '23505', reintentable: false };
      }
      return { estado: 'ausente', id: cambio.id };
    }

    const yaEsNuestro =
      remota.version === cambio.versionBase + 1 && traeLoMismo(remota, cambio, mapeo);

    if (yaEsNuestro) {
      return {
        estado: 'aceptado',
        id: cambio.id,
        revision: remota.sync_revision,
        version: remota.version,
        eliminadoEn: remota.deleted_at,
      };
    }

    const esUnIntentoNuestro =
      remota.version === cambio.versionBase + 1 &&
      cambio.dispositivoId !== null &&
      remota.last_modified_device_id === cambio.dispositivoId;

    if (esUnIntentoNuestro) {
      // Lo anterior sí llegó, pero no nos enteramos, y desde entonces se ha
      // editado otra vez. Es una persona escribiendo con mala cobertura, no
      // dos versiones entre las que elegir: se envía sobre lo que ya hay.
      return aplicar({
        ...cambio,
        operacion: cambio.operacion === 'delete' ? 'delete' : 'update',
        versionBase: remota.version,
        revisionBase: remota.sync_revision,
      });
    }

    return {
      estado: 'conflicto',
      id: cambio.id,
      revisionRemota: remota.sync_revision,
      versionRemota: remota.version,
      sobreRemoto: sobreDe(remota, mapeo),
      metadatosRemotos: metadatosDe(remota, mapeo),
      eliminadoRemotoEn: remota.deleted_at,
      actualizadoRemotoEn: instanteDe(remota.updated_at),
    };
  }

  /**
   * Qué hacer cuando el servidor contesta con un error.
   *
   * Si lo que no le vale es **esta fila**, se aparta y se sigue con las demás:
   * un solo registro que la tabla no admite no puede dejar sin copia el resto
   * de lo que alguien ha escrito. Queda pendiente y se vuelve a intentar.
   *
   * Todo lo demás —sesión caducada, servidor caído, demasiadas peticiones—
   * afectaría igual a los siguientes, así que corta la ronda.
   */
  function rechazoOCorte(
    respuesta: RespuestaRest<unknown>,
    cambio: CambioSaliente,
    operacion: string,
  ): ResultadoCambio {
    if (![400, 404, 409].includes(respuesta.estado)) {
      throw rest.comoError(respuesta, operacion);
    }
    return {
      estado: 'rechazado',
      id: cambio.id,
      // Solo el código: el texto de Postgres puede citar el valor.
      motivo: respuesta.codigo ?? String(respuesta.estado),
      // Ya hay otro igual: seguirá habiéndolo. Que apunte a algo que no está
      // (23503) sí puede arreglarse solo, si es que aún no ha subido.
      reintentable: respuesta.codigo !== '23505',
    };
  }

  async function aplicar(cambio: CambioSaliente): Promise<ResultadoCambio> {
    const mapeo = mapeoDe(cambio.tipoEntidad);

    if (cambio.operacion === 'create') {
      const respuesta = await escribir(cambio, (conCual) =>
        rest.peticion({
          metodo: 'POST',
          ruta: `/${mapeo.tabla}?select=${seleccion(conCual)}`,
          cuerpo: { ...filaDe(cambio, conCual), created_at: cambio.creadoEn },
          prefer: 'return=representation',
        }),
      );

      // 23505 es clave duplicada: la fila ya existe. Casi siempre es el
      // reenvío de una creación cuya respuesta se perdió.
      if (respuesta.codigo === '23505') {
        return desenlaceSinFilas(cambio);
      }
      if (respuesta.estado >= 400) {
        return rechazoOCorte(respuesta, cambio, `crear:${mapeo.tabla}`);
      }

      const fila = respuesta.filas[0];
      if (fila === undefined) {
        return desenlaceSinFilas(cambio);
      }
      return {
        estado: 'aceptado',
        id: cambio.id,
        revision: fila.sync_revision,
        version: fila.version,
        eliminadoEn: fila.deleted_at,
      };
    }

    // Actualización y borrado comparten camino: los dos son un PATCH con el
    // filtro de versión y de revisión. Lo que cambia es la marca de borrado, y va siempre:
    // sin ella, sacar algo de la papelera lo dejaría borrado en el servidor.
    // La fecha que vale es la que pone él (migración 0022).
    const respuesta = await escribir(cambio, (conCual) => {
      const cuerpo = filaDe(cambio, conCual);
      // `id` y `user_id` no se reescriben: van en el filtro y en las políticas.
      delete cuerpo.id;
      delete cuerpo.user_id;
      cuerpo.deleted_at = cambio.operacion === 'delete' ? ahora() : null;
      return rest.peticion({
        metodo: 'PATCH',
        ruta:
          `/${mapeo.tabla}?id=eq.${encodeURIComponent(cambio.id)}` +
          `&version=eq.${cambio.versionBase}&sync_revision=lte.${cambio.revisionBase}` +
          `&select=${seleccion(conCual)}`,
        cuerpo,
        prefer: 'return=representation',
      });
    });

    if (respuesta.estado >= 400) {
      return rechazoOCorte(respuesta, cambio, `actualizar:${mapeo.tabla}`);
    }

    const fila = respuesta.filas[0];
    if (fila === undefined) {
      return desenlaceSinFilas(cambio);
    }
    return {
      estado: 'aceptado',
      id: cambio.id,
      revision: fila.sync_revision,
      version: fila.version,
      eliminadoEn: fila.deleted_at,
    };
  }

  /**
   * Hasta dónde se puede leer: lo último que el servidor ya tenía **antes** de empezar.
   *
   * Cada tabla se lee en su propia petición. Si mientras tanto otro teléfono escribe en
   * una que ya se leyó y en otra que aún no, esta traería una revisión mayor y el cursor
   * pasaría por delante de la primera, que ya no bajaría nunca. Lo que llegue después de
   * este tope se deja para la ronda siguiente.
   *
   * Que no pueda aparecer más tarde una revisión menor lo asegura el servidor, que las da
   * en orden a cada persona (migración 0033).
   */
  async function ultimaRevision(tabla: string): Promise<number> {
    const respuesta = await rest.peticion<Pick<FilaPurga, 'revision'>>({
      metodo: 'GET',
      ruta: `/${tabla}?select=revision&order=revision.desc&limit=1`,
    });
    if (respuesta.estado === 404 && tabla === TABLA_DE_PURGAS) return 0;
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, `tope:${tabla}`);
    return respuesta.filas[0]?.revision ?? 0;
  }

  interface Tramo {
    readonly desdeRevision: number;
    readonly hasta: number;
    readonly limite: number;
  }

  /** Lo purgado desde la última vez. */
  async function descargarPurgas({
    desdeRevision,
    hasta,
    limite,
  }: Tramo): Promise<readonly CambioEntrante[]> {
    const respuesta = await rest.peticion<FilaPurga>({
      metodo: 'GET',
      ruta:
        `/${TABLA_DE_PURGAS}?revision=gt.${desdeRevision}&revision=lte.${hasta}` +
        `&select=entity_type,entity_id,revision&order=revision.asc&limit=${limite}`,
    });
    // La tabla es posterior a la aplicación (migración 0022). Mientras no esté
    // no se ha purgado nada, y por eso no se puede dejar de sincronizar.
    if (respuesta.estado === 404) return [];
    if (respuesta.estado >= 400) {
      throw rest.comoError(respuesta, `descargar:${TABLA_DE_PURGAS}`);
    }
    return respuesta.filas.map((fila) => ({
      id: fila.entity_id,
      tipoEntidad: fila.entity_type,
      operacion: 'purge',
      revision: fila.revision,
      version: 0,
      sobre: null,
      metadatos: {},
      eliminadoEn: null,
      creadoEn: null,
      actualizadoEn: null,
    }));
  }

  return {
    referencias: REFERENCIAS,
    adjuntos: ADJUNTOS,
    sinSobre: SIN_SOBRE,

    async enviar(cambios) {
      // En serie y en el orden que da el motor: eliminar, actualizar, crear.
      // En paralelo, dos cambios de la misma entidad podrían aplicarse al
      // revés y resucitar algo que el usuario había borrado.
      const resultados: ResultadoCambio[] = [];
      for (const cambio of cambios) {
        resultados.push(await aplicar(cambio));
      }
      return resultados;
    },

    async descargar({ desdeRevision, limite }) {
      const hasta = Math.max(
        ...(await Promise.all([ultimaRevision(TABLA_DE_CAMBIOS), ultimaRevision(TABLA_DE_PURGAS)])),
      );
      // Lo más habitual: no hay nada nuevo, y no hace falta preguntar tabla por tabla.
      if (hasta <= desdeRevision) return { cambios: [], revisionFinal: desdeRevision };

      // Se pide `limite` de cada tabla y luego se recorta la unión. Como cada
      // consulta trae las revisiones más bajas de su tabla, el prefijo global
      // más bajo está necesariamente dentro de lo descargado.
      const porTabla = await Promise.all([
        ...Object.entries(MAPEO_ENTIDADES).map(async ([tipoEntidad, mapeo]) => {
          const respuesta = await conElSobreQueHaya(mapeo, (conCual) =>
            rest.peticion({
              metodo: 'GET',
              ruta:
                `/${mapeo.tabla}?sync_revision=gt.${desdeRevision}&sync_revision=lte.${hasta}` +
                `&select=${seleccion(conCual)}&order=sync_revision.asc&limit=${limite}`,
              limiteMs: configuracion.red.limiteDeLoteMs,
            }),
          );
          if (respuesta.estado === 404 && mapeo.puedeFaltar === true) return [];
          if (respuesta.estado >= 400) {
            throw rest.comoError(respuesta, `descargar:${mapeo.tabla}`);
          }
          return respuesta.filas.map((fila) => cambioEntranteDe(fila, tipoEntidad));
        }),
        descargarPurgas({ desdeRevision, hasta, limite }),
      ]);

      const cambios = porTabla
        .flat()
        .sort((a, b) => a.revision - b.revision)
        .slice(0, limite);

      // Un lote sin llenar trae todo lo que había hasta el tope. Lo que falte para llegar a
      // él es de algo que esta versión no conoce, o que se cambió otra vez después.
      const ultimo = cambios.length < limite ? undefined : cambios[cambios.length - 1];
      return { cambios, revisionFinal: ultimo?.revision ?? hasta };
    },
  };
}
