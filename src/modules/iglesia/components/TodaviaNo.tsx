// Lo que el servidor todavía no sabe hacer: se dice con calma, y lo demás sigue igual.
import { useTranslation } from 'react-i18next';

import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';

export interface PropsTodaviaNo {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly alVolver: () => void;
}

export function TodaviaNo({ titulo, alVolver }: PropsTodaviaNo) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={titulo} alVolver={alVolver}>
      <EstadoVacio
        icono="iglesia"
        tinte="arcilla"
        titulo={t('iglesia.todaviaNo.titulo')}
        mensaje={t('iglesia.todaviaNo.texto')}
      />
    </PantallaBase>
  );
}
