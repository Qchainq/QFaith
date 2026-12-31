// El mes que se mira en una pantalla que se mueve de mes en mes.
//
// Al abrir otra encima se deja dicho cuál era. Sin eso, quien mira junio y toca un gasto volvería a
// agosto. Mientras solo se pasa de mes no se toca la pila: la lista saltaría arriba cada vez.
import { useMemo, useState } from 'react';

import { useEnFinanzas, type LoDeFinanzas } from '../services/contextoFinanzas';
import { esMes } from '../use-cases/periodo';

export interface MesDeLaVista {
  readonly mes: string;
  readonly cambiarDeMes: (mes: string) => void;
  /** Lo de siempre, con un `ir` que recuerda el mes. Para dárselo a lo que haya dentro. */
  readonly loDeAqui: LoDeFinanzas;
}

export function useMesDeLaVista(
  nombre: 'presupuesto' | 'informes',
  pedido: string | undefined,
): MesDeLaVista {
  const lo = useEnFinanzas();
  const alEntrar = pedido !== undefined && esMes(pedido) ? pedido : lo.hoy.slice(0, 7);
  const [mes, cambiarDeMes] = useState(alEntrar);
  const loDeAqui = useMemo(
    (): LoDeFinanzas => ({
      ...lo,
      ir: (vista) => {
        if (mes !== alEntrar) lo.cambiarPor({ nombre, mes });
        lo.ir(vista);
      },
    }),
    [lo, nombre, mes, alEntrar],
  );
  return { mes, cambiarDeMes, loDeAqui };
}
