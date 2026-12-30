// Cuánto dura lo que hay puesto, siempre a la vista mientras se escribe. Tocarlo cambia lo
// que se quiere que dure.
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import type { Bloque } from '@shared/services/contenido/predicacion';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { useEstrecho } from '../hooks/useEstrecho';
import {
  duracionDe,
  tiempoDelBosquejo,
  type TiempoDelBosquejo as Tiempo,
} from '../use-cases/duracion';
import { BarraDeBloques } from './BarraDeBloques';

const claveDe = ({ van, previstos, calculado }: Tiempo) =>
  van === 0
    ? previstos === null
      ? 'predicaciones.porBloques.tiempo.pregunta'
      : 'predicaciones.porBloques.tiempo.previstos'
    : previstos === null
      ? calculado
        ? 'predicaciones.porBloques.tiempo.sumaMasOMenos'
        : 'predicaciones.porBloques.tiempo.suma'
      : calculado
        ? 'predicaciones.porBloques.tiempo.deCuantoMasOMenos'
        : 'predicaciones.porBloques.tiempo.deCuanto';

export interface PropsTiempoDelBosquejo {
  readonly bloques: readonly Bloque[];
  readonly previstos: number | null;
  readonly alCambiar: () => void;
}

export const TiempoDelBosquejo = memo(function TiempoDelBosquejo({
  bloques,
  previstos,
  alCambiar,
}: PropsTiempoDelBosquejo) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const tiempo = tiempoDelBosquejo(bloques, previstos);
  // Sin sitio para los dos se queda lo escrito, que ya lo dice todo.
  const conBarra = !useEstrecho();
  const dicho = t(claveDe(tiempo), { count: tiempo.van, previstos });
  return (
    <Pulsable
      onPress={alCambiar}
      accessibilityLabel={dicho}
      accessibilityHint={t('predicaciones.porBloques.tiempo.cambiar')}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        paddingHorizontal: espaciado.md,
        paddingVertical: espaciado.sm,
        borderRadius: radios.completo,
        borderWidth: 1,
        borderColor: colores.fichaBorde,
        backgroundColor: colores.ficha,
      }}
    >
      <Icono nombre="historial" color={colores.acento} tamano={17} />
      <Texto nivel="etiqueta" style={{ flexShrink: 1 }}>
        {dicho}
      </Texto>
      {conBarra ? (
        <View style={{ flex: 1 }}>
          <BarraDeBloques
            trozos={bloques.map((bloque) => ({
              id: bloque.id,
              clase: bloque.clase,
              dura: duracionDe(bloque).segundos,
            }))}
            // Si al redondear es lo mismo, la barra tampoco enseña los segundos de más.
            hasta={previstos === null || tiempo.van === previstos ? null : previstos * 60}
          />
        </View>
      ) : null}
    </Pulsable>
  );
});
