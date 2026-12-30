// `npm run iphone:instalar`: compila la aplicación, la pasa al iPhone conectado y la abre,
// sin tocar Xcode. Antes hay que haber ejecutado `npm run iphone` una vez.
//
// Después basta con `git pull` y esto. Si han cambiado las piezas las vuelve a instalar, y si
// no, aprovecha lo ya compilado: repetirlo todo cada vez tarda mucho y llena el disco.
//
// No basta con `expo run:ios`, por dos cosas:
// - Empaqueta por su cuenta y no lee `ios/.xcode.env.local`: la aplicación saldría sin
//   saber a qué servidor conectarse.
// - Solo pide a Apple el permiso para instalar si el proyecto no tiene cuenta puesta. Él
//   mismo la pone la primera vez, así que a los 7 días ya no lo renovaría.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  cuentaElegida,
  entornoParaXcode,
  hayPiezasNuevas,
  huellaDePiezas,
  loGuardado,
  marcaDePiezas,
  nombreDelProyecto,
  parar,
  quitarElBloqueo,
} from './preparar-iphone.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const VARIABLES = join(RAIZ, 'ios/.xcode.env.local');
const AJUSTES = join(RAIZ, 'ios/instalar.xcconfig');
/** El iPhone de la última vez. Se queda en este Mac: el número es de una persona. */
const MI_IPHONE = join(RAIZ, '.expo/mi-iphone');
/** Lo que se pone detrás para volver a la lista de iPhone. */
const ELEGIR = 'elegir';
/** Donde Xcode deja lo que compila, de todos los proyectos. */
const COMPILADO = join(homedir(), 'Library/Developer/Xcode/DerivedData');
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

/**
 * En qué iPhone: el que se diga, el de la última vez o, si no hay, el que se elija en la
 * lista. Lo demás que se ponga detrás se le pasa a Expo.
 */
export function enQueIphone([cual, ...resto], elDeSiempre) {
  if (cual === ELEGIR) return { iphone: null, resto };
  if (cual !== undefined && !cual.startsWith('-')) return { iphone: cual, resto };
  return {
    iphone: elDeSiempre?.trim() || null,
    resto: cual === undefined ? resto : [cual, ...resto],
  };
}

/**
 * Qué decir del sitio que queda, en GB. Sin sitio la compilación se corta a la mitad, y el
 * error que sale habla de una pieza cualquiera. Con piezas nuevas se compila todo otra vez,
 * que ocupa como la primera.
 */
export function comoVaDeSitio(libres, conPiezasNuevas = false) {
  if (libres < 2) return 'noCabe';
  return libres < (conPiezasNuevas ? 10 : 6) ? 'justo' : 'bien';
}

/**
 * Las carpetas donde Xcode guardó lo que compiló de este proyecto. De quién es cada una lo
 * apunta él dentro; la que no lo diga, o sea de otro, no se toca.
 */
export function loCompiladoDe(proyecto, carpeta) {
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta, { withFileTypes: true })
    .filter((una) => una.isDirectory())
    .map(({ name }) => join(carpeta, name))
    .filter((una) => {
      const datos = join(una, 'info.plist');
      if (!existsSync(datos)) return false;
      const [, de] =
        /<key>WorkspacePath<\/key>\s*<string>([^<]*)<\/string>/.exec(readFileSync(datos, 'utf8')) ??
        [];
      return de?.replaceAll('&amp;', '&').startsWith(`${proyecto}/`) === true;
    });
}

/** Los registros de Xcode de esta vez. Sin ninguno, ni siquiera se ha llegado a compilar. */
const registrosDesde = (cuando) =>
  REGISTROS.filter((cual) => existsSync(cual) && statSync(cual).mtimeMs > cuando);

/** Lo enseña y lo deja copiado, para poder pegarlo donde haga falta. */
function contarElFallo(recientes) {
  const motivo = motivoDelFallo(recientes.map((cual) => readFileSync(cual, 'utf8')).join('\n'));
  if (motivo === '') return;
  const copiado = spawnSync('pbcopy', { input: motivo }).status === 0;
  console.error(`\n▸ Por qué ha fallado:\n\n${motivo}\n`);
  if (copiado) console.error('✓ Ya está copiado: pégalo donde estés pidiendo ayuda.\n');
}

function sitioLibre() {
  const { bavail, bsize } = statfsSync(RAIZ);
  return (bavail * bsize) / 1e9;
}

/**
 * Lo mira antes de empezar. Con piezas nuevas, lo que compiló la versión anterior ya no
 * sirve: si el disco va justo se borra ahora, para no tener a la vez lo viejo y lo nuevo.
 * De `node_modules` y de `ios/` no hace falta: lo primero que hacen `npm ci` y `prebuild` es
 * quitar lo que hubiera.
 */
