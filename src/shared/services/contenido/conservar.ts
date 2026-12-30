// Corregir algo sin llevarse por delante lo que esta versión no entiende.
//
// Dos teléfonos no se actualizan a la vez. Lo que escribe el nuevo puede traer un campo
// que el viejo no conoce, o un tipo de entrada que no está en su lista. Al leerlo se deja
// fuera, y está bien; pero si al guardar se vuelve a escribir solo lo que se entendió, con
// corregir una coma se pierde lo demás en los dos (invariante 5).
//
// Por eso se parte siempre de lo que había, y encima se pone solo lo que haya cambiado.
// Todo repositorio que corrige algo cifra con `cifrarConservando`. Los que además llevan
// en claro un código de una lista cerrada, que puede crecer, pasan esos datos por
// `conservando`.
//
// Se mira campo a campo, no dentro de cada uno: un aviso que se cambia se cambia entero.
// Así que lo que se añada más adelante va en un campo nuevo, no dentro de uno que ya hay.
import type { ZodType } from 'zod';

import type { AlmacenLocal, MarcaDeVersion } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, SobreCifrado, VinculoRegistro } from '@shared/services/crypto/tipos';

/** Los dos han pasado por el mismo sitio, así que lo tienen todo en el mismo orden. */
const esIgual = (uno: unknown, otro: unknown): boolean =>
  JSON.stringify(uno) === JSON.stringify(otro);

/**
 * `nuevo`, puesto sobre lo que había.
 *
 * `leido` es lo que esta versión entendió de ello. Donde lo nuevo dice lo mismo que se
 * leyó, nadie ha cambiado nada, y se queda lo que hubiera: un código que no está en la
 * lista, o que el campo todavía no existiera.
 */
export function conservando<T extends object>(
  habia: Readonly<Record<string, unknown>> | null | undefined,
  leido: T | null,
  nuevo: T,
): T {
  if (habia === null || habia === undefined || leido === null) return nuevo;
  const cambiado = Object.entries(nuevo).filter(
    ([campo, valor]) => !esIgual(valor, leido[campo as keyof T]),
  );
  return { ...(habia as T), ...Object.fromEntries(cambiado) };
}

/**
 * Lo que había escrito cuando se empezó a corregir, o `null` si no había nada.
 *
 * Si se abrió un formulario es lo que se leyó entonces, aunque después haya llegado otra
 * cosa: juntar las dos es del motor.
 */
export async function sobreQueSeCorrige(
  almacen: AlmacenLocal,
  tipoEntidad: string,
  id: string,
  marca?: MarcaDeVersion,
): Promise<SobreCifrado | null> {
  const version = marca === undefined ? await obtenerVigente(almacen, tipoEntidad, id) : marca;
  return version === null || version.eliminadoEn !== null ? null : version.sobre;
}

/** Cifra `contenido` con lo que hubiera en `habia` y esta versión no entienda. */
export function cifrarConservando<T extends object>(parametros: {
  readonly esquema: ZodType<T>;
  readonly contenido: T;
  /**
   * Lo que anota la aplicación por su cuenta. Dos versiones que solo se distinguen en eso
   * dicen lo mismo, y no se le pregunta a nadie con cuál se queda.
   */
  readonly loQueNadieEscribe?: readonly (keyof T & string)[];
  /** De `sobreQueSeCorrige`. */
  readonly habia: SobreCifrado | null;
  readonly clave: ClaveContenido;
  readonly claveHash: Uint8Array;
  readonly vinculo: VinculoRegistro;
}): SobreCifrado {
  const { esquema, habia, loQueNadieEscribe, clave, claveHash, vinculo } = parametros;
  const abierto = habia === null ? null : abrir(habia, clave, vinculo);
  const leido = esquema.safeParse(abierto);
  const contenido = conservando(
    abierto,
    leido.success ? leido.data : null,
    esquema.parse(parametros.contenido),
  );
  return cifrar({
    contenido: JSON.stringify(contenido),
    paraComparar: loQueNadieEscribe && JSON.stringify(sin(contenido, loQueNadieEscribe)),
    clave,
    claveHash,
    vinculo,
  });
}

const sin = (contenido: object, campos: readonly string[]): object =>
  Object.fromEntries(Object.entries(contenido).filter(([campo]) => !campos.includes(campo)));

/** `null` si no se puede. Quien no deja corregir lo que no se abre lo hace antes. */
function abrir(
  sobre: SobreCifrado,
  clave: ClaveContenido,
  vinculo: VinculoRegistro,
): Readonly<Record<string, unknown>> | null {
  try {
    return JSON.parse(descifrar({ sobre, clave, vinculo })) as Record<string, unknown> | null;
  } catch {
    return null;
  }
}
