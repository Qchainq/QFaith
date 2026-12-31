// Una deuda que con su cuota no baja. Es de lo más duro de saber, y se dice con lo que se puede
// hacer al lado: sin culpa, y sin callarlo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Icono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const PASOS = ['acreedor', 'cuota', 'sinMas', 'acompanado'] as const;

/** `texto`, ya traducido: qué pasa y con cuál. */
export function NoBaja({ texto }: { readonly texto: string }) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <Aviso titulo={t('finanzas.deudas.noBaja.titulo')} texto={texto}>
      <View style={{ gap: espaciado.sm }}>
        {PASOS.map((paso) => (
          <View key={paso} style={{ flexDirection: 'row', gap: espaciado.sm }}>
            <Icono nombre="seguir" color={colores.acento} tamano={18} />
            <Texto nivel="nota" style={{ flex: 1 }}>
              {t(`finanzas.deudas.noBaja.${paso}`)}
            </Texto>
          </View>
        ))}
      </View>
    </Aviso>
  );
}
