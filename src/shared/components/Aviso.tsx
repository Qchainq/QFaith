// Una nota que hay que ver sin que interrumpa (Documento 3: discretas, no
// invasivas). Lleva icono además de color, que por sí solo no dice nada.
//
// Con título, es de las que explican algo de la pantalla: se queda ahí, y se lee con
// calma. Sin él, es de las que cuentan lo que acaba de pasar.
import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

export interface PropsAviso {
  /** Ya traducidos por quien llama. */
  readonly titulo?: string;
  readonly texto: string;
  readonly clase?: 'informacion' | 'hecho' | 'error';
  readonly tinte?: NombreTinte;
  readonly icono?: NombreIcono;
  readonly children?: ReactNode;
}

const ASPECTO: Readonly<
  Record<'informacion' | 'hecho' | 'error', { tinte: NombreTinte; icono: NombreIcono }>
> = {
  informacion: { tinte: 'azul', icono: 'aviso' },
  hecho: { tinte: 'oliva', icono: 'hecho' },
  error: { tinte: 'error', icono: 'aviso' },
};

export function Aviso({
  titulo,
  texto,
  clase = 'informacion',
  tinte = ASPECTO[clase].tinte,
  icono = ASPECTO[clase].icono,
  children,
}: PropsAviso) {
  const { colores, espaciado, radios, esOscuro } = useTema();
  // iOS no conoce las regiones vivas: sin decirlo, quien no ve la pantalla
  // creería que lo que pulsó salió bien.
  useEffect(() => {
    if (clase === 'error' && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(texto);
    }
  }, [clase, texto]);
  const { fondo, color } = colores.tintes[tinte];
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: titulo === undefined ? espaciado.sm : espaciado.sm + espaciado.xs,
        padding: espaciado.md,
        borderRadius: radios.lg - 2,
        backgroundColor: fondo,
      }}
    >
      {titulo === undefined ? (
        <View style={{ paddingTop: 1 }}>
          <Icono nombre={icono} color={color} tamano={18} />
        </View>
      ) : (
        <View
          style={{
            width: AREA_TACTIL_MINIMA,
            height: AREA_TACTIL_MINIMA,
            borderRadius: radios.completo,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: esOscuro
              ? colores.fondo
              : tinte === 'dorado'
                ? colores.espiritual
                : colores.fondoElevado,
          }}
        >
          <Icono nombre={icono} color={color} tamano={20} />
        </View>
      )}
      <View style={{ flex: 1, gap: titulo === undefined ? espaciado.xs : 2 }}>
        {titulo === undefined ? null : (
          <Texto nivel="boton" style={{ color }}>
            {titulo}
          </Texto>
        )}
        <Texto nivel="nota" style={{ color }} accessibilityLiveRegion="polite">
          {texto}
        </Texto>
        {children}
      </View>
    </View>
  );
}