function mirarElSitio(conPiezasNuevas) {
  let libres = sitioLibre();
  if (conPiezasNuevas && comoVaDeSitio(libres, conPiezasNuevas) !== 'bien') {
    const viejo = loCompiladoDe(join(RAIZ, 'ios'), COMPILADO);
    if (viejo.length > 0) {
      console.log('▸ Se hace sitio: se borra lo compilado de la versión anterior.');
      try {
        for (const carpeta of viejo) rmSync(carpeta, { recursive: true, force: true });
      } catch {
        // Xcode lo estará usando. Se sigue con el sitio que haya.
      }
      libres = sitioLibre();
    }
  }

  const quedan = `En el disco quedan ${libres.toFixed(1).replace('.', ',')} GB libres`;
  switch (comoVaDeSitio(libres, conPiezasNuevas)) {
    case 'noCabe':
      parar(`${quedan}, y así se cortaría a la mitad.`, 'Haz sitio, vacía la papelera y repítelo.');
      break;
    case 'justo':
      console.warn(
        `\n! ${quedan}${conPiezasNuevas ? ', y lo recomendable son unos 10' : ''}. Se intenta igual.` +
          '\n  Si se corta con «No space left on device», es por eso: haz sitio, vacía la papelera y' +
          '\n  repite lo mismo. No se pierde nada.',
      );
  }
}

/** Las piezas y el proyecto de Xcode, desde el principio. Si no sale bien, no se sigue. */
function prepararDeNuevo() {
  const correr = (orden, argumentos) =>
    spawnSync(orden, argumentos, { cwd: RAIZ, stdio: 'inherit' }).status;

  if (correr('npm', ['ci']) !== 0) {
    parar(
      'No se han podido instalar las piezas. El motivo está justo encima; suele ser que falta',
      'sitio en el disco o que no hay conexión. Arréglalo y repite lo mismo: no se pierde nada.',
    );
  }
  const preparar = [process.execPath, 'scripts/preparar-iphone.mjs', '--sin-abrir'];
  // Si la otra vez se cortó ya no están, y las pone él con lo que guardó.
  const estado = existsSync(VARIABLES)
    ? correr('sh', ['-c', '. "$0" && exec "$@"', VARIABLES, ...preparar])
    : correr(preparar[0], preparar.slice(1));
  // Por qué, ya lo ha dicho él.
  if (estado !== 0) process.exit(estado ?? 1);
}

async function instalar() {
  if (process.platform !== 'darwin') parar('Esto solo funciona en un Mac: Xcode no existe fuera.');

  const aMedias = nombreDelProyecto() === undefined || !existsSync(VARIABLES);
  if (aMedias && loGuardado().EXPO_PUBLIC_SUPABASE_URL === undefined) {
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

  const conPiezasNuevas = aMedias || hayPiezasNuevas(marcaDePiezas(), huellaDePiezas());
  if (conPiezasNuevas) {
    console.log(
      aMedias
        ? '\n▸ La otra vez se quedó a medias, y se termina ahora. Esta vez tarda más;'
        : '\n▸ Hay piezas nuevas y se instalan antes. Esta vez tarda más;',
    );
    console.log('  las siguientes serán rápidas.');
  }
  mirarElSitio(conPiezasNuevas);
  if (conPiezasNuevas) prepararDeNuevo();
  const nombre = nombreDelProyecto();

  const argumentos = process.argv.slice(2);
  if (argumentos[0] === ELEGIR) rmSync(MI_IPHONE, { force: true });
  const elDeSiempre = existsSync(MI_IPHONE) ? readFileSync(MI_IPHONE, 'utf8') : null;
  const { iphone, resto } = enQueIphone(argumentos, elDeSiempre);
  const esElDeSiempre = iphone !== null && iphone !== argumentos[0];
  if (esElDeSiempre) {
    console.log(`\n▸ En el iPhone de la última vez: ${iphone}. Para elegir otro de la lista:`);
    console.log(`  npm run iphone:instalar ${ELEGIR}\n`);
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
  let cortado = false;
  process.on('SIGINT', () => (cortado = true));
  // Con la terminal entera para él: sin ella, Expo la llena al dibujar cómo va.
  const expo = spawn(
    'sh',
    [
      ...['-c', '. "$0" && exec "$@"', VARIABLES],
      ...['npx', 'expo', 'run:ios', '--configuration', 'Release', '--no-install'],
      ...['--no-bundler', '--device', ...(iphone === null ? [] : [iphone]), ...resto],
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
  const [codigo] = await once(expo, 'close');

  // Si se paró antes de volver a ponerla, que no se pierda la que se eligió en Xcode.
  if (cuentaElegida(readFileSync(proyecto, 'utf8')) === undefined) {
    writeFileSync(proyecto, comoEstaba);
  }
  if (codigo === 0) {
    // Solo ahora: un número mal escrito no se recuerda.
    if (iphone !== null) writeFileSync(MI_IPHONE, iphone);
    return;
  }
  if (cortado) process.exit(130);
  const recientes = registrosDesde(empieza);
  if (iphone !== null && recientes.length === 0) {
    parar(
      `No ha llegado a compilar. Lo normal es que el Mac no encuentre ${esElDeSiempre ? 'el iPhone de la última vez' : 'ese iPhone'}:`,
      `${iphone}. Conéctalo con el cable, desbloquéalo y repite lo mismo.`,
      '',
      'Si es otro iPhone, o le has cambiado el nombre, elígelo de la lista con esto:',
      '',
      `npm run iphone:instalar ${ELEGIR}`,
    );
  }
  contarElFallo(recientes);
  process.exit(codigo ?? 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Ctrl+C para lo que esté en marcha, y aquí se deja todo como estaba antes de salir.
  process.on('SIGINT', () => undefined);
  await instalar();
}
