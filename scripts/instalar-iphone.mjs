// `npm run iphone:instalar`: compila la aplicación, la pasa al iPhone conectado y la abre,
// sin tocar Xcode. Antes hay que haber ejecutado `npm run iphone` una vez.
//
// No basta con `expo run:ios`, por dos cosas:
// - Empaqueta por su cuenta y no lee `ios/.xcode.env.local`: la aplicación saldría sin
//   saber a qué servidor conectarse.
// - Solo pide a Apple el permiso para instalar si el proyecto no tiene cuenta puesta. Él
//   mismo la pone la primera vez, así que a los 7 días ya no lo renovaría.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  cuentaElegida,
  entornoParaXcode,
  nombreDelProyecto,
  quitarElBloqueo,
} from './preparar-iphone.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const VARIABLES = join(RAIZ, 'ios/.xcode.env.local');
const AJUSTES = join(RAIZ, 'ios/instalar.xcconfig');
const REGISTROS = ['xcodebuild.log', 'xcodebuild-error.log'].map((cual) =>
  join(RAIZ, '.expo', cual),
);

/** El proyecto de Xcode sin cuenta puesta, para que Expo la vuelva a poner y la renueve. */
export function sinCuenta(proyectoDeXcode) {
  return proyectoDeXcode.replace(/^[ \t]*DEVELOPMENT_TEAM = [^;\n]*;\n/gm, '');
}

/** @returns {boolean} si el Mac tiene con qué firmar (`security find-identity`). */
export function hayCertificado(dice) {
  return /"(Apple Development|iPhone Developer): /.test(dice);
}

/** Las mismas variables, con el Node de ahora: el de la otra vez puede no existir ya. */
export function conEsteNode(variables, node) {
  const sinNode = variables.replace(/^export NODE_BINARY=.*\n/gm, '');
  return entornoParaXcode({}, node) + sinNode;
}

/**
 * Por qué ha fallado, sacado del registro de Xcode. El motivo de un paso propio va antes
 * de la línea que dice que ha fallado, y no siempre pone «error».
 */
export function motivoDelFallo(registro) {
  const lineas = registro.split('\n');
  const elegidas = new Set();
  lineas.forEach((linea, i) => {
    const antes = /^Command \w+ failed/.test(linea) ? 15 : 0;
    if (!antes && !/\berror: |^\w*Error: |errSec|deny\(\d|build commands failed/.test(linea))
      return;
    for (let j = Math.max(0, i - antes); j <= i + 3; j += 1) elegidas.add(j);
  });
  const texto = lineas.filter(
    (linea, i) => elegidas.has(i) && linea.trim() !== '' && !/^\s*(export|setenv) /.test(linea),
  );
  return [...new Set(texto)].slice(0, 80).join('\n');
}

/** Lo enseña y lo deja copiado, para poder pegarlo donde haga falta. */
function contarElFallo(desde) {
  const recientes = REGISTROS.filter((cual) => existsSync(cual) && statSync(cual).mtimeMs > desde);
  const motivo = motivoDelFallo(recientes.map((cual) => readFileSync(cual, 'utf8')).join('\n'));
  if (motivo === '') return;
  const copiado = spawnSync('pbcopy', { input: motivo }).status === 0;
  console.error(`\n▸ Por qué ha fallado:\n\n${motivo}\n`);
  if (copiado) console.error('✓ Ya está copiado: pégalo donde estés pidiendo ayuda.\n');
}

function parar(...lineas) {
  console.error(`\n✗ ${lineas.join('\n  ')}\n`);
  process.exit(1);
}

function instalar() {
  if (process.platform !== 'darwin') parar('Esto solo funciona en un Mac: Xcode no existe fuera.');

  const nombre = nombreDelProyecto();
  if (nombre === undefined || !existsSync(VARIABLES)) {
    parar('Falta preparar el proyecto. Ejecuta antes `npm run iphone`, como dice la guía.');
  }

  const certificados = execFileSync('security', ['find-identity', '-p', 'codesigning', '-v'], {
    encoding: 'utf8',
  });
  if (!hayCertificado(certificados)) {
    parar(
      'Falta tu certificado de Apple. En Xcode:',
      '',
      '1. Menú Xcode → Settings → Accounts, y añade tu cuenta de Apple si no está.',
      '2. Elige tu cuenta → Manage Certificates → + → Apple Development → Done.',
      '',
      'Después, repite este comando.',
    );
  }

  writeFileSync(VARIABLES, conEsteNode(readFileSync(VARIABLES, 'utf8'), process.execPath));

  // En el proyecto, para cuando se use el botón ▶; y aquí también para cualquier pieza que
  // no lo lea de ahí: lo que dice este archivo manda sobre todo lo demás.
  quitarElBloqueo(nombre);
  writeFileSync(AJUSTES, 'ENABLE_USER_SCRIPT_SANDBOXING = NO\n');

  const proyecto = join(RAIZ, `ios/${nombre}.xcodeproj/project.pbxproj`);
  const comoEstaba = readFileSync(proyecto, 'utf8');
  const cuenta = cuentaElegida(comoEstaba);
  writeFileSync(proyecto, sinCuenta(comoEstaba));

  const empieza = Date.now();
  const { status } = spawnSync(
    'sh',
    [
      ...['-c', '. "$0" && exec "$@"', VARIABLES],
      ...['npx', 'expo', 'run:ios', '--configuration', 'Release', '--no-install', '--no-bundler'],
      ...['--device', ...process.argv.slice(2)],
    ],
    {
      cwd: RAIZ,
      stdio: 'inherit',
      env: {
        ...process.env,
        XCODE_XCCONFIG_FILE: AJUSTES,
        ...(cuenta ? { QFAITH_APPLE_EQUIPO: cuenta } : {}),
      },
    },
  );

  // Si se paró antes de volver a ponerla, que no se pierda la que se eligió en Xcode.
  if (cuentaElegida(readFileSync(proyecto, 'utf8')) === undefined) {
    writeFileSync(proyecto, comoEstaba);
  }
  if (status === 0) return;
  contarElFallo(empieza);
  process.exit(status ?? 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) instalar();
