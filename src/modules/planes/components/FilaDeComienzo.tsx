// Desde cuándo se lee: los comienzos de siempre, u otro día. Igual en un plan de una sola persona y
// en uno que se propone a un grupo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoFecha } from '@shared/components/CampoFecha';
import { Tramo } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { diaEnFrase } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { comienzosDesde } from '../use-cases/crearPlan';

export interface PropsFilaDeComienzo {
  /** `AAAA-MM-DD`. */
  readonly empieza: string;
  readonly hoy: string;
  readonly enGrupo: boolean;
  readonly abierta: boolean;
  readonly alAlternar: () => void;
  readonly alElegir: (dia: string) => void;
}

/** Va en un `GrupoFilas`, como las demás que se despliegan. */
export function FilaDeComienzo({
  empieza,
  hoy,
  enGrupo,
  abierta,
  alAlternar,
  alElegir,
}: PropsFilaDeComienzo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const delGrupo = useFrasesDelGrupo(hoy);
  const context = enGrupo ? 'grupo' : '';
  const comienzos = comienzosDesde(hoy);
  const [otroDia, setOtroDia] = useState(!comienzos.some(({ dia }) => dia === empieza));
  const visto = diaEnFrase(empieza, i18n.language, hoy);
  return (
    <FilaDesplegable
      icono="amanecer"
      nombre={t('planes.propio.crear.cuandoEmpiezas', { context })}
      valor={
        enGrupo
          ? delGrupo.cuandoEmpieza(empieza)
          : visto.cual === 'hoy' || visto.cual === 'manana'
            ? t(`planes.propio.crear.empiezas.${visto.cual}`)
            : t('planes.propio.crear.empiezas.otro', {
                dia: visto.cual === 'otro' ? visto.escrito : empieza,
              })
      }
      abierta={abierta}
      alAlternar={alAlternar}
    >
      <Tramo style={{ gap: espaciado.md }}>
        <Fichas>
          {comienzos.map(({ cual, dia }) => (
            <Ficha
              key={cual}
              etiqueta={
                cual === 'hoy' || cual === 'manana'
                  ? t(`calendario.desdeHoy.${cual}`)
                  : t(`planes.propio.crear.comienzo.${cual}`)
              }
              elegida={!otroDia && dia === empieza}
              alPulsar={() => {
                setOtroDia(false);
                alElegir(dia);
              }}
            />
          ))}
          <Ficha
            etiqueta={t('planes.propio.crear.comienzo.otroDia')}
            elegida={otroDia}
            alPulsar={() => setOtroDia(true)}
          />
        </Fichas>
        {otroDia ? (
          <Tramo seTrae>
            <CampoFecha
              etiqueta={t('planes.propio.crear.queDiaEmpiezas', { context })}
              valor={empieza}
              alCambiar={alElegir}
              cuando="porVenir"
              obligatoria
            />
          </Tramo>
        ) : null}
      </Tramo>
    </FilaDesplegable>
  );
}
