// Un botón que es solo su dibujo, para lo que se hace con algo que ya se está mirando:
// subirlo, copiarlo, quitarlo. Sin caja: van varios seguidos dentro de una tarjeta.
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsBotonDeIcono {
  readonly icono: NombreIcono;
  /** La dice el lector de pantalla: qué hace y con qué. Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly inactivo?: boolean;
  /** Con su mancha detrás: es lo que se ha venido a hacer. */
  readonly destacado?: boolean;
}

export function BotonDeIcono({
  icono,
  etiqueta,
  alPulsar,
  inactivo = false,
  destacado = false,
}: PropsBotonDeIcono) {
  const { colores, radios } = useTema();
  const { fondo, color } = colores.tintes.acento;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={inactivo}
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactivo }}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radios.completo,
        opacity: inactivo ? 0.35 : 1,
        ...(destacado ? { backgroundColor: fondo } : {}),
      }}
    >
      <Icono nombre={icono} color={destacado ? color : colores.textoSecundario} tamano={20} />
    </Pulsable>
  );
}
