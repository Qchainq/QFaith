// Los siete días de una semana, para pasar de uno a otro de un toque.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { PuntosDeColor } from '@shared/components/PuntosDeColor';
import { Relleno } from '@shared/components/Relleno';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import {
  diaDeLaSemanaDe,
  escrituraDelCalendario,
  inicioDeLaSemana,
  mesDe,
  moverDia,
} from '@shared/i18n/calendario';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

/** Siete en una línea: con la letra más grande del sistema se pisarían. */
const LETRA_MAXIMA = 1.3;

export interface PropsTiraDeDias {
  readonly dia: string;
  readonly hoy: string;
  readonly alElegir: (dia: string) => void;
  /** Los colores de lo que hay ese día. */
  readonly tintes: (dia: string) => readonly NombreTinte[];
  /** Cómo se dice en voz alta un día y cuánto tiene. */
  readonly decir: (escrito: string, dia: string) => string;
}

const RADIO = 16;

/** El primer día de la semana en que cae otro, según por cuál empiece en este teléfono. */
export const empiezaLaSemana = (dia: string, empieza: number): string =>
  moverDia(dia, -((diaDeLaSemanaDe(dia) - empieza + 7) % 7));

export function TiraDeDias({ dia, hoy, alElegir, tintes, decir }: PropsTiraDeDias) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const idioma = i18n.language;
  const escribir = useMemo(() => escrituraDelCalendario(idioma), [idioma]);
  const empieza = inicioDeLaSemana(idioma);
  const iniciales = escribir.inicialesDeLaSemana(empieza);
  const primero = empiezaLaSemana(dia, empieza);
  // Con la letra grande no cabe junto al mes. Al final, para que al salir no se muevan bajo el
  // dedo ni las flechas ni los días.
  const debajo = esLetraGrande(useWindowDimensions().fontScale);
  const irAHoy =
    dia === hoy ? null : (
      <Pulsable
        onPress={() => alElegir(hoy)}
        accessibilityLabel={t('agenda.irAHoy')}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          justifyContent: 'center',
          paddingHorizontal: tema.espaciado.sm,
        }}
      >
        <Texto nivel="etiqueta" tono="acento">
          {t('agenda.irAHoy')}
        </Texto>
      </Pulsable>
    );

  return (
    <Superficie
      relleno="sm"
      estilo={{ gap: tema.espaciado.xs, paddingBottom: tema.espaciado.sm + tema.espaciado.xs }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: tema.espaciado.sm }}>
        <Texto nivel="boton" style={{ flex: 1 }}>
          {escribir.mes(mesDe(dia))}
        </Texto>
        {debajo ? null : irAHoy}
        {(
          [
            ['volver', t('agenda.semanaAnterior'), -7],
            ['seguir', t('agenda.semanaSiguiente'), 7],
          ] as const
        ).map(([icono, nombre, cuantos]) => (
          <Pulsable
            key={icono}
            onPress={() => alElegir(moverDia(dia, cuantos))}
            accessibilityLabel={nombre}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              minWidth: AREA_TACTIL_MINIMA,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono nombre={icono} color={tema.colores.acento} tamano={22} />
          </Pulsable>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {iniciales.map((inicial, i) => {
          const este = moverDia(primero, i);
          const elegido = este === dia;
          const color = elegido ? { color: tema.colores.sobreRelleno } : undefined;
          const escrito = escribir.dia(este);
          return (
            <Pulsable
              key={este}
              onPress={() => alElegir(este)}
              accessibilityLabel={decir(
                este === hoy ? t('calendario.hoy', { dia: escrito }) : escrito,
                este,
              )}
              accessibilityState={{ selected: elegido }}
              estilo={{ flex: 1 }}
              estiloInterior={{
                alignItems: 'center',
                paddingVertical: tema.espaciado.sm,
                marginHorizontal: 2,
                borderRadius: RADIO,
                // Hoy, por fuera: así se ve también cuando se mira otro día.
                borderWidth: 1,
                borderColor: este === hoy && !elegido ? tema.colores.acento : 'transparent',
              }}
            >
              {elegido ? <Relleno color={tema.boton} radio={RADIO} /> : null}
              <Texto
                nivel="pie"
                tono="secundario"
                maxFontSizeMultiplier={LETRA_MAXIMA}
                style={color}
              >
                {inicial}
              </Texto>
              <Texto nivel="boton" maxFontSizeMultiplier={LETRA_MAXIMA} style={color}>
                {String(Number(este.slice(8)))}
              </Texto>
              <PuntosDeColor tintes={tintes(este)} sobreAcento={elegido} />
            </Pulsable>
          );
        })}
      </View>
      {debajo ? irAHoy : null}
    </Superficie>
  );
}
