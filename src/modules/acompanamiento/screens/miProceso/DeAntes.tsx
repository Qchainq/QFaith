// Los que terminaron: se quedan para releerlos.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { fechaLegible } from '@shared/i18n/fechas';

import type { MiAcompanamiento } from '../../use-cases/participar';

export function DeAntes({
  mios,
  alAbrir,
}: {
  readonly mios: readonly MiAcompanamiento[];
  readonly alAbrir: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const terminados = mios.filter(({ como }) => como === 'terminado');
  if (terminados.length === 0) return null;
  return (
    <Seccion titulo={t('miProceso.deAntes')}>
      <GrupoFilas>
        {terminados.map(({ id, quien, mio }) => {
          const dia = mio?.fin?.dia;
          return (
            <Fila
              key={id}
              icono="guardado"
              tinte="arcilla"
              titulo={quien === '' ? t('miProceso.sinNombre') : quien}
              {...(dia === undefined
                ? {}
                : {
                    detalle: t('miProceso.deAntesDetalle', {
                      dia: fechaLegible(dia, i18n.language),
                    }),
                  })}
              alPulsar={() => alAbrir(id)}
            />
          );
        })}
      </GrupoFilas>
    </Seccion>
  );
}
