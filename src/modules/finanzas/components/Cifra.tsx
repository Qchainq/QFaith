// Una cantidad de dinero, suelta. Dentro de una frase o de una `Fila`, con `useDinero`.
import { useTranslation } from 'react-i18next';

import { Texto, type PropsTexto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';

import { useDinero } from '../hooks/useDinero';

export interface PropsCifra extends Omit<PropsTexto, 'children'> {
  readonly valor: number;
  readonly moneda: Moneda;
  /** También el «+» de lo que entra. */
  readonly conSigno?: boolean;
}

export function Cifra({ valor, moneda, conSigno = false, style, ...resto }: PropsCifra) {
  const { t } = useTranslation();
  const { dinero, tapadas } = useDinero();
  return (
    <Texto
      // Una cifra partida en dos renglones se lee como dos.
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
      {...(tapadas ? { accessibilityLabel: t('finanzas.tapada') } : {})}
      {...resto}
      style={[{ fontVariant: ['tabular-nums'] }, style]}
    >
      {dinero(valor, moneda, { conSigno })}
    </Texto>
  );
}
