// De qué pagos se quiere aviso. Quien los programa entiende de citas que se repiten: un pago es una,
// y las veces que ya se pagaron son veces que no hay.
import { proximasVeces } from '@modules/agenda/models/repeticion';
import type { ApunteConAviso } from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';

import type { Cuando, Finanzas } from '../models/finanzas';
import type { Libro } from './libro';
import { compromisosDe } from './pagos';

/** Un `Cuando`, como lo entiende quien programa los avisos. */
export const comoAviso = (
  id: string,
  { primera, repeticion, saltadas, aviso, hora }: Cuando,
): ApunteConAviso => ({
  id,
  clase: 'cita',
  fecha: primera,
  hora,
  aviso,
  repeticion,
  saltadas,
  hechas: [],
  completadaEn: null,
});

export function pagosConAviso({
  finanzas,
  libro,
}: {
  readonly finanzas: Finanzas;
  readonly libro: Libro;
}): readonly ApunteConAviso[] {
  const pagadas = new Map<string, string[]>();
  for (const { origen } of finanzas.movimientos) {
    if (origen === null) continue;
    const suyas = pagadas.get(origen.fijoId);
    if (suyas === undefined) pagadas.set(origen.fijoId, [origen.dia]);
    else suyas.push(origen.dia);
  }
  return compromisosDe(finanzas, libro)
    .filter(({ cuando }) => cuando.aviso !== null)
    .map(({ id, cuando, veces }) => {
      const { repeticion, primera } = cuando;
      // La última cuota también es la última de la que se avisa.
      const ultima =
        repeticion === null || veces === null
          ? undefined
          : proximasVeces({ fecha: primera, repeticion, saltadas: [] }, primera, veces).at(-1);
      return comoAviso(id, {
        ...cuando,
        repeticion:
          repeticion === null || ultima === undefined
            ? repeticion
            : { ...repeticion, hasta: ultima },
        saltadas: [...cuando.saltadas, ...(pagadas.get(id) ?? [])],
      });
    });
}
