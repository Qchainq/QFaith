// Si alguien le puso llave a sus finanzas.
//
// La llave se pone para que nadie que tenga el teléfono en la mano lea a quién le debe. De poco
// serviría si el nombre saliera al buscar otra cosa, o en la papelera: fuera de ellas se mira
// aquí antes de decir nada de lo que hay dentro.
import type { AlmacenLocal } from '@shared/database/tipos';

import { abrirContenido, type LlaveDeContenido } from './abrirContenido';

const TIPO = 'finance_records';

export async function finanzasBajoLlave(
  dependencias: LlaveDeContenido & { readonly almacen: Pick<AlmacenLocal, 'listar'> },
): Promise<boolean> {
  let conAlgoCerrado = false;
  for (const { id, sobre } of await dependencias.almacen.listar(TIPO)) {
    const abierto = abrirContenido(dependencias, { tipo: TIPO, id, sobre });
    if (!abierto.legible) conAlgoCerrado = true;
    else if (esDeLosAjustes(abierto.contenido)) return abierto.contenido.conLlave === true;
  }
  // Lo que no se abre podría ser justo lo que dice que sí.
  return conAlgoCerrado;
}

const esDeLosAjustes = (contenido: unknown): contenido is { readonly conLlave?: unknown } =>
  typeof contenido === 'object' &&
  contenido !== null &&
  'clase' in contenido &&
  contenido.clase === 'ajustes';
