// El mismo versículo en otras traducciones, con el nombre de cada una y de quién es.
//
// Se piden cuando alguien quiere comparar, y no antes: cada una es un capítulo más.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useTextosDe } from '../hooks/useBiblia';
import type { Lugar, Traduccion } from '../models/biblia';

/** Con más a la vez, en un teléfono ya no se compara: se baja. */
const DE_UNA_VEZ = 3;

export interface PropsEnOtrasTraducciones {
  readonly lugar: Lugar;
  readonly versiculo: number;
  /** Las que no son la que se está leyendo. */
  readonly otras: readonly Traduccion[];
}

export function EnOtrasTraducciones({ lugar, versiculo, otras }: PropsEnOtrasTraducciones) {
  const { t } = useTranslation();
  const tema = useTema();
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);
  const lasDeAhora = otras.slice(0, cuantas);
  const en = ({ id }: Traduccion): Lugar => ({ ...lugar, traduccionId: id });
  const { textoDe, estadoDe, sinTexto } = useTextosDe(lasDeAhora.map(en));

  return (
    <View style={{ gap: tema.espaciado.md }}>
      {lasDeAhora.map((traduccion) => {
        const estado = estadoDe(en(traduccion));
        // La que no ha llegado se dice abajo, una vez para todas.
        if (estado === 'fallido') return null;
        const suyo = textoDe(en(traduccion)).find(({ numero }) => numero === versiculo);
        return (
          <View key={traduccion.id} style={{ gap: tema.espaciado.xs }}>
            <Texto nivel="etiqueta" tono="secundario">
              {traduccion.nombre}
            </Texto>
            {suyo === undefined ? (
              <Texto nivel="nota" tono="tenue">
                {t(estado === 'llegando' ? 'comun.cargando' : 'biblia.comparar.sinVersiculo')}
              </Texto>
            ) : (
              <Texto nivel="lectura" serif>
                {suyo.texto}
              </Texto>
            )}
            {traduccion.editor === null ? null : (
              // De quién es, sin que el aviso ocupe más que el versículo.
              <Texto nivel="pie" tono="tenue" numberOfLines={1}>
                {traduccion.editor}
              </Texto>
            )}
          </View>
        );
      })}
      <AvisoDeCarga
        carga={sinTexto === null ? null : { ...sinTexto, error: 'biblia.comparar.sinTexto' }}
      />
      {otras.length <= cuantas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('biblia.comparar.verMas')}
          onPress={() => setCuantas(cuantas + DE_UNA_VEZ)}
        />
      )}
    </View>
  );
}
