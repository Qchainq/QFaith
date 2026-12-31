// Un teléfono con la base de la aplicación, al que se le puede cerrar en cualquier momento.
//
// El disco es una carpeta de verdad y SQLite, el de Node: lo que se queda en el `-wal` al
// cerrar de golpe se queda de verdad. Lo que Node no trae es SQLCipher. Aquí se imita lo que se
// ve desde fuera: un archivo que no empieza como los de SQLite y que solo se abre con su
// clave. No cifra nada. Las órdenes de verdad se comprobaron con la librería que va dentro de
// la aplicación (`docs/auditoria-fase-3.md`).
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { PiezasDeLaBase } from '@shared/database/baseCifrada';
import type { EjecutorSql, ValorSql } from '@shared/database/ejecutorSql';

/** Lo que ve quien estaba esperando algo cuando se cierra la aplicación. */
export class SeCerro extends Error {}

const EN_CLARO = 'SQLite format 3\0';
const NO_ES_UNA_BASE = 'Error code 26: file is not a database';

interface Cifrado {
  readonly clave: string;
  readonly contenido: string;
}

/** Aquí se cierra la aplicación, no se va la luz. */
const sinEsperarAlDisco = (base: DatabaseSync): DatabaseSync => {
  base.exec('pragma synchronous = off');
  return base;
};

export interface Averias {
  /** Se cierra al llegar a este paso, sin darlo. */
  cerrarEn?: number;
  /** Ese paso falla, una vez, y la aplicación sigue. */
  fallarEn?: number;
  /** Compilada sin SQLCipher. */
  sinCifrado?: boolean;
  /** La copia sale con una fila de menos. */
  copiaCorta?: boolean;
  /** Lo que dice `cipher_integrity_check`. */
  paginasRotas?: number;
  /** El almacén seguro no contesta. */
  sinLlavero?: boolean;
}

