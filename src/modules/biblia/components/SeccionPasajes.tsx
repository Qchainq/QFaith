// Enlazar pasajes a lo que se está escribiendo.
//
// Se escriben como los escribiría cualquiera, y mientras se escribe se ofrece el que es.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import {
  claveDeReferencia,
  MAXIMO_DE_PASAJES,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { pasajesPorAnadir, type PasajesEnFormulario } from '../use-cases/enlazarPasajes';
import { FilasDePasajes } from './FilasDePasajes';

export interface PropsSeccionPasajes {
  readonly escritos: PasajesEnFormulario;
  readonly alCambiar: (cambio: { pasajes?: Referencia[]; pasaje?: string }) => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  /** Se acaba de pedir añadir uno: se empieza ya por escribirlo. */
  readonly escribiendo?: boolean;
}

export function SeccionPasajes({
  escritos,
  alCambiar,
  alLeer,
  escribiendo = false,
}: PropsSeccionPasajes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { pasajes, pasaje } = escritos;
  // Lo que se dejó a medio escribir se ve al volver.
  const [abierto, setAbierto] = useState(escribiendo || pasaje !== '');
  const posibles = pasajesPorAnadir(t, escritos);
  const anadir = (uno: Referencia): void => {
    alCambiar({ pasajes: [...pasajes, uno], pasaje: '' });
    setAbierto(false);
  };

  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('biblia.enlazar.titulo')} opcional />
      {pasajes.length === 0 ? null : (
        <FilasDePasajes
          pasajes={pasajes}
          alLeer={alLeer}
          alQuitar={(uno) => alCambiar({ pasajes: pasajes.filter((otro) => otro !== uno) })}
        />
      )}
      {pasajes.length >= MAXIMO_DE_PASAJES ? null : !abierto ? (
        <Fichas>
          <Ficha
            suelta
            icono="anadir"
            etiqueta={t('biblia.enlazar.pasaje')}
            nombre={t('biblia.enlazar.campo')}
            alPulsar={() => setAbierto(true)}
          />
        </Fichas>
      ) : (
        <CampoTexto
          etiqueta={t('biblia.enlazar.campo')}
          enPildora="biblia"
          placeholder={t('biblia.enlazar.campo')}
          autoFocus={pasaje === ''}
          onBlur={() => {
            if (pasaje.trim() === '') setAbierto(false);
          }}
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
    </View>
  );
}
