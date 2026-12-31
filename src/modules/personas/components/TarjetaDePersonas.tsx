// Varias personas en una sola tarjeta, cada una con lo que viene o lo último que hubo.
import { GrupoFilas } from '@shared/components/GrupoFilas';

import type { EnLaLista } from '../use-cases/loQueViene';
import { useLoQueSeDice } from './aspecto';
import { FilaDePersona } from './FilaDePersona';

export interface PropsTarjetaDePersonas {
  readonly personas: readonly EnLaLista[];
  readonly hoy: string;
  readonly alAbrir: (id: string) => void;
}

export function TarjetaDePersonas({ personas, hoy, alAbrir }: PropsTarjetaDePersonas) {
  const decir = useLoQueSeDice(hoy);
  return (
    <GrupoFilas>
      {personas.map(({ persona: { id, nombre }, dice }) => (
        <FilaDePersona
          key={id}
          nombre={nombre}
          linea={dice === null ? null : decir(dice)}
          alAbrir={() => alAbrir(id)}
        />
      ))}
    </GrupoFilas>
  );
}
