// Contenedor de la exportación.
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { falloDeLoUltimo } from '@shared/errores/fallos';
import type { SelectorDeCarpeta } from '@shared/services/storage/guardarEnCarpeta';
import { selectorDeCarpetaExpo } from '@shared/services/storage/selectorDeCarpetaExpo';

import { PantallaExportar } from './PantallaExportar';
import { useExportarContenido, useGuardarCopia, useLoQueHay } from '../hooks/useExportacion';

export interface PropsExportarContenedor {
  readonly alVolver: () => void;
  /** Inyectable para las pruebas: el de verdad abre una pantalla del sistema. */
  readonly selector?: SelectorDeCarpeta;
}

export function ExportarContenedor({
  alVolver,
  selector = selectorDeCarpetaExpo,
}: PropsExportarContenedor) {
  const { t } = useTranslation();
  const preparar = useExportarContenido(t('exportacion.motivo'));
  const guardar = useGuardarCopia(selector);
  const loQueHay = useLoQueHay();
  const copia = preparar.data;

  return (
    <PantallaExportar
      loQueHay={loQueHay}
      exportacion={copia?.exportacion ?? null}
      sinComprobar={copia?.comprobada === false}
      generando={preparar.isPending}
      falloAlGenerar={falloDeLoUltimo([preparar, 'exportacion.errorGenerar'])}
      guardando={guardar.isPending}
      guardada={guardar.data?.resultado === 'guardado'}
      archivosSinIncluir={guardar.data?.sinIncluir ?? 0}
      falloAlGuardar={guardar.isError}
      sinDescargas={Platform.OS === 'android'}
      alGenerar={() => {
        // Lo que se dijo de la copia anterior no vale para la nueva.
        guardar.reset();
        preparar.mutate();
      }}
      alGuardar={() => {
        if (copia !== undefined) guardar.mutate(copia.exportacion);
      }}
      alVolver={alVolver}
    />
  );
}
