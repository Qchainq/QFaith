// Las entradas de un mes, o de un día, en una sola tarjeta: el día delante, como en un
// diario de papel.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { EntradaEnLista } from '../models/entradaDiario';

export interface PropsTarjetaDeEntradas {
  readonly entradas: readonly EntradaEnLista[];
  /** El día ya se dice encima. */
  readonly delMismoDia?: boolean;
  readonly alAbrir: (entrada: EntradaEnLista) => void;
}

export function TarjetaDeEntradas({
  entradas,
  delMismoDia = false,
  alAbrir,
}: PropsTarjetaDeEntradas) {
  return (
    <GrupoFilas>
      {entradas.map((entrada, i) => (
        <FilaDeEntrada
          key={entrada.id}
          entrada={entrada}
          // De dos del mismo día, la segunda ya se sabe de cuándo es.
          conDia={entradas[i - 1]?.fecha !== entrada.fecha}
          conSemana={!delMismoDia}
          alAbrir={() => alAbrir(entrada)}
        />
      ))}
    </GrupoFilas>
  );
}

function FilaDeEntrada({
  entrada,
  conDia,
  conSemana,
  alAbrir,
}: {
  readonly entrada: EntradaEnLista;
  readonly conDia: boolean;
  readonly conSemana: boolean;
  readonly alAbrir: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const legible = useFechaLegible();
  const escribir = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);

  const fecha = legible(entrada.fecha);
  const semana = conSemana ? [escribir.diaDeLaSemana(diaDeLaSemanaDe(entrada.fecha))] : [];
  const pie =
    entrada.cerrada === true
      ? semana
      : [
          ...semana,
          // «General» es no haber dicho de qué tipo es.
          ...(entrada.tipo === 'general' ? [] : [t(`diario.tipos.${entrada.tipo}`)]),
          ...entrada.etiquetas,
        ];

  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={entrada.cerrada === true ? t('arca.entrada', { fecha }) : entrada.titulo}
      {...(entrada.cerrada === true ? {} : { accessibilityValue: { text: fecha } })}
      estiloInterior={{
        flexDirection: 'row',
        gap: espaciado.md - 2,
        paddingVertical: espaciado.md - 2,
      }}
    >
      <Texto
        nivel="tituloSecundario"
        serif
        tono="acento"
        maxFontSizeMultiplier={1.4}
        style={{ minWidth: 28, textAlign: 'right', marginTop: -4 }}
      >
        {conDia ? Number(entrada.fecha.slice(8)) : ''}
      </Texto>
      <View style={{ flex: 1, gap: 2 }}>
        {entrada.cerrada === true ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm - 2 }}>
            <Icono nombre="privacidad" color={colores.textoSecundario} tamano={15} />
            <Texto nivel="boton" tono="secundario" style={{ flexShrink: 1 }}>
              {t('arca.enLista')}
            </Texto>
          </View>
        ) : (
          <>
            <Texto nivel="boton">{entrada.titulo}</Texto>
            {entrada.cuerpo === '' ? null : (
              <Texto nivel="nota" tono="secundario" numberOfLines={2}>
                {entrada.cuerpo}
              </Texto>
            )}
          </>
        )}
        {pie.length === 0 ? null : (
          <Texto nivel="pie" tono="acento" numberOfLines={2} style={{ marginTop: 2 }}>
            {pie.join(' · ')}
          </Texto>
        )}
      </View>
    </Pulsable>
  );
}
