// De la contraseña de la persona salen dos llaves, y las dos se hacen aquí.
//
// ── Decisiones de diseño (Opus) ───────────────────────────────────────────
//
// 1. **El servidor no recibe la contraseña.** Con ella y con el sobre que
//    guarda podría abrir la clave maestra, y con la maestra, todo lo demás. De
//    la contraseña sale una raíz con Argon2id y de la raíz, con HKDF, dos
//    llaves que no permiten calcular la una desde la otra: el *secreto de
//    acceso*, que es lo que Supabase cree que es la contraseña, y la *llave de
//    sobre*, que cierra la clave maestra y no sale nunca del teléfono. Es la
//    construcción de los gestores de contraseñas de extremo a extremo.
//
// 2. **La sal sale del correo.** Hay que derivar antes de entrar, cuando
//    todavía no se le puede pedir nada al servidor. No es secreta: lo que tiene
//    que hacer es que dos personas con la misma contraseña no compartan llaves,
//    y que no se pueda preparar un diccionario que valga para todo el mundo.
//    Consecuencia: **cambiar el correo de una cuenta exige volver a derivar**
//    (ver `cambiarCorreo.ts`). Se pensó en que la sal la diera el servidor, que
//    lo evitaría. Pero uno que quisiera leer lo de todos daría la misma a todo
//    el mundo, y volvería a valer un solo diccionario.
//
// 3. **Los parámetros son fijos por versión**, por lo mismo: antes de entrar no
//    hay dónde consultarlos. Endurecerlos es una versión nueva, que se prueba
//    primero y si no entra se prueba la anterior.
//
// 4. **La barrera es la contraseña.** Quien robe la base de datos puede probar
//    contraseñas contra el sobre sin que nadie lo frene, y Argon2id solo hace
//    que cada intento cueste. Por eso al elegirla se pide más que en otros
//    sitios (ver `validacion.ts`).
//
// Coste medido con esta implementación en el motor de los teléfonos, sobre el
// servidor de desarrollo: unos once segundos. Se paga una vez al entrar o al
// cambiarla, nunca al abrir la aplicación. Una implementación nativa daría
// exactamente las mismas llaves, así que se puede cambiar sin tocar cuentas.
//
// Nada de este archivo debe registrar nunca su entrada o su salida.
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { generarBytesAleatorios } from './aleatoriedad';
import { aBase64, aBytes, desdeBase64, limpiar } from './codificacion';
import type { ParametrosKdf, SobreRecuperacion } from './tipos';

const LONGITUD_LLAVE = 32;
const LONGITUD_NONCE = 24;
const LONGITUD_SAL = 16;

/** Los mínimos de OWASP. El servidor rechaza un sobre que baje de aquí. */
export const PARAMETROS_KDF = {
  algoritmo: 'argon2id',
  memoriaKiB: 19456,
  iteraciones: 2,
  paralelismo: 1,
} as const satisfies Omit<ParametrosKdf, 'salBase64'>;

/** Cambiar cualquiera de estas deja fuera a todas las cuentas. */
const ETIQUETAS = {
  sal: 'qfaith/contrasena/v1/sal',
  acceso: 'qfaith/contrasena/v1/acceso',
  sobre: 'qfaith/contrasena/v1/sobre',
} as const;

/** La primera cerraba con una frase de recuperación, que ya no existe. */
const VERSION_SOBRE = 2;

declare const marca: unique symbol;

/**
 * Lo único que se le da a Supabase como contraseña.
 *
 * El tipo lleva marca para que no se pueda pasar en su lugar lo que escribió la
 * persona: sería un fallo de seguridad que ninguna prueba vería, porque se
 * entraría igual.
 */
export type SecretoDeAcceso = string & { readonly [marca]: 'SecretoDeAcceso' };

/** Cierra y abre la clave maestra. Nunca sale del teléfono. */
export interface LlaveDeSobre {
  readonly material: Uint8Array;
  readonly parametrosKdf: ParametrosKdf;
}

export interface LlavesDeContrasena {
  readonly secretoDeAcceso: SecretoDeAcceso;
  readonly llaveDeSobre: LlaveDeSobre;
}

function salDe(correo: string): Uint8Array {
  // Supabase guarda los correos en minúsculas. Quien lo escriba con mayúscula
  // es la misma persona y tiene que llegar a la misma sal.
  const normalizado = correo.trim().toLowerCase();
  return sha256(aBytes(`${ETIQUETAS.sal}:${normalizado}`)).subarray(0, LONGITUD_SAL);
}

/**
 * Deja que se pinte lo último antes de ocupar el hilo.
 *
 * La variante asíncrona de Argon2id cede entre microtareas, y con eso React no
 * llega a pintar: sin esta espera, quien pulsa «Entrar» no ve ni el botón
 * cargando hasta que ha terminado.
 */
const dejarPintar = (): Promise<void> => new Promise((seguir) => setTimeout(seguir, 50));

