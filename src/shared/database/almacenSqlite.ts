// Persistencia local sobre SQLite.
//
// Es la implementación que se usa en el dispositivo: sin ella, todo lo que
// el usuario escribe desaparecería al cerrar la aplicación.
//
// ── Qué guarda y qué no ───────────────────────────────────────────────────
//
// La base local almacena exactamente lo mismo que el servidor: el sobre ya
// cifrado y los metadatos no sensibles que hacen falta para indexar y
// sincronizar. El contenido del usuario nunca llega aquí en claro.
//
// Hay dos cosas que no salen de ahí, y también van en su sobre: las descargas,
// que son contenido público bajado para leerlo sin conexión, y los borradores,
// que son lo que se estaba escribiendo. Ver `Descarga` y `BorradorLocal`.
//
// El Documento 7 pide además que la base local esté cifrada por completo.
// Todavía no lo está: los metadatos (fechas, estados, tipo de entrada) quedan
// legibles para quien tenga acceso al sistema de archivos de un dispositivo
// comprometido. Es el mismo conjunto que ya ve el servidor, de modo que no
// amplía lo que se sabe del usuario. `expo-sqlite` trae SQLCipher, pero hay que
// encenderlo al compilar y pasar a cifrada la base de quien ya tenga la
// aplicación: está explicado en docs/auditoria-fase-3.md.
import type { EjecutorSql, ValorSql } from './ejecutorSql';
import type {
  AlmacenLocal,
  BorradorLocal,
  ConflictoLocal,
  Descarga,
  EstadoSincronizacion,
  Metadatos,
  RegistroLocal,
  VersionRegistro,
} from './tipos';

const ESQUEMA = `
create table if not exists registros (
  tipo_entidad     text    not null,
  id               text    not null,
  usuario_id       text    not null,
  sobre            text    not null,
  metadatos        text    not null,
  version          integer not null,
  revision_remota  integer not null,
  estado           text    not null,
  creado_en        text    not null,
  actualizado_en   text    not null,
  eliminado_en     text,
  dispositivo_id   text,
  base             text,
  se_fue_con       text,
  primary key (tipo_entidad, id)
);

create index if not exists registros_pendientes_idx
  on registros (estado, actualizado_en);
create index if not exists registros_listado_idx
  on registros (tipo_entidad, eliminado_en, actualizado_en);

create table if not exists conflictos (
  id              text primary key,
  usuario_id      text    not null,
  tipo_entidad    text    not null,
  entidad_id      text    not null,
  version_local   integer not null,
  version_remota  integer not null,
  sobre_local     text    not null,
  sobre_remoto    text    not null,
  creado_en       text    not null,
  metadatos_remotos text,
  eliminado_remoto_en text,
  actualizado_remoto_en text,
  otra_de_aqui    text
);

create index if not exists conflictos_entidad_idx
  on conflictos (tipo_entidad, entidad_id);

create table if not exists descargas (
  usuario_id     text not null,
  tipo           text not null,
  id             text not null,
  sobre          text not null,
  descargado_en  text not null,
  primary key (usuario_id, tipo, id)
);

create table if not exists borradores (
  usuario_id   text not null,
  tipo         text not null,
  clave        text not null,
  sobre        text not null,
  guardado_en  text not null,
  primary key (usuario_id, tipo, clave)
);

create table if not exists meta (
  clave text primary key,
  valor text not null
);
`;

/** Las que no estaban en la primera versión. Ver `ponerAlDia`. */
const COLUMNAS_NUEVAS = [
  ['conflictos', 'metadatos_remotos'],
  ['conflictos', 'eliminado_remoto_en'],
  ['conflictos', 'actualizado_remoto_en'],
  ['conflictos', 'otra_de_aqui'],
  ['registros', 'base'],
  ['registros', 'se_fue_con'],
] as const;

/** En esa columna, que se quitó suelto. Vacía es que no se sabe. */
const SUELTO = '';

/** Antes de distinguir cuentas había un solo cursor para todo el teléfono. */
const CLAVE_CURSOR_ANTIGUA = 'cursor_sincronizacion';

/**
 * Prioridad de envío en SQL, equivalente a la del almacén en memoria.
 *
 * Se resuelve en la consulta y no en JavaScript para no traer a memoria toda
 * la cola solo para ordenarla.
 */
