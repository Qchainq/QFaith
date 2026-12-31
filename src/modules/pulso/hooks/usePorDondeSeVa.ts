// Por qué parte se iba, para seguir ahí al volver de otra pantalla.
//
// Solo en memoria: al cerrar la aplicación se olvida, y entonces se empieza por el pasaje.
// No es algo que haya que llevar de un teléfono a otro, ni que quede escrito.
import { useState } from 'react';
import { create } from 'zustand';

import type { Pulso } from '../models/pulso';
import { AL_EMPEZAR, TODO, type DondeSeVa } from '../models/recorrido';

interface EstadoDelRecorrido {
  /** De qué respuesta: con otra se empieza de nuevo. */
  readonly de: string | null;
  readonly donde: DondeSeVa;
}

const SIN_EMPEZAR: EstadoDelRecorrido = { de: null, donde: AL_EMPEZAR };
const useEstadoDelRecorrido = create<EstadoDelRecorrido>(() => SIN_EMPEZAR);

export const olvidarPorDondeSeIba = (): void => useEstadoDelRecorrido.setState(SIN_EMPEZAR);

/** Una vez por respuesta: quien la enseña se monta con ella de clave. */
export function usePorDondeSeVa({
  id,
  estado,
  despues,
}: Pick<Pulso, 'id' | 'estado' | 'despues'>): readonly [DondeSeVa, (donde: DondeSeVa) => void] {
  const de = `${id}/${estado}`;
  const [donde, setDonde] = useState<DondeSeVa>(() => {
    // Ya se cerró: se vuelve a algo en concreto, no a recorrerlo entero.
    if (despues !== null) return TODO;
    const guardado = useEstadoDelRecorrido.getState();
    return guardado.de === de ? guardado.donde : AL_EMPEZAR;
  });
  return [
    donde,
    (otro) => {
      useEstadoDelRecorrido.setState({ de, donde: otro });
      setDonde(otro);
    },
  ];
}
