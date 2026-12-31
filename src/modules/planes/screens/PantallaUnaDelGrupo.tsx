// Una de las lecturas del grupo que no es la de hoy: qué se contó de ella, y leerla. Pantalla
// pura.
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase, type PropsPantallaBase } from '@shared/components/PantallaBase';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';

import { LoDeUnaDelGrupo, type PropsLoDeUnaDelGrupo } from '../components/LoDeUnaDelGrupo';
import { textoDeLectura } from '../models/lectura';

export interface PropsPantallaUnaDelGrupo {
  readonly lectura: string;
  /** El día en que la lee el grupo. */
  readonly dia: string;
  readonly hoy: string;
  readonly fallo: string | null;
  readonly trabajando: boolean;
  readonly hoja?: PropsPantallaBase['pie'];
  readonly deUna: Omit<PropsLoDeUnaDelGrupo, 'hoy' | 'trabajando'>;
  /** Sin el plan en este teléfono no hay con qué leerla. */
  readonly alLeer: (() => void) | null;
  readonly alVolver: () => void;
}

export function PantallaUnaDelGrupo({
  lectura,
  dia,
  hoy,
  fallo,
  trabajando,
  hoja,
  deUna,
  alLeer,
  alVolver,
}: PropsPantallaUnaDelGrupo) {
  const { t, i18n } = useTranslation();
  const escrita = textoDeLectura(t, lectura);
  return (
    <PantallaBase
      titulo={escrita}
      descripcion={diaDeLaSemanaLegible(dia, i18n.language)}
      cabeceraSeVa
      alVolver={alVolver}
      fallo={fallo}
      sinPestanas={hoja !== undefined}
      pie={hoja}
    >
      <Desplazable separacion="xl">
        {deUna.lo.deAntes ? (
          <AvisoDeCarga
            carga={{ error: 'errores.cargar', alReintentar: deUna.lo.alReintentar }}
            texto={t('planes.grupo.deAntes')}
          />
        ) : null}
        {alLeer === null ? null : (
          <Boton
            icono="lectura"
            etiqueta={t('planes.grupo.una.leer', { lectura: escrita })}
            onPress={alLeer}
          />
        )}
        <LoDeUnaDelGrupo {...deUna} hoy={hoy} trabajando={trabajando} />
      </Desplazable>
    </PantallaBase>
  );
}
