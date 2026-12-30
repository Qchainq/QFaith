// Los últimos siete días de una meta: llenos, los que hubo algo.
//
// Los otros son solo el fondo, sin aspas ni color de alarma: no haberlo hecho no está mal
// (invariante 12). Si se apunta con la mano, cada día se toca para ponerlo o quitarlo.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario, moverDia } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsDiasDeLaMeta {
  /** Los días en que hubo algo. */
  readonly dias: readonly string[];
  readonly hoy: string;
  /** Sin él, solo se miran: se cuentan solos. */
  readonly alTocar?: ((dia: string) => void) | undefined;
}

const LADO = 34;
const LETRA_MAXIMA = 1.4;

export function DiasDeLaMeta({ dias, hoy, alTocar }: PropsDiasDeLaMeta) {
  const { t, i18n } = useTranslation();
  const { colores, radios } = useTema();
  const escritura = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  const iniciales = useMemo(() => escritura.inicialesDeLaSemana(0), [escritura]);

  const siete = Array.from({ length: 7 }, (_, i) => moverDia(hoy, i - 6));
  const suyos = siete.filter((dia) => dias.includes(dia));
  const enFrase = (dia: string): string =>
    dia === hoy
      ? t('metas.una.hoy').toLocaleLowerCase(i18n.language)
      : escritura.diaEnFrase(diaDeLaSemanaDe(dia));

  const pintado = (dia: string) => {
    const hecho = dias.includes(dia);
    const esHoy = dia === hoy;
    return (
      <View style={{ alignItems: 'center', gap: 5 }}>
        <Texto
          nivel="pie"
          tono={esHoy ? 'principal' : 'secundario'}
          maxFontSizeMultiplier={LETRA_MAXIMA}
          numberOfLines={1}
          {...(esHoy ? { style: { fontWeight: '600' } } : {})}
        >
          {esHoy ? t('metas.una.hoy') : iniciales[diaDeLaSemanaDe(dia) % 7]}
        </Texto>
        <View
          style={{
            width: LADO,
            height: LADO,
            borderRadius: radios.completo,
            alignItems: 'center',
            justifyContent: 'center',
            ...(hecho
              ? { backgroundColor: colores.relleno }
              : alTocar === undefined
                ? { backgroundColor: colores.tintes.acento.fondo }
                : // Que se vea que se puede tocar.
                  { borderWidth: 1.75, borderColor: colores.tintes.acento.color }),
          }}
        >
          {hecho ? <Icono nombre="hecho" tamano={16} color={colores.sobreRelleno} /> : null}
        </View>
      </View>
    );
  };

  return (
    <Superficie relleno="md">
      {alTocar === undefined ? (
        <View
          accessible
          // Se dicen los que hubo, y no los que no.
          accessibilityLabel={
            suyos.length === 0
              ? t('metas.una.sinDias')
              : t('metas.una.diasLeidos', {
                  count: suyos.length,
                  lista: enumerar(suyos.map(enFrase), i18n.language),
                })
          }
          style={{ flexDirection: 'row', justifyContent: 'space-between' }}
        >
          {siete.map((dia) => (
            <View key={dia}>{pintado(dia)}</View>
          ))}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {siete.map((dia) => (
            <Pulsable
              key={dia}
              onPress={() => alTocar(dia)}
              accessibilityRole="checkbox"
              accessibilityLabel={escritura.dia(dia)}
              accessibilityState={{ checked: dias.includes(dia) }}
              hitSlop={4}
              estiloInterior={{ minHeight: AREA_TACTIL_MINIMA, alignItems: 'center' }}
            >
              {pintado(dia)}
            </Pulsable>
          ))}
        </View>
      )}
    </Superficie>
  );
}
