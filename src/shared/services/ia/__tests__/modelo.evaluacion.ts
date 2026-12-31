// `npm run ia:evaluar`: manda las preguntas a un modelo de verdad y deja una página para leerlas.
//
// Se lanza a mano y cuesta dinero. No va en `npm test`. Cómo se usa, en
// docs/encender-el-acompanante.md. La clave llega por el entorno y no se escribe en ningún sitio.
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

import { comoPagina, cuantasDe, evaluar } from './evaluarModelo';
import { TEMAS, type Idioma } from './preguntasParaElModelo';

const IA_URL = process.env.IA_URL ?? 'https://api.anthropic.com/v1/messages';
const IA_CLAVE = process.env.IA_CLAVE ?? '';
const IA_MODELO = process.env.IA_MODELO ?? '';
const VECES = process.env.VECES ?? '3';
const TEMA = process.env.TEMA ?? '';
const IDIOMA = process.env.IDIOMA ?? 'es,en';

const decir = (linea: string): boolean => process.stdout.write(`${linea}\n`);
const CARPETA = join(process.cwd(), 'evaluacion-ia');

it('pregunta y lo deja escrito', async () => {
  if (IA_CLAVE === '' || IA_MODELO === '') {
    throw new Error('Faltan IA_CLAVE e IA_MODELO. Mira docs/encender-el-acompanante.md');
  }
  const temas = TEMAS.filter(({ nombre }) => new RegExp(TEMA, 'i').test(nombre));
  const idiomas = (['es', 'en'] as const).filter((uno: Idioma) => IDIOMA.includes(uno));

  const evaluadas = await evaluar({
    proveedor: { url: IA_URL, clave: IA_CLAVE, modelo: IA_MODELO, pedir: globalThis.fetch },
    temas,
    idiomas,
    veces: Math.max(1, Number(VECES) || 1),
    alAvanzar: (van, deCuantas) => {
      if (van % 10 === 0 || van === deCuantas) decir(`  ${van} de ${deCuantas}`);
    },
  });

  const cuando = new Date().toISOString().slice(0, 16).replace('T', ' ');
  mkdirSync(CARPETA, { recursive: true });
  const archivo = join(
    CARPETA,
    `${cuando.replace(/\D/g, '-')}-${IA_MODELO.replace(/[^\w.-]/g, '-')}.html`,
  );
  writeFileSync(archivo, comoPagina(evaluadas, { modelo: IA_MODELO, cuando }));
  decir(`\nPara leerlo, abre:\n${archivo}\n`);

  // Lo que no llegó no se puede leer, y una evaluación a medias no vale.
  expect(cuantasDe(evaluadas, 'sinRespuesta')).toBe(0);
});
