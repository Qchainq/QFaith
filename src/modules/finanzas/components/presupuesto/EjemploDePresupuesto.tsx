// Un presupuesto de mentira, para hacerse una idea. Son las cifras de una casa que no existe, y se
// dice: tomarlas por un reparto recomendado sería peor que no enseñar ninguno.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { escribirDinero } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useNombres } from '../../hooks/useNombres';
import { LINEA_DE_AHORRO } from '../../models/finanzas';

const EJEMPLO: readonly (readonly [categoria: string, valor: number])[] = [
  ['vivienda', 800_000],
  ['alimentacion', 600_000],
  ['transporte', 250_000],
  ['servicios', 200_000],
  ['familia', 300_000],
  [LINEA_DE_AHORRO, 250_000],
  ['generosidad', 100_000],
];

export function EjemploDePresupuesto() {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { deCategoria } = useNombres();
  const [abierto, setAbierto] = useState(false);
  return (
    <Superficie relleno="md">
      <View style={{ marginVertical: -espaciado.sm }}>
        <FilaDesplegable
          icono="idea"
          nombre={t('finanzas.presupuesto.ejemplo.ver')}
          valor={t('finanzas.presupuesto.ejemplo.ver')}
          abierta={abierto}
          alAlternar={() => setAbierto(!abierto)}
        >
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.presupuesto.ejemplo.aviso')}
          </Texto>
          <View style={{ gap: espaciado.xs }}>
            {EJEMPLO.map(([categoria, valor]) => (
              <View
                key={categoria}
                accessible
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: espaciado.md,
                }}
              >
                <Texto nivel="nota" style={{ flexShrink: 1 }}>
                  {deCategoria(categoria)}
                </Texto>
                <Texto nivel="nota" tono="secundario" style={{ fontVariant: ['tabular-nums'] }}>
                  {escribirDinero(valor, 'COP', i18n.language)}
                </Texto>
              </View>
            ))}
          </View>
        </FilaDesplegable>
      </View>
    </Superficie>
  );
}
