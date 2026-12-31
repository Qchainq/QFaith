// Lo que se está apuntando se parece a un pago que estaba pendiente. Se pregunta, y no se da por
// hecho: si no se unen, saldría pagado y a la vez por pagar.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import type { Vez } from '../../use-cases/pagos';

export interface PropsPreguntaDeVez {
  readonly vez: Vez;
  readonly guardando: boolean;
  /** Es ese: con ello queda pagado. */
  readonly alSerlo: () => void;
  readonly alNoSerlo: () => void;
  readonly alCerrar: () => void;
}

export function PreguntaDeVez({
  vez: { compromiso, dia },
  guardando,
  alSerlo,
  alNoSerlo,
  alCerrar,
}: PropsPreguntaDeVez) {
  const { t } = useTranslation();
  const { enFrase } = useDiaDicho();
  return (
    <HojaInferior
      titulo={t('finanzas.movimientos.vez.pregunta', { nombre: compromiso.nombre })}
      alCerrar={() => {
        if (!guardando) alCerrar();
      }}
    >
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t(`finanzas.movimientos.vez.${compromiso.de}`, { dia: enFrase(dia) })}
      </Texto>
      <Boton
        icono="hecho"
        etiqueta={t('finanzas.movimientos.vez.si')}
        cargando={guardando}
        onPress={alSerlo}
      />
      <Boton
        variante="texto"
        etiqueta={t('finanzas.movimientos.vez.no')}
        deshabilitado={guardando}
        onPress={alNoSerlo}
      />
    </HojaInferior>
  );
}
