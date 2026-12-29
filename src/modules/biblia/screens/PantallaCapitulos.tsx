// Elegir por qué capítulo se abre un libro. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { RejillaNumeros } from '@shared/components/RejillaNumeros';
import type { Sitio } from '@shared/components/sitio';

import type { Libro } from '../models/biblia';

export interface PropsPantallaCapitulos {
  readonly libro: Libro;
  readonly leidos: ReadonlySet<number>;
  /** El último que se abrió, si es de este libro. */
  readonly actual?: number | undefined;
  /** Por dónde se iba en los capítulos. */
  readonly sitio?: Sitio;
  readonly alElegir: (capitulo: number) => void;
  readonly alVolver: () => void;
}

export function PantallaCapitulos({
  libro,
  leidos,
  actual,
  sitio,
  alElegir,
  alVolver,
}: PropsPantallaCapitulos) {
  const { t } = useTranslation();
  const cuantos = t('biblia.capitulos.cuantos', { count: libro.capitulos });
  return (
    <PantallaBase
      titulo={libro.nombre}
      // Sin ninguno leído, explicar cómo se ven no explicaría nada.
      descripcion={leidos.size === 0 ? cuantos : `${cuantos} ${t('biblia.capitulos.leyenda')}`}
      alVolver={alVolver}
    >
      <RejillaNumeros
        hasta={libro.capitulos}
        etiqueta={(numero) =>
          t(leidos.has(numero) ? 'biblia.capitulos.leido' : 'biblia.capitulos.uno', { numero })
        }
        hechos={leidos}
        actual={actual}
        sitio={sitio}
        alElegir={alElegir}
      />
    </PantallaBase>
  );
}
