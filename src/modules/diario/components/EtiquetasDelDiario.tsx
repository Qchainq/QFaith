// Las etiquetas que se han usado, para ver lo que hay de cada una.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Cargando } from '@shared/components/Cargando';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Texto } from '@shared/components/Texto';

import { useEtiquetas } from '../hooks/useDiario';
import type { Etiqueta } from '../models/etiquetas';

export interface PropsEtiquetasDelDiario {
  /** La clave de la elegida. */
  readonly elegida: string | null;
  readonly alElegir: (etiqueta: Etiqueta) => void;
}

export function EtiquetasDelDiario({ elegida, alElegir }: PropsEtiquetasDelDiario) {
  const { t } = useTranslation();
  const consulta = useEtiquetas();

  if (consulta.isPending) return <Cargando mensaje={t('diario.cargando')} />;
  if (consulta.isLoadingError) {
    return <ErrorDePantalla alReintentar={() => void consulta.refetch()} />;
  }
  const { etiquetas, ilegibles } = consulta.data;
  if (etiquetas.length === 0 && ilegibles === 0) {
    return <EstadoVacio icono="etiqueta" mensaje={t('diario.etiquetas.ninguna')} />;
  }
  return (
    <Desplazable>
      <Texto nivel="nota" tono="secundario">
        {t('diario.etiquetas.ayuda')}
      </Texto>
      {ilegibles === 0 ? null : <Aviso texto={t('diario.ilegibles', { count: ilegibles })} />}
      <Fichas>
        {etiquetas.map((etiqueta) => (
          <Ficha
            key={etiqueta.clave}
            etiqueta={`${etiqueta.nombre} · ${etiqueta.entradas.size}`}
            nombre={t('diario.etiquetas.cuantas', {
              nombre: etiqueta.nombre,
              count: etiqueta.entradas.size,
            })}
            elegida={etiqueta.clave === elegida}
            alPulsar={() => alElegir(etiqueta)}
          />
        ))}
      </Fichas>
    </Desplazable>
  );
}
