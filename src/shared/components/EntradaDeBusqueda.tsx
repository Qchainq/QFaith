// Parece un campo, y al tocarlo lleva a la búsqueda. Va en una cabecera de color, y es de
// cristal: ahí no se escribe, y en blanco sería lo que más se viera de la pantalla.
import { useWindowDimensions } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { esCompacta, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

const LUPA = 19;
const LETRA = { mayor: 16, menor: 14 };

export interface PropsEntradaDeBusqueda {
  /** Ya traducidas por quien llama. */
  readonly nombre: string;
  /** Lo que se puede encontrar: es lo que se lee dentro. */
  readonly donde: string;
  readonly alPulsar: () => void;
}

export function EntradaDeBusqueda({ nombre, donde, alPulsar }: PropsEntradaDeBusqueda) {
  const { colores, escena, espaciado, radios } = useTema();
  const { width, height } = useWindowDimensions();
  const aLosLados = espaciado.md + 2;
  const hueco = espaciado.sm + 2;
  // En un teléfono estrecho se encoge un poco antes que dejar una palabra sola debajo.
  const medida = medidaDe(width, height);
  const libre = medida.anchoDeContenido - aLosLados * 2 - LUPA - hueco;
  // Tumbado comparte renglón con el título: lo que no quepa lo dice entero el lector.
  const comparte = esCompacta(medida);
  const letra = comparte
    ? LETRA.menor
    : Math.max(LETRA.menor, Math.min(LETRA.mayor, libre / anchoEscrito(donde)));
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      accessibilityHint={donde}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA + espaciado.xs,
        flexDirection: 'row',
        alignItems: 'center',
        gap: hueco,
        paddingHorizontal: aLosLados,
        paddingVertical: espaciado.sm,
        borderRadius: radios.completo,
        backgroundColor: escena.cristalClaro,
      }}
    >
      <Icono nombre="buscar" color={colores.textoPrincipal} tamano={LUPA} />
      <Texto
        tono="secundario"
        {...(comparte ? { numberOfLines: 1 } : {})}
        style={{ flexShrink: 1, fontSize: letra }}
      >
        {donde}
      </Texto>
    </Pulsable>
  );
}
