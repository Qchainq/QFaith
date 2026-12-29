import { useState } from 'react';

import { fechaDeHoy } from '@modules/habitos/models/habito';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { useLoHecho } from '../hooks/useLoHecho';
import type { CosaHecha, Periodo } from '../models/progreso';
import { PantallaProgreso } from './PantallaProgreso';

export interface PropsProgresoContenedor {
  readonly alAbrir: (que: CosaHecha) => void;
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function ProgresoContenedor({
  alAbrir,
  alVolver,
  ahora = new Date(),
}: PropsProgresoContenedor) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const hoy = fechaDeHoy(ahora);
  const { cuentas, dias, fallida, volverAContar } = useLoHecho(periodo, hoy);

  return (
    // Es de lo que se cultiva, como los hábitos y los planes, aunque se entre por el Perfil.
    <ProveedorTono tono="oliva">
      <PantallaProgreso
        periodo={periodo}
        cuentas={cuentas}
        dias={dias}
        hoy={hoy}
        {...(fallida ? { alReintentar: volverAContar } : {})}
        alElegir={setPeriodo}
        alAbrir={alAbrir}
        alVolver={alVolver}
      />
    </ProveedorTono>
  );
}
