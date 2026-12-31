// Con qué se ha hecho la cuenta. Va siempre debajo de ella: sin esto, una fecha parece una promesa.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const SUPUESTOS = ['apuntado', 'tasas', 'cuotas', 'liberadas', 'sinMas', 'sinGastos'] as const;

export function QueSeSupone() {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <Seccion
      titulo={t('finanzas.deudas.plan.supone.titulo')}
      descripcion={t('finanzas.deudas.plan.supone.detalle')}
    >
      <View style={{ gap: espaciado.sm }}>
        {SUPUESTOS.map((uno) => (
          <Texto key={uno} nivel="nota" tono="secundario">
            {t(`finanzas.deudas.plan.supone.${uno}`)}
          </Texto>
        ))}
      </View>
    </Seccion>
  );
}
