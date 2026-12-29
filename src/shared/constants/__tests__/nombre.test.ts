// La aplicación se llama igual en todas partes.
//
// El nombre sale en textos, en permisos del sistema, en los correos y en lo que
// dice de sí misma la IA. Uno que se quede con el de antes no da ningún error:
// solo desconcierta a quien lo lee.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import crearConfiguracion from '../../../../app.config';
import en from '../../i18n/locales/en.json';
import es from '../../i18n/locales/es.json';
import { PROMPT_SISTEMA } from '../../services/ia/promptSistema';

const RAIZ = join(__dirname, '../../../..');
const NOMBRE = es.comun.marca;
const ANTERIOR = /qfaith/i;

const configuracion = crearConfiguracion({ config: {} } as Parameters<
  typeof crearConfiguracion
>[0]);

it('es el mismo en los dos idiomas y bajo el icono', () => {
  expect(NOMBRE).toBe('Agenda de Líder');
  expect(en.comun.marca).toBe(NOMBRE);
  expect(configuracion.name.startsWith(NOMBRE)).toBe(true);
  // Las dos tiendas cortan ahí.
  expect(NOMBRE.length).toBeLessThanOrEqual(30);
});

it.each([
  ['los textos en español', JSON.stringify(es)],
  ['los textos en inglés', JSON.stringify(en)],
  ['los permisos y el identificador', JSON.stringify(configuracion)],
  ['app.json', readFileSync(join(RAIZ, 'app.json'), 'utf8')],
  ['las instrucciones de la IA', PROMPT_SISTEMA],
  ...readdirSync(join(RAIZ, 'supabase/correos')).map((archivo): [string, string] => [
    `el correo ${archivo}`,
    readFileSync(join(RAIZ, 'supabase/correos', archivo), 'utf8'),
  ]),
])('no queda el nombre anterior en %s', (_donde, texto) => {
  expect(texto).not.toMatch(ANTERIOR);
});
