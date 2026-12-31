// Algo de lo que se podría hablar. Tocarlo lo elige, y tocarlo otra vez lo deja.
//
// Con un «+» y no con un círculo por marcar: un círculo marcado, en esta aplicación, es algo hecho.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsParaTratar {
  readonly texto: string;
  readonly detalle?: string | undefined;
  /** `enLaCita`: ya está en ella, y de aquí no se quita. */
  readonly como: 'sinElegir' | 'elegido' | 'enLaCita';
  readonly alPulsar: () => void;
}

export function ParaTratar({ texto, detalle, como, alPulsar }: PropsParaTratar) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const enLaCita = como === 'enLaCita';
  const debajo = enLaCita ? t('personas.preparar.yaEsta') : detalle;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={enLaCita}
      accessibilityRole="checkbox"
      accessibilityLabel={debajo === undefined ? texto : `${texto}. ${debajo}`}
      accessibilityState={{ checked: como !== 'sinElegir', disabled: enLaCita }}
      {...(enLaCita
        ? {}
        : {
            accessibilityHint: t(
              como === 'elegido' ? 'personas.preparar.dejar' : 'personas.preparar.llevar',
            ),
          })}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        minHeight: AREA_TACTIL_MINIMA + espaciado.xs,
        paddingVertical: espaciado.sm,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Texto>{texto}</Texto>
        {debajo === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {debajo}
          </Texto>
        )}
      </View>
      <Icono
        nombre={como === 'sinElegir' ? 'anadir' : 'hecho'}
        color={
          como === 'sinElegir' ? colores.acento : enLaCita ? colores.textoTenue : colores.exito
        }
        tamano={22}
      />
    </Pulsable>
  );
}
