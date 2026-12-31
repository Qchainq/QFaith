// Las páginas web de las tiendas, que se hacen con `npm run paginas`.
//
// Lo que no puede pasar: que se publique un borrador, que una frase de un texto legal se
// pierda al convertirlo, o que la página le pida algo a otro sitio de internet.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { temasDeAyuda } from '@modules/ayuda/models/ayuda';
import { DIAS_DE_GRACIA } from '@modules/perfil/models/perfil';

import en from '../../i18n/locales/en.json';
import es from '../../i18n/locales/es.json';

const RAIZ = join(__dirname, '../../../..');
const GUION = join(RAIZ, 'scripts/paginas-web.mjs');
const PAGINAS = ['ayuda', 'condiciones', 'eliminar-cuenta', 'index', 'privacidad'];
const TEXTOS = { es, en } as const;
const IDIOMAS = ['es', 'en'] as const;

/** Lo que da un trozo de código con el guion ya importado: Jest no puede importar un `.mjs`. */
function conElGuion<T>(codigo: string): T {
  const { stdout, stderr } = spawnSync(
    process.execPath,
    [
      '--no-warnings',
      '--input-type=module',
      '-e',
      `import * as guion from ${JSON.stringify(pathToFileURL(GUION).href)};
       const da = await (async () => { ${codigo} })();
       process.stdout.write(JSON.stringify(da));`,
    ],
    { encoding: 'utf8' },
  );
  if (stdout === '') throw new Error(stderr);
  return JSON.parse(stdout) as T;
}

const aHtml = (markdown: string): string =>
  conElGuion(`return guion.aHtml(${JSON.stringify(markdown)});`);

const paginas = (opciones: Record<string, boolean> = {}): Record<string, string> =>
  conElGuion(`const opciones = ${JSON.stringify(opciones)};
    return guion.crearPaginas({ ...(await guion.loDelProyecto(opciones)), ...opciones });`);

/** La mitad de una página que está en un idioma. */
const mitad = (html: string, idioma: string): string =>
  new RegExp(`<article id="${idioma}"[\\s\\S]*?</article>`).exec(html)?.[0] ?? '';

const sinHtml = (html: string): string =>
  html.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot);/g, (_, cual: string) => {
    const letras: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"' };
    return letras[cual] ?? '';
  });

describe('de los documentos a la página', () => {
  it('pinta lo que usan los documentos', () => {
    const html = aHtml(
      [
        '# Título\n\nUn párrafo\nen dos **renglones** de ayuda@ejemplo.test.',
        '- uno\n  que sigue\n- dos',
        '1. primero\n2. segundo',
        '| De… | Se ve |\n| --- | --- |\n| Todo | La fecha |',
        'Está en la [política](politica-de-privacidad.md), no en [correo].',
      ].join('\n\n'),
    );

    expect(html).toContain('<h1>Título</h1>');
    expect(html).toContain('<p>Un párrafo en dos <strong>renglones</strong> de <a href="mailto:');
    expect(html).toContain('>ayuda@ejemplo.test</a>.</p>');
    expect(html).toContain('<ul><li>uno que sigue</li>\n<li>dos</li></ul>');
    expect(html).toContain('<ol><li>primero</li>\n<li>segundo</li></ol>');
    expect(html).toMatch(/<th [^>]*scope="col">De…<\/th>/);
    expect(html).toContain('data-columna="Se ve">La fecha</td>');
    expect(html).toContain('<a href="privacidad.html#es">política</a>');
    // Lo que falta por rellenar tiene que saltar a la vista.
    expect(html).toContain('<mark>[correo]</mark>');
  });

  it('lo escrito nunca acaba siendo código de la página', () => {
    expect(aHtml('Si a < b & c > d, <script>alert("no")</script>')).toBe(
      '<p>Si a &lt; b &amp; c &gt; d, &lt;script&gt;alert(&quot;no&quot;)&lt;/script&gt;</p>',
    );
  });

  // En un texto legal es peor que se pierda una frase que quedarse sin página.
  it.each([
    ['una lista pegada al párrafo', 'Hace falta:\n- una cosa'],
    ['una lista dentro de otra', '- una\n  - otra'],
    ['un título más pequeño de lo que hay', '#### Título'],
    ['una fila a la que le sobra una celda', '| A | B |\n| --- | --- |\n| 1 | 2 | 3 |'],
    ['una tabla sin raya', '| A | B |\n| 1 | 2 |'],
    ['una negrita sin cerrar', 'Esto es **importante'],
    ['un enlace a un archivo que no se publica', 'Mira [esto](README.md)'],
    ['una imagen', '![foto](foto.png)'],
  ])('ante %s, se para y lo dice', (_, markdown) => {
    expect(() => aHtml(markdown)).toThrow(/Error: /);
  });
});

