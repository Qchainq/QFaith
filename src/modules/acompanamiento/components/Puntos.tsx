// Unas líneas que explican algo, cada una con su dibujo.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface Punto {
  readonly icono: NombreIcono;
  /** Ya traducidos por quien llama. */
  readonly titulo?: string;
  readonly texto: string;
}

export function Puntos({
  puntos,
  tinte = 'arcilla',
}: {
  readonly puntos: readonly Punto[];
  readonly tinte?: NombreTinte;
}) {
  const { colores, espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.md }}>
      {puntos.map(({ icono, titulo, texto }) => (
        <View key={texto} accessible style={{ flexDirection: 'row', gap: espaciado.md - 2 }}>
          <View style={{ paddingTop: 2 }}>
            <Icono nombre={icono} color={colores.tintes[tinte].color} tamano={20} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            {titulo === undefined ? null : <Texto nivel="boton">{titulo}</Texto>}
            <Texto {...(titulo === undefined ? {} : { nivel: 'nota', tono: 'secundario' })}>
              {texto}
            </Texto>
          </View>
        </View>
      ))}
    </View>
  );
}
