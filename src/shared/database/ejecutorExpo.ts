// Ejecutor de SQL sobre `expo-sqlite`. Es el que corre en el dispositivo.
//
// Aquí no hay lógica de negocio: solo la traducción entre los puertos y la API
// de la librería. Todo el SQL vive en `almacenSqlite`, que se prueba contra
// un motor SQLite real, y cómo se abre la base cifrada, en `baseCifrada`.
import { File, FileMode } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';

import { crearTurno } from '@shared/services/concurrencia/turno';
import { estrenarClaveDeLaBase, leerClaveDeLaBase } from '@shared/services/keys/claveDeLaBase';

import { abrirBaseCifrada, descartarBaseSinClave, type PiezasDeLaBase } from './baseCifrada';
import type { EjecutorSql, ValorSql } from './ejecutorSql';

async function abrir(nombre: string): Promise<EjecutorSql> {
  const base = await SQLite.openDatabaseAsync(nombre);
  const parametrosDe = (parametros?: readonly ValorSql[]): ValorSql[] => [...(parametros ?? [])];

  return {
    async ejecutar(sql) {
      await base.execAsync(sql);
    },
    async correr(sql, parametros) {
      await base.runAsync(sql, parametrosDe(parametros));
    },
    async todos<T>(sql: string, parametros?: readonly ValorSql[]) {
      return base.getAllAsync<T>(sql, parametrosDe(parametros));
    },
    async primero<T>(sql: string, parametros?: readonly ValorSql[]) {
      return base.getFirstAsync<T>(sql, parametrosDe(parametros));
    },
    async cerrar() {
      await base.closeAsync();
    },
  };
}

const rutaDe = (nombre: string): string => `${SQLite.defaultDatabaseDirectory}/${nombre}`;
const archivoDe = (nombre: string): File => new File(`file://${rutaDe(nombre)}`);

const PIEZAS: PiezasDeLaBase = {
  abrir,
  rutaDe,
  archivos: {
    leerComienzo: async (nombre, cuantos) => {
      const archivo = archivoDe(nombre);
      if (!archivo.exists) return null;
      const lector = archivo.open(FileMode.ReadOnly);
      try {
        return lector.readBytes(cuantos);
      } finally {
        lector.close();
      }
    },
    borrar: async (nombre) => {
      const archivo = archivoDe(nombre);
      if (archivo.exists) archivo.delete();
    },
    // En la misma carpeta es cambiarle el nombre, que el sistema hace de una vez.
    mover: (de, a) => archivoDe(de).move(archivoDe(a)),
  },
  clave: { leer: leerClaveDeLaBase, estrenar: estrenarClaveDeLaBase },
};

/** La abren la sincronización y la limpieza de cuentas, y pueden coincidir. */
const enTurno = crearTurno();

/** Una para toda la aplicación. No la cierra nadie: se cierra con ella. */
let abierta: EjecutorSql | null = null;

/** La base de este teléfono, cifrada. Falla si no se puede abrir así, y se puede repetir. */
export const crearEjecutorExpo = (): Promise<EjecutorSql> =>
  enTurno(async () => (abierta ??= await abrirBaseCifrada(PIEZAS)));

/** Tira la base si no la puede abrir nadie. Ver `descartarBaseSinClave`. */
export const empezarOtraBase = (): Promise<void> =>
  enTurno(async () => {
    if (abierta === null) await descartarBaseSinClave(PIEZAS);
  });
