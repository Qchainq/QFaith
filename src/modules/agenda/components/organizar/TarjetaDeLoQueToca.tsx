// Lo que se ofrece organizar ahora, donde se mira el día: en la Agenda y en Inicio.
//
// Una línea y su dibujo. Se deja con el aspa, sin que «Ahora no» pese lo mismo que hacerlo: es un
// ofrecimiento, y lo que se vino a mirar sigue debajo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmblemaLleno } from '@shared/components/Emblema';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTono } from '@shared/theme/tokens';

import type { LoQueToca } from '../../use-cases/organizar/loQueToca';

export interface PropsTarjetaDeLoQueToca {
  readonly toca: LoQueToca;
  readonly alEmpezar: () => void;
  /** Esta vez no. No se vuelve a ofrecer lo mismo. */
  readonly alDejar: () => void;
}

type Cual = LoQueToca['que'] | 'hoy';

const ASPECTO: Readonly<
  Record<
    Cual,
    {
      readonly icono: NombreIcono;
      readonly tono: NombreTono;
    }
  >
> = {
  semana: { icono: 'calendario', tono: 'azul' },
  manana: { icono: 'apariencia', tono: 'marino' },
  hoy: { icono: 'amanecer', tono: 'dorado' },
  repasar: { icono: 'organizar', tono: 'oliva' },
};

export function TarjetaDeLoQueToca({ toca, alEmpezar, alDejar }: PropsTarjetaDeLoQueToca) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const cual: Cual = toca.que === 'manana' && toca.esHoy === true ? 'hoy' : toca.que;
  const { icono, tono } = ASPECTO[cual];
  const cuantas = toca.que === 'repasar' ? toca.cuantas : 0;
  const titulo = t(`agenda.organizar.toca.${cual}.titulo`);
  const detalle = t(`agenda.organizar.toca.${cual}.detalle`, { count: cuantas });
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        borderRadius: radios.lg,
        backgroundColor: colores.fondoElevado,
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <Pulsable
        onPress={alEmpezar}
        accessibilityLabel={titulo}
        accessibilityHint={detalle}
        estilo={{ flex: 1 }}
        estiloInterior={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm + espaciado.xs,
          paddingVertical: espaciado.md,
          paddingLeft: espaciado.md,
        }}
      >
        <EmblemaLleno icono={icono} tono={tono} />
        <View style={{ flex: 1 }}>
          <Texto nivel="subtitulo" serif>
            {titulo}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        </View>
      </Pulsable>
      <Pulsable
        onPress={alDejar}
        accessibilityLabel={t('agenda.organizar.toca.ahoraNo')}
        estiloInterior={{
          width: AREA_TACTIL_MINIMA,
          height: AREA_TACTIL_MINIMA,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icono nombre="cerrar" color={colores.textoTenue} tamano={18} />
      </Pulsable>
    </View>
  );
}
