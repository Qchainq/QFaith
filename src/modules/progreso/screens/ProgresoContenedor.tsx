import { useState } from 'react';

import { fechaDeHoy } from '@modules/habitos/models/habito';

import { useLoHecho } from '../hooks/useLoHecho';
import type { Periodo } from '../models/progreso';
import { PantallaProgreso } from './PantallaProgreso';

export interface PropsProgresoContenedor {
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function ProgresoContenedor({ alVolver, ahora = new Date() }: PropsProgresoContenedor) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const { cuentas, fallida, volverAContar } = useLoHecho(periodo, fechaDeHoy(ahora));

  return (
    <PantallaProgreso
      periodo={periodo}
      cuentas={cuentas}
      {...(fallida ? { alReintentar: volverAContar } : {})}
      alElegir={setPeriodo}
      alVolver={alVolver}
    />
  );
}
