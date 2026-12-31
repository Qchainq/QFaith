// Una lectura en una lista: cómo se llama, y si ya se ha leído.
//
// La que no se ha leído no lleva marca ninguna: sin leer no está mal (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsFilaDeLectura {
  /** Ya traducidos por quien llama. */
  readonly nombre: string;
  readonly detalle?: string | undefined;
  readonly leida: boolean;
  /** Es por la que se va. */
  readonly ahora?: boolean;
  readonly alAbrir: () => void;
}

export function FilaDeLectura({
  nombre,
  detalle = '',
  leida,
  ahora = false,
  alAbrir,
}: PropsFilaDeLectura) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const debajo = [detalle, ...(ahora ? [t('planes.propio.lecturas.ahora')] : [])].filter(
    (parte) => parte !== '',
  );
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={leida ? t('planes.propio.plan.yaLeida', { lectura: nombre }) : nombre}
      {...(debajo.length === 0 ? {} : { accessibilityHint: debajo.join(', ') })}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        minHeight: AREA_TACTIL_MINIMA + espaciado.xs,
        paddingVertical: espaciado.sm,
      }}
    >
      <View style={{ flex: 1 }}>
        <Texto nivel="boton">{nombre}</Texto>
        {debajo.length === 0 ? null : (
          <Texto
            nivel="nota"
            {...(ahora
              ? { style: { color: colores.tintes.oliva.color, fontWeight: '600' } }
              : { tono: 'secundario' })}
          >
            {debajo.join(' · ')}
          </Texto>
        )}
      </View>
      <Icono
        nombre={leida ? 'hecho' : 'seguir'}
        color={leida ? colores.exito : colores.textoTenue}
        tamano={20}
      />
    </Pulsable>
  );
}
