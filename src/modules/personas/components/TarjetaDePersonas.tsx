// Varias personas en una sola tarjeta, cada una con lo que viene o lo último que hubo.
import { useTranslation } from 'react-i18next';

import type { Etapa } from '@modules/acompanamiento/models/etapas';
import { GrupoFilas } from '@shared/components/GrupoFilas';

import type { EnLaLista } from '../use-cases/loQueViene';
import { useLoQueSeDice } from './aspecto';
import { FilaDePersona } from './FilaDePersona';

export interface PropsTarjetaDePersonas {
  readonly personas: readonly EnLaLista[];
  readonly hoy: string;
  /** Lo que se dice de su etapa. Sin esto no se dice: ya lo dice el título del grupo. */
  readonly etapaDe?: ((personaId: string) => Etapa | null) | undefined;
  readonly alAbrir: (id: string) => void;
}

export function TarjetaDePersonas({ personas, hoy, etapaDe, alAbrir }: PropsTarjetaDePersonas) {
  const { t } = useTranslation();
  const decir = useLoQueSeDice(hoy);
  const enPalabras = (id: string): string | null => {
    const etapa = etapaDe?.(id) ?? null;
    return etapa === null ? null : t(`acompanamiento.etapas.${etapa}.nombre`);
  };
  return (
    <GrupoFilas>
      {personas.map(({ persona: { id, nombre }, dice }) => (
        <FilaDePersona
          key={id}
          nombre={nombre}
          linea={dice === null ? null : decir(dice)}
          etapa={enPalabras(id)}
          alAbrir={() => alAbrir(id)}
        />
      ))}
    </GrupoFilas>
  );
}
