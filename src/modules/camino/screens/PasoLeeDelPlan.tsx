// Lo que toca hoy del plan. Se lee en la Biblia o, en uno guiado, se abre su día. Al volver se sigue
// por donde se iba.
import { useTranslation } from 'react-i18next';

import { useMarcar } from '@modules/agenda/hooks/useMarcar';
import { tiempoEnFrase } from '@modules/planes/models/lectura';
import { diaDeClave } from '@modules/planes/models/plan';
import { Texto } from '@shared/components/Texto';
import { tituloDeCapitulo, type Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { DeNoche, Frase, type EnElRecorrido } from '@shared/components/DeNoche';
import type { LeeDelPlan } from '../models/camino';

export interface PropsPasoLeeDelPlan extends EnElRecorrido {
  readonly paso: LeeDelPlan;
  readonly alSeguir: () => void;
  readonly alSaltar: () => void;
  readonly alLeerDelPlan: (clave: string, capitulo: Referencia | null) => void;
}

export function PasoLeeDelPlan({
  paso,
  numero,
  total,
  alSeguir,
  alSaltar,
  alLeerDelPlan,
  ...salidas
}: PropsPasoLeeDelPlan) {
  const { t } = useTranslation();
  const { escena } = useTema();
  const { marcar, fallo } = useMarcar();
  const { clave, lecturaId, titulo, plan, pasaje, aMedias, guiada, minutos, hecho, renglon } = paso;
  const capitulo = pasaje === null ? null : tituloDeCapitulo(t, pasaje);
  const leer = {
    etiqueta: guiada
      ? t('planes.guiado.hoy.abrir', { dia: diaDeClave(lecturaId).numero })
      : capitulo === null
        ? t('camino.recorrido.abrirLectura')
        : t('planes.propio.lectura.leer', { capitulo }),
    alPulsar: () => alLeerDelPlan(lecturaId, pasaje),
  };
  return (
    <DeNoche
      {...salidas}
      nombre={t('camino.pasos.lee')}
      paso={{ numero, total }}
      clave={clave}
      fallo={fallo}
      {...(hecho
        ? {
            principal: { etiqueta: t('camino.recorrido.seguir'), alPulsar: alSeguir },
          }
        : {
            principal: leer,
            // Quien lee en papel también la ha leído. Lo de un día guiado solo está en su plan.
            ...(guiada
              ? {}
              : {
                  otras: [
                    { etiqueta: t('camino.recorrido.yaLaLei'), alPulsar: () => marcar(renglon) },
                  ],
                }),
            alSaltar,
          })}
    >
      <Frase
        titulo={titulo}
        texto={
          hecho
            ? t(`camino.recorrido.${guiada ? 'diaHecho' : 'leida'}`)
            : guiada
              ? t('camino.recorrido.diaGuiado')
              : aMedias && capitulo !== null
                ? t('camino.detalle.sigueEn', { capitulo })
                : undefined
        }
      />
      <Texto nivel="nota" style={{ textAlign: 'center', color: escena.sobreSecundario }}>
        {[plan, hecho || minutos === 0 ? '' : tiempoEnFrase(t, minutos)]
          .filter((parte) => parte !== '')
          .join(' · ')}
      </Texto>
    </DeNoche>
  );
}
