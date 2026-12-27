// Contenedor de la exportación.
import { Platform } from 'react-native';

import type { SelectorDeCarpeta } from '@shared/services/storage/guardarEnCarpeta';
import { selectorDeCarpetaExpo } from '@shared/services/storage/selectorDeCarpetaExpo';

import { PantallaExportar } from './PantallaExportar';
import { useExportarContenido, useGuardarCopia } from '../hooks/useExportacion';

export interface PropsExportarContenedor {
  readonly alVolver: () => void;
  /** Inyectable para las pruebas: el de verdad abre una pantalla del sistema. */
  readonly selector?: SelectorDeCarpeta;
}

export function ExportarContenedor({
  alVolver,
  selector = selectorDeCarpetaExpo,
}: PropsExportarContenedor) {
  const preparar = useExportarContenido();
  const guardar = useGuardarCopia(selector);
  const copia = preparar.data;

  return (
    <PantallaExportar
      exportacion={copia?.exportacion ?? null}
      sinComprobar={copia?.comprobada === false}
      generando={preparar.isPending}
      falloAlGenerar={preparar.isError}
      guardando={guardar.isPending}
      guardada={guardar.data === 'guardado'}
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