describe('lo que impide publicarlas', () => {
  const CONTACTO = '## 14. Contacto\n\nayuda@ejemplo.test';
  const LISTOS = {
    'politica-de-privacidad': `# Política\n\nTu diario se cifra.\n\n${CONTACTO}`,
    'privacy-policy': `# Policy\n\nYour drafts stay.\n\n${CONTACTO}`,
    'condiciones-de-uso': `# Condiciones\n\n[Política](politica-de-privacidad.md)\n\n${CONTACTO}`,
  };
  const faltaEn = (
    cambios: Record<string, string>,
    opciones: Record<string, boolean> = {},
  ): readonly string[] =>
    conElGuion(
      `return guion.loQueFalta(${JSON.stringify({ ...LISTOS, ...cambios })}, ${JSON.stringify(opciones)});`,
    );

  it('nada, con todo relleno y revisado', () => {
    expect(faltaEn({})).toEqual([]);
  });

  it.each([
    ['un hueco', 'Guardamos esto [plazo de las copias].', '[plazo de las copias]'],
    ['un hueco partido en dos renglones', 'Esto [lo decide\nel profesional].', '[lo decide el'],
    ['el aviso de borrador', '> **BORRADOR. No tiene validez legal.**', 'borrador'],
    ['el aviso, aunque ya no diga «borrador»', '> No se publica así.', 'borrador'],
    ['el aviso en inglés', '> Do not publish it as it is.', 'borrador'],
    ['el Acompañante, que se publica apagado', 'Habla con el Acompañante.', 'Acompañante'],
    ['el nombre interno', 'QFaith no lo lee.', 'nombre interno'],
  ])('%s', (_, frase, dice) => {
    const faltas = faltaEn({
      'condiciones-de-uso': `${LISTOS['condiciones-de-uso']}\n\n${frase}`,
    });

    expect(faltas).toHaveLength(1);
    expect(faltas[0]).toContain('condiciones-de-uso.md');
    expect(faltas[0]).toContain(dice);
  });

  it('el Acompañante se puede nombrar si se publica encendido', () => {
    const nombrado = { 'privacy-policy': `${LISTOS['privacy-policy']}\n\nAsk the Companion.` };
    expect(faltaEn(nombrado)).toHaveLength(1);
    expect(faltaEn(nombrado, { conAcompanante: true })).toEqual([]);
  });

  it('un correo distinto del de la política', () => {
    const [falta] = faltaEn({ 'condiciones-de-uso': '# Condiciones\n\notro@ejemplo.test' });
    expect(falta).toContain('ayuda@ejemplo.test');
    expect(
      faltaEn({ 'politica-de-privacidad': '# Política\n\n## 14. Contacto\n\nAquí' })[0],
    ).toContain('a qué correo');
  });
});

