// Elegir por qué capítulo se abre un libro. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { RejillaNumeros } from '@shared/components/RejillaNumeros';

import type { Libro } from '../models/biblia';

export interface PropsPantallaCapitulos {
  readonly libro: Libro;
  readonly alElegir: (capitulo: number) => void;
  readonly alVolver: () => void;
}

export function PantallaCapitulos({ libro, alElegir, alVolver }: PropsPantallaCapitulos) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={libro.nombre}
      descripcion={t('biblia.elegirCapitulo')}
      alVolver={alVolver}
    >
      <RejillaNumeros
        hasta={libro.capitulos}
        etiqueta={(numero) => t('biblia.capitulo', { numero })}
        alElegir={alElegir}
      />
    </PantallaBase>
  );
}
