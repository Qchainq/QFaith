// Un PostgREST mínimo: lo justo para probar juntos el motor, SQLite y el puerto.
//
// Imita lo que del servidor de verdad importa para sincronizar: versión y revisión que pone
// él, su bitácora de cambios, y que nada puede apuntar a algo que no tiene. No sustituye a
// las pruebas de `supabase/tests`, que corren contra PostgreSQL.
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import type { EjecutorSql } from '@shared/database/ejecutorSql';
import type { RegistroLocal } from '@shared/database/tipos';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';

import { crearPuertoRemotoSupabase, TIPOS_SINCRONIZADOS } from '../puertoRemotoSupabase';

export const USUARIO = '11111111-1111-4111-8111-111111111111';
const LLAVE = '33333333-3333-4333-8333-333333333333';

export const idDe = (n: number): string => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;

export const sobreDe = (texto: string): SobreCifrado => ({
  encryptedPayload: texto,
  encryptionVersion: 1,
  keyId: LLAVE,
  nonce: `n-${texto}`,
  contentHash: texto,
});

/** Una fila como la que habría dejado otro teléfono. */
export const filaDe = (n: number, texto: string, otros: Record<string, unknown> = {}) => ({
  id: idDe(n),
  encrypted_payload: texto,
  encryption_version: 1,
  key_id: LLAVE,
  nonce: 'n',
  content_hash: texto,
  last_modified_device_id: null,
  ...otros,
});

type Fila = Readonly<Record<string, unknown>> & { readonly id: string; readonly version: number };

/** Qué columnas apuntan a algo que tiene que estar antes. */
const AJENAS: Readonly<Record<string, readonly [columna: string, tabla: string]>> = {
  memorials: ['prayer_id', 'prayers'],
  prayer_updates: ['prayer_id', 'prayers'],
  habit_logs: ['habit_id', 'habits'],
  sermon_actions: ['sermon_note_id', 'sermon_notes'],
  sermon_notes: ['sermon_id', 'sermons'],
  reading_progress: ['user_plan_id', 'user_reading_plans'],
  bible_highlights: ['translation_id', 'bible_translations'],
};

const responder = (estado: number, cuerpo: unknown): Response =>
  ({ status: estado, text: async () => JSON.stringify(cuerpo) }) as Response;

const CONDICIONES: Readonly<Record<string, (valor: unknown, limite: string) => boolean>> = {
  eq: (valor, limite) => String(valor) === limite,
  gt: (valor, limite) => Number(valor) > Number(limite),
  lte: (valor, limite) => Number(valor) <= Number(limite),
};

function cumple(fila: Readonly<Record<string, unknown>>, filtros: URLSearchParams): boolean {
  return [...filtros].every(([columna, filtro]) => {
    if (['select', 'order', 'limit'].includes(columna)) return true;
    const [condicion = '', ...limite] = filtro.split('.');
    return CONDICIONES[condicion]?.(fila[columna], limite.join('.')) === true;
  });
}

