// El retrato de la cabecera del Perfil y la hoja que se abre al tocarlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { Encima } from '@shared/components/CapaEncima';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { HojaDelRetrato } from '../components/HojaDelRetrato';
import { useCambiarRetrato, useRetrato } from './useRetrato';

export interface Retrato {
  /** `null`: la inicial. */
  readonly foto: string | null;
  readonly alTocar: () => void;
  /** La hoja, si está abierta. */
  readonly encima: Encima | null;
}

export function useHojaDelRetrato(): Retrato {
  const { t } = useTranslation();
  const foto = useRetrato();
  const cambiar = useCambiarRetrato();
  const [abierta, setAbierta] = useState(false);
  const cerrar = (): void => setAbierta(false);
  // Si se cerró sin elegir, la hoja sigue ahí: quizá quiere hacerla en vez de buscarla.
  const hacer = (deDonde: Parameters<typeof cambiar.mutate>[0]): void =>
    cambiar.mutate(deDonde, { onSuccess: (cambiada) => (cambiada ? cerrar() : undefined) });

  return {
    foto,
    alTocar: () => {
      cambiar.reset();
      setAbierta(true);
    },
    encima: abierta
      ? {
          titulo: t('perfil.retrato.titulo'),
          comoHoja: true,
          alCerrar: cerrar,
          contenido: (
            <HojaDelRetrato
              hayFoto={foto !== null}
              guardando={cambiar.isPending}
              error={falloDeLoUltimo([cambiar, 'perfil.retrato.error'])}
              alElegir={hacer}
              alQuitar={() => hacer(null)}
            />
          ),
        }
      : null,
  };
}
