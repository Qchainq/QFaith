import { useState } from 'react';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { useLoHecho } from '../hooks/useLoHecho';
import type { CosaHecha, Periodo } from '../models/progreso';
import { PantallaProgreso } from './PantallaProgreso';

export interface PropsProgresoContenedor {
  readonly alAbrir: (que: CosaHecha) => void;
  readonly alVerMetas?: (() => void) | undefined;
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function ProgresoContenedor({
  alAbrir,
  alVerMetas,
  alVolver,
  ahora: elegida,
}: PropsProgresoContenedor) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const reloj = useAhora();
  const ahora = elegida ?? reloj;
  const { cuentas, dias, sinCargar } = useLoHecho(periodo, ahora);

  return (
    // Es de lo que se cultiva, como los hábitos y los planes, aunque se entre por el Perfil.
    <ProveedorTono tono="oliva">
      <PantallaProgreso
        periodo={periodo}
        cuentas={cuentas}
        dias={dias}
        hoy={elDiaDe(ahora)}
        {...(sinCargar === null ? {} : { alReintentar: sinCargar.alReintentar })}
        alElegir={setPeriodo}
        alAbrir={alAbrir}
        alVerMetas={alVerMetas}
        alVolver={alVolver}
      />
    </ProveedorTono>
  );
}
