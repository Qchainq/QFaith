// El versículo del día. Al tocar lo escrito se abre su capítulo; debajo se guarda entre
// los favoritos o se comparte.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { VersiculoDelDia } from '../hooks/useVersiculoDelDia';

/** Ni un pasaje largo ni una letra grande se quedan con toda la pantalla: tocándolo se abre. */
const RENGLONES = 6;

export interface PropsTarjetaDelDia {
  readonly versiculo: Pick<VersiculoDelDia, 'texto' | 'cita' | 'atribucion'>;
  /** Si ya está entre los favoritos. `null` si todavía no se sabe. */
  readonly guardado: boolean | null;
  readonly alPulsar: () => void;
  readonly alGuardar: () => void;
  readonly alCompartir: () => void;
}

export function TarjetaDelDia({
  versiculo: { texto, cita, atribucion },
  guardado,
  alPulsar,
  alGuardar,
  alCompartir,
}: PropsTarjetaDelDia) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const boton = (
    icono: NombreIcono,
    nombre: string,
    alPulsarlo: () => void,
    estado: { readonly selected?: boolean; readonly disabled?: boolean } = {},
  ) => (
    <Pulsable
      onPress={alPulsarlo}
      disabled={estado.disabled === true}
      accessibilityLabel={nombre}
      accessibilityState={estado}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icono nombre={icono} color={colores.acento} tamano={20} />
    </Pulsable>
  );
  return (
    <Superficie separacion="sm" estilo={{ boxShadow: colores.sombraFlotante }}>
      <Pulsable
        onPress={alPulsar}
        accessibilityLabel={t('biblia.delDia.leido', { texto, cita })}
        estiloInterior={{ gap: espaciado.sm }}
      >
        <Texto nivel="etiqueta" tono="acento">
          {t('biblia.delDia.titulo')}
        </Texto>
        <Texto nivel="lectura" serif numberOfLines={RENGLONES} style={{ lineHeight: 28 }}>
          {texto}
        </Texto>
      </Pulsable>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          // El dibujo de los botones queda a la altura del borde de lo escrito.
          marginRight: -espaciado.sm - espaciado.xs,
          marginBottom: -espaciado.sm,
        }}
      >
        <Texto nivel="nota" tono="secundario" numberOfLines={2} style={{ flex: 1 }}>
          {t('biblia.delDia.cita', { cita, traduccion: atribucion })}
        </Texto>
        {boton(
          guardado === true ? 'guardadoLleno' : 'guardado',
          t(guardado === true ? 'biblia.guardar.quitar' : 'biblia.guardar.poner'),
          alGuardar,
          { selected: guardado === true, disabled: guardado === null },
        )}
        {boton('compartir', t('biblia.compartir.compartir'), alCompartir)}
      </View>
    </Superficie>
  );
}