type AjustesKdf = Omit<ParametrosKdf, 'salBase64'>;

export async function derivarDeContrasena(parametros: {
  readonly correo: string;
  readonly contrasena: string;
  /** Solo para las pruebas: con los de verdad, cada caso costaría segundos. */
  readonly ajustesKdf?: AjustesKdf;
}): Promise<LlavesDeContrasena> {
  return derivar(parametros.contrasena, salDe(parametros.correo), parametros.ajustesKdf);
}

/**
 * La llave con la que esta contraseña habría cerrado este sobre.
 *
 * Un sobre se puede haber cerrado cuando la cuenta tenía otro correo. Su sal va
 * con él y no es secreta. De aquí sale **solo la llave de sobre**, que no se manda
 * a nadie: una sal que diera el servidor no sirve para hacer el secreto con el
 * que se entra.
 */
export async function derivarParaSobre(parametros: {
  readonly sobre: SobreRecuperacion;
  readonly contrasena: string;
  readonly ajustesKdf?: AjustesKdf;
}): Promise<LlaveDeSobre> {
  const sal = desdeBase64(parametros.sobre.parametrosKdf.salBase64);
  return (await derivar(parametros.contrasena, sal, parametros.ajustesKdf)).llaveDeSobre;
}

/** ¿Se cerró con el mismo correo? Si no, puede ser la misma contraseña y no abrir. */
export function mismoCorreo(llave: LlaveDeSobre, sobre: SobreRecuperacion): boolean {
  return llave.parametrosKdf.salBase64 === sobre.parametrosKdf.salBase64;
}

async function derivar(
  escrita: string,
  sal: Uint8Array,
  { memoriaKiB, iteraciones, paralelismo, algoritmo }: AjustesKdf = PARAMETROS_KDF,
): Promise<LlavesDeContrasena> {
  // Un teclado puede mandar la «ñ» como una letra o como dos. Se ven igual y
  // tienen que valer igual.
  const contrasena = aBytes(escrita.normalize('NFKC'));

  await dejarPintar();
  const raiz = await argon2idAsync(contrasena, sal, {
    t: iteraciones,
    m: memoriaKiB,
    p: paralelismo,
    dkLen: LONGITUD_LLAVE,
  });
  const separar = (etiqueta: string): Uint8Array =>
    hkdf(sha256, raiz, undefined, aBytes(etiqueta), LONGITUD_LLAVE);

  const acceso = separar(ETIQUETAS.acceso);
  const llaves: LlavesDeContrasena = {
    // El prefijo dice de qué versión es y, de paso, cumple cualquier regla de
    // «una mayúscula, un número y un símbolo» que tenga puesta el proyecto.
    secretoDeAcceso: `Q1.${aBase64(acceso)}` as SecretoDeAcceso,
    llaveDeSobre: {
      material: separar(ETIQUETAS.sobre),
      parametrosKdf: { algoritmo, memoriaKiB, iteraciones, paralelismo, salBase64: aBase64(sal) },
    },
  };

  limpiar(contrasena);
  limpiar(raiz);
  limpiar(acceso);
  return llaves;
}

/** Ata el sobre a su cuenta: el de otra persona no abre aquí. */
const datosDelSobre = (usuarioId: string): Uint8Array =>
  aBytes(`qfaith/recuperacion/v${VERSION_SOBRE}/${usuarioId}`);

/**
 * Cierra la clave maestra con la contraseña.
 *
 * El resultado es lo que permite abrir la cuenta en otro teléfono, y es lo
 * único que se sube.
 */
export function crearSobreRecuperacion(parametros: {
  readonly usuarioId: string;
  readonly claveMaestra: Uint8Array;
  readonly llave: LlaveDeSobre;
}): SobreRecuperacion {
  const { usuarioId, claveMaestra, llave } = parametros;
  const nonce = generarBytesAleatorios(LONGITUD_NONCE);
  const cifrador = xchacha20poly1305(llave.material, nonce, datosDelSobre(usuarioId));
  return {
    envoltorioBase64: aBase64(cifrador.encrypt(claveMaestra)),
    nonceBase64: aBase64(nonce),
    parametrosKdf: llave.parametrosKdf,
    version: VERSION_SOBRE,
  };
}

/**
 * La clave maestra que hay en el sobre, o `null` si no se cerró con esta llave.
 *
 * Que no abra no es un error: es lo que pasa después de «Olvidé mi contraseña»,
 * hasta que se vuelve a cerrar con la nueva.
 */
export function abrirSobreRecuperacion(parametros: {
  readonly usuarioId: string;
  readonly sobre: SobreRecuperacion;
  readonly llave: LlaveDeSobre;
}): Uint8Array | null {
  const { usuarioId, sobre, llave } = parametros;
  try {
    return xchacha20poly1305(
      llave.material,
      desdeBase64(sobre.nonceBase64),
      datosDelSobre(usuarioId),
    ).decrypt(desdeBase64(sobre.envoltorioBase64));
  } catch {
    return null;
  }
}
