// Una de la lista: cómo se llama y cuándo es.
import { Fila } from '@shared/components/Fila';

import type { Predicacion } from '../models/predicacion';

export interface PropsFilaDePredicacion {
  readonly predicacion: Predicacion;
  /** Ya escrito por quien llama, o `null` si no tiene fecha. */
  readonly cuando: string | null;
  readonly alAbrir: () => void;
}

export function FilaDePredicacion({
  predicacion: { titulo, lugar },
  cuando,
  alAbrir,
}: PropsFilaDePredicacion) {
  const detalle = [cuando ?? '', lugar.trim()].filter((parte) => parte !== '').join(' · ');
  return (
    <Fila
      icono="predicacion"
      tinte="azul"
      titulo={titulo}
      {...(detalle === '' ? {} : { detalle })}
      alPulsar={alAbrir}
    />
  );
}
