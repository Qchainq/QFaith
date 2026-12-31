// Una de las partes de un día guiado: su icono, su nombre y lo que lleva.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { PARTES_DEL_DIA, type ParteDelDia } from './partesDelDia';

export function PasoDelDia({
  parte,
  children,
}: {
  readonly parte: ParteDelDia;
  readonly children: ReactNode;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const suyo = PARTES_DEL_DIA.find((una) => una.parte === parte) ?? PARTES_DEL_DIA[0];
  return (
    <View style={{ gap: espaciado.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm + 2 }}>
        <Emblema icono={suyo.icono} tinte={suyo.tinte} tamano="pequeno" />
        <Texto nivel="tituloSecundario" serif accessibilityRole="header" style={{ flexShrink: 1 }}>
          {t(`planes.guiado.partes.${parte}`)}
        </Texto>
      </View>
      {children}
    </View>
  );
}
