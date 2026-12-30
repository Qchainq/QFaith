// Contenedor de lo que se prepara para predicar o enseñar: la lista, y lo que hay abierto
// encima.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

export interface PropsPredicacionesContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, encontrado al buscar, o una nueva. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
}

export function PredicacionesContenedor(_props: PropsPredicacionesContenedor) {
  const { t } = useTranslation();
  return <PantallaBase titulo={t('predicaciones.titulo')} />;
}
