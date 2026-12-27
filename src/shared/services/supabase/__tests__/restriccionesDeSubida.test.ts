// `on_conflict` solo funciona si la tabla tiene esa restricción única exacta.
//
// Si no la tiene, Postgres rechaza la petición **siempre**. Así se perdían las
// claves de los módulos nuevos: la subida fallaba en cada arranque y nadie se
// enteraba. Ninguna prueba con el servidor simulado puede verlo, porque el
// servidor simulado dice que sí a todo; por eso esto lee las migraciones.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

/** Las listas de columnas que la tabla garantiza únicas. */
function unicas(tabla: string): readonly string[] {
  const cuerpo =
    new RegExp(`create table public\\.${tabla} \\(\\n([\\s\\S]*?)\\n\\);`).exec(migraciones)?.[1] ??
    '';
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
