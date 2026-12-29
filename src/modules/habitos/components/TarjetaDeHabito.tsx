// Un hábito en la lista: qué es, si está hecho hoy y cómo ha ido la semana.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CirculoDeCasilla } from '@shared/components/Casilla';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Habito } from '../models/habito';
import type { ResumenHabito } from '../use-cases/gestionHabitos';
import { SieteDias } from './SieteDias';

export interface PropsTarjetaDeHabito {
  readonly habito: Habito;
  readonly resumen: ResumenHabito | undefined;
  readonly hoy: string;
  readonly alAbrir: () => void;
  readonly alAlternarHoy: () => void;
}

export function TarjetaDeHabito({
  habito,
  resumen,
  hoy,
  alAbrir,
  alAlternarHoy,
}: PropsTarjetaDeHabito) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { titulo, descripcion, frecuencia, activo } = habito;
  const hecho = resumen?.cumplidoHoy === true;
  const comoEs = [
    t(`habitos.frecuencias.${frecuencia}`),
    ...(descripcion === '' ? [] : [descripcion]),
    ...(activo ? [] : [t('habitos.pausado')]),
  ].join(' · ');
  // Sin ninguno todavía no se cuenta: «0 días» es un reproche con forma de dato.
  const cuantos =
    resumen === undefined || resumen.cumplidos === 0
      ? null
      : t('habitos.resumen', { count: resumen.cumplidos, ventana: resumen.ventana });

  return (
    <Superficie relleno="md">
      <Pulsable
        accessibilityLabel={titulo}
        accessibilityHint={comoEs}
        {...(cuantos === null ? {} : { accessibilityValue: { text: cuantos } })}
        onPress={alAbrir}
        estiloInterior={{ gap: espaciado.sm + espaciado.xs }}
      >
        <View
          style={{
            minHeight: AREA_TACTIL_MINIMA,
            // El sitio del círculo, que va encima para poder tocarlo aparte.
            paddingRight: AREA_TACTIL_MINIMA + espaciado.md,
            gap: 1,
          }}
        >
          <Texto nivel="boton">{titulo}</Texto>
          <Texto nivel="nota" tono="secundario" numberOfLines={2}>
            {comoEs}
          </Texto>
        </View>
        {frecuencia === 'monthly' ? (
          // De algo que se hace una vez al mes, una semana no dice nada.
          cuantos === null ? null : (
            <Texto nivel="pie" tono="acento">
              {cuantos}
            </Texto>
          )
        ) : (
          <SieteDias hechos={resumen?.ultimos ?? []} hoy={hoy} />
        )}
      </Pulsable>
      <View style={{ position: 'absolute', top: espaciado.md, right: espaciado.md }}>
        <Pulsable
          onPress={alAlternarHoy}
          accessibilityRole="checkbox"
          accessibilityLabel={t('habitos.hechoHoyDe', { titulo })}
          accessibilityState={{ checked: hecho }}
          hitSlop={espaciado.sm}
        >
          <CirculoDeCasilla marcado={hecho} lado={AREA_TACTIL_MINIMA} />
        </Pulsable>
      </View>
    </Superficie>
  );
}
