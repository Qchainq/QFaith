// Un recuerdo en la línea del tiempo: a la izquierda, el día; a la derecha, lo que pasó.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { mesCorto } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Memorial } from '../models/memorial';

export interface PropsRecuerdo {
  readonly memorial: Memorial;
  /** Cómo se llama la petición de la que nació, si todavía está. */
  readonly peticion?: string | undefined;
  /** Debajo no hay otro con el que unirlo. */
  readonly esElUltimo: boolean;
  readonly alAbrir: () => void;
  readonly alAlternarFavorito: () => void;
}

const ANCHO_DEL_DIA = 40;

export function Recuerdo({
  memorial: { titulo, relato, ocurrioEl, favorito, peticionId },
  peticion,
  esElUltimo,
  alAbrir,
  alAlternarFavorito,
}: PropsRecuerdo) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const legible = useFechaLegible();

  const origen =
    peticionId === null
      ? null
      : // El título se copia de la petición: con el mismo, no diría nada nuevo.
        peticion === undefined || peticion === titulo
        ? t('memorial.deUnaPeticion')
        : t('memorial.deTuPeticion', { titulo: peticion });

  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
      {ocurrioEl === null ? null : (
        // La fecha ya va dicha en la tarjeta: leída aquí, serían dos números sueltos.
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ minWidth: ANCHO_DEL_DIA, alignItems: 'center', paddingTop: 2 }}
        >
          <Texto nivel="tituloSecundario" serif>
            {Number(ocurrioEl.slice(8))}
          </Texto>
          <Texto nivel="pie" tono="secundario">
            {mesCorto(ocurrioEl, i18n.language, ocurrioEl)}
          </Texto>
          {esElUltimo ? null : (
            <View
              style={{
                flex: 1,
                width: 2,
                marginTop: espaciado.sm,
                borderRadius: 1,
                backgroundColor: colores.doradoVivo,
              }}
            />
          )}
        </View>
      )}
      <Superficie relleno="md" estilo={{ flex: 1 }}>
        <Pulsable
          onPress={alAbrir}
          accessibilityLabel={titulo}
          {...(ocurrioEl === null ? {} : { accessibilityValue: { text: legible(ocurrioEl) } })}
          estiloInterior={{ gap: espaciado.xs }}
        >
          <Texto nivel="boton" style={{ paddingRight: AREA_TACTIL_MINIMA - espaciado.sm }}>
            {titulo}
          </Texto>
          {relato === '' ? null : (
            <Texto nivel="nota" tono="secundario" numberOfLines={5}>
              {relato}
            </Texto>
          )}
          {origen === null ? null : (
            <Texto nivel="pie" style={{ color: colores.tintes.arcilla.color }}>
              {origen}
            </Texto>
          )}
        </Pulsable>
        <Pulsable
          onPress={alAlternarFavorito}
          accessibilityRole="switch"
          accessibilityLabel={t('memorial.favorito', { titulo })}
          accessibilityState={{ checked: favorito }}
          estilo={{ position: 'absolute', top: espaciado.xs, right: espaciado.xs }}
          estiloInterior={{
            width: AREA_TACTIL_MINIMA,
            height: AREA_TACTIL_MINIMA,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View>
            {favorito ? (
              <Icono nombre="favoritoLleno" color={colores.doradoVivo} tamano={19} />
            ) : null}
            <View style={favorito ? { position: 'absolute' } : null}>
              <Icono nombre="favorito" color={colores.doradoContorno} tamano={19} />
            </View>
          </View>
        </Pulsable>
      </Superficie>
    </View>
  );
}
