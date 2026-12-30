// El verificador contra el proyecto real solo mira las tablas de su lista.
//
// Supabase abre a todo el mundo las tablas nuevas si no se le dice otra cosa. Una que falte
// en esa lista saldría en verde sin que nadie la hubiera mirado.
import { readFileSync, readdirSync } from 'node:fs';

const MIGRACIONES = 'supabase/migrations';

const todasLas = (texto: string, forma: RegExp): readonly string[] =>
  [...texto.matchAll(forma)].map(([, nombre]) => nombre ?? '').sort();

it('mira todas las tablas que crean las migraciones', () => {
  const sql = readdirSync(MIGRACIONES)
    .map((archivo) => readFileSync(`${MIGRACIONES}/${archivo}`, 'utf8'))
    .join('\n');
  const guion = readFileSync('scripts/verificar-supabase.mjs', 'utf8');
  const lista = /const TABLAS = \[([^\]]*)\]/.exec(guion)?.[1] ?? '';

  const creadas = todasLas(sql, /^create table public\.(\w+)/gm);
  expect(creadas.length).toBeGreaterThan(40);
  expect(todasLas(lista, /^ {2}'(\w+)',/gm)).toEqual(creadas);
});
