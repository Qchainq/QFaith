// Un resultado: qué es, por qué ha salido, y de dónde y de cuándo es.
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
  /** El mismo título, con lo que se buscaba señalado. */
  readonly enTitulo?: readonly Trozo[];
  readonly trozos?: readonly Trozo[];
  readonly temas?: readonly string[];
  /** «Diario · martes, 29 de diciembre». */
  readonly donde?: string | null;
  readonly alAbrir: () => void;
}

export function FilaHallada({
  titulo,
  enTitulo = [{ texto: titulo, buscado: false }],
  trozos = [],
  temas = [],
  donde = null,
  alAbrir,
}: PropsFilaHallada) {
  const tema = useTema();
  const detalle = [trozos.map(({ texto }) => texto).join(''), donde ?? '']
    .filter((parte) => parte !== '')
    .join('. ')
    // Lo escrito puede traer ya su punto.
    .replace(/([.!?…])\. /u, '$1 ');
  return (
    <Pulsable onPress={alAbrir} accessibilityLabel={titulo} accessibilityHint={detalle}>
      <View style={{ paddingVertical: tema.espaciado.sm + tema.espaciado.xs, gap: 3 }}>
        <TextoHallado trozos={enTitulo} nivel="boton" />
        {trozos.length === 0 ? null : <TextoHallado trozos={trozos} />}
        {temas.length === 0 ? null : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
            {temas.map((nombre) => (
              <Insignia key={nombre} tinte="oliva" texto={nombre} />
            ))}
          </View>
        )}
        {donde === null ? null : (
          <Texto nivel="pie" tono="acento">
            {donde}
          </Texto>
        )}
      </View>
    </Pulsable>
  );
}
