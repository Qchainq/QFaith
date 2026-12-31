// Se ejecuta en el servidor de Expo antes de compilar (`eas-build-pre-install`).
//
// Todo lo que empieza por `EXPO_PUBLIC_` acaba dentro de la aplicación, en el
// teléfono de cada persona, y de ahí no se puede retirar. Aquí se para la
// compilación si en ese sitio hay una clave secreta, o si falta algo sin lo que la
// aplicación se cerraría al abrirse.
//
// Nunca imprime el valor de una variable: solo su nombre.
import { pathToFileURL } from 'node:url';

const ENTORNOS = ['development', 'test', 'staging', 'production'];
/** Lo que se lee desde dentro de la aplicación, y qué es cada cosa. */
const PAGINAS_LEGALES = {
  EXPO_PUBLIC_URL_PRIVACIDAD: 'la política de privacidad',
  EXPO_PUBLIC_URL_CONDICIONES: 'las condiciones de uso',
};
const SOLO_PARA_VERIFICAR = ['QFAITH_SUPABASE_SECRET', 'SUPABASE_SERVICE_ROLE_KEY'];

/** Las claves antiguas de Supabase son un JWT que dice dentro qué papel tienen. */
function papelDe(valor) {
  const partes = valor.split('.');
  if (partes.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')).role ?? null;
  } catch {
    return null;
  }
}

function esClaveSecreta(valor) {
  const limpio = valor.trim();
  return limpio.startsWith('sb_secret_') || papelDe(limpio) === 'service_role';
}

/** @returns {string[]} lo que hay que corregir; vacío si se puede compilar. */
export function problemasDelEntorno(variables) {
  const problemas = [];

  for (const [nombre, valor] of Object.entries(variables)) {
    if (nombre.startsWith('EXPO_PUBLIC_') && valor && esClaveSecreta(valor)) {
      problemas.push(
        `${nombre} contiene una clave SECRETA de Supabase. Quedaría dentro de la aplicación. ` +
          'Pon la clave pública («publishable» o «anon») y cambia la secreta en Supabase.',
      );
    }
  }
  for (const nombre of SOLO_PARA_VERIFICAR) {
    if (variables[nombre]) {
      problemas.push(`${nombre} no hace falta para compilar. Bórrala de las variables de Expo.`);
    }
  }

  const entorno = variables.EXPO_PUBLIC_ENTORNO ?? 'development';
  if (!ENTORNOS.includes(entorno)) {
    problemas.push(`EXPO_PUBLIC_ENTORNO tiene que ser uno de estos: ${ENTORNOS.join(', ')}.`);
  }
  if (entorno === 'staging' || entorno === 'production') {
    if (!/^https:\/\/[^\s/]+/.test(variables.EXPO_PUBLIC_SUPABASE_URL ?? '')) {
      problemas.push('Falta EXPO_PUBLIC_SUPABASE_URL, o no empieza por https://.');
    }
    if (!variables.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim()) {
      problemas.push('Falta EXPO_PUBLIC_SUPABASE_ANON_KEY.');
    }
  }

  for (const [nombre, que] of Object.entries(PAGINAS_LEGALES)) {
    const valor = variables[nombre]?.trim();
    // Una dirección mal escrita cerraría la aplicación al abrirse, sea la compilación que sea.
    if (valor ? !/^https:\/\/[^\s/]+/.test(valor) : entorno === 'production') {
      problemas.push(`Falta ${nombre}, o no empieza por https://. Las tiendas piden ${que}.`);
    }
  }
  const edad = variables.EXPO_PUBLIC_EDAD_MINIMA?.trim();
  if (edad ? !/^1[3-8]$/.test(edad) : entorno === 'production') {
    problemas.push(
      'Falta EXPO_PUBLIC_EDAD_MINIMA, o no es un número del 13 al 18. Es la que piden las condiciones.',
    );
  }
  const correo = variables.EXPO_PUBLIC_CORREO_AYUDA?.trim();
  if (correo ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) : entorno === 'production') {
    problemas.push('Falta EXPO_PUBLIC_CORREO_AYUDA, o no es un correo. Es a donde se pide ayuda.');
  }
  return problemas;
}

/**
 * Lo que se apaga solo si falta su variable, sin que nadie lo note hasta tenerlo instalado.
 * No para la compilación: puede ser a propósito.
 *
 * @returns {string[]}
 */
export function avisosDelEntorno(variables) {
  const entorno = variables.EXPO_PUBLIC_ENTORNO ?? 'development';
  if (entorno !== 'staging' && entorno !== 'production') return [];

  const avisos = [];
  if (variables.EXPO_PUBLIC_ENTRAR_CON_APPLE !== '1') {
    avisos.push(
      'Sin EXPO_PUBLIC_ENTRAR_CON_APPLE=1 no se podrá entrar con Apple. Si en el iPhone se ' +
        'entra con Google, la App Store también pide Apple.',
    );
  }
  if (variables.EXPO_PUBLIC_ACOMPANANTE !== '1') {
    avisos.push('Sin EXPO_PUBLIC_ACOMPANANTE=1 el Acompañante no aparece en la aplicación.');
  }
  return avisos;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problemas = problemasDelEntorno(process.env);
  for (const problema of problemas) console.error(`✗ ${problema}`);
  if (problemas.length > 0) process.exit(1);
  for (const aviso of avisosDelEntorno(process.env)) console.warn(`! ${aviso}`);
  console.log('✓ Las variables de entorno están bien para compilar.');
}
