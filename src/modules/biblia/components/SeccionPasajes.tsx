// Enlazar pasajes a lo que se está escribiendo.
//
// Se escriben como los escribiría cualquiera, y mientras se escribe se ofrece el que es.
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Seccion } from '@shared/components/Seccion';
import {
  claveDeReferencia,
  MAXIMO_DE_PASAJES,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';

import { pasajesPorAnadir, type PasajesEnFormulario } from '../use-cases/enlazarPasajes';
import { FilasDePasajes } from './FilasDePasajes';

export interface PropsSeccionPasajes {
  readonly escritos: PasajesEnFormulario;
  readonly alCambiar: (cambio: { pasajes?: Referencia[]; pasaje?: string }) => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function SeccionPasajes({ escritos, alCambiar, alLeer }: PropsSeccionPasajes) {
  const { t } = useTranslation();
  const { pasajes, pasaje } = escritos;
  const posibles = pasajesPorAnadir(t, escritos);
  const anadir = (uno: Referencia): void => alCambiar({ pasajes: [...pasajes, uno], pasaje: '' });

  return (
    <Seccion titulo={t('biblia.enlazar.titulo')}>
      {pasajes.length === 0 ? null : (
        <FilasDePasajes
          pasajes={pasajes}
          alLeer={alLeer}
          alQuitar={(uno) => alCambiar({ pasajes: pasajes.filter((otro) => otro !== uno) })}
        />
      )}
      {pasajes.length >= MAXIMO_DE_PASAJES ? null : (
        <CampoTexto
          etiqueta={t('biblia.enlazar.campo')}
          value={pasaje}
          onChangeText={(escrito) => alCambiar({ pasaje: escrito })}
          ayuda={t('biblia.enlazar.ayuda')}
          autoCapitalize="words"
          autoCorrect={false}
          submitBehavior="submit"
          onSubmitEditing={() => {
            const [uno, ...otros] = posibles;
            if (uno !== undefined && otros.length === 0) anadir(uno);
          }}
        />
      )}
      {posibles.length === 0 ? null : (
        <Fichas>
          {posibles.map((uno) => {
            const legible = referenciaLegible(t, uno);
            return (
              <Ficha
                key={claveDeReferencia(uno)}
                icono="anadir"
                etiqueta={legible}
                nombre={t('biblia.enlazar.anadir', { pasaje: legible })}
                alPulsar={() => anadir(uno)}
              />
            );
          })}
        </Fichas>
      )}
    </Seccion>
  );
}
