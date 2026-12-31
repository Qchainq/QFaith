// Se terminó de pagar, o se llegó a lo que se quería. Se celebra, y se ofrece guardarlo en el
// Memorial: es de lo que dentro de unos años se quiere recordar.
import { useTranslation } from 'react-i18next';

import { useRecuerdo } from '@modules/memorial/hooks/useMemorial';
import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { useEnFinanzas } from '../../services/contextoFinanzas';

export interface PropsCelebrar {
  readonly que: 'deuda' | 'ahorro';
  readonly id: string;
  readonly recuerdo: string | null;
}

export function Celebrar({ que, id, recuerdo }: PropsCelebrar) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  const guardado = useRecuerdo(recuerdo) !== null;
  return (
    <Superficie tinte="dorado" relleno="lg" separacion="md" estilo={{ alignItems: 'center' }}>
      <Ilustracion icono={que === 'deuda' ? 'hecho' : 'brote'} tinte="dorado" />
      <Texto
        nivel="tituloSecundario"
        serif
        accessibilityRole="header"
        style={{ textAlign: 'center' }}
      >
        {t(`finanzas.pagos.celebrar.${que}.titulo`)}
      </Texto>
      <Texto style={{ textAlign: 'center' }}>
        {t(
          guardado
            ? 'finanzas.pagos.celebrar.yaGuardado'
            : `finanzas.pagos.celebrar.${que}.detalle`,
        )}
      </Texto>
      <Boton
        estilo={{ alignSelf: 'stretch' }}
        icono="memorial"
        variante={guardado ? 'secundario' : 'primario'}
        etiqueta={t(guardado ? 'finanzas.pagos.celebrar.ver' : 'finanzas.pagos.celebrar.guardar')}
        onPress={() => ir({ nombre: 'recordar', que, id })}
      />
    </Superficie>
  );
}
