// La pregunta del día, en Inicio. Tocar una respuesta es responder: se abre ya lo que se preparó
// para ella, y desde ahí se puede cambiar o contar algo más. «Más» lleva a las nueve.
//
// Ya respondida, es la puerta para seguir con lo que se preparó. De cómo se está después solo
// se dice que ese rato ya se ha tenido: Inicio se abre con alguien al lado.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Despues, EstadoPulso } from '../models/pulso';
import { TONO_DE } from './aspecto';
import { DibujoDelAnimo } from './DibujoDelAnimo';

/** Las que caben en una línea. Las demás, en «Más». */
const A_LA_VISTA: readonly EstadoPulso[] = ['enPaz', 'agradecido', 'ansioso'];

export interface PropsComoEstaTuCorazon {
  /** Lo que ya se ha respondido hoy. */
  readonly pulso: EstadoPulso | null;
  /** Cómo se está después. Aquí solo cuenta si se ha dicho. */
  readonly despues?: Despues | null;
  /** En su propia tarjeta. */
  readonly enTarjeta?: boolean;
  readonly alResponder: (estado: EstadoPulso | null) => void;
  readonly alVer: () => void;
}

export function ComoEstaTuCorazon({
  pulso,
  despues = null,
  enTarjeta = false,
  alResponder,
  alVer,
}: PropsComoEstaTuCorazon) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();

  if (pulso !== null) {
    const { fondo, color } = colores.tintes[TONO_DE[pulso]];
    const linea = t(despues === null ? 'pulso.tarjeta.seguir' : 'pulso.tarjeta.cerrado');
    return (
      <Pulsable
        onPress={alVer}
        accessibilityLabel={t(`pulso.hoy.${pulso}`)}
        accessibilityHint={linea}
      >
        <Superficie relleno="md">
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.sm + espaciado.xs,
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: fondo,
              }}
            >
              <DibujoDelAnimo estado={pulso} color={color} luz={colores.espiritual} lado={28} />
            </View>
            <View style={{ flex: 1 }}>
              <Texto nivel="boton">{t(`pulso.hoy.${pulso}`)}</Texto>
              <Texto nivel="nota" tono="secundario">
                {linea}
              </Texto>
            </View>
            <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
          </View>
        </Superficie>
      </Pulsable>
    );
  }

  const pregunta = (
    <Seccion titulo={t('pulso.pregunta')} descripcion={t('pulso.tarjeta.linea')}>
      <Fichas>
        {A_LA_VISTA.map((estado) => (
          <Ficha
            key={estado}
            etiqueta={t(`pulso.estados.${estado}`)}
            tinte={TONO_DE[estado]}
            accion
            alPulsar={() => alResponder(estado)}
          />
        ))}
        <Ficha
          etiqueta={t('pulso.mas')}
          nombre={t('pulso.masRespuestas')}
          accion
          alPulsar={() => alResponder(null)}
        />
      </Fichas>
    </Seccion>
  );
  return enTarjeta ? <Superficie>{pregunta}</Superficie> : pregunta;
}
