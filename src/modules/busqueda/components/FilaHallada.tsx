// Un resultado: qué es, por qué ha salido y de cuándo es.
import { View } from 'react-native';

import { Insignia } from '@shared/components/Insignia';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import type { Trozo } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';

import { TextoHallado } from './TextoHallado';

export interface PropsFilaHallada {
  /** Todo ya traducido. */
  readonly titulo: string;
  readonly trozos?: readonly Trozo[];
  readonly temas?: readonly string[];
  readonly fecha?: string | null;
  readonly alAbrir: () => void;
}

export function FilaHallada({
  titulo,
  trozos = [],
  temas = [],
  fecha = null,
  alAbrir,
}: PropsFilaHallada) {
  const tema = useTema();
  const detalle = [...trozos.map(({ texto }) => texto), ...(fecha === null ? [] : [`. ${fecha}`])];
  return (
    <Pulsable onPress={alAbrir} accessibilityLabel={titulo} accessibilityHint={detalle.join('')}>
      <View style={{ paddingVertical: tema.espaciado.sm, gap: tema.espaciado.xs }}>
        <Texto nivel="etiqueta">{titulo}</Texto>
        {trozos.length === 0 ? null : <TextoHallado trozos={trozos} />}
        {temas.length === 0 ? null : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
            {temas.map((nombre) => (
              <Insignia key={nombre} tinte="oliva" texto={nombre} />
            ))}
          </View>
        )}
        {fecha === null ? null : (
          <Texto nivel="pie" tono="tenue">
            {fecha}
          </Texto>
        )}
      </View>
    </Pulsable>
  );
}
