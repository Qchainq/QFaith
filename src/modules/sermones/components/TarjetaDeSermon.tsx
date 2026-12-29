// Un sermón que ha publicado la iglesia, y la nota que se tomó de él.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { NotaSermon } from '../models/sermon';
import type { SermonConNotas } from '../use-cases/gestionSermones';
import { PasajesDelSermon } from './PasajesDelSermon';

export interface PropsTarjetaDeSermon extends SermonConNotas {
  /** Ya escrita por quien llama. */
  readonly fecha: string | null;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alEscribirNota: () => void;
  readonly alAbrirNota: (nota: NotaSermon) => void;
}

export function TarjetaDeSermon({
  sermon: { titulo, predicador, resumen, referencias },
  notas,
  fecha,
  alLeer,
  alEscribirNota,
  alAbrirNota,
}: PropsTarjetaDeSermon) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // Varias son raras, y están todas arriba: aquí, la última.
  const [nota] = notas;
  const pie = [predicador, fecha].filter(Boolean).join(' · ');
  return (
    <Superficie separacion="md">
      <View style={{ gap: 2 }}>
        <Texto nivel="subtitulo" serif>
          {titulo ?? t('sermones.enlace.sinTitulo')}
        </Texto>
        {pie === '' ? null : (
          <Texto nivel="nota" tono="secundario">
            {pie}
          </Texto>
        )}
        {resumen === null ? null : (
          <Texto nivel="texto" numberOfLines={4} style={{ marginTop: espaciado.sm }}>
            {resumen}
          </Texto>
        )}
      </View>
      <PasajesDelSermon referencias={referencias} alLeer={alLeer} />
      <Boton
        variante="secundario"
        compacto
        icono={nota === undefined ? 'anadir' : 'sermones'}
        etiqueta={t(nota === undefined ? 'sermones.tomarNota' : 'sermones.abrirNota')}
        onPress={nota === undefined ? alEscribirNota : () => alAbrirNota(nota)}
      />
    </Superficie>
  );
}