export function crearTelefono() {
  const carpeta = mkdtempSync(join(tmpdir(), 'qfaith-base-'));
  const taller = mkdtempSync(join(tmpdir(), 'qfaith-taller-'));
  const llavero: { clave: string | null; hechas: number } = { clave: null, hechas: 0 };
  let enElTaller = 0;

  const ruta = (nombre: string): string => join(carpeta, nombre);
  const comienzo = (donde: string): string =>
    existsSync(donde) ? readFileSync(donde).subarray(0, 16).toString('latin1') : '';

  /** Cierra bases como si se fuera la luz: en el disco queda lo que había. */
  const cerrarDeGolpe = (bases: Iterable<DatabaseSync>): void => {
    const foto = mkdtempSync(join(taller, 'foto-'));
    const habia = readdirSync(carpeta);
    for (const nombre of habia) copyFileSync(ruta(nombre), join(foto, nombre));
    for (const base of bases) base.close();
    for (const nombre of readdirSync(carpeta)) rmSync(ruta(nombre));
    for (const nombre of habia) copyFileSync(join(foto, nombre), ruta(nombre));
  };

  /** La aplicación abierta una vez. Al cerrarse, nada de lo suyo vuelve a contestar. */
  const abrirAplicacion = (averias: Averias = {}) => {
    const pasos: string[] = [];
    const enElDisco = new Set<DatabaseSync>();
    let cerrada = false;

    const paso = (cual: string): void => {
      if (cerrada) throw new SeCerro(cual);
      pasos.push(cual);
      if (pasos.length === averias.cerrarEn) {
        cerrada = true;
        cerrarDeGolpe(enElDisco);
        throw new SeCerro(cual);
      }
      // Lo peor que podría hacer la librería: repetir la orden entera.
      if (pasos.length === averias.fallarEn) throw new Error(`disk I/O error near ${cual}`);
    };

    const abrir = async (nombre: string): Promise<EjecutorSql> => {
      paso(`abrir ${nombre}`);
      let clave: string | null = null;
      let base: DatabaseSync | null = null;
      let copia: { readonly de: string; readonly a: string; readonly clave: string } | null = null;
      let suya: string | null = null;

      const cifrarEn = (destino: string, de: string, con: string): void => {
        const contenido = readFileSync(de).toString('base64');
        writeFileSync(destino, JSON.stringify({ clave: con, contenido } satisfies Cifrado));
      };
      const guardar = (): void => {
        if (suya !== null && clave !== null) cifrarEn(ruta(nombre), suya, clave);
      };

      const laBase = (): DatabaseSync => {
        if (base !== null) return base;
        const como = comienzo(ruta(nombre));
        if (como === EN_CLARO || (como === '' && clave === null)) {
          if (clave !== null) throw new Error(NO_ES_UNA_BASE);
          base = sinEsperarAlDisco(new DatabaseSync(ruta(nombre)));
          enElDisco.add(base);
          return base;
        }
        const deTrabajo = join(taller, `${(enElTaller += 1)}.db`);
        if (como !== '') {
          let dentro: Cifrado;
          try {
            dentro = JSON.parse(readFileSync(ruta(nombre), 'utf8')) as Cifrado;
          } catch {
            throw new Error(NO_ES_UNA_BASE);
          }
          if (dentro.clave !== clave) throw new Error(NO_ES_UNA_BASE);
          writeFileSync(deTrabajo, Buffer.from(dentro.contenido, 'base64'));
        }
        suya = deTrabajo;
        base = sinEsperarAlDisco(new DatabaseSync(deTrabajo));
        return base;
      };

      const exportar = (): void => {
        const de = laBase();
        const piezas = de
          .prepare(
            "select type, name, sql from sqlite_master where sql is not null order by type = 'index'",
          )
          .all() as { type: string; name: string; sql: string }[];
        for (const { type, name, sql } of piezas) {
          de.exec(sql.replace(/^create (table|index) /i, 'create $1 cifrada.'));
          if (type !== 'table') continue;
          const menos = averias.copiaCorta && name === 'registros' ? 'limit 1' : '';
          de.exec(`insert into cifrada."${name}" select * from main."${name}" ${menos}`);
        }
      };

      const orden = (sql: string, parametros: readonly ValorSql[] = []): readonly unknown[] => {
        paso(`${sql} ${parametros.join(' ')}`);
        const conClave = /^pragma key = "(.+)"$/.exec(sql);
        if (conClave !== null) {
          if (!averias.sinCifrado) clave = conClave[1] ?? null;
          return [];
        }
        if (sql === 'pragma cipher_version') {
          return averias.sinCifrado ? [] : [{ cipher_version: 'de prueba' }];
        }
        if (sql === 'pragma cipher_integrity_check') {
          return Array.from({ length: averias.paginasRotas ?? 0 }, () => ({}));
        }
        if (sql.startsWith('attach')) {
          const [a, con] = parametros as [string, string];
          copia = { de: join(taller, `${(enElTaller += 1)}.db`), a, clave: con };
          laBase().prepare('attach database ? as cifrada').run(copia.de);
          return [];
        }
        if (sql === "select sqlcipher_export('cifrada')") {
          exportar();
          // Escrita a medias hasta que se da por buena.
          if (copia !== null) writeFileSync(copia.a, '{"cla');
          return [];
        }
        // Lo que se guarda en una cifrada no se queda a su lado: aquí no hay `-wal` que mirar.
        const suelta = suya === null && clave === null;
        const queSeEntiende = suelta ? sql : sql.replace(/pragma journal_mode = WAL;?/i, '');
        if (parametros.length === 0 && /;|^(begin|commit)/i.test(queSeEntiende)) {
          laBase().exec(queSeEntiende);
        } else {
          const filas = laBase()
            .prepare(queSeEntiende)
            .all(...parametros);
          if (/^\s*(select|pragma)/i.test(queSeEntiende)) return filas;
        }
        if (sql === 'commit' && copia !== null) cifrarEn(copia.a, copia.de, copia.clave);
        guardar();
        return [];
      };

      return {
        ejecutar: async (sql) => void orden(sql),
        correr: async (sql, parametros) => void orden(sql, parametros),
        todos: async <T>(sql: string, parametros?: readonly ValorSql[]) =>
          orden(sql, parametros) as readonly T[],
        primero: async <T>(sql: string, parametros?: readonly ValorSql[]) =>
          (orden(sql, parametros)[0] ?? null) as T | null,
        cerrar: async () => {
          paso(`cerrar ${nombre}`);
          if (base !== null) {
            enElDisco.delete(base);
            base.close();
            base = null;
          }
        },
      };
    };

    const piezas: PiezasDeLaBase = {
      abrir,
      rutaDe: ruta,
      archivos: {
        leerComienzo: async (nombre, cuantos) => {
          paso(`mirar ${nombre}`);
          if (!existsSync(ruta(nombre))) return null;
          return new Uint8Array(readFileSync(ruta(nombre)).subarray(0, cuantos));
        },
        borrar: async (nombre) => {
          paso(`borrar ${nombre}`);
          rmSync(ruta(nombre), { force: true });
        },
        mover: async (de, a) => {
          paso(`mover ${de}`);
          if (existsSync(ruta(a))) throw new Error('ya existe');
          renameSync(ruta(de), ruta(a));
        },
      },
      clave: {
        leer: async () => {
          paso('leer la clave');
          if (averias.sinLlavero) throw new Error('el llavero no contesta');
          return llavero.clave;
        },
        estrenar: async () => {
          paso('estrenar la clave');
          llavero.hechas += 1;
          llavero.clave = llavero.hechas.toString(16).padStart(64, 'c1a7e');
          return llavero.clave;
        },
      },
    };
    return {
      piezas,
      pasos,
      /** Como cuando la quita el sistema: sin avisar. */
      cerrarDeGolpe: () => {
        cerrada = true;
        cerrarDeGolpe(enElDisco);
      },
    };
  };

  return {
    llavero,
    abrirAplicacion,
    archivos: () => readdirSync(carpeta).sort(),
    comienzo: (nombre: string) => comienzo(ruta(nombre)),
    leer: (nombre: string) => readFileSync(ruta(nombre)),
    escribir: (nombre: string, contenido: string) => writeFileSync(ruta(nombre), contenido),
    /** Archivos en los que se lee esto sin más que abrirlos. */
    dondePone: (texto: string) =>
      readdirSync(carpeta).filter((nombre) => readFileSync(ruta(nombre)).includes(texto)),
    tirar: () => {
      for (const donde of [carpeta, taller]) rmSync(donde, { recursive: true, force: true });
    },
  };
}

export type Telefono = ReturnType<typeof crearTelefono>;
