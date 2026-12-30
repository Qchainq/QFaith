// El versículo del día. Al tocar lo escrito se abre su capítulo; debajo se guarda entre
// los favoritos o se comparte. No lleva rótulo: una cita se reconoce sola, y sin él deja
// sitio a lo que hay detrás.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { VersiculoDelDia } from '../hooks/useVersiculoDelDia';

/** Ni un pasaje largo ni una letra grande se quedan con toda la pantalla: tocándolo se abre. */
const RENGLONES = 5;
/** Uno largo va en una letra algo menor: así cabe entero y deja ver lo que tiene debajo. */
const LARGO = 100;
const LETRA = {
  corto: { fontSize: 19, lineHeight: 27 },
  largo: { fontSize: 17, lineHeight: 24 },
} as const;

/** Mientras se busca: el sitio de uno de tres renglones, que es lo corriente. */
export function SitioDelVersiculo() {
  const { colores, espaciado, radios } = useTema();
  return (
    <Superficie
      separacion="xs"
      estilo={{ paddingBottom: espaciado.md - 2, boxShadow: colores.sombraFlotante }}
    >
      <View {...CALLADO}>
        {(['92%', '86%', '58%'] as const).map((ancho) => (
          <View key={ancho} style={{ height: LETRA.corto.lineHeight, justifyContent: 'center' }}>
            <View
              style={{
                width: ancho,
                height: espaciado.sm + espaciado.xs,
                borderRadius: radios.sm,
                backgroundColor: colores.pista,
              }}
            />
          </View>
        ))}
        <View style={{ height: AREA_TACTIL_MINIMA + espaciado.xs }} />
      </View>
    </Superficie>
  );
}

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
  const { fontScale } = useWindowDimensions();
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
    <Superficie
      separacion="xs"
      estilo={{ paddingBottom: espaciado.md - 2, boxShadow: colores.sombraFlotante }}
    >
      <Pulsable onPress={alPulsar} accessibilityLabel={t('biblia.delDia.leido', { texto, cita })}>
        <Texto
          nivel="lectura"
          serif
          numberOfLines={RENGLONES}
          style={LETRA[texto.length > LARGO ? 'largo' : 'corto']}
        >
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
        {/* En dos renglones es más alto que los botones, y tocaría el borde. */}
        <View style={{ flex: 1, paddingVertical: espaciado.sm }}>
          <Texto nivel="nota" tono="secundario" numberOfLines={esLetraGrande(fontScale) ? 4 : 2}>
            {t('biblia.delDia.cita', { cita, traduccion: atribucion })}
          </Texto>
        </View>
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
