// Lo que toca hoy del plan. Se lee en la Biblia, y al volver se sigue por donde se iba.
import { useTranslation } from 'react-i18next';

import { useMarcar } from '@modules/agenda/hooks/useMarcar';
import { tiempoEnFrase } from '@modules/planes/models/lectura';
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
  const { clave, lecturaId, titulo, plan, pasaje, aMedias, minutos, hecho, renglon } = paso;
  const capitulo = pasaje === null ? null : tituloDeCapitulo(t, pasaje);
  const leer = {
    etiqueta:
      capitulo === null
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
            // Quien lee en papel también la ha leído.
            otras: [{ etiqueta: t('camino.recorrido.yaLaLei'), alPulsar: () => marcar(renglon) }],
            alSaltar,
          })}
    >
      <Frase
        titulo={titulo}
        texto={
          hecho
            ? t('camino.recorrido.leida')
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
