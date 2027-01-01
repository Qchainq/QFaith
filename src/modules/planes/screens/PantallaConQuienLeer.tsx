// Lo primero al proponer una lectura: con quién. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { NombreTinte } from '@shared/theme/tokens';

import type { SitioDeLectura } from '../models/loDelGrupo';

interface ComoSeVe {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}

const DE_LA_IGLESIA: Readonly<Record<SitioDeLectura['alcance'], ComoSeVe>> = {
  group: { icono: 'iglesia', tinte: 'oliva' },
  church: { icono: 'iglesia', tinte: 'arcilla' },
  invited: { icono: 'clave', tinte: 'dorado' },
};
const ENTRE_NOSOTROS: ComoSeVe = { icono: 'inicio', tinte: 'azul' };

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
            const cual = id === null ? 'juntos' : alcance;
            return (
              <Fila
                key={`${alcance}:${id}`}
                {...(id === null ? ENTRE_NOSOTROS : DE_LA_IGLESIA[alcance])}
                titulo={alcance === 'group' ? nombre : t(`planes.grupo.proponer.${cual}`)}
                detalle={
                  alcance === 'group'
                    ? t('planes.grupo.proponer.group')
                    : t(`planes.grupo.proponer.${cual}Detalle`, { iglesia })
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
