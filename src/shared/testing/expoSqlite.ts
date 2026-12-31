// `expo-sqlite` para las pruebas, sobre el SQLite que trae Node, que es el mismo motor: así
// montar la aplicación ejercita el SQL de verdad en lugar de devolver respuestas preparadas.
//
//   let mockBase: DatabaseSync;
//   jest.mock('expo-sqlite', () =>
//     jest.requireActual('@shared/testing/expoSqlite').expoSqliteSobre(() => mockBase));
//
// La base es la misma cada vez que se abre, como el archivo de un teléfono. El de Node no
// cifra: solo dice que sabe, porque sin eso la aplicación no la abriría. Cómo se abre la
// cifrada se prueba en `baseCifrada.test.ts`.
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';

export function expoSqliteSobre(laBase: () => DatabaseSync) {
  const base = {
    execAsync: async (sql: string) =>
      // `journal_mode = WAL` no aplica a una base en memoria.
      laBase().exec(sql.replace(/pragma journal_mode = WAL;?/i, '')),
    runAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      laBase()
        .prepare(sql)
        .run(...valores),
    getAllAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      laBase()
        .prepare(sql)
        .all(...valores),
    getFirstAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      sql === 'pragma cipher_version'
        ? { cipher_version: 'de prueba' }
        : (laBase()
            .prepare(sql)
            .get(...valores) ?? null),
    closeAsync: async () => undefined,
  };
  return { defaultDatabaseDirectory: '/mock/document/SQLite', openDatabaseAsync: async () => base };
}