describe('las páginas', () => {
  const borrador = paginas();
  const definitivas = paginas({ enBorrador: false });

  it('están las cinco, con los dos idiomas y un enlace de uno a otro', () => {
    expect(Object.keys(borrador).sort()).toEqual(PAGINAS.map((pagina) => `${pagina}.html`));
    for (const html of Object.values(borrador)) {
      expect(mitad(html, 'es')).toContain('href="#en"');
      expect(mitad(html, 'en')).toContain('href="#es"');
      for (const idioma of IDIOMAS) {
        expect(mitad(html, idioma)).toContain(`lang="${idioma}"`);
        expect(mitad(html, idioma).match(/<h1>/g)).toHaveLength(1);
      }
    }
  });

  it('las de la vista previa dicen que son un borrador, y las definitivas no', () => {
    for (const html of Object.values(borrador)) {
      expect(html).toContain('class="borrador"');
      expect(html).toContain('<meta name="robots" content="noindex">');
      expect(html).toContain('<title>BORRADOR');
    }
    for (const html of Object.values(definitivas)) {
      expect(html).not.toContain('class="borrador"');
      expect(html).not.toContain('noindex');
    }
  });

  it('no ejecutan nada ni le piden nada a otro sitio', () => {
    for (const html of Object.values(borrador)) {
      expect(html).toContain(`content="default-src 'none'; style-src 'unsafe-inline'`);
      expect(html).not.toMatch(
        /<(?:script|iframe|img|form|object|embed)\b|\ssrc=|@import|url\((?!#|%23)/i,
      );
      const deLaCabecera = [...html.matchAll(/<link [^>]*href="([^"]*)"/g)].map(([, a]) => a);
      expect(deLaCabecera).toEqual([expect.stringMatching(/^data:image\/svg/)]);
    }
  });

  it('sus enlaces llevan a algún sitio', () => {
    for (const html of Object.values(borrador)) {
      for (const [, a = ''] of html.matchAll(/<a href="([^"]*)"/g)) {
        if (/^(?:mailto:|https:)/.test(a)) continue;
        const [archivo = '', idioma] = a.split('#');
        expect(archivo === '' ? [archivo] : Object.keys(borrador)).toContain(archivo);
        if (idioma !== undefined) expect(IDIOMAS).toContain(idioma);
      }
    }
  });

  it.each(IDIOMAS)(
    'la ayuda trae todas las preguntas que hay sin el Acompañante (%s)',
    (idioma) => {
      const { preguntas } = TEXTOS[idioma].ayuda;
      const pagina = sinHtml(mitad(borrador['ayuda.html'] ?? '', idioma));
      for (const id of temasDeAyuda(false, false).flatMap((tema) => tema.preguntas)) {
        expect(pagina).toContain(preguntas[id].pregunta);
        expect(pagina).toContain(preguntas[id].respuesta);
      }
      for (const id of ['ia', 'puertas'] as const) {
        expect(pagina).not.toContain(preguntas[id].pregunta);
      }
      expect(pagina).not.toMatch(/Acompañante|Companion|\{\{/);
    },
  );

  it('con Google o Apple, la ayuda cuenta qué saben', () => {
    const { 'ayuda.html': ayuda = '' } = paginas({ conPuertas: true });
    expect(sinHtml(ayuda)).toContain(es.ayuda.preguntas.puertas.pregunta);
    expect(sinHtml(ayuda)).toContain(en.ayuda.preguntas.puertas.pregunta);
  });

  // Quien la lee tiene la aplicación en la mano: un botón que se llama de otra forma lo pierde.
  it.each([
    ['es', /«([^»]+)»/g],
    ['en', /“([^”]+)”/g],
  ] as const)(
    'la de eliminar la cuenta nombra los botones como la aplicación (%s)',
    (idioma, re) => {
      const pagina = sinHtml(mitad(borrador['eliminar-cuenta.html'] ?? '', idioma));
      const { perfil, exportacion, papelera } = TEXTOS[idioma];
      const nombrados = new Set([...pagina.matchAll(re)].map(([, nombre]) => nombre));

      expect([...nombrados].sort()).toEqual(
        [
          exportacion.titulo,
          papelera.titulo,
          perfil.cuenta.titulo,
          perfil.eliminar.titulo,
          perfil.eliminar.solicitar,
          perfil.eliminar.confirmar,
          perfil.eliminar.conservar,
        ].sort(),
      );
      expect(pagina).toContain(`${DIAS_DE_GRACIA} d`);
    },
  );
});

describe('al ejecutarlo', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'paginas-'));
  afterAll(() => rmSync(carpeta, { recursive: true }));
  const ejecutar = (...opciones: readonly string[]) =>
    spawnSync(process.execPath, ['--no-warnings', GUION, '--salida', carpeta, ...opciones], {
      encoding: 'utf8',
    });

  it('la vista previa se puede hacer siempre', () => {
    const { status, stdout } = ejecutar('--vista-previa');
    expect({ status, stdout }).toMatchObject({ status: 0 });
    expect(stdout).toContain('no las subas');
    expect(readdirSync(join(carpeta, 'borrador')).sort()).toEqual(
      PAGINAS.map((pagina) => `${pagina}.html`),
    );
  });

  // Vale antes y después de que se revisen los documentos: lo que se mira es que coincidan.
  it('las definitivas solo salen si no falta nada', () => {
    const faltas = conElGuion<readonly string[]>(
      'return guion.loQueFalta((await guion.loDelProyecto()).documentos);',
    );
    const { status, stdout } = ejecutar();

    expect(status).toBe(faltas.length === 0 ? 0 : 1);
    expect(existsSync(join(carpeta, 'para-publicar'))).toBe(faltas.length === 0);
    for (const falta of faltas) expect(stdout).toContain(falta);
  });

  it('una opción mal escrita no hace otra cosa: se dice', () => {
    expect(ejecutar('--vista-prebia').status).toBe(1);
  });

  it('lo que sale no se sube al repositorio', () => {
    expect(readFileSync(join(RAIZ, '.gitignore'), 'utf8')).toMatch(/^paginas-web\/$/m);
  });
});
