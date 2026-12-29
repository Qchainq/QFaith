// Una línea de color que lleva a otro sitio que tiene que ver con este.
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsAtajo {
  readonly icono: NombreIcono;
  /** Ya traducido por quien llama. */
  readonly texto: string;
  readonly tinte?: NombreTinte;
  readonly alPulsar: () => void;
}

export function Atajo({ icono, texto, tinte = 'acento', alPulsar }: PropsAtajo) {
  const { colores, espaciado, radios } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={texto}
      estiloInterior={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        paddingHorizontal: espaciado.md + 2,
        paddingVertical: espaciado.sm,
        borderRadius: radios.lg,
        backgroundColor: fondo,
      }}
    >
      <Icono nombre={icono} color={color} tamano={20} />
      <Texto nivel="etiqueta" style={{ color, flex: 1 }}>
        {texto}
      </Texto>
      <Icono nombre="seguir" color={color} tamano={20} />
    </Pulsable>
  );
}
