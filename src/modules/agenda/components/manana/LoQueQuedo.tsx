// Lo que quedó del día anterior, y a dónde va cada cosa con un toque.
//
// Se puede dejar cualquiera como está: seguirá en «De días anteriores», sin que nadie lo reclame.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { CirculoDeCasilla } from '@shared/components/Casilla';
import { Tramo } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { mesDe } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Decididas } from '../../hooks/useDecidir';
import { claveDe, type Renglon } from '../../models/renglon';
import type { Decision } from '../../use-cases/organizar/decidir';
import { LoDecidido } from './LoDecidido';

const ANOS_POR_DELANTE = 19;

export interface PropsLoQueQuedo {
  /** Como estaba al empezar: lo que se decide sigue a la vista. */
  readonly renglones: readonly Renglon[];
  readonly decididas: Decididas;
  /** El día que se prepara. */
  readonly dia: string;
  readonly hoy: string;
}

export function LoQueQuedo({ renglones, decididas, dia, hoy }: PropsLoQueQuedo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const cual = dia === hoy ? 'hoy' : 'manana';
  const faltan = renglones.filter(
    (uno) => decididas.de(uno) === undefined && decididas.puede(uno).has('pasar'),
  );
  return (
    <Tramo style={{ gap: espaciado.md }}>
      {faltan.length < 2 ? null : (
        <Boton
          variante="secundario"
          icono="pasoA"
          etiqueta={t(`agenda.organizar.manana.todas.${cual}`)}
          deshabilitado={decididas.enMarcha}
          onPress={() => void decididas.decidirVarias(faltan, { que: 'pasar', a: dia })}
        />
      )}
      {renglones.map((renglon) => (
        <Una key={claveDe(renglon)} {...{ renglon, decididas, dia, hoy }} />
      ))}
    </Tramo>
  );
}

function Una({
  renglon,
  decididas,
  dia,
  hoy,
}: Omit<PropsLoQueQuedo, 'renglones'> & { readonly renglon: Renglon }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [conCalendario, setConCalendario] = useState(false);
  const { titulo, deQue, lugar } = renglon;
  const decidida = decididas.de(renglon);
  const hecha = decidida?.que === 'hecha';
  const puede = decididas.puede(renglon);
  const decidir = (decision: Decision): void => {
    setConCalendario(false);
    void decididas.decidir(renglon, decision);
  };
  const detalle = [t(`agenda.origen.${renglon.de}`), deQue ?? '', lugar]
    .filter((uno) => uno !== '')
    .join(' · ');
  // La misma palabra en todas: de cuál es lo dice su nombre en voz alta.
  const ficha = (cual: 'hoy' | 'manana' | 'otroDia' | 'sinDia') => ({
    etiqueta: t(`agenda.organizar.repasar.casilla.${cual}`),
    nombre: t('agenda.organizar.manana.ficha', {
      que: t(`agenda.organizar.repasar.casilla.${cual}`),
      titulo,
    }),
    deshabilitada: decididas.enMarcha,
  });

  return (
    <Tramo>
      <Superficie separacion="md">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto nivel="boton">{titulo}</Texto>
            <Texto nivel="nota" tono="secundario">
              {detalle}
            </Texto>
          </View>
          {/* Se marca donde se marca todo lo de la agenda. */}
          {puede.has('hecha') && (decidida === undefined || hecha) ? (
            <Pulsable
              onPress={() => (hecha ? void decididas.deshacer(renglon) : decidir({ que: 'hecha' }))}
              disabled={decididas.enMarcha}
              accessibilityRole="checkbox"
              accessibilityLabel={titulo}
              accessibilityState={{ checked: hecha, disabled: decididas.enMarcha }}
              estiloInterior={{
                minWidth: AREA_TACTIL_MINIMA,
                minHeight: AREA_TACTIL_MINIMA,
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
            >
              <CirculoDeCasilla marcado={hecha} />
            </Pulsable>
          ) : null}
        </View>
        {decidida !== undefined ? (
          <LoDecidido
            decision={decidida}
            de={titulo}
            hoy={hoy}
            ocupado={decididas.enMarcha}
            alDeshacer={() => void decididas.deshacer(renglon)}
          />
        ) : (
          <Fichas>
            {!puede.has('pasar') ? null : (
              <Ficha
                {...ficha(dia === hoy ? 'hoy' : 'manana')}
                accion
                alPulsar={() => decidir({ que: 'pasar', a: dia })}
              />
            )}
            {!puede.has('pasar') ? null : (
              <Ficha
                {...ficha('otroDia')}
                despliega
                elegida={conCalendario}
                alPulsar={() => setConCalendario(!conCalendario)}
              />
            )}
            {!puede.has('sinDia') ? null : (
              <Ficha {...ficha('sinDia')} accion alPulsar={() => decidir({ que: 'sinDia' })} />
            )}
          </Fichas>
        )}
        {conCalendario && decidida === undefined ? (
          <Tramo seTrae>
            <Calendario
              elegidos={[]}
              empezarEn={dia}
              hoy={hoy}
              desde={hoy}
              hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
              alElegir={(a) => decidir({ que: 'pasar', a })}
            />
          </Tramo>
        ) : null}
      </Superficie>
    </Tramo>
  );
}
