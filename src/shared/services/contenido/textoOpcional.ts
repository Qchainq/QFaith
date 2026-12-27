// El texto que puede acompañar a un registro: la nota de un pulso o de un
// subrayado, la reflexión de un día.
//
// Es opcional, y ahí está el peligro: «no escribió nada» y «no se puede abrir»
// se parecen mucho. Tomar lo segundo por lo primero enseña un campo en blanco, y
// guardarlo borra lo que había sin que nadie lo sepa (invariante 5).
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, SobreCifrado, VinculoRegistro } from '@shared/services/crypto/tipos';

export interface TextoOpcional {
  readonly texto: string;
  /** Hay algo escrito que aquí no se puede abrir. No es lo mismo que vacío. */
  readonly ilegible: boolean;
}

export function abrirTextoOpcional(parametros: {
  readonly sobre: SobreCifrado;
  readonly clave: () => ClaveContenido;
  readonly vinculo: VinculoRegistro;
  /** Saca el texto de lo que había dentro. Si no tiene la forma esperada, lanza. */
  readonly leer: (contenido: unknown) => string;
}): TextoOpcional {
  const { sobre, vinculo, leer } = parametros;
  if (sobre.encryptedPayload.length === 0) return { texto: '', ilegible: false };

  // Fuera del intento: que falte la clave porque la aplicación se ha bloqueado
  // no dice nada de lo que hay escrito.
  const clave = parametros.clave();
  try {
    return { texto: leer(JSON.parse(descifrar({ sobre, clave, vinculo }))), ilegible: false };
  } catch {
    return { texto: '', ilegible: true };
  }
}

/**
 * El sobre con el que guardar, sin llevarse por delante lo que no se abre.
 *
 * Si no se ha escrito nada, se queda el que había. Si se ha escrito algo, en un
 * registro no caben las dos cosas: se falla, que se ve y deja lo escrito en
 * pantalla, antes que perder una de las dos en silencio.
 */
export function sobreQueConserva(parametros: {
  readonly previo: { readonly sobre: SobreCifrado; readonly ilegible: boolean } | null;
  readonly texto: string;
  readonly cifrar: () => SobreCifrado;
}): SobreCifrado {
  const { previo, texto, cifrar } = parametros;
  if (previo === null || !previo.ilegible) return cifrar();
  if (texto.length > 0) throw new Error('Lo que no se puede abrir no se sustituye');
  return previo.sobre;
}