const ORDEN_ENVIO = `
  case estado
    when 'eliminado'  then 0
    when 'modificado' then 1
    when 'nuevo'      then 2
    when 'pendiente'  then 3
    else 99
  end
`;

interface FilaRegistro {
  readonly tipo_entidad: string;
  readonly id: string;
  readonly usuario_id: string;
  readonly sobre: string;
  readonly metadatos: string;
  readonly version: number;
  readonly revision_remota: number;
  readonly estado: string;
  readonly creado_en: string;
  readonly actualizado_en: string;
  readonly eliminado_en: string | null;
  readonly dispositivo_id: string | null;
  readonly base: string | null;
  readonly se_fue_con: string | null;
}

interface FilaConflicto {
  readonly id: string;
  readonly usuario_id: string;
  readonly tipo_entidad: string;
  readonly entidad_id: string;
  readonly version_local: number;
  readonly version_remota: number;
  readonly sobre_local: string;
  readonly sobre_remoto: string;
  readonly creado_en: string;
  readonly metadatos_remotos: string | null;
  readonly eliminado_remoto_en: string | null;
  readonly actualizado_remoto_en: string | null;
  readonly otra_de_aqui: string | null;
}

interface FilaBorrador {
  readonly tipo: string;
  readonly clave: string;
  readonly sobre: string;
  readonly guardado_en: string;
}

interface FilaDescarga {
  readonly tipo: string;
  readonly id: string;
  readonly sobre: string;
  readonly descargado_en: string;
}

function aDescarga(fila: FilaDescarga): Descarga {
  return {
    tipo: fila.tipo,
    id: fila.id,
    sobre: JSON.parse(fila.sobre) as Descarga['sobre'],
    descargadoEn: fila.descargado_en,
  };
}

function aRegistro(fila: FilaRegistro): RegistroLocal {
  return {
    id: fila.id,
    usuarioId: fila.usuario_id,
    tipoEntidad: fila.tipo_entidad,
    sobre: JSON.parse(fila.sobre) as RegistroLocal['sobre'],
    metadatos: JSON.parse(fila.metadatos) as RegistroLocal['metadatos'],
    version: fila.version,
    revisionRemota: fila.revision_remota,
    estado: fila.estado as EstadoSincronizacion,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
    eliminadoEn: fila.eliminado_en,
    dispositivoId: fila.dispositivo_id,
    ...(fila.base === null ? {} : { base: JSON.parse(fila.base) as VersionRegistro }),
    ...(fila.se_fue_con === null
      ? {}
      : { seFueCon: fila.se_fue_con === SUELTO ? null : fila.se_fue_con }),
  };
}

function aConflicto(fila: FilaConflicto): ConflictoLocal {
  return {
    id: fila.id,
    usuarioId: fila.usuario_id,
    tipoEntidad: fila.tipo_entidad,
    entidadId: fila.entidad_id,
    versionLocal: fila.version_local,
    versionRemota: fila.version_remota,
    sobreLocal: JSON.parse(fila.sobre_local) as ConflictoLocal['sobreLocal'],
    sobreRemoto: JSON.parse(fila.sobre_remoto) as ConflictoLocal['sobreRemoto'],
    ...(fila.metadatos_remotos === null
      ? {}
      : { metadatosRemotos: JSON.parse(fila.metadatos_remotos) as Metadatos }),
    ...(fila.eliminado_remoto_en === null ? {} : { eliminadoRemotoEn: fila.eliminado_remoto_en }),
    ...(fila.actualizado_remoto_en === null
      ? {}
      : { actualizadoRemotoEn: fila.actualizado_remoto_en }),
    ...(fila.otra_de_aqui === null ? {} : { otraDeAqui: true as const }),
    creadoEn: fila.creado_en,
  };
}

/**
 * Pone al día una base creada por una versión anterior.
 *
 * `create table if not exists` no toca una tabla que ya existe, así que una
 * columna nueva hay que añadirla aparte.
 */
