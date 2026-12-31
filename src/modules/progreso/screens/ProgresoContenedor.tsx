import { useState } from 'react';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { MiSemana, type AccionesDeMiSemana, type PropsMiSemana } from '../components/MiSemana';
import { useLoHecho } from '../hooks/useLoHecho';
import { useMiSemana } from '../hooks/useMiSemana';
import type { Periodo } from '../models/progreso';
import { PantallaProgreso } from './PantallaProgreso';

export interface PropsProgresoContenedor extends AccionesDeMiSemana {
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function ProgresoContenedor({
  alVolver,
  ahora: elegida,
  ...acciones
}: PropsProgresoContenedor) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const reloj = useAhora();
  const ahora = elegida ?? reloj;
  const hoy = elDiaDe(ahora);
  const { cuentas, dias, sinCargar } = useLoHecho(periodo, ahora);

  return (
    // Es de lo que se cultiva, como los hábitos y los planes, aunque se entre por el Perfil.
    <ProveedorTono tono="oliva">
      <PantallaProgreso
        periodo={periodo}
        cuentas={cuentas}
        dias={dias}
        hoy={hoy}
        miSemana={
          cuentas === undefined || dias === undefined ? null : (
            <DeLaSemana cuentas={cuentas} dias={dias} hoy={hoy} ahora={ahora} {...acciones} />
          )
        }
        {...(sinCargar === null ? {} : { alReintentar: sinCargar.alReintentar })}
        alElegir={setPeriodo}
        alAbrir={acciones.alAbrir}
        alVerMetas={acciones.alVerMetas}
        alVolver={alVolver}
      />
    </ProveedorTono>
  );
}

/** Aparte, para que lo de las metas, los planes y las personas solo se lea si se va a ver. */
function DeLaSemana({
  ahora,
  ...props
}: AccionesDeMiSemana &
  Pick<PropsMiSemana, 'cuentas' | 'dias' | 'hoy'> & { readonly ahora: Date }) {
  const suyo = useMiSemana(ahora);
  return suyo === null ? null : <MiSemana {...suyo} {...props} />;
}
