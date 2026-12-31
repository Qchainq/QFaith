// `npm run iphone`: deja la aplicación lista en Xcode para instalarla en un iPhone con
// una cuenta de Apple gratuita. Solo funciona en un Mac.
//
// Hace falta porque Xcode, abierto desde el Dock, no ve las variables de la terminal:
// sin ellas la aplicación se compila sin saber a qué servidor conectarse y se cierra al
// abrirse. Aquí se dejan donde Xcode sí las lee, en `ios/`, que nunca se sube.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { problemasDelEntorno } from './comprobar-entorno.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const IOS = join(RAIZ, 'ios');
const XCODE_MINIMO = [26, 4];

/**
 * Con qué piezas se preparó la última vez. Fuera de `ios/`, que se crea de nuevo, y en una
 * carpeta que tampoco se sube.
 */
const MARCA = join(RAIZ, '.expo/piezas-de-iphone');
/**
 * Lo que se puso la primera vez. `ios/` se borra al crear el proyecto de nuevo: si se
 * cortara a la mitad habría que volver a escribirlo y a elegir la cuenta en Xcode.
 */
const GUARDADO = join(RAIZ, '.expo/para-iphone.json');
/** De lo que sale el proyecto de Xcode. Si no cambia, el que hay sirve. */
const DE_DONDE_SALE = ['package-lock.json', 'app.config.ts', 'assets/icono', 'assets/sonido'];

const VARIABLES = [
  'EXPO_PUBLIC_ENTORNO',
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_CORREO_AYUDA',
  'EXPO_PUBLIC_URL_PRIVACIDAD',
  'EXPO_PUBLIC_URL_CONDICIONES',
  'EXPO_PUBLIC_EDAD_MINIMA',
  'EXPO_PUBLIC_ACOMPANANTE',
  'EXPO_PUBLIC_ENTRAR_CON_APPLE',
  'QFAITH_APPLE_GRATUITA',
];

/** Lo único que se guarda. Todo acaba dentro de la aplicación: aquí no hay nada secreto. */
const SE_GUARDA = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_CORREO_AYUDA',
  'EXPO_PUBLIC_URL_PRIVACIDAD',
  'EXPO_PUBLIC_URL_CONDICIONES',
  'EXPO_PUBLIC_EDAD_MINIMA',
  'EXPO_PUBLIC_ACOMPANANTE',
  'QFAITH_APPLE_EQUIPO',
];

/**
 * Dónde encontrará Xcode a Node. Homebrew lo guarda en una carpeta con el número de
 * versión, que borra al actualizarlo; `opt` siempre lleva a la que haya.
 */
