// Alguien, en una línea que abre su ficha.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Monograma } from '@shared/components/Monograma';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsFilaDePersona {
  readonly nombre: string;
  /** Cómo se lee en voz alta, si en la misma pantalla sale dos veces. */
  readonly nombreParaLeer?: string;
  /** Lo que se dice de ella debajo, ya escrito. */
  readonly linea: string | null;
  /** En qué etapa está, ya escrita. Solo si se ha dicho. */
  readonly etapa?: string | null;
  readonly alAbrir: () => void;
}

export function FilaDePersona({
  nombre,
  nombreParaLeer = nombre,
  linea,
  etapa = null,
  alAbrir,
}: PropsFilaDePersona) {
  const { colores, espaciado } = useTema();
  const dicho = [linea, etapa].filter((parte) => parte !== null).join('. ');
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={nombreParaLeer}
      {...(dicho === '' ? {} : { accessibilityValue: { text: dicho } })}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        paddingVertical: espaciado.sm + espaciado.xs,
      }}
    >
      <Monograma nombre={nombre} tinte="arcilla" />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto nivel="boton">{nombre}</Texto>
        {linea === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {linea}
          </Texto>
        )}
        {etapa === null ? null : (
          <Texto nivel="nota" tono="tenue">
            {etapa}
          </Texto>
        )}
      </View>
      <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
    </Pulsable>
  );
}
