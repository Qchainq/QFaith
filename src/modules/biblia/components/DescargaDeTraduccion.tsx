// Tener esta traducción en el teléfono: ofrecerlo, decir cómo va y poder quitarla.
//
// Va dentro de un `GrupoFilas`, como una línea más. Pura: no sabe de dónde salen los
// datos.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import type { NombreIcono } from '@shared/components/Icono';
import { Renglon } from '@shared/components/Renglon';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { SituacionDescarga } from '../models/bibliaGuardada';

export interface PropsDescargaDeTraduccion {
  readonly situacion: SituacionDescarga;
  /** Por qué se ha parado, si no va a seguir sola. Clave de i18n. */
  readonly motivo: string | null;
  readonly alDescargar: () => void;
  readonly alQuitar: () => void;
  readonly alSeguir: () => void;
}

const ICONOS: Readonly<Record<'enMarcha' | 'esperaWifi' | 'enPausa' | 'fallida', NombreIcono>> = {
  enMarcha: 'exportar',
  esperaWifi: 'wifi',
  enPausa: 'sinConexion',
  fallida: 'aviso',
};

export function DescargaDeTraduccion({
  situacion,
  motivo,
  alDescargar,
  alQuitar,
  alSeguir,
}: PropsDescargaDeTraduccion) {
  const { t } = useTranslation();
  const tema = useTema();
  const [preguntando, setPreguntando] = useState(false);

  const laPregunta = (pregunta: string, si: string, no: string) => (
    <View style={{ gap: tema.espaciado.xs, paddingVertical: tema.espaciado.sm }}>
      <Texto nivel="nota">{pregunta}</Texto>
      <Boton
        variante="texto"
        destructivo
        etiqueta={si}
        onPress={() => {
          setPreguntando(false);
          alQuitar();
        }}
      />
      <Boton variante="texto" etiqueta={no} onPress={() => setPreguntando(false)} />
    </View>
  );

  if (situacion.nombre === 'disponible') {
    return (
      <Fila
        icono="exportar"
        titulo={t('biblia.descarga.descargar')}
        detalle={t('biblia.descarga.descargarNota')}
        alPulsar={alDescargar}
      />
    );
  }
  if (situacion.nombre === 'entera') {
    return (
      <>
        <Fila
          icono="hecho"
          tinte="oliva"
          titulo={t('biblia.descarga.entera')}
          detalle={t('biblia.descarga.enteraNota')}
          alPulsar={() => setPreguntando(!preguntando)}
        />
        {preguntando
          ? laPregunta(
              t('biblia.descarga.preguntaQuitar'),
              t('biblia.descarga.quitar'),
              t('biblia.descarga.dejarla'),
            )
          : null}
      </>
    );
  }

  const { nombre, traidos, total, parte } = situacion;
  const titulo = t(`biblia.descarga.${nombre}`);
  const cuantos = t('biblia.descarga.cuantos', { traidos, count: total });
  return (
    <>
      <Renglon
        icono={ICONOS[nombre]}
        tinte={nombre === 'enMarcha' ? 'acento' : 'neutro'}
        titulo={titulo}
        detalle={t(motivo ?? `biblia.descarga.${nombre}Nota`)}
      />
      <View style={{ gap: tema.espaciado.xs, paddingBottom: tema.espaciado.xs }}>
        <BarraDeProgreso etiqueta={titulo} parte={parte} />
        <Texto nivel="pie" tono="secundario">
          {cuantos}
        </Texto>
        {preguntando ? (
          laPregunta(
            t('biblia.descarga.preguntaCancelar'),
            t('biblia.descarga.cancelarSi'),
            t('biblia.descarga.cancelarNo'),
          )
        ) : (
          <>
            {nombre === 'enPausa' || nombre === 'fallida' ? (
              <Boton variante="texto" etiqueta={t('biblia.descarga.seguir')} onPress={alSeguir} />
            ) : null}
            <Boton
              variante="texto"
              etiqueta={t('biblia.descarga.cancelar')}
              onPress={() => setPreguntando(true)}
            />
          </>
        )}
      </View>
    </>
  );
}
