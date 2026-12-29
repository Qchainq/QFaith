// Lo que rodea a la pantalla que se está viendo: de qué color va la hora del teléfono, y
// si se ve la barra de abajo. Lo decide cada pantalla y lo pinta quien está por fuera.
import { useEffect, useId } from 'react';
import { create } from 'zustand';

import { useEstaDelante } from '@shared/navigation/delante';

export type TintaDelSistema = 'light' | 'dark';

export interface Marco {
  /** La hora y la batería, arriba. */
  readonly arriba: TintaDelSistema;
  /** Los botones de Android, abajo. */
  readonly abajo: TintaDelSistema;
  /** Mientras se escribe no hay pestañas: se guarda, o se cierra. */
  readonly sinPestanas: boolean;
}

interface EstadoMarco {
  /** Cada una con la suya. Manda la última que se puso delante. */
  readonly puestos: readonly (Marco & { readonly de: string })[];
  readonly poner: (de: string, marco: Marco) => void;
  readonly quitar: (de: string) => void;
}

export const useEstadoMarco = create<EstadoMarco>((set) => ({
  puestos: [],
  poner: (de, marco) =>
    set(({ puestos }) => ({
      puestos: [...puestos.filter((otro) => otro.de !== de), { ...marco, de }],
    })),
  quitar: (de) => set(({ puestos }) => ({ puestos: puestos.filter((otro) => otro.de !== de) })),
}));

export const elMarco = ({ puestos }: Pick<EstadoMarco, 'puestos'>): Marco | undefined =>
  puestos.at(-1);

/** Mientras se esté viendo esta pantalla. */
export function useMarco({ arriba, abajo, sinPestanas }: Marco): void {
  const id = useId();
  const delante = useEstaDelante();
  useEffect(() => {
    if (!delante) return undefined;
    const { poner, quitar } = useEstadoMarco.getState();
    poner(id, { arriba, abajo, sinPestanas });
    return () => quitar(id);
  }, [id, delante, arriba, abajo, sinPestanas]);
}
