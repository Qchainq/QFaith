// Lo que hace falta en las pantallas de un acompañamiento entre dos, por los dos lados.
import { useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { diaEnFrase } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { eraEseAviso } from '@shared/services/contenido/loQueHiere';
import { clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { Acompanamiento, HojaDeQuienAcompana, HojaDeQuienEsAcompanado } from '../models/hojas';
import { comoLlega, type ComoLlega } from '../use-cases/participar';

/** Un día suelto: «Hoy», «Ayer», «El 5 de enero». */
export function useDiaDicho(hoy: string): (dia: string) => string {
  const { t, i18n } = useTranslation();
  return useCallback(
    (dia) => {
      const visto = diaEnFrase(dia, i18n.language, hoy);
      return visto.cual === 'otro'
        ? t('calendario.eseDia', { dia: visto.escrito })
        : t(`calendario.desdeHoy.${visto.cual}`);
    },
    [t, i18n.language, hoy],
  );
}

/** Una cita, con su hora si la tiene: «El jueves, 18:00». */
export function useCitaDicha(
  hoy: string,
): (cita: { readonly dia: string; readonly hora: string | null }) => string {
  const dicho = useDiaDicho(hoy);
  const legible = useHoraLegible();
  return useCallback(
    ({ dia, hora }) => (hora === null ? dicho(dia) : `${dicho(dia)}, ${legible(hora)}`),
    [dicho, legible],
  );
}

/**
 * Para lo que va a leer la otra persona: si lleva palabras que pueden herir se avisa una vez, y
 * mandarlo otra vez igual es a sabiendas.
 */
export function useASabiendas() {
  const avisado = useRef<string | null>(null);
  return useCallback(
    async <T>(texto: string, enviar: (aSabiendas: boolean) => Promise<T>): Promise<T> => {
      try {
        return await enviar(avisado.current === texto);
      } catch (causa) {
        if (eraEseAviso(causa)) avisado.current = texto;
        throw causa;
      }
    },
    [],
  );
}

/** Si lo que se enseña ya le ha llegado. `null` si no se sabe nada del servidor. */
export function useComoLlega(
  uno: Acompanamiento | null,
  hoja: HojaDeQuienAcompana | HojaDeQuienEsAcompanado | null,
): ComoLlega | null {
  return useMemo(
    () => (uno === null ? null : comoLlega(uno, hoja, clavesDerivadas().claveHash)),
    [uno, hoja],
  );
}
