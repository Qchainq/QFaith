// Qué hacer con algo que quedó de otro día, a un toque.
//
// Seis casillas grandes en vez de una lista: se decide con el pulgar, sin leer siete renglones
// cada vez. Solo salen las que se pueden con esa cosa.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { Tramo } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { mesDe, moverDia } from '@shared/i18n/calendario';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Decision, QueSePuede } from '../../use-cases/organizar/decidir';
import { AQuienSeEncarga } from '../AQuienSeEncarga';

const ANOS_POR_DELANTE = 19;

const CASILLAS = ['hoy', 'manana', 'otroDia', 'hecha', 'sinDia', 'encargar'] as const;
type Casilla = (typeof CASILLAS)[number];

const ASPECTO: Readonly<
  Record<
    Casilla,
    { readonly icono: NombreIcono; readonly tinte: NombreTinte; readonly pide: QueSePuede }
  >
> = {
  hoy: { icono: 'amanecer', tinte: 'dorado', pide: 'pasar' },
  manana: { icono: 'pasoA', tinte: 'azul', pide: 'pasar' },
  otroDia: { icono: 'calendario', tinte: 'azul', pide: 'pasar' },
  hecha: { icono: 'hecho', tinte: 'oliva', pide: 'hecha' },
  sinDia: { icono: 'archivar', tinte: 'neutro', pide: 'sinDia' },
  encargar: { icono: 'persona', tinte: 'arcilla', pide: 'encargar' },
};

export interface PropsQueHacerConElla {
  readonly puede: ReadonlySet<QueSePuede>;
  /** El día que tiene, que no hace falta ofrecer. */
  readonly dia: string;
  readonly hoy: string;
  readonly conocidos: readonly string[];
  /** Mientras se guarda lo que se acaba de tocar. */
  readonly ocupado: boolean;
  readonly alDecidir: (decision: Decision) => void;
}

export function QueHacerConElla({
  puede,
  dia,
  hoy,
  conocidos,
  ocupado,
  alDecidir,
}: PropsQueHacerConElla) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const porLinea = esLetraGrande(useWindowDimensions().fontScale) ? 2 : 3;
  const [abierto, setAbierto] = useState<'otroDia' | 'encargar' | null>(null);
  const [quien, setQuien] = useState('');
  const manana = moverDia(hoy, 1);

  const alPulsar: Readonly<Record<Casilla, () => void>> = {
    hoy: () => alDecidir({ que: 'pasar', a: hoy }),
    manana: () => alDecidir({ que: 'pasar', a: manana }),
    otroDia: () => setAbierto(abierto === 'otroDia' ? null : 'otroDia'),
    hecha: () => alDecidir({ que: 'hecha' }),
    sinDia: () => alDecidir({ que: 'sinDia' }),
    encargar: () => setAbierto(abierto === 'encargar' ? null : 'encargar'),
  };
  const suyas = CASILLAS.filter(
    (cual) =>
      puede.has(ASPECTO[cual].pide) &&
      !(cual === 'hoy' && dia === hoy) &&
      !(cual === 'manana' && dia === manana),
  );
  const lineas = Array.from({ length: Math.ceil(suyas.length / porLinea) }, (_, i) =>
    suyas.slice(i * porLinea, (i + 1) * porLinea),
  );

  return (
    <Tramo style={{ gap: espaciado.md }}>
      <View style={{ gap: espaciado.sm + 2 }}>
        {lineas.map((linea) => (
          <View key={linea.join()} style={{ flexDirection: 'row', gap: espaciado.sm + 2 }}>
            {linea.map((cual) => (
              <UnaCasilla
                key={cual}
                cual={cual}
                abierta={abierto === cual}
                deshabilitada={ocupado}
                alPulsar={alPulsar[cual]}
              />
            ))}
            {/* La última línea puede quedar a medias: sus casillas no se estiran. */}
            {lineas.length > 1 && linea.length < porLinea
              ? Array.from({ length: porLinea - linea.length }, (_, i) => (
                  <View key={`hueco-${i}`} style={{ flex: 1 }} />
                ))
              : null}
          </View>
        ))}
      </View>
      {abierto === 'otroDia' ? (
        <Tramo seTrae>
          <Calendario
            elegidos={dia === '' ? [] : [dia]}
            empezarEn={hoy}
            hoy={hoy}
            desde={hoy}
            hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
            alElegir={(a) => alDecidir({ que: 'pasar', a })}
          />
        </Tramo>
      ) : null}
      {abierto === 'encargar' ? (
        <Tramo seTrae>
          <Superficie separacion="md">
            <AQuienSeEncarga valor={quien} conocidos={conocidos} alCambiar={setQuien} />
            <Boton
              variante="secundario"
              etiqueta={t('agenda.organizar.repasar.encargar')}
              deshabilitado={quien.trim() === ''}
              cargando={ocupado}
              onPress={() => alDecidir({ que: 'encargar', quien: quien.trim() })}
            />
          </Superficie>
        </Tramo>
      ) : null}
    </Tramo>
  );
}

function UnaCasilla({
  cual,
  abierta,
  deshabilitada,
  alPulsar,
}: {
  readonly cual: Casilla;
  readonly abierta: boolean;
  readonly deshabilitada: boolean;
  readonly alPulsar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { icono, tinte } = ASPECTO[cual];
  const despliega = cual === 'otroDia' || cual === 'encargar';
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={deshabilitada}
      accessibilityLabel={t(`agenda.organizar.repasar.casilla.${cual}`)}
      accessibilityState={{
        disabled: deshabilitada,
        ...(despliega ? { expanded: abierta } : {}),
      }}
      estilo={{ flex: 1 }}
      estiloInterior={{
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: espaciado.sm,
        minHeight: 92,
        paddingVertical: espaciado.sm + espaciado.xs,
        paddingHorizontal: espaciado.xs,
        borderRadius: radios.lg,
        borderWidth: 1.5,
        borderColor: abierta ? colores.acento : 'transparent',
        backgroundColor: colores.fondoElevado,
        boxShadow: colores.sombraTarjeta,
        opacity: deshabilitada ? 0.6 : 1,
      }}
    >
      <Emblema icono={icono} tinte={tinte} tamano="mediano" />
      <Texto nivel="etiqueta" style={{ textAlign: 'center' }}>
        {t(`agenda.organizar.repasar.casilla.${cual}`)}
      </Texto>
    </Pulsable>
  );
}
