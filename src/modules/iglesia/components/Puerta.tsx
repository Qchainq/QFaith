// Una de las dos maneras de tener iglesia aquí. Las dos pesan igual: quien trae un código y
// quien quiere abrir la suya encuentran su sitio a la primera.
import type { NombreIcono } from '@shared/components/Icono';
import { Icono } from '@shared/components/Icono';
import { Renglon } from '@shared/components/Renglon';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsPuerta {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly detalle: string;
  readonly alPulsar: () => void;
}

export function Puerta({ alPulsar, ...renglon }: PropsPuerta) {
  const { colores } = useTema();
  return (
    <TarjetaPulsable
      relleno="md"
      etiqueta={renglon.titulo}
      pista={renglon.detalle}
      alPulsar={alPulsar}
    >
      <Renglon
        {...renglon}
        fin={<Icono nombre="seguir" color={colores.textoTenue} tamano={20} />}
      />
    </TarjetaPulsable>
  );
}
