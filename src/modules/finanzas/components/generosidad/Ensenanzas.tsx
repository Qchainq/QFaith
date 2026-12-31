// Lo que se aprende sobre dar: seis cosas breves, cada una con dónde leerla.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { claveDeReferencia, referenciaLegible } from '@shared/services/contenido/referencia';

import { ENSENANZAS_DE_DAR, type EnsenanzaDeDar } from '../../models/ensenanzasDeDar';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export function Ensenanzas() {
  const { t } = useTranslation();
  const { afuera } = useEnFinanzas();
  // De una en una: todas abiertas serían un sermón.
  const [abierta, setAbierta] = useState<EnsenanzaDeDar['id'] | null>(null);
  return (
    <GrupoFilas>
      {ENSENANZAS_DE_DAR.map(({ id, icono, pasajes }) => (
        <FilaDesplegable
          key={id}
          icono={icono}
          nombre={t('finanzas.generosidad.ensenanzas.titulo')}
          valor={t(`finanzas.generosidad.ensenanzas.${id}.titulo`)}
          abierta={abierta === id}
          alAlternar={() => setAbierta(abierta === id ? null : id)}
        >
          <Texto tono="secundario">{t(`finanzas.generosidad.ensenanzas.${id}.texto`)}</Texto>
          <Fichas>
            {pasajes.map((pasaje) => {
              const escrito = referenciaLegible(t, pasaje);
              return (
                <Ficha
                  key={claveDeReferencia(pasaje)}
                  accion
                  icono="biblia"
                  etiqueta={escrito}
                  nombre={t('finanzas.generosidad.ensenanzas.leer', { pasaje: escrito })}
                  alPulsar={() => afuera({ a: 'biblia', pasaje })}
                />
              );
            })}
          </Fichas>
        </FilaDesplegable>
      ))}
    </GrupoFilas>
  );
}
