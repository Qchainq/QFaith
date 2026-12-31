// Un rato de oración, momento a momento. Al final, si las hay, algunas de sus peticiones.
//
// Lo que se lee invita y se calla: no responde por Dios ni dice qué se tiene que sentir
// (invariante 11).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Peticion } from '@modules/oracion/models/peticion';
import { acompanamientoDe } from '@modules/pulso/models/pulso';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { DeNoche, Frase, type EnElRecorrido } from '@shared/components/DeNoche';
import type { Ora } from '../models/camino';

export interface PropsPasoOra extends EnElRecorrido {
  readonly paso: Ora;
  /** Por las que se ora hoy. */
  readonly peticiones: readonly Peticion[];
  readonly alSeguir: () => void;
  readonly alSaltar: () => void;
}

const PETICIONES = 'peticiones';

export function PasoOra({
  paso: { clave, tema, momentos, estado },
  peticiones,
  numero,
  total,
  alSeguir,
  alSaltar,
  alAtras,
  alCerrar,
}: PropsPasoOra) {
  const { t } = useTranslation();
  const partes = [...momentos, ...(peticiones.length === 0 ? [] : ([PETICIONES] as const))];
  const [cual, setCual] = useState(0);
  const parte = partes[Math.min(cual, partes.length - 1)];
  const esLaUltima = cual >= partes.length - 1;
  return (
    <DeNoche
      nombre={t('camino.pasos.ora')}
      paso={{ numero, total }}
      clave={`${clave}/${parte}`}
      alAtras={cual > 0 ? () => setCual(cual - 1) : alAtras}
      alCerrar={alCerrar}
      principal={{
        etiqueta: t(esLaUltima ? 'oracion.momento.amen' : 'camino.recorrido.seguir'),
        alPulsar: esLaUltima ? alSeguir : () => setCual(cual + 1),
      }}
      alSaltar={alSaltar}
    >
      {parte === undefined || parte === PETICIONES ? (
        <PorLoQueTiene peticiones={peticiones} />
      ) : (
        <>
          <Frase
            titulo={t(`camino.oracion.${tema}.${parte}.titulo`)}
            texto={t(`camino.oracion.${tema}.${parte}.texto`)}
          />
          {parte === 'habla' && estado !== null ? (
            <LasPalabras texto={t(acompanamientoDe(estado).claveOracion)} />
          ) : null}
        </>
      )}
    </DeNoche>
  );
}

/** Las que se le proponen, para quien no encuentra las suyas. */
function LasPalabras({ texto }: { readonly texto: string }) {
  return (
    <Texto nivel="lectura" serif selectable style={{ textAlign: 'center', maxWidth: 320 }}>
      {texto}
    </Texto>
  );
}

function PorLoQueTiene({ peticiones }: Pick<PropsPasoOra, 'peticiones'>) {
  const { t } = useTranslation();
  const { escena, espaciado } = useTema();
  return (
    <>
      <Frase titulo={t('camino.peticiones.titulo')} />
      <View style={{ gap: espaciado.md, maxWidth: 320, marginTop: espaciado.sm }}>
        {peticiones.map(({ id, titulo }) => (
          <Texto key={id} nivel="lectura" serif style={{ textAlign: 'center' }}>
            {titulo}
          </Texto>
        ))}
      </View>
      <Texto nivel="nota" style={{ textAlign: 'center', color: escena.sobreSecundario }}>
        {t('camino.peticiones.detalle')}
      </Texto>
    </>
  );
}
