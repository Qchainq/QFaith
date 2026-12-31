// Lo que se apunta de un toque: abre derecho el formulario, sin pasar por su módulo.
//
// Fichas y no círculos: un círculo lleva a un sitio y esto empieza algo, y así se ve sin leerlo.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Ficha, Fichas } from '@shared/components/Ficha';

import type { Creable } from '../models/creables';
import { ASPECTO_DE_CREABLE } from './aspectoDeModulos';

export interface PropsPorApuntar<Q extends Creable> {
  readonly cuales: readonly Q[];
  readonly alApuntar: (que: Q) => void;
  /** Detrás de todas. */
  readonly children?: ReactNode;
}

export function PorApuntar<Q extends Creable>({ cuales, alApuntar, children }: PropsPorApuntar<Q>) {
  const { t } = useTranslation();
  return (
    <Fichas>
      {cuales.map((que) => (
        <Ficha
          key={que}
          accion
          icono={ASPECTO_DE_CREABLE[que].icono}
          tinte={ASPECTO_DE_CREABLE[que].tono}
          etiqueta={t(`crear.${que}.corto`)}
          nombre={t(`crear.${que}.titulo`)}
          alPulsar={() => alApuntar(que)}
        />
      ))}
      {children}
    </Fichas>
  );
}
