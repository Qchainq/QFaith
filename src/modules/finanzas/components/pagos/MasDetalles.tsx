// Lo que casi nunca hace falta para empezar, detrás de un botón: un formulario con doce campos a la
// vista no se rellena. Si alguno tiene algo puesto, se abre solo.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { useTema } from '@shared/theme/ProveedorTema';

export function MasDetalles({
  conAlgo,
  children,
}: {
  readonly conAlgo: boolean;
  readonly children: ReactNode;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [abierto, setAbierto] = useState(conAlgo);
  if (!abierto) {
    return (
      <Boton
        variante="texto"
        icono="desplegar"
        etiqueta={t('finanzas.pagos.escribir.masDetalles')}
        onPress={() => setAbierto(true)}
      />
    );
  }
  return <View style={{ gap: espaciado.ml }}>{children}</View>;
}
