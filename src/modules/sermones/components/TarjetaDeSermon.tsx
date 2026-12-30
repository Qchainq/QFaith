// Un sermón que ha publicado la iglesia, y la nota que se tomó de él.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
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
  /** De cuál es, si se está en más de una. */
  readonly iglesia?: string | null;
  readonly alAbrirFuera: (enlace: string) => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alEscribirNota: () => void;
  readonly alAbrirNota: (nota: NotaSermon) => void;
  /** Lo que se hace de vez en cuando, detrás de su «…». */
  readonly alAbrirOpciones: () => void;
}

/** De qué largo se recoge un resumen. Más corto se enseña entero, ocupe lo que ocupe. */
const RESUMEN_LARGO = 240;
const LINEAS_RECOGIDO = 4;

export function TarjetaDeSermon({
  sermon: { titulo, predicador, resumen, referencias, audio, video },
  notas,
  fecha,
  iglesia = null,
  alAbrirFuera,
  alLeer,
  alEscribirNota,
  alAbrirNota,
  alAbrirOpciones,
}: PropsTarjetaDeSermon) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // Varias son raras, y están todas arriba: aquí, la última.
  const [nota] = notas;
  const pie = [predicador, fecha, iglesia].filter(Boolean).join(' · ');
  const comoSeLlama = titulo ?? t('sermones.enlace.sinTitulo');
  const [entero, setEntero] = useState(false);
  const largo =
    resumen !== null &&
    (resumen.length > RESUMEN_LARGO || resumen.split('\n').length > LINEAS_RECOGIDO);
  const fuera = [
    { enlace: video, etiqueta: t('sermones.verVideo') },
    { enlace: audio, etiqueta: t('sermones.escucharAudio') },
  ];
  return (
    <Superficie separacion="md">
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: espaciado.sm }}>
          <Texto nivel="subtitulo" serif style={{ flex: 1 }}>
            {comoSeLlama}
          </Texto>
          {/* A la altura del título, y no más alto que él. */}
          <View style={{ margin: -espaciado.sm }}>
            <BotonDeIcono
              icono="mas"
              etiqueta={t('sermones.opciones', { titulo: comoSeLlama })}
              alPulsar={alAbrirOpciones}
            />
          </View>
        </View>
        {pie === '' ? null : (
          <Texto nivel="nota" tono="secundario">
            {pie}
          </Texto>
        )}
        {resumen === null ? null : (
          <Texto
            nivel="texto"
            {...(largo && !entero ? { numberOfLines: LINEAS_RECOGIDO } : {})}
            style={{ marginTop: espaciado.sm }}
          >
            {resumen}
          </Texto>
        )}
        {largo ? (
          <Boton
            variante="texto"
            compacto
            etiqueta={t(entero ? 'sermones.leerMenos' : 'sermones.leerTodo')}
            onPress={() => setEntero(!entero)}
          />
        ) : null}
      </View>
      <PasajesDelSermon referencias={referencias} alLeer={alLeer} />
      {fuera.map(({ enlace, etiqueta }) =>
        enlace === null ? null : (
          <Boton
            key={etiqueta}
            variante="texto"
            compacto
            etiqueta={etiqueta}
            accessibilityHint={t('sermones.seAbreFuera')}
            onPress={() => alAbrirFuera(enlace)}
          />
        ),
      )}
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
