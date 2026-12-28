// Los últimos siete días en unas pocas palabras. Sin nada que contar, no se pinta.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Insignia } from '@shared/components/Insignia';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Cuenta } from '../models/progreso';
import { ASPECTO } from './aspecto';

export function ResumenDeLaSemana({ cuentas }: { readonly cuentas: readonly Cuenta[] }) {
  const { t } = useTranslation();
  const tema = useTema();
  if (cuentas.length === 0) return null;

  return (
    <Seccion titulo={t('progreso.semana')}>
      <Superficie relleno="md">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
          {cuentas.map(({ que, veces }) => (
            <Insignia
              key={que}
              tinte={ASPECTO[que].tinte}
              texto={t(`progreso.hecho.${que}`, { count: veces })}
            />
          ))}
        </View>
      </Superficie>
    </Seccion>
  );
}
