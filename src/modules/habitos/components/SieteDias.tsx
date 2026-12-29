// La última semana de un hábito, de un vistazo: lleno, los días que se hizo.
//
// Los otros son solo el fondo, sin aspas ni color de alarma: no haberlo hecho no está mal
// (invariante 12). Por eso tampoco se dicen en voz alta.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario, moverDia } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

const LADO = 24;

export interface PropsSieteDias {
  readonly hechos: readonly string[];
  readonly hoy: string;
}

export function SieteDias({ hechos, hoy }: PropsSieteDias) {
  const { t, i18n } = useTranslation();
  const { colores, radios } = useTema();
  const iniciales = useMemo(
    () => escrituraDelCalendario(i18n.language).inicialesDeLaSemana(0),
    [i18n.language],
  );
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', justifyContent: 'space-between' }}
    >
      {Array.from({ length: 7 }, (_, i) => moverDia(hoy, i - 6)).map((dia) => {
        const hecho = hechos.includes(dia);
        const esHoy = dia === hoy;
        return (
          <View key={dia} style={{ alignItems: 'center', gap: 4, minWidth: LADO }}>
            <Texto
              nivel="pie"
              tono={esHoy ? 'principal' : 'secundario'}
              maxFontSizeMultiplier={1.4}
              {...(esHoy ? { style: { fontWeight: '600' } } : {})}
            >
              {esHoy ? t('habitos.hoy') : iniciales[diaDeLaSemanaDe(dia) % 7]}
            </Texto>
            <View
              style={{
                width: LADO,
                height: LADO,
                borderRadius: radios.completo,
                ...(hecho
                  ? { backgroundColor: colores.relleno }
                  : esHoy
                    ? { borderWidth: 1.75, borderColor: colores.exito }
                    : { backgroundColor: colores.tintes.oliva.fondo }),
              }}
            />
          </View>
        );
      })}
    </View>
  );
}
