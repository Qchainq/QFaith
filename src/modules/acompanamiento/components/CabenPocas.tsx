// Cuántas letras caben todavía, solo cuando quedan pocas. Antes, contarlas distrae.
import { useTranslation } from 'react-i18next';

import { Texto } from '@shared/components/Texto';

const POCAS = 40;

export function CabenPocas({ texto, largo }: { readonly texto: string; readonly largo: number }) {
  const { t } = useTranslation();
  const quedan = largo - texto.length;
  return quedan > POCAS ? null : (
    <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
      {t('acompanamiento.proceso.caben', { count: Math.max(0, quedan) })}
    </Texto>
  );
}
