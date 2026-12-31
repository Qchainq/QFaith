// Lo primero al proponer una lectura: con quién. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';

import type { SitioDeLectura } from '../models/loDelGrupo';

const ICONO: Readonly<Record<SitioDeLectura['alcance'], NombreIcono>> = {
  group: 'iglesia',
  church: 'iglesia',
  invited: 'clave',
};

export interface PropsPantallaConQuienLeer {
  readonly sitios: readonly SitioDeLectura[];
  readonly alElegir: (sitio: SitioDeLectura) => void;
  readonly alVolver: () => void;
}

export function PantallaConQuienLeer({ sitios, alElegir, alVolver }: PropsPantallaConQuienLeer) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      forma="clara"
      titulo={t('planes.grupo.proponer.conQuien')}
      sinPestanas
      seCierra
      alVolver={alVolver}
    >
      <Desplazable>
        <GrupoFilas>
          {sitios.map((sitio) => {
            const { alcance, id, nombre, iglesia } = sitio;
            return (
              <Fila
                key={`${alcance}:${id}`}
                icono={ICONO[alcance]}
                tinte={alcance === 'group' ? 'oliva' : alcance === 'church' ? 'arcilla' : 'dorado'}
                titulo={alcance === 'group' ? nombre : t(`planes.grupo.proponer.${alcance}`)}
                detalle={
                  alcance === 'group'
                    ? t('planes.grupo.proponer.group')
                    : t(`planes.grupo.proponer.${alcance}Detalle`, { iglesia })
                }
                alPulsar={() => alElegir(sitio)}
              />
            );
          })}
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
