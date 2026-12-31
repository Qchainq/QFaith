// De qué mes es lo que se ve, y cómo ir al de antes y al de después.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';

import { mesDeClave, moverClave } from '../use-cases/periodo';

export interface PropsSelectorDeMes {
  /** `AAAA-MM`. */
  readonly mes: string;
  readonly alCambiar: (mes: string) => void;
  /** El último al que se puede ir. */
  readonly hasta?: string;
}

export function SelectorDeMes({ mes, alCambiar, hasta }: PropsSelectorDeMes) {
  const { t, i18n } = useTranslation();
  const escribir = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <BotonDeIcono
        icono="volver"
        etiqueta={t('calendario.mesAnterior')}
        alPulsar={() => alCambiar(moverClave(mes, -1))}
      />
      <Texto
        nivel="subtitulo"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={{ flex: 1, textAlign: 'center' }}
      >
        {escribir.mes(mesDeClave(mes))}
      </Texto>
      <BotonDeIcono
        icono="seguir"
        etiqueta={t('calendario.mesSiguiente')}
        inactivo={hasta !== undefined && mes >= hasta}
        alPulsar={() => alCambiar(moverClave(mes, 1))}
      />
    </View>
  );
}
