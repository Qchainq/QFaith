// Cuánto hay de cada cosa, sin abrir ninguna: para contarlas no hace falta saber qué dicen.
import type { AlmacenLocal } from '@shared/database/tipos';
import { TIPOS_DE_CONTENIDO } from '@shared/services/contenido/catalogo';

import { agrupar, type LoQueVa } from '../models/loQueTeLlevas';

export async function contarContenido(almacen: AlmacenLocal): Promise<readonly LoQueVa[]> {
  const cuentas = await Promise.all(
    TIPOS_DE_CONTENIDO.map(async (tipo) => {
      // Con la papelera, que también va en la copia.
      const registros = await almacen.listar(tipo, { incluirEliminados: true });
      return [tipo, registros.length] as const;
    }),
  );
  return agrupar(Object.fromEntries(cuentas));
}
