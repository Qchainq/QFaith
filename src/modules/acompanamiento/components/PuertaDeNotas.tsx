// Las notas protegidas están siempre detrás del Arca. Se pide identificarse cada vez que se entra
// a ellas, y otra vez al volver a la aplicación.
//
// De la lista a una nota y de vuelta se sigue dentro: pedirlo tres veces para corregir una coma
// acabaría con las notas escritas donde no se pide nada.
import { useEffect, useState, type ReactNode } from 'react';

import { PuertaDelArca } from '@shared/components/PuertaDelArca';
import { useALaVista } from '@shared/navigation/atras';

/** De quién se están mirando. Solo mientras alguna de sus pantallas sigue delante y abierta. */
let dentroDe: string | null = null;

export function PuertaDeNotas({
  personaId,
  alVolver,
  children,
}: {
  readonly personaId: string;
  readonly alVolver: () => void;
  readonly children: ReactNode;
}) {
  // Al pasar de una pantalla a otra, la nueva se prepara antes de que la de antes se vaya.
  const [cerrada] = useState(() => dentroDe !== personaId);
  return (
    <PuertaDelArca cerrada={cerrada} seCierraAlSalir alVolver={alVolver}>
      <Dentro personaId={personaId}>{children}</Dentro>
    </PuertaDelArca>
  );
}

function Dentro({
  personaId,
  children,
}: {
  readonly personaId: string;
  readonly children: ReactNode;
}) {
  const aLaVista = useALaVista();
  useEffect(() => {
    if (!aLaVista) return;
    dentroDe = personaId;
    return () => {
      dentroDe = null;
    };
  }, [aLaVista, personaId]);
  return <>{children}</>;
}
