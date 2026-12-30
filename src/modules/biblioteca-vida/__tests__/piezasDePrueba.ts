// Lo escrito, cerrado con el cifrado de verdad, para las pruebas de la Biblioteca.
import type { Metadatos, RegistroLocal } from '@shared/database/tipos';
import {
  DOMINIO_POR_TIPO,
  TIPOS_DE_CONTENIDO,
  type TipoContenido,
} from '@shared/services/contenido/catalogo';
import { cifrar, crearClaveContenido } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, DominioCifrado } from '@shared/services/crypto/tipos';

import { TIPO_DEL_ORIGINAL, type Origen, type Pieza } from '../models/biblioteca';

export const USUARIO = 'usuario-1';
export const CLAVE_HASH = new Uint8Array(32).fill(7);

const claves = new Map<DominioCifrado, ClaveContenido>(
  TIPOS_DE_CONTENIDO.map((tipo) => [
    DOMINIO_POR_TIPO[tipo],
    crearClaveContenido(DOMINIO_POR_TIPO[tipo]),
  ]),
);
export function claveDeDominio(dominio: DominioCifrado): ClaveContenido {
  const clave = claves.get(dominio);
  if (clave === undefined) throw new Error(`no hay clave de ${dominio}`);
  return clave;
}

export const registroDePrueba = (
  tipo: TipoContenido,
  id: string,
  contenido: object,
  metadatos: Metadatos = {},
  cambio: Partial<RegistroLocal> = {},
): RegistroLocal => ({
  id,
  usuarioId: USUARIO,
  tipoEntidad: tipo,
  sobre: cifrar({
    contenido: JSON.stringify(contenido),
    clave: claveDeDominio(DOMINIO_POR_TIPO[tipo]),
    claveHash: CLAVE_HASH,
    vinculo: { usuarioId: USUARIO, tipoEntidad: tipo, entidadId: id },
  }),
  metadatos,
  version: 1,
  revisionRemota: 0,
  estado: 'sincronizado',
  creadoEn: '2026-08-01T15:00:00.000Z',
  actualizadoEn: '2026-08-01T15:00:00.000Z',
  eliminadoEn: null,
  dispositivoId: null,
  ...cambio,
});

/** Una pieza ya mirada. Solo se dice lo que importa en cada prueba. */
export const piezaDePrueba = (
  id: string,
  origen: Origen,
  dia: string | null,
  {
    metadatos = {},
    ...cambio
  }: Partial<Omit<Pieza, 'registro'>> & { readonly metadatos?: Metadatos } = {},
): Pieza => ({
  id,
  origen,
  dia,
  temas: [],
  aMano: false,
  pasajes: [],
  registro: registroDePrueba(TIPO_DEL_ORIGINAL[origen], id, {}, metadatos),
  avances: [],
  ...cambio,
});
