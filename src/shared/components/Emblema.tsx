// Un icono sobre su círculo de color. Es lo que da a cada módulo cara propia.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte, NombreTono } from '@shared/theme/tokens';

export const MEDIDAS = {
  pequeno: { lado: 36, icono: 17 },
  mediano: { lado: 40, icono: 20 },
  normal: { lado: 44, icono: 20 },
  grande: { lado: 48, icono: 22 },
} as const;

interface Medida {
  readonly icono: NombreIcono;
  readonly tamano?: keyof typeof MEDIDAS;
}

export interface PropsEmblema extends Medida {
  readonly tinte?: NombreTinte;
}

export function Emblema({ icono, tinte = 'acento', tamano = 'normal' }: PropsEmblema) {
  const { colores } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  return <Circulo icono={icono} tamano={tamano} fondo={fondo} color={color} />;
}

/** Entero del color de su módulo, para los sitios desde los que se entra en él. */
export function EmblemaLleno({
  icono,
  tono,
  tamano = 'normal',
}: Medida & { readonly tono: NombreTono }) {
  const { colores } = useTema();
  const { cabecera, sobre } = colores.tonos[tono];
  return <Circulo icono={icono} tamano={tamano} fondo={cabecera} color={sobre} filo />;
}

function Circulo({
  icono,
  tamano,
  fondo,
  color,
  filo = false,
}: {
  readonly icono: NombreIcono;
  readonly tamano: keyof typeof MEDIDAS;
  readonly fondo: string;
  readonly color: string;
  readonly filo?: boolean;
}) {
  const { colores, radios } = useTema();
  const medida = MEDIDAS[tamano];
  return (
    <View
      style={{
        width: medida.lado,
        height: medida.lado,
        borderRadius: radios.completo,
        backgroundColor: fondo,
        alignItems: 'center',
        justifyContent: 'center',
        ...(filo
          ? {
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.30)',
              boxShadow: colores.fichaSombra,
            }
          : {}),
      }}
    >
      <Icono nombre={icono} color={color} tamano={medida.icono} />
    </View>
  );
}
