// Dónde se escribe un pasaje. Se escribe como lo escribiría cualquiera, y mientras se escribe
// se ofrece el que es.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';
import {
  claveDeReferencia,
  MAXIMO_DE_PASAJES,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';

import { pasajesPorAnadir, type PasajesEnFormulario } from '../use-cases/enlazarPasajes';

export interface PropsCampoDePasaje {
  readonly escritos: PasajesEnFormulario;
  readonly alCambiar: (cambio: { pasajes?: Referencia[]; pasaje?: string }) => void;
  /** Se acaba de pedir añadir uno: se empieza ya por escribirlo. */
  readonly escribiendo?: boolean;
  /** Sin cerrarse cuando no hay nada escrito: es lo primero que se hace en la pantalla. */
  readonly siempreAbierto?: boolean;
}

export function CampoDePasaje({
  escritos,
  alCambiar,
  escribiendo = false,
  siempreAbierto = false,
}: PropsCampoDePasaje) {
  const { t } = useTranslation();
  const { pasajes, pasaje } = escritos;
  // Lo que se dejó a medio escribir se ve al volver.
  const [abierto, setAbierto] = useState(escribiendo || pasaje !== '');
  const posibles = pasajesPorAnadir(t, escritos);
  const anadir = (uno: Referencia): void => {
    alCambiar({ pasajes: [...pasajes, uno], pasaje: '' });
    setAbierto(false);
  };
  if (pasajes.length >= MAXIMO_DE_PASAJES) return null;

  return (
    <>
      {!abierto && !siempreAbierto ? (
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
          autoFocus={pasaje === '' && !siempreAbierto}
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
    </>
  );
}
