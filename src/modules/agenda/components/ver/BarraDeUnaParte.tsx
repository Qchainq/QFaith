// Cuánto se va en una parte de la vida: su dibujo, su nombre, lo que suma y una barra.
//
// El color se repite en toda la agenda, pero dos de ellos se confunden para quien no los
// distingue: por eso cada barra lleva su nombre y su cifra, y no hay leyenda que buscar.
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

const ALTO = 10;

export interface PropsBarraDeUnaParte {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  readonly titulo: string;
  /** Lo que suma, ya escrito. */
  readonly cuanto: string;
  /** De 0 a 1, respecto a la más larga. Con cero no hay barra. */
  readonly parte: number;
  /** Cómo se lee entera en voz alta. */
  readonly nombre: string;
  readonly alPulsar: () => void;
}

export function BarraDeUnaParte({
  icono,
  tinte,
  titulo,
  cuanto,
  parte,
  nombre,
  alPulsar,
}: PropsBarraDeUnaParte) {
  const { colores, espaciado, radios } = useTema();
  const { vivo } = colores.tintes[tinte];
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md - 2,
        paddingVertical: espaciado.sm + espaciado.xs,
      }}
    >
      <Emblema icono={icono} tinte={tinte} tamano="pequeno" />
      <View style={{ flex: 1, gap: espaciado.sm - 2 }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            columnGap: espaciado.sm,
          }}
        >
          <Texto nivel="boton">{titulo}</Texto>
          <Texto tono={parte === 0 ? 'tenue' : 'secundario'} nivel="etiqueta">
            {cuanto}
          </Texto>
        </View>
        <View
          style={{
            height: ALTO,
            borderRadius: radios.completo,
            backgroundColor: colores.separador,
            overflow: 'hidden',
          }}
        >
          {parte === 0 ? null : (
            <View
              style={{
                // La más corta se tiene que ver igual.
                minWidth: ALTO,
                width: `${Math.round(parte * 100)}%`,
                height: '100%',
                borderRadius: radios.completo,
                backgroundColor: vivo,
              }}
            />
          )}
        </View>
      </View>
      <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
    </Pulsable>
  );
}
