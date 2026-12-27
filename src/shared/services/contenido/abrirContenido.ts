// Abrir un registro sabiendo solo de qué tipo es.
//
// Cada módulo abre lo suyo con su esquema. Esto es para lo que trata todo por
// igual: la copia para llevarse, los cambios por decidir y la papelera.
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, DominioCifrado, SobreCifrado } from '@shared/services/crypto/tipos';

import { DOMINIO_POR_TIPO, type TipoContenido } from './catalogo';

export interface LlaveDeContenido {
  readonly usuarioId: string;
  readonly claveDeDominio: (dominio: DominioCifrado) => ClaveContenido;
}

export type ContenidoAbierto =
  | { readonly legible: true; readonly contenido: unknown }
  /** No dice por qué: el motivo hablaría de lo que hay dentro (invariante 2). */
  | { readonly legible: false };

export function abrirContenido(
  llave: LlaveDeContenido,
  registro: { readonly tipo: TipoContenido; readonly id: string; readonly sobre: SobreCifrado },
): ContenidoAbierto {
  // Un marcador o una inscripción no llevan nada escrito.
  if (registro.sobre.encryptedPayload.length === 0) return { legible: true, contenido: null };

  try {
    const texto = descifrar({
      sobre: registro.sobre,
      clave: llave.claveDeDominio(DOMINIO_POR_TIPO[registro.tipo]),
      vinculo: { usuarioId: llave.usuarioId, tipoEntidad: registro.tipo, entidadId: registro.id },
    });
    return { legible: true, contenido: JSON.parse(texto) };
  } catch {
    return { legible: false };
  }
}

/**
 * El mismo contenido, preparado para vivir con otro identificador.
 *
 * El sobre va atado a su registro, así que no se puede copiar tal cual: hay
 * que abrirlo y volverlo a cerrar. `null` si no se puede abrir.
 */
export function cerrarConOtroId(
  llave: LlaveDeContenido & { readonly claveHash: () => Uint8Array },
  registro: { readonly tipo: TipoContenido; readonly id: string; readonly sobre: SobreCifrado },
  idNuevo: string,
): SobreCifrado | null {
  const abierto = abrirContenido(llave, registro);
  if (!abierto.legible) return null;

  return cifrar({
    contenido: JSON.stringify(abierto.contenido),
    clave: llave.claveDeDominio(DOMINIO_POR_TIPO[registro.tipo]),
    claveHash: llave.claveHash(),
    vinculo: { usuarioId: llave.usuarioId, tipoEntidad: registro.tipo, entidadId: idNuevo },
  });
}
