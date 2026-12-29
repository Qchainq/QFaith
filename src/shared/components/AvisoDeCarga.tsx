// Una parte de la pantalla que no se ha podido traer. El resto sigue sirviendo,
// así que se dice con calma: sin color de error, y con cómo volver a pedirla.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import type { CargaFallida } from '@shared/errores/fallos';

export interface PropsAvisoDeCarga {
  readonly carga: CargaFallida | null;
  /** Ya traducido, cuando hay que decir qué parte es. Sin él, por qué falló. */
  readonly texto?: string;
}

export function AvisoDeCarga({ carga, texto }: PropsAvisoDeCarga) {
  const { t } = useTranslation();
  if (carga === null) return null;
  return (
    <Aviso icono="sinConexion" texto={texto ?? t(carga.error)}>
      <Boton variante="texto" etiqueta={t('comun.reintentar')} onPress={carga.alReintentar} />
    </Aviso>
  );
}