export function crearPostgrestEnMemoria(antesDeLeer: (tabla: string) => void = () => undefined) {
  const tablas = new Map<string, Map<string, Fila>>();
  /** Las que todavía no ha puesto ninguna migración: `tabla.columna`. */
  const faltan = new Set<string>();
  const bitacora: { readonly revision: number }[] = [];
  const de = (tabla: string): Map<string, Fila> => {
    const filas = tablas.get(tabla) ?? new Map<string, Fila>();
    tablas.set(tabla, filas);
    return filas;
  };

  const escribir = (tabla: string, fila: Record<string, unknown> & { id: string }): Fila => {
    const antes = de(tabla).get(fila.id);
    const revision = bitacora.length + 1;
    bitacora.push({ revision });
    const nueva: Fila = {
      deleted_at: null,
      created_at: '2026-08-01T00:00:00Z',
      updated_at: '2026-08-01T00:00:00Z',
      ...antes,
      ...fila,
      version: (antes?.version ?? 0) + 1,
      sync_revision: revision,
    };
    de(tabla).set(fila.id, nueva);
    return nueva;
  };

  /** Cumple su plazo en la papelera: se va, y queda el aviso. */
  const purgar = (tabla: string, id: string): void => {
    de(tabla).delete(id);
    const revision = bitacora.length + 1;
    bitacora.push({ revision });
    const aviso = { id, version: 1, entity_type: tabla, entity_id: id, revision };
    de('purged_records').set(`${tabla}:${id}`, aviso);
  };

  const leFaltaAQuienApunta = (tabla: string, fila: Record<string, unknown>): boolean => {
    const [columna, otra] = AJENAS[tabla] ?? [];
    const apunta = columna === undefined ? null : (fila[columna] ?? null);
    return otra !== undefined && apunta !== null && !de(otra).has(String(apunta));
  };

  const transporte = (async (direccion: string, peticion: RequestInit) => {
    const { pathname, searchParams } = new URL(direccion);
    const tabla = pathname.split('/').at(-1) ?? '';
    const pedidas = (searchParams.get('select') ?? '').split(',');
    const alguna = (columnas: readonly string[]): boolean =>
      columnas.some((columna) => faltan.has(`${tabla}.${columna}`));

    if (peticion.method === 'GET') {
      if (alguna(pedidas)) return responder(400, { code: '42703' });
      // Cada tabla se lee en su propio momento: entre una y otra puede escribir otro.
      antesDeLeer(tabla);
      const filas: readonly Readonly<Record<string, unknown>>[] =
        tabla === 'sync_change_log' ? bitacora : [...de(tabla).values()];
      const [orden = 'id', sentido] = (searchParams.get('order') ?? 'id.asc').split('.');
      return responder(
        200,
        filas
          .filter((fila) => cumple(fila, searchParams))
          .sort((a, b) => (Number(a[orden]) - Number(b[orden])) * (sentido === 'desc' ? -1 : 1))
          .slice(0, Number(searchParams.get('limit') ?? filas.length)),
      );
    }

    const cuerpo = JSON.parse(String(peticion.body)) as Record<string, unknown>;
    if (alguna(Object.keys(cuerpo))) return responder(400, { code: 'PGRST204' });
    if (alguna(pedidas)) return responder(400, { code: '42703' });
    const falta = leFaltaAQuienApunta(tabla, cuerpo);
    if (peticion.method === 'POST') {
      const id = String(cuerpo.id);
      if (de(tabla).has(id)) return responder(409, { code: '23505' });
      if (falta) return responder(409, { code: '23503' });
      return responder(201, [escribir(tabla, { ...cuerpo, id })]);
    }
    const tocada = [...de(tabla).values()].find((fila) => cumple(fila, searchParams));
    // Como Postgres: si no hay fila que cambiar, no hay nada que comprobar.
    if (tocada !== undefined && falta) return responder(409, { code: '23503' });
    return responder(
      200,
      tocada === undefined ? [] : [escribir(tabla, { ...cuerpo, id: tocada.id })],
    );
  }) as unknown as typeof fetch;

  return { transporte, escribir, purgar, de, faltan };
}

/** Un teléfono de verdad en todo menos en la red. */
export async function crearAparato({
  transporte,
  tipos = TIPOS_SINCRONIZADOS,
  ejecutor = crearEjecutorNodeSqlite(),
  ahora = () => new Date().toISOString(),
  alQuitar,
}: {
  readonly transporte: typeof fetch;
  /** Los que conoce la versión instalada. */
  readonly tipos?: readonly string[];
  /** El mismo, para seguir con la base de antes. */
  readonly ejecutor?: EjecutorSql;
  readonly ahora?: () => string;
  readonly alQuitar?: (registro: RegistroLocal) => Promise<void>;
}) {
  const almacen = await crearAlmacenSqlite(ejecutor, USUARIO, tipos);
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: crearPuertoRemotoSupabase({
      transporte,
      proveerToken: async () => 'token',
      url: 'https://proyecto.invalid',
      claveAnonima: 'clave',
      usuarioId: USUARIO,
    }),
    usuarioId: USUARIO,
    dispositivoId: 'movil',
    ahora,
    ...(alQuitar === undefined ? {} : { alQuitar }),
  });
  return { almacen, motor };
}
