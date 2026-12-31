// Pausar, terminar, dejar de recibir y avisar. Tiene su pantalla para que nada de esto quede al
// fondo de otra, y para que siga aquí aunque lo demás ya haya terminado.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { PantallaBase } from '@shared/components/PantallaBase';

import { usePararOAvisar } from '../../components/PararOAvisar';

export interface PropsDecidesContenedor {
  readonly acompanamientoId: string;
  readonly quien: string;
  readonly hoy: string;
  /** `null` si no se comparte nada que se pueda pausar. */
  readonly enPausa: boolean | null;
  /** Sigue en marcha en el servidor. */
  readonly sePuedeTerminar: boolean;
  /** Clave de i18n de lo último que no salió al pausar. */
  readonly fallo: string | null;
  readonly alPausar: (enPausa: boolean) => void;
  readonly alTerminado: () => void;
  readonly alVolver: () => void;
}

export function DecidesContenedor({
  acompanamientoId,
  quien,
  hoy,
  enPausa,
  sePuedeTerminar,
  fallo,
  alPausar,
  alTerminado,
  alVolver,
}: PropsDecidesContenedor) {
  const { t } = useTranslation();
  const parar = usePararOAvisar({
    acompanamientoId,
    hoy,
    termina: sePuedeTerminar
      ? {
          titulo: t('miProceso.decides.terminar'),
          detalle: t('miProceso.decides.terminarDetalle'),
          quePasa: t('miProceso.decides.terminarPregunta', { quien }),
          confirmar: t('miProceso.decides.terminarSi'),
        }
      : null,
    alTerminado,
  });
  if (parar.pantalla !== null) return <>{parar.pantalla}</>;
  return (
    <PantallaBase
      titulo={t('miProceso.decides.titulo')}
      descripcion={t('miProceso.decides.detalle')}
      alVolver={alVolver}
      fallo={parar.fallo ?? fallo}
      pie={parar.hoja}
    >
      <Desplazable separacion="lg">
        {enPausa === null ? null : (
          <GrupoFilas>
            <Interruptor
              icono="pausar"
              tinte="arcilla"
              etiqueta={t('miProceso.decides.pausa')}
              explicacion={t('miProceso.decides.pausaDetalle')}
              valor={enPausa}
              alCambiar={alPausar}
            />
          </GrupoFilas>
        )}
        <GrupoFilas>{parar.filas}</GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
