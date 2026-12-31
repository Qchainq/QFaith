// Los textos de las fichas de App Store y Google Play (`docs/tiendas/`).
//
// Uno que no cabe se ve al pegarlo, con todo lo demás ya preparado. Y uno que nombra lo que
// la versión no tiene, cuando la rechazan.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import en from '../../i18n/locales/en.json';
import es from '../../i18n/locales/es.json';

const RAIZ = join(__dirname, '../../../..');
const GUION = join(RAIZ, 'scripts/comprobar-fichas.mjs');
const leer = (nombre: string): string =>
  readFileSync(join(RAIZ, 'docs/tiendas', `${nombre}.md`), 'utf8');

/** Lo que da una función del guion: Jest no puede importar un `.mjs`. */
function del<T>(funcion: string, ...argumentos: readonly unknown[]): T {
  const { stdout, stderr } = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import * as guion from ${JSON.stringify(pathToFileURL(GUION).href)};
       const da = guion[${JSON.stringify(funcion)}](...${JSON.stringify(argumentos)});
       process.stdout.write(JSON.stringify(da));`,
    ],
    { encoding: 'utf8' },
  );
  if (stdout === '') throw new Error(stderr);
  return JSON.parse(stdout) as T;
}

const problemas = (campo: string, texto: string | null, maximo = 30, bytes = false) =>
  del<readonly string[]>('problemasDelCampo', campo, texto, { maximo, bytes });

it('todo lo que se va a pegar cabe y se puede publicar', () => {
  const { status, stdout } = spawnSync(process.execPath, [GUION], { encoding: 'utf8' });
  // Con el informe entero, para que se lea aquí cuál no.
  expect({ status, stdout }).toEqual({
    status: 0,
    stdout: expect.stringContaining('Todo cabe') as string,
  });
  // Los seis campos de Apple y los cuatro de Google, en los dos idiomas, y las notas.
  expect(stdout.match(/✓ .+ \d+ de \d+/g)).toHaveLength(21);
});

describe('lo que no deja pasar', () => {
  it('un texto que no cabe, contando letras o bytes según el campo', () => {
    expect(problemas('Nombre', 'á'.repeat(30))).toEqual([]);
    expect(problemas('Nombre', 'á'.repeat(31))[0]).toContain('31 caracteres de 30');
    expect(problemas('Palabras clave', 'á'.repeat(16), 30, true)[0]).toContain('32 bytes de 30');
  });

  it('un campo que falta', () => {
    expect(problemas('Subtítulo', null)).toHaveLength(1);
    expect(problemas('Subtítulo', ' ')).toHaveLength(1);
  });

  it.each([
    ['el nombre interno', 'QFaith en tu bolsillo'],
    ['un hueco', 'De [responsable]'],
    ['un emoji', 'Ora cada día 🙏'],
    ['formato', 'Un **diario** privado'],
    ['la inteligencia artificial', 'Pregunta a la IA'],
    ['la inteligencia artificial, en inglés', 'Ask our AI'],
    ['el Acompañante', 'Habla con tu Acompañante'],
    ['suscripciones', 'Prueba Premium'],
    ['un precio', 'Solo 2 €'],
    ['que es gratis, donde no se puede', 'Gratis para siempre'],
  ])('%s', (_, texto) => {
    expect(problemas('Nombre', texto)).toHaveLength(1);
  });

  it('gratis solo se dice en la descripción completa de Google', () => {
    expect(problemas('Descripción completa', 'Es gratis.')).toEqual([]);
    expect(problemas('Descripción', 'It’s free.')).toHaveLength(1);
  });

  it.each([
    ['repetida del nombre', 'diario,líder', 'líder'],
    ['repetida del subtítulo, con otra tilde', 'diario,oracion', 'oracion'],
    ['dos veces', 'diario,diario', 'dos veces'],
    ['de dos letras', 'diario,fe', 'corta'],
    ['con un espacio que ocupa', 'diario, iglesia', 'espacio'],
  ])('una palabra clave %s', (_, claves, dice) => {
    const suyos = del<readonly string[]>(
      'problemasDeLasClaves',
      claves,
      'Agenda de Líder',
      'Biblia, oración y ministerio',
    );
    expect(suyos).toEqual([expect.stringContaining(dice)]);
  });
});

it('el nombre es el de la aplicación', () => {
  for (const tienda of ['ficha-app-store', 'ficha-google-play']) {
    for (const idioma of ['Español', 'English']) {
      const ficha = del<Record<string, string>>('leerFicha', tienda, leer(tienda), idioma);
      expect(ficha.Nombre).toBe(es.comun.marca);
    }
  }
});

// Quien revisa sigue esto al pie de la letra, con la aplicación en inglés.
it('las notas para quien revisa nombran los botones como la aplicación', () => {
  const notas = leer('notas-de-revision');
  for (const boton of [
    en.autenticacion.yaTengoCuenta,
    en.perfil.cuenta.titulo,
    en.perfil.eliminar.titulo,
    en.perfil.eliminar.solicitar,
    en.compartir.recibidas.avisar,
    en.compartir.recibidas.dejar,
    en.iglesia.partes.peticiones,
    en.compartir.sinRecibir.titulo.replace('’', "'"),
  ]) {
    expect(notas).toContain(boton);
  }
});

it('lo que se dice de cada permiso es lo que enseña el teléfono', () => {
  const configuracion = readFileSync(join(RAIZ, 'app.config.ts'), 'utf8');
  const citados = [...leer('edad-y-permisos').matchAll(/«(Agenda de Líder [^»]+)»/g)];
  expect(citados).toHaveLength(4);
  for (const [, texto] of citados) expect(configuracion).toContain(texto);
});
