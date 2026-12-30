// Un versículo para aprendérselo: se van tapando palabras, y la que no sale se toca y se ve.
//
// Las tapadas siguen ocupando lo suyo. Si el texto se moviera a cada toque, habría que
// volver a buscar por dónde se iba.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { enPedazos, estaTapada, vecesPara } from '../models/memorizar';

export interface PropsParaMemorizar {
  readonly texto: string;
  /** De quién es la traducción. `null` si no se sabe. */
  readonly atribucion: string | null;
  /** Cuánto se agranda la letra, como al leer. */
  readonly letra: number;
}

const NINGUNA: ReadonlySet<number> = new Set();

export function ParaMemorizar({ texto, atribucion, letra }: PropsParaMemorizar) {
  const { t } = useTranslation();
  const { colores, espaciado, tipografia } = useTema();
  const [vez, setVez] = useState(0);
  /** Las que se han tocado para verlas. Al tapar más, se vuelven a tapar. */
  const [miradas, setMiradas] = useState(NINGUNA);

  const pedazos = useMemo(() => enPedazos(texto), [texto]);
  const palabras = pedazos.filter(({ palabra }) => palabra !== null).length;
  const veces = vecesPara(palabras);
  const tapada = (palabra: number | null): palabra is number =>
    palabra !== null && estaTapada(palabra, vez, palabras) && !miradas.has(palabra);
  const cuantasTapadas = pedazos.filter(({ palabra }) => tapada(palabra)).length;

  const irA = (otra: number): void => {
    setVez(otra);
    setMiradas(NINGUNA);
  };

  const { tamano, alturaLinea } = tipografia.escala.lectura;
  const medida = { fontSize: tamano * letra, lineHeight: alturaLinea * letra };

  return (
    <View style={{ gap: espaciado.lg }}>
      <Texto
        nivel="nota"
        tono="secundario"
        // Con el lector no se tocan de una en una: ver más abajo.
        {...(vez === 0 ? {} : { accessibilityLabel: t('biblia.memorizar.decirSinTocar') })}
      >
        {t(vez === 0 ? 'biblia.memorizar.leer' : 'biblia.memorizar.decir')}
      </Texto>
      <Texto
        nivel="lectura"
        serif
        style={medida}
        // A quien no ve la pantalla no se le puede leer lo que está intentando recordar.
        accessibilityLabel={
          cuantasTapadas > 0 && cuantasTapadas === palabras
            ? t('biblia.memorizar.todoTapado')
            : pedazos.map((uno) => (tapada(uno.palabra) ? '…' : uno.texto)).join('')
        }
      >
        {pedazos.map(({ texto: pedazo, palabra }, orden) =>
          tapada(palabra) ? (
            <Texto
              key={orden}
              nivel="lectura"
              serif
              onPress={() => setMiradas(new Set([...miradas, palabra]))}
              // Si no se dice otra cosa, lo que se toca dentro de un texto es un enlace, y el
              // lector los lee uno a uno aunque el párrafo lleve su propio rótulo.
              accessibilityRole="none"
              suppressHighlighting
              style={[medida, { color: 'transparent', backgroundColor: colores.subrayados.azul }]}
            >
              {pedazo}
            </Texto>
          ) : (
            pedazo
          ),
        )}
      </Texto>
      {atribucion === null ? null : (
        <Texto nivel="pie" tono="secundario">
          {atribucion}
        </Texto>
      )}
      <View style={{ gap: espaciado.sm }}>
        {vez < veces ? (
          <Boton
            etiqueta={t(vez === 0 ? 'biblia.memorizar.tapar' : 'biblia.memorizar.taparMas')}
            onPress={() => irA(vez + 1)}
          />
        ) : miradas.size > 0 ? (
          <Boton etiqueta={t('biblia.memorizar.otraVez')} onPress={() => irA(vez)} />
        ) : null}
        {vez === 0 ? null : (
          <Boton
            variante="secundario"
            etiqueta={t('biblia.memorizar.ver')}
            onPress={() => irA(0)}
          />
        )}
      </View>
    </View>
  );
}
