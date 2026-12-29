// Una frase que se quiere recordar, escrita como se leerá después: entre comillas.
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Icono } from '@shared/components/Icono';
import { Superficie } from '@shared/components/Superficie';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsCampoDeFrase {
  /** Ya traducidas por quien llama. */
  readonly etiqueta: string;
  readonly ejemplo: string;
  readonly valor: string;
  readonly alCambiar: (escrita: string) => void;
}

export function CampoDeFrase({ etiqueta, ejemplo, valor, alCambiar }: PropsCampoDeFrase) {
  const { colores, espaciado } = useTema();
  return (
    <Superficie relleno="md">
      <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
        <View style={{ paddingTop: 5 }}>
          <Icono nombre="cita" color={colores.acento} tamano={20} />
        </View>
        <View style={{ flex: 1 }}>
          <CampoTexto
            etiqueta={etiqueta}
            enLaHoja="texto"
            placeholder={ejemplo}
            value={valor}
            onChangeText={alCambiar}
            multiline
            numberOfLines={2}
            autoCapitalize="sentences"
          />
        </View>
      </View>
    </Superficie>
  );
}
