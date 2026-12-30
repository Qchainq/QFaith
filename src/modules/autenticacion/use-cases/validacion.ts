// Validación de los formularios de acceso.
//
// Se define con esquemas para que la misma regla valga en el formulario y en
// cualquier otro punto que reciba estos datos, sin duplicar comprobaciones.
// Los mensajes son claves de i18n, nunca texto literal.
import { z } from 'zod';

/**
 * Más de lo que se pide en otros sitios, porque aquí la contraseña es la única
 * barrera: con ella se cierra el contenido, y quien robara la base de datos
 * podría probar todas las que quisiera (ver `contrasena.ts`).
 */
export const LONGITUD_MINIMA_CONTRASENA = 12;
const LETRAS_DISTINTAS_MINIMAS = 5;
const SIN_SEGUIDAS_MINIMAS = 5;

/**
 * Lo que la gente alarga con números para llegar al mínimo.
 *
 * Se compara sin cifras, signos ni acentos: «Contraseña-2026» es la misma que
 * «contrasena».
 */
const DEMASIADO_COMUNES = new Set([
  '',
  'password',
  'passwordpassword',
  'contrasena',
  'contrasenacontrasena',
  'micontrasena',
  'qwerty',
  'qwertyuiop',
  'asdfghjkl',
  'abcdefghijkl',
  'iloveyou',
  'teamo',
  'jesus',
  'jesuschrist',
  'jesucristo',
  'jesusteama',
  'jesusteamo',
  'jesuslovesyou',
  'dios',
  'diosesamor',
  'diosesbueno',
  'diosteama',
  'diosteamo',
  'diosesfiel',
  'godislove',
  'godisgood',
  'cristoteama',
  'cristovive',
  'amen',
  'qfaith',
  'agendalider',
  'agendadelider',
]);

export const esquemaCorreo = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { message: 'autenticacion.correoInvalido' })
  .email({ message: 'autenticacion.correoInvalido' });

/**
 * ¿Es uno de los que hace Apple para quien no quiere dar el suyo?
 *
 * Nadie se lo sabe de memoria, y en un Android hace falta para entrar.
 */
export const esCorreoDeApple = (correo: string): boolean =>
  correo.toLowerCase().endsWith('@privaterelay.appleid.com');

/** Lo que tiene que quedar al quitar el nombre del correo. */
const RESTO_MINIMO = 8;

/**
 * Cifras, signos y acentos sueltos de un texto en minúsculas y descompuesto.
 *
 * Por rangos y no con `\p{L}`, que el motor de los teléfonos no admite en todas
 * sus versiones. Las letras de otros alfabetos se quedan.
 */
const NO_SON_LETRAS = /[\u0000-\u0060\u007b-\u00bf\u0300-\u036f]/g;

/** Las que no repiten la de antes ni son la siguiente del abecedario, o de los números. */
function sinSeguidas(contrasena: string): number {
  const puntos = [...contrasena].map((letra) => letra.codePointAt(0) ?? 0);
  return puntos.filter((punto, i) => Math.abs(punto - (puntos[i - 1] ?? -9)) > 1).length;
}

/**
 * Qué le falta a una contraseña que se está eligiendo, o `null` si vale.
 *
 * Solo al elegirla. Al entrar no se comprueba nada: ya existe, y decir que es
 * corta a quien la escribió mal no le ayuda.
 */
export function revisarContrasenaNueva(contrasena: string, correo: string): string | null {
  if ([...contrasena].length < LONGITUD_MINIMA_CONTRASENA) {
    return 'autenticacion.contrasenaCorta';
  }
  const enMinusculas = contrasena.toLowerCase();
  const soloLetras = enMinusculas.normalize('NFD').replace(NO_SON_LETRAS, '');
  const nombreDelCorreo = correo.trim().toLowerCase().split('@')[0] ?? '';

  const facil =
    new Set(enMinusculas).size < LETRAS_DISTINTAS_MINIMAS ||
    // «abcdefghijkl» tiene doce letras distintas, y es de las primeras que se prueban.
    sinSeguidas(enMinusculas) < SIN_SEGUIDAS_MINIMAS ||
    DEMASIADO_COMUNES.has(soloLetras) ||
    // El nombre del correo no cuenta: solo lo que se le haya añadido.
    enMinusculas.replace(nombreDelCorreo, '').length < RESTO_MINIMO;
  return facil ? 'autenticacion.contrasenaFacil' : null;
}

export interface Fuerza {
  /** De cuatro. */
  readonly tramos: 1 | 2 | 3 | 4;
  readonly nombre: 'corta' | 'facil' | 'vale' | 'segura' | 'muySegura';
}

/**
 * Lo que costaría adivinarla. La que no vale se queda en un tramo; de las que valen, lo que
 * cuenta es el largo, que es lo que de verdad encarece probarlas todas. Repetir lo mismo la
 * alarga sin encarecerla, así que además tiene que llevar letras distintas.
 */
export function fuerzaDeContrasena(contrasena: string, correo: string): Fuerza {
  const falta = revisarContrasenaNueva(contrasena, correo);
  if (falta === 'autenticacion.contrasenaCorta') return { tramos: 1, nombre: 'corta' };
  if (falta !== null) return { tramos: 1, nombre: 'facil' };
  const enMinusculas = contrasena.toLowerCase();
  const cuentan = sinSeguidas(enMinusculas);
  const distintas = new Set(enMinusculas).size;
  if (cuentan >= 18 && distintas >= 10) return { tramos: 4, nombre: 'muySegura' };
  if (cuentan >= 14 && distintas >= 8) return { tramos: 3, nombre: 'segura' };
  return { tramos: 2, nombre: 'vale' };
}

/**
 * El código que llega por correo.
 *
 * Cuántas cifras tiene se elige en Supabase, de seis a diez, así que aquí no se
 * da por hecho. Se admite con espacios, que es como lo pegan algunos teclados.
 */
export const esquemaCodigo = z
  .string()
  .transform((valor) => valor.replace(/\s+/g, ''))
  .refine((valor) => /^\d{6,10}$/.test(valor), { message: 'autenticacion.codigoInvalido' });

/** Lo que escribe la persona. De aquí no pasa tal cual al servidor. */
export interface Credenciales {
  readonly correo: string;
  readonly contrasena: string;
}

/** Devuelve la clave de i18n del primer error, o null si todo es válido. */
export function primerError(resultado: z.ZodSafeParseResult<unknown>): string | null {
  if (resultado.success) {
    return null;
  }
  return resultado.error.issues[0]?.message ?? 'errores.validacion';
}
