// Lo que la aplicación manda tiene que caber en las tablas de verdad.
//
// `on_conflict` solo funciona si la tabla tiene esa restricción única exacta.
//
// Si no la tiene, Postgres rechaza la petición **siempre**. Así se perdían las
// claves de los módulos nuevos: la subida fallaba en cada arranque y nadie se
// enteraba. Ninguna prueba con el servidor simulado puede verlo, porque el
// servidor simulado dice que sí a todo; por eso esto lee las migraciones.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { columnasDe, MAPEO_ENTIDADES } from '../puertoRemotoSupabase';

const RAIZ = join(__dirname, '../../../../..');
const leer = (carpeta: string, extension: string): string =>
  readdirSync(join(RAIZ, carpeta))
    .filter((archivo) => archivo.endsWith(extension))
    .map((archivo) => readFileSync(join(RAIZ, carpeta, archivo), 'utf8'))
    .join('\n');

const migraciones = leer('supabase/migrations', '.sql');
const subidas = [
  ...leer('src/shared/services/supabase', '.ts').matchAll(/\/(\w+)\?on_conflict=([\w,]+)/g),
].map(([, tabla = '', columnas = '']) => [tabla, columnas] as const);

const cuerpoDe = (tabla: string): string =>
  new RegExp(`create table public\\.${tabla} \\(\\n([\\s\\S]*?)\\n\\);`).exec(migraciones)?.[1] ??
  '';

/** Las listas de columnas que la tabla garantiza únicas. */
function unicas(tabla: string): readonly string[] {
  const cuerpo = cuerpoDe(tabla);
  const deTabla = [...cuerpo.matchAll(/unique \(([^)]+)\)/g)].map(([, lista = '']) =>
    lista.replaceAll(' ', ''),
  );
  const deColumna = [...cuerpo.matchAll(/^ {2}(\w+) .*\b(?:unique|primary key)\b(?! \()/gm)].map(
    ([, columna = '']) => columna,
  );
  return [...deTabla, ...deColumna];
}

it('hay subidas que comprobar', () => {
  expect(subidas.length).toBeGreaterThan(0);
});

it.each(subidas)('%s tiene una restricción única sobre %s', (tabla, columnas) => {
  expect(unicas(tabla)).toContain(columnas);
});

describe('lo que se sincroniza cabe en su tabla', () => {
  const entidades = Object.entries(MAPEO_ENTIDADES);

  /** Lo que se le ha cambiado a una tabla después de crearla. */
  const cambiosDe = (tabla: string): string =>
    [...migraciones.matchAll(new RegExp(`^alter table public\\.${tabla}\\n([^;]*);`, 'gm'))]
      .map(([, cambios = '']) => cambios)
      .join('\n');

  /** Nombre y definición de cada columna, tal y como la crean las migraciones. */
  const columnasReales = (tabla: string): ReadonlyMap<string, string> =>
    new Map(
      [
        ...cuerpoDe(tabla).matchAll(/^ {2}(?!constraint )(\w+) (.+)$/gm),
        ...cambiosDe(tabla).matchAll(/^ {2}add column (\w+) (.+)$/gm),
      ].map(([, nombre = '', definicion = '']) => [nombre, definicion] as const),
    );

  it.each(entidades)('%s no pide columnas que no existen', (_tipo, mapeo) => {
    // Una sola que falte hace que PostgREST rechace la petición entera.
    const reales = columnasReales(mapeo.tabla);
    expect(columnasDe(mapeo).filter((columna) => !reales.has(columna))).toEqual([]);
  });

  it.each(entidades)('%s manda todo lo que la tabla exige', (_tipo, mapeo) => {
    const enviadas = new Set(columnasDe(mapeo));
    const obligatorias = [...columnasReales(mapeo.tabla)]
      .filter(([, definicion]) => /not null/.test(definicion) && !/default/.test(definicion))
      .map(([nombre]) => nombre);

    expect(obligatorias.length).toBeGreaterThan(0);
    expect(obligatorias.filter((columna) => !enviadas.has(columna))).toEqual([]);
  });

  it.each(entidades)('%s dice a qué otros registros nombra', (_tipo, mapeo) => {
    // Sin decirlo, lo que nombra a algo que el servidor no tiene no subiría nunca.
    const exigidas = [...columnasReales(mapeo.tabla)].flatMap(([columna, definicion]) => {
      const nombra = /references public\.(\w+)/.exec(definicion)?.[1];
      if (nombra === undefined || nombra === 'devices') return [];
      const tipo = MAPEO_ENTIDADES[nombra] === undefined ? {} : { tipo: nombra };
      const opcional = /not null/.test(definicion) ? {} : { opcional: true };
      // Lo que ni se sincroniza ni puede faltar no tiene arreglo desde aquí.
      return 'tipo' in tipo || 'opcional' in opcional ? [{ columna, ...tipo, ...opcional }] : [];
    });

    expect(mapeo.referencias ?? []).toEqual(exigidas);
  });
});