async function ponerAlDia(ejecutor: EjecutorSql): Promise<void> {
  for (const [tabla, columna] of COLUMNAS_NUEVAS) {
    const columnas = await ejecutor.todos<{ name: string }>(`pragma table_info(${tabla})`);
    if (!columnas.some(({ name }) => name === columna)) {
      await ejecutor.ejecutar(`alter table ${tabla} add column ${columna} text`);
    }
  }
  // No se sabe de qué cuenta era. Sin él se vuelve a pedir todo una vez, y lo
  // que ya se tenía se reconoce por su revisión y no cambia.
  await ejecutor.correr('delete from meta where clave = ?', [CLAVE_CURSOR_ANTIGUA]);
}

/**
 * El almacén de **una** cuenta.
 *
 * En un teléfono pueden entrar varias personas y el archivo es el mismo. Todo
 * lo que se lee, se sube o se borra aquí es de `usuarioId`: sin ese filtro, lo
 * que alguien dejó sin sincronizar se subía a la cuenta de quien entrara
 * después, y esa persona no recibía lo suyo porque el cursor iba por el de la
 * anterior.
 *
 * `tiposQueSeBajan` son los que conoce esta versión de la aplicación. El cursor es uno para
 * todos: hasta dónde se ha leído **de ellos**. Con uno más, lo que otro teléfono hubiera
 * escrito de ese tipo quedaría por detrás y no bajaría nunca. Por eso, si cambian, se
 * vuelve a pedir todo una vez: lo que ya se tenía se reconoce por su revisión y no cambia.
 */