export function rutaDeNode(ejecutable) {
  return ejecutable.replace(/\/Cellar\/([^/]+)\/[^/]+\//, '/opt/$1/');
}

const entreComillas = (valor) => `'${valor.replaceAll("'", "'\\''")}'`;

/** Lo que Xcode lee antes de compilar (`ios/.xcode.env.local`). */
export function entornoParaXcode(variables, node) {
  return [
    ['NODE_BINARY', rutaDeNode(node)],
    ...VARIABLES.map((nombre) => [nombre, variables[nombre]?.trim()]),
  ]
    .filter(([, valor]) => valor)
    .map(([nombre, valor]) => `export ${nombre}=${entreComillas(valor)}\n`)
    .join('');
}

/**
 * Que el botón ▶ instale la aplicación entera. Como viene, la deja a medias y le pide el
 * resto al Mac cada vez que se abre: al desenchufar el cable dejaría de funcionar.
 */
export function queSeInstaleEntera(esquema) {
  const conRelease = esquema.replace(
    /(<LaunchAction\s+buildConfiguration = ")[^"]+"/,
    '$1Release"',
  );
  if (!/<LaunchAction\s+buildConfiguration = "Release"/.test(conRelease)) {
    throw new Error('El proyecto de Xcode no tiene la forma esperada.');
  }
  return conRelease;
}

/**
 * Que Xcode deje a React Native leer y cambiar sus propias piezas al compilar. Él lo
 * bloquea si se acepta su aviso «Update to recommended settings», y entonces la
 * compilación se para con «EPERM: operation not permitted».
 */
export function sinBloqueo(proyectoDeXcode) {
  return proyectoDeXcode
    .replace(/^[ \t]*ENABLE_USER_SCRIPT_SANDBOXING = [^;\n]*;\n/gm, '')
    .replace(
      /^([ \t]*)buildSettings = \{\n/gm,
      '$1buildSettings = {\n$1\tENABLE_USER_SCRIPT_SANDBOXING = NO;\n',
    );
}

/** Lo quita del proyecto de la aplicación y del de sus piezas. */
export function quitarElBloqueo(nombre) {
  for (const cual of [`${nombre}.xcodeproj`, 'Pods/Pods.xcodeproj']) {
    const proyecto = join(IOS, cual, 'project.pbxproj');
    if (existsSync(proyecto)) {
      writeFileSync(proyecto, sinBloqueo(readFileSync(proyecto, 'utf8')));
    }
  }
}

/** La cuenta de Apple que se eligió en Xcode la vez anterior, si hubo una. */
export function cuentaElegida(proyectoDeXcode) {
  return /DEVELOPMENT_TEAM = "?([A-Z0-9]{10})"?;/.exec(proyectoDeXcode)?.[1];
}

/** @returns {boolean} si esa versión («Xcode 26.4.1») sirve para esta aplicación. */
export function sirveEsteXcode(dice) {
  const [, mayor, menor] = /Xcode (\d+)(?:\.(\d+))?/.exec(dice) ?? [];
  if (mayor === undefined) return false;
  const [minimo, minimoMenor] = XCODE_MINIMO;
  return Number(mayor) > minimo || (Number(mayor) === minimo && Number(menor ?? 0) >= minimoMenor);
}

/**
 * Distinta en cuanto cambia una pieza, la configuración o un icono.
 *
 * Lo que empieza por punto no cuenta: el Finder deja un `.DS_Store` en cada carpeta que se
 * abre, y por mirar los iconos se volvería a instalar todo.
 */
export function huellaDe(raiz, rutas) {
  const huella = createHash('sha256');
  const anotar = (ruta) => {
    const entera = join(raiz, ruta);
    if (!statSync(entera).isDirectory()) {
      huella.update(`${ruta}\0`).update(readFileSync(entera));
      return;
    }
    for (const dentro of readdirSync(entera).sort()) {
      if (!dentro.startsWith('.')) anotar(`${ruta}/${dentro}`);
    }
  };
  rutas.forEach(anotar);
  return huella.digest('hex');
}

/**
 * Si hace falta volver a instalar las piezas y a crear el proyecto, que es lo que tarda.
 *
 * Sin marca, también: o se preparó antes de que se anotara, y no se sabe con qué, o se
 * cortó a la mitad. Darlo por bueno dejaría fuera lo nuevo sin que nadie se enterase.
 */
export const hayPiezasNuevas = (marca, huella) => marca !== huella;

export const marcaDePiezas = () => (existsSync(MARCA) ? readFileSync(MARCA, 'utf8') : null);
export const huellaDePiezas = () => huellaDe(RAIZ, DE_DONDE_SALE);

/** Lo que se puso la vez anterior, o nada. */
export function loGuardado() {
  try {
    return JSON.parse(readFileSync(GUARDADO, 'utf8'));
  } catch {
    return {};
  }
}

function guardar(variables) {
  mkdirSync(join(RAIZ, '.expo'), { recursive: true });
  const suyo = SE_GUARDA.map((nombre) => [nombre, variables[nombre]?.trim()]);
  const dice = JSON.stringify(Object.fromEntries(suyo.filter(([, valor]) => valor)));
  writeFileSync(GUARDADO, `${dice}\n`, { mode: 0o600 });
}

export function parar(...lineas) {
  console.error(`\n✗ ${lineas.join('\n  ')}\n`);
  process.exit(1);
}

function loQueDice(orden, ...argumentos) {
  try {
    return execFileSync(orden, argumentos, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

/** Cómo se llama el proyecto de Xcode, si ya está creado. */
export function nombreDelProyecto() {
  if (!existsSync(IOS)) return undefined;
  const proyecto = readdirSync(IOS).find((nombre) => nombre.endsWith('.xcodeproj'));
  return proyecto?.replace('.xcodeproj', '');
}

function cuentaDelProyecto() {
  const nombre = nombreDelProyecto();
  const proyecto = join(IOS, `${nombre}.xcodeproj/project.pbxproj`);
  return existsSync(proyecto) ? cuentaElegida(readFileSync(proyecto, 'utf8')) : undefined;
}

function comprobarElMac() {
  const xcode = loQueDice('xcodebuild', '-version');
  if (xcode === null) {
    parar(
      'No encuentro Xcode. Ábrelo una vez, acepta sus condiciones y espera a que termine de',
      'instalar lo que pida. Si ya lo hiciste, ejecuta esto y vuelve a probar:',
      '',
      'sudo xcode-select --switch /Applications/Xcode.app',
    );
  }
  if (!sirveEsteXcode(xcode)) {
    parar(
      `Hace falta Xcode ${XCODE_MINIMO.join('.')} o más nuevo, y tienes ${xcode.split('\n')[0]}.`,
      'Actualízalo desde la App Store y vuelve a probar.',
    );
  }
  if (loQueDice('pod', '--version') === null) {
    parar('Falta CocoaPods. Instálalo con esto y vuelve a probar:', '', 'brew install cocoapods');
  }
}

/** `sinAbrir`: lo ha pedido `iphone:instalar`, que sigue por su cuenta. */
function preparar({ sinAbrir }) {
  if (process.platform !== 'darwin') parar('Esto solo funciona en un Mac: Xcode no existe fuera.');

  const deAntes = loGuardado();
  const variables = {
    ...deAntes,
    ...Object.fromEntries(Object.entries(process.env).filter(([, valor]) => valor)),
    EXPO_PUBLIC_ENTORNO: 'staging',
    QFAITH_APPLE_GRATUITA: '1',
    // Apagado, y no sin poner: así manda sobre lo que diga un `.env`.
    EXPO_PUBLIC_ENTRAR_CON_APPLE: '0',
  };
  const problemas = problemasDelEntorno(variables);
  if (problemas.length > 0) parar(...problemas);
  comprobarElMac();

  // El proyecto se crea de nuevo cada vez, y con él se perdería la cuenta elegida.
  const cuenta = cuentaDelProyecto() ?? deAntes.QFAITH_APPLE_EQUIPO;
  if (cuenta) variables.QFAITH_APPLE_EQUIPO = cuenta;

  const ejecutar = (orden, argumentos, cwd = RAIZ) => {
    try {
      execFileSync(orden, argumentos, {
        cwd,
        stdio: 'inherit',
        // CocoaPods falla si la terminal no está en UTF-8.
        env: { ...variables, CI: '1', LANG: 'en_US.UTF-8' },
      });
    } catch {
      throw new Error('No ha terminado. El motivo está justo encima.');
    }
  };

  // Antes de borrar nada. Y sin marca hasta el final: si algo se corta, la próxima vez se
  // vuelve a hacer.
  guardar(variables);
  rmSync(MARCA, { force: true });

  console.log('\n▸ 1 de 3 · Creando el proyecto de Xcode');
  // Expo cambia dos órdenes de `package.json` al hacerlo. Se deja como estaba.
  const manifiesto = join(RAIZ, 'package.json');
  const comoEstaba = readFileSync(manifiesto);
  try {
    ejecutar('npx', ['expo', 'prebuild', '--platform', 'ios', '--no-install']);
  } finally {
    writeFileSync(manifiesto, comoEstaba);
  }

  console.log('\n▸ 2 de 3 · Dejándolo listo para tu iPhone');
  const nombre = nombreDelProyecto();
  if (nombre === undefined) parar('No se ha creado el proyecto de Xcode.');
  const esquema = join(IOS, `${nombre}.xcodeproj/xcshareddata/xcschemes/${nombre}.xcscheme`);
  writeFileSync(esquema, queSeInstaleEntera(readFileSync(esquema, 'utf8')));
  writeFileSync(join(IOS, '.xcode.env.local'), entornoParaXcode(variables, process.execPath));

  console.log('\n▸ 3 de 3 · Descargando las piezas de iPhone (la primera vez tarda)');
  ejecutar('pod', ['install'], IOS);
  quitarElBloqueo(nombre);

  const espacio = join(IOS, `${nombre}.xcworkspace`);
  if (!existsSync(espacio)) parar('CocoaPods no ha terminado de preparar el proyecto.');
  writeFileSync(MARCA, huellaDePiezas());
  if (sinAbrir) return;
  console.log('\n✓ Listo. Se abre Xcode: sigue en «Con una cuenta gratuita» de la guía.\n');
  ejecutar('open', [espacio]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Ctrl+C para lo que esté en marcha, y aquí se deja todo como estaba antes de salir.
  process.on('SIGINT', () => undefined);
  try {
    preparar({ sinAbrir: process.argv.includes('--sin-abrir') });
  } catch ({ message }) {
    parar(
      message,
      'Si habla de sitio («No space left on device»), libera espacio y vacía la papelera. Después,',
      'repite lo mismo: no hay que volver a poner la dirección, la clave ni la cuenta de Apple.',
    );
  }
}
