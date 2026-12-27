// La pantalla que no ha podido traer lo suyo.
//
// Tiene que verse distinta de una vacía: «todavía no has escrito nada», dicho a
// quien lleva un año escribiendo, es decirle que lo ha perdido.
import { useTranslation } from 'react-i18next';

import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { CargaFallida } from '@shared/errores/fallos';

export interface PropsPantallaConError {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly carga: CargaFallida;
  readonly alVolver?: () => void;
}

export function PantallaConError({ titulo, carga, alVolver }: PropsPantallaConError) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={titulo} {...(alVolver === undefined ? {} : { alVolver })}>
      <ErrorDePantalla mensaje={t(carga.error)} alReintentar={carga.alReintentar} />
    </PantallaBase>
  );
}