export async function crearAlmacenSqlite(
  ejecutor: EjecutorSql,
  usuarioId: string,
  tiposQueSeBajan: readonly string[] = [],
): Promise<AlmacenLocal> {
  await ejecutor.ejecutar(ESQUEMA);
  await ponerAlDia(ejecutor);

  const claveCursorSinTipos = `cursor:${usuarioId}`;
  const claveTrajoTodo = `trajoTodo:${usuarioId}`;
  const claveCursor = [claveCursorSinTipos, ...[...tiposQueSeBajan].sort()].join(':');

  return {
    async guardar(registro) {
      const parametros: readonly ValorSql[] = [
        registro.tipoEntidad,
        registro.id,
        registro.usuarioId,
        JSON.stringify(registro.sobre),
        JSON.stringify(registro.metadatos),
        registro.version,
        registro.revisionRemota,
        registro.estado,
        registro.creadoEn,
        registro.actualizadoEn,
        registro.eliminadoEn,
        registro.dispositivoId,
        registro.base === undefined ? null : JSON.stringify(registro.base),
        registro.seFueCon === undefined ? null : (registro.seFueCon ?? SUELTO),
      ];

      // Un mismo registro se guarda muchas veces según avanza su estado, así
      // que la escritura es idempotente por clave y no genera duplicados.
      await ejecutor.correr(
        `insert into registros (
           tipo_entidad, id, usuario_id, sobre, metadatos, version,
           revision_remota, estado, creado_en, actualizado_en, eliminado_en, dispositivo_id,
           base, se_fue_con
         ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict (tipo_entidad, id) do update set
           usuario_id      = excluded.usuario_id,
           sobre           = excluded.sobre,
           metadatos       = excluded.metadatos,
           version         = excluded.version,
           revision_remota = excluded.revision_remota,
           estado          = excluded.estado,
           creado_en       = excluded.creado_en,
           actualizado_en  = excluded.actualizado_en,
           eliminado_en    = excluded.eliminado_en,
           dispositivo_id  = excluded.dispositivo_id,
           base            = excluded.base,
           se_fue_con      = excluded.se_fue_con`,
        parametros,
      );
    },

    async obtener(tipoEntidad, id) {
      const fila = await ejecutor.primero<FilaRegistro>(
        'select * from registros where tipo_entidad = ? and id = ? and usuario_id = ?',
        [tipoEntidad, id, usuarioId],
      );
      return fila === null ? null : aRegistro(fila);
    },

    async listar(tipoEntidad, opciones) {
      const incluirEliminados = opciones?.incluirEliminados ?? false;
      const filas = await ejecutor.todos<FilaRegistro>(
        `select * from registros
          where tipo_entidad = ? and usuario_id = ?
            ${incluirEliminados ? '' : 'and eliminado_en is null'}
            and actualizado_en >= ?
          order by actualizado_en desc`,
        [tipoEntidad, usuarioId, opciones?.desde ?? ''],
      );
      return filas.map(aRegistro);
    },

    async listarEliminados() {
      const filas = await ejecutor.todos<FilaRegistro>(
        `select * from registros
          where eliminado_en is not null and usuario_id = ?
          order by eliminado_en desc`,
        [usuarioId],
      );
      return filas.map(aRegistro);
    },

    async listarDetenidos() {
      const filas = await ejecutor.todos<FilaRegistro>(
        `select * from registros
          where estado = 'conflicto' and usuario_id = ?
          order by actualizado_en asc`,
        [usuarioId],
      );
      return filas.map(aRegistro);
    },

    async quitar(tipoEntidad, id) {
      await ejecutor.correr(
        'delete from registros where tipo_entidad = ? and id = ? and usuario_id = ?',
        [tipoEntidad, id, usuarioId],
      );
      await ejecutor.correr(
        'delete from conflictos where tipo_entidad = ? and entidad_id = ? and usuario_id = ?',
        [tipoEntidad, id, usuarioId],
      );
    },

    async pendientesDeEnvio() {
      const filas = await ejecutor.todos<FilaRegistro>(
        `select * from registros
          where estado in ('eliminado', 'modificado', 'nuevo', 'pendiente')
            and usuario_id = ?
          order by ${ORDEN_ENVIO} asc, actualizado_en asc`,
        [usuarioId],
      );
      return filas.map(aRegistro);
    },

    async guardarConflicto(conflicto) {
      await ejecutor.correr(
        `insert into conflictos (
           id, usuario_id, tipo_entidad, entidad_id, version_local,
           version_remota, sobre_local, sobre_remoto, creado_en, metadatos_remotos,
           eliminado_remoto_en, actualizado_remoto_en, otra_de_aqui
         ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict (id) do update set
           version_local     = excluded.version_local,
           version_remota    = excluded.version_remota,
           sobre_local       = excluded.sobre_local,
           sobre_remoto      = excluded.sobre_remoto,
           metadatos_remotos = excluded.metadatos_remotos,
           eliminado_remoto_en = excluded.eliminado_remoto_en,
           actualizado_remoto_en = excluded.actualizado_remoto_en,
           otra_de_aqui = excluded.otra_de_aqui`,
        [
          conflicto.id,
          conflicto.usuarioId,
          conflicto.tipoEntidad,
          conflicto.entidadId,
          conflicto.versionLocal,
          conflicto.versionRemota,
          JSON.stringify(conflicto.sobreLocal),
          JSON.stringify(conflicto.sobreRemoto),
          conflicto.creadoEn,
          conflicto.metadatosRemotos === undefined
            ? null
            : JSON.stringify(conflicto.metadatosRemotos),
          conflicto.eliminadoRemotoEn ?? null,
          conflicto.actualizadoRemotoEn ?? null,
          conflicto.otraDeAqui === true ? 'si' : null,
        ],
      );
    },

    async listarConflictos() {
      const filas = await ejecutor.todos<FilaConflicto>(
        'select * from conflictos where usuario_id = ? order by creado_en asc',
        [usuarioId],
      );
      return filas.map(aConflicto);
    },

    async eliminarConflicto(id) {
      await ejecutor.correr('delete from conflictos where id = ?', [id]);
    },

    async leerCursorSincronizacion() {
      const fila = await ejecutor.primero<{ valor: string }>(
        'select valor from meta where clave = ?',
        [claveCursor],
      );
      return fila === null ? 0 : Number(fila.valor);
    },

    async escribirCursorSincronizacion(revision) {
      // El cursor nunca retrocede: si dos sincronizaciones se solapan, la más
      // atrasada no debe provocar que se vuelvan a pedir cambios ya vistos.
      await ejecutor.correr(
        `insert into meta (clave, valor) values (?, ?)
         on conflict (clave) do update set
           valor = case
             when cast(excluded.valor as integer) > cast(meta.valor as integer)
               then excluded.valor
             else meta.valor
           end`,
        [claveCursor, String(revision)],
      );
    },

    async seTrajoTodo() {
      const fila = await ejecutor.primero<{ valor: string }>(
        'select valor from meta where clave = ?',
        [claveTrajoTodo],
      );
      return fila !== null;
    },

    async anotarQueSeTrajoTodo() {
      await ejecutor.correr('insert or ignore into meta (clave, valor) values (?, ?)', [
        claveTrajoTodo,
        'si',
      ]);
    },

    async guardarDescargas(descargas) {
      if (descargas.length === 0) return;
      // La cuenta va en la clave: dos personas pueden seguir el mismo plan en
      // el mismo teléfono, y cada copia solo la abre quien la bajó.
      await ejecutor.correr(
        // Una sola sentencia: SQLite la aplica entera o no la aplica.
        `insert into descargas (usuario_id, tipo, id, sobre, descargado_en)
         values ${descargas.map(() => '(?, ?, ?, ?, ?)').join(', ')}
         on conflict (usuario_id, tipo, id) do update set
           sobre         = excluded.sobre,
           descargado_en = excluded.descargado_en`,
        descargas.flatMap((descarga) => [
          usuarioId,
          descarga.tipo,
          descarga.id,
          JSON.stringify(descarga.sobre),
          descarga.descargadoEn,
        ]),
      );
    },

    async obtenerDescarga(tipo, id) {
      const fila = await ejecutor.primero<FilaDescarga>(
        `select tipo, id, sobre, descargado_en from descargas
          where usuario_id = ? and tipo = ? and id = ?`,
        [usuarioId, tipo, id],
      );
      return fila === null ? null : aDescarga(fila);
    },

    async listarDescargas(tipo) {
      const filas = await ejecutor.todos<FilaDescarga>(
        `select tipo, id, sobre, descargado_en from descargas
          where usuario_id = ? and tipo = ?`,
        [usuarioId, tipo],
      );
      return filas.map(aDescarga);
    },

    async quitarDescargas(cuales) {
      if (cuales.length === 0) return;
      const condiciones = cuales.map(({ id }) =>
        id === undefined ? 'tipo = ?' : '(tipo = ? and id = ?)',
      );
      await ejecutor.correr(
        `delete from descargas where usuario_id = ? and (${condiciones.join(' or ')})`,
        [usuarioId, ...cuales.flatMap(({ tipo, id }) => (id === undefined ? [tipo] : [tipo, id]))],
      );
    },

    async guardarBorrador(borrador) {
      await ejecutor.correr(
        `insert into borradores (usuario_id, tipo, clave, sobre, guardado_en)
         values (?, ?, ?, ?, ?)
         on conflict (usuario_id, tipo, clave) do update set
           sobre       = excluded.sobre,
           guardado_en = excluded.guardado_en`,
        [
          usuarioId,
          borrador.tipo,
          borrador.clave,
          JSON.stringify(borrador.sobre),
          borrador.guardadoEn,
        ],
      );
    },

    async obtenerBorrador(tipo, clave) {
      const fila = await ejecutor.primero<FilaBorrador>(
        `select tipo, clave, sobre, guardado_en from borradores
          where usuario_id = ? and tipo = ? and clave = ?`,
        [usuarioId, tipo, clave],
      );
      return fila === null
        ? null
        : {
            tipo: fila.tipo,
            clave: fila.clave,
            sobre: JSON.parse(fila.sobre) as BorradorLocal['sobre'],
            guardadoEn: fila.guardado_en,
          };
    },

    async listarBorradores() {
      const filas = await ejecutor.todos<Omit<FilaBorrador, 'sobre'>>(
        `select tipo, clave, guardado_en from borradores
          where usuario_id = ? order by guardado_en desc`,
        [usuarioId],
      );
      return filas.map((fila) => ({
        tipo: fila.tipo,
        clave: fila.clave,
        guardadoEn: fila.guardado_en,
      }));
    },

    async quitarBorrador(tipo, clave) {
      await ejecutor.correr(
        'delete from borradores where usuario_id = ? and tipo = ? and clave = ?',
        [usuarioId, tipo, clave],
      );
    },

    async vaciar() {
      await ejecutor.correr('delete from registros where usuario_id = ?', [usuarioId]);
      await ejecutor.correr('delete from conflictos where usuario_id = ?', [usuarioId]);
      await ejecutor.correr('delete from descargas where usuario_id = ?', [usuarioId]);
      await ejecutor.correr('delete from borradores where usuario_id = ?', [usuarioId]);
      // También los que dejaron las versiones anteriores, que conocían otros tipos.
      await ejecutor.correr("delete from meta where clave = ? or instr(clave, ? || ':') = 1", [
        claveCursorSinTipos,
        claveCursorSinTipos,
      ]);
    },
  };
}
