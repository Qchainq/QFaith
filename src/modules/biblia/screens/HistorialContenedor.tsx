import { useTranslation } from 'react-i18next';

import type { Sitio } from '@shared/components/sitio';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { useBorrarLecturas, useLecturas } from '../hooks/useLecturas';
import { claveDeLugar, type Lugar, type Traduccion } from '../models/biblia';
import { lecturasPorDia } from '../models/lecturas';
import { PantallaHistorial } from './PantallaHistorial';

export interface PropsHistorialContenedor {
  readonly traducciones: readonly Traduccion[];
  /** «Salmo 3». */
  readonly nombreDe: (lugar: Lugar) => string;
  readonly sitio: Sitio;
  readonly alAbrir: (lugar: Lugar) => void;
  readonly alVolver: () => void;
}

export function HistorialContenedor({
  traducciones,
  nombreDe,
  sitio,
  alAbrir,
  alVolver,
}: PropsHistorialContenedor) {
  const { t } = useTranslation();
  const consulta = useLecturas();
  const borrar = useBorrarLecturas();

  return (
    <PantallaHistorial
      dias={lecturasPorDia(consulta.data ?? []).map(({ dia, lecturas }) => ({
        dia,
        capitulos: lecturas.map(({ leidaEn: _, versiculos, ...lugar }) => ({
          id: claveDeLugar(lugar),
          nombre: nombreDe(lugar),
          detalle:
            [
              versiculos === undefined
                ? undefined
                : t('biblia.historial.versiculos', { count: versiculos }),
              traducciones.length > 1
                ? traducciones.find(({ id }) => id === lugar.traduccionId)?.nombre
                : undefined,
            ]
              .filter((dato) => dato !== undefined)
              .join(' · ') || undefined,
          alAbrir: () => alAbrir(lugar),
        })),
      }))}
      cargando={consulta.isPending}
      error={consulta.isLoadingError}
      fallo={falloDeLoUltimo([borrar, 'errores.cambio'])}
      sitio={sitio}
      alBorrar={() => borrar.mutate()}
      alReintentar={() => void consulta.refetch()}
      alVolver={alVolver}
    />
  );
}
