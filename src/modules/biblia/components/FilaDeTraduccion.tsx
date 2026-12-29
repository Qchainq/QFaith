// Una traducción: leer en ella, tenerla en el teléfono, saber cómo va y quitarla.
//
// Pura: no sabe de dónde salen los datos.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon } from '@shared/components/Renglon';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { SituacionDescarga } from '../models/bibliaGuardada';

export interface PropsFilaDeTraduccion {
  readonly nombre: string;
  readonly editor: string | null;
  /** Es la que se está leyendo. */
  readonly enUso: boolean;
  /** `null` si su licencia no permite tenerla en el teléfono. */
  readonly situacion: SituacionDescarga | null;
  /** Se acaba de pedir, y se está mirando qué trae. */
  readonly pidiendo?: boolean;
  /** Por qué se ha parado, si no va a seguir sola. Clave de i18n. */
  readonly motivo: string | null;
  readonly alElegir: () => void;
  readonly alDescargar: () => void;
  readonly alQuitar: () => void;
  readonly alSeguir: () => void;
}

export function FilaDeTraduccion({
  nombre,
  editor,
  enUso,
  situacion,
  pidiendo = false,
  motivo,
  alElegir,
  alDescargar,
  alQuitar,
  alSeguir,
}: PropsFilaDeTraduccion) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const [preguntando, setPreguntando] = useState(false);

  const entera = situacion?.nombre === 'entera';
  const enCamino =
    situacion === null || situacion.nombre === 'entera' || situacion.nombre === 'disponible'
      ? null
      : situacion;
  const detalle = enUso
    ? t(entera ? 'biblia.traducciones.enUso' : 'biblia.traducciones.enUsoConConexion')
    : entera
      ? t('biblia.traducciones.sinConexion')
      : (editor ?? undefined);
  const deEsta = (clave: string): string => `${t(clave)}: ${nombre}`;

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
        <Pulsable
          onPress={alElegir}
          accessibilityRole="radio"
          accessibilityLabel={nombre}
          {...(detalle === undefined ? {} : { accessibilityHint: detalle })}
          accessibilityState={{ checked: enUso }}
          estilo={{ flex: 1 }}
        >
          <Renglon
            icono="biblia"
            titulo={nombre}
            {...(detalle === undefined ? {} : { detalle })}
            fin={enUso ? <Icono nombre="hecho" color={colores.exito} tamano={20} /> : null}
          />
        </Pulsable>
        {situacion?.nombre === 'disponible' ? (
          <BotonesDeCabecera
            botones={[
              {
                icono: 'exportar',
                etiqueta: deEsta('biblia.descarga.descargar'),
                alPulsar: alDescargar,
                inactivo: pidiendo,
              },
            ]}
          />
        ) : null}
        {entera ? (
          <BotonesDeCabecera
            botones={[
              {
                icono: 'papelera',
                etiqueta: deEsta('biblia.descarga.quitar'),
                alPulsar: () => setPreguntando(!preguntando),
              },
            ]}
          />
        ) : null}
      </View>
      {enCamino === null ? null : (
        <View style={{ gap: espaciado.xs, paddingBottom: espaciado.sm }}>
          <BarraDeProgreso
            etiqueta={deEsta(`biblia.descarga.${enCamino.nombre}`)}
            parte={enCamino.parte}
          />
          <Texto nivel="pie" tono="secundario">
            {`${t(`biblia.descarga.${enCamino.nombre}`)} ${t('biblia.descarga.cuantos', {
              traidos: enCamino.traidos,
              count: enCamino.total,
            })}`}
          </Texto>
          <Texto nivel="pie" tono="secundario">
            {t(motivo ?? `biblia.descarga.${enCamino.nombre}Nota`)}
          </Texto>
          {preguntando ? null : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espaciado.ml }}>
              {enCamino.nombre === 'enPausa' || enCamino.nombre === 'fallida' ? (
                <Boton
                  variante="texto"
                  compacto
                  etiqueta={t('biblia.descarga.seguir')}
                  onPress={alSeguir}
                />
              ) : null}
              <Boton
                variante="texto"
                compacto
                destructivo
                etiqueta={t('biblia.descarga.cancelar')}
                onPress={() => setPreguntando(true)}
              />
            </View>
          )}
        </View>
      )}
      {preguntando && (entera || enCamino !== null) ? (
        <View style={{ gap: espaciado.xs, paddingBottom: espaciado.sm }}>
          <Texto nivel="nota" accessibilityLiveRegion="polite">
            {t(entera ? 'biblia.descarga.preguntaQuitar' : 'biblia.descarga.preguntaCancelar')}
          </Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espaciado.ml }}>
            <Boton
              variante="texto"
              compacto
              destructivo
              etiqueta={t(entera ? 'biblia.descarga.quitarSi' : 'biblia.descarga.cancelarSi')}
              onPress={() => {
                setPreguntando(false);
                alQuitar();
              }}
            />
            <Boton
              variante="texto"
              compacto
              etiqueta={t(entera ? 'biblia.descarga.dejarla' : 'biblia.descarga.cancelarNo')}
              onPress={() => setPreguntando(false)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
