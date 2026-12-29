// Parece un campo, y al tocarlo lleva a la búsqueda. Va en una cabecera de color, y es blanco
// como cualquier otro campo.
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsEntradaDeBusqueda {
  /** Ya traducidas por quien llama. */
  readonly nombre: string;
  /** Lo que se puede encontrar: es lo que se lee dentro. */
  readonly donde: string;
  readonly alPulsar: () => void;
}

export function EntradaDeBusqueda({ nombre, donde, alPulsar }: PropsEntradaDeBusqueda) {
  const { delCampo, espaciado, radios } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      accessibilityHint={donde}
      estiloInterior={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + 2,
        paddingHorizontal: espaciado.md + 2,
        paddingVertical: espaciado.sm,
        borderRadius: radios.completo,
        borderWidth: 1,
        borderColor: delCampo.fichaBorde,
        backgroundColor: delCampo.campo,
        boxShadow: delCampo.fichaSombra,
      }}
    >
      <Icono nombre="buscar" color={delCampo.acento} tamano={19} />
      <Texto style={{ flexShrink: 1, color: delCampo.textoTenue }}>{donde}</Texto>
    </Pulsable>
  );
}
