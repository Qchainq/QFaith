// Elegir por qué capítulo se abre un libro. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { RejillaNumeros } from '@shared/components/RejillaNumeros';
import type { Sitio } from '@shared/components/sitio';

import type { Libro } from '../models/biblia';

export interface PropsPantallaCapitulos {
  readonly libro: Libro;
  /** Los que se guardaron con «Guardar dónde voy». */
  readonly marcados: ReadonlySet<number>;
  /** Por dónde se iba en los capítulos. */
  readonly sitio?: Sitio;
  readonly alElegir: (capitulo: number) => void;
  readonly alVolver: () => void;
}

export function PantallaCapitulos({
  libro,
  marcados,
  sitio,
  alElegir,
  alVolver,
}: PropsPantallaCapitulos) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={libro.nombre}
      descripcion={t('biblia.elegirCapitulo')}
      alVolver={alVolver}
    >
      <RejillaNumeros
        hasta={libro.capitulos}
        etiqueta={(numero) =>
          t(marcados.has(numero) ? 'biblia.capituloMarcado' : 'biblia.capitulo', { numero })
        }
        marcados={marcados}
        sitio={sitio}
        alElegir={alElegir}
      />
    </PantallaBase>
  );
}
