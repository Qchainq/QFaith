// Un camino que ya terminó: releerlo, corregirlo o retomarlo.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { CaminoTerminado } from '../../components/CaminoTerminado';
import { useHacerConRegistros } from '../../hooks/useRegistros';
import { veElFinal } from '../../use-cases/enElCamino';
import { reabrirProceso } from '../../use-cases/procesos';
import type { PropsVista } from '../vista';
import { ConLoSuyo, YaNoEsta } from './ConSuProceso';

export function VistaTerminado({ id, ...props }: PropsVista & { readonly id: string }) {
  const { t } = useTranslation();
  const { persona, alAbrir, alVolver } = props;
  const { hacer } = useHacerConRegistros();
  const { error, enMarcha, intentar } = useIntento();
  const titulo = t('acompanamiento.proceso.terminado.titulo');
  return (
    <ConLoSuyo {...props} titulo={titulo}>
      {(lo) => {
        const suyo = lo.terminados.find((uno) => uno.id === id);
        if (suyo === undefined) {
          // Recién reabierto ya no está aquí: se está volviendo a la ficha.
          return enMarcha ? (
            <PantallaBase titulo={titulo} alVolver={alVolver} />
          ) : (
            <YaNoEsta titulo={titulo} alVolver={alVolver} />
          );
        }
        return (
          <CaminoTerminado
            nombre={persona.nombre}
            proceso={suyo}
            hayOtro={lo.proceso !== null}
            lasVe={veElFinal(id, lo)}
            trabajando={enMarcha}
            fallo={error}
            alCerrar={() => alAbrir({ que: 'cierre', id })}
            alReabrir={() =>
              void intentar(async () => {
                await hacer((donde) => reabrirProceso(donde, id));
                alVolver();
              }, 'errores.cambio')
            }
            alEmpezarOtro={() => alAbrir({ que: 'empezar' })}
            alVolver={alVolver}
          />
        );
      }}
    </ConLoSuyo>
  );
}
