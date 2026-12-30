// `npm run iphone:instalar`: compila la aplicación, la pasa al iPhone conectado y la abre,
// sin tocar Xcode. Antes hay que haber ejecutado `npm run iphone` una vez.
//
// No basta con `expo run:ios`, por dos cosas:
// - Empaqueta por su cuenta y no lee `ios/.xcode.env.local`: la aplicación saldría sin
//   saber a qué servidor conectarse.
// - Solo pide a Apple el permiso para instalar si el proyecto no tiene cuenta puesta. Él
//   mismo la pone la primera vez, así que a los 7 días ya no lo renovaría.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { cuentaElegida, nombreDelProyecto } from './preparar-iphone.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const VARIABLES = join(RAIZ, 'ios/.xcode.env.local');

/** El proyecto de Xcode sin cuenta puesta, para que Expo la vuelva a poner y la renueve. */
export function sinCuenta(proyectoDeXcode) {
  return proyectoDeXcode.replace(/^[ \t]*DEVELOPMENT_TEAM = [^;\n]*;\n/gm, '');
}

/** @returns {boolean} si el Mac tiene con qué firmar (`security find-identity`). */
export function hayCertificado(dice) {
  return /"(Apple Development|iPhone Developer): /.test(dice);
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

  const proyecto = join(RAIZ, `ios/${nombre}.xcodeproj/project.pbxproj`);
  const comoEstaba = readFileSync(proyecto, 'utf8');
  const cuenta = cuentaElegida(comoEstaba);
  writeFileSync(proyecto, sinCuenta(comoEstaba));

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
      env: { ...process.env, ...(cuenta ? { QFAITH_APPLE_EQUIPO: cuenta } : {}) },
    },
  );

  // Si se paró antes de volver a ponerla, que no se pierda la que se eligió en Xcode.
  if (cuentaElegida(readFileSync(proyecto, 'utf8')) === undefined) {
    writeFileSync(proyecto, comoEstaba);
  }
  if (status !== 0) process.exit(status ?? 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) instalar();
