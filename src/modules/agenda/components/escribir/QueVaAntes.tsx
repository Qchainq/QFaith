// Las tareas que tienen que acabar antes que esta. Solo se ofrecen las que no la estén esperando
// a ella: si no, ninguna de las dos empezaría nunca.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { igualar } from '@shared/services/contenido/palabras';

import type { Apunte } from '../../models/apunte';

/** Con más, hay que escribir algo de la que se busca. */
const CUANTAS_SE_PROPONEN = 6;

export interface PropsQueVaAntes {
  /** Las que ya se han dicho, y siguen estando. */
  readonly elegidas: readonly Apunte[];
  /** A cuáles podría esperar, además de esas. */
  readonly posibles: readonly Apunte[];
  readonly alPoner: (id: string) => void;
  readonly alQuitar: (id: string) => void;
}

export function QueVaAntes({ elegidas, posibles, alPoner, alQuitar }: PropsQueVaAntes) {
  const { t } = useTranslation();
  const [buscado, setBuscado] = useState('');
  const encontradas = useMemo(() => {
    const cual = igualar(buscado.trim());
    return [...posibles]
      .filter(({ titulo }) => igualar(titulo).includes(cual))
      .sort((una, otra) => (una.creadoEn < otra.creadoEn ? 1 : -1))
      .slice(0, CUANTAS_SE_PROPONEN);
  }, [posibles, buscado]);
  return (
    <>
      {elegidas.length === 0 ? null : (
        <View>
          {elegidas.map(({ id, titulo, completadaEn }) => (
            <Fila
              key={id}
              titulo={titulo}
              {...(completadaEn === null ? {} : { detalle: t('agenda.escribir.yaHecha') })}
              quitar={{
                nombre: t('agenda.escribir.quitarEspera', { titulo }),
                alPulsar: () => alQuitar(id),
              }}
            />
          ))}
        </View>
      )}
      {posibles.length === 0 ? null : (
        <>
          {posibles.length > CUANTAS_SE_PROPONEN ? (
            <CampoTexto
              etiqueta={t('agenda.escribir.buscarTarea')}
              value={buscado}
              onChangeText={setBuscado}
            />
          ) : (
            <Rotulo texto={t('agenda.escribir.queVaAntes')} />
          )}
          {encontradas.length === 0 ? (
            <Texto nivel="nota" tono="secundario">
              {t('agenda.escribir.ningunaTarea')}
            </Texto>
          ) : (
            <Fichas>
              {encontradas.map(({ id, titulo }) => (
                <Ficha
                  key={id}
                  accion
                  enUnaLinea
                  icono="anadir"
                  etiqueta={titulo}
                  nombre={titulo}
                  alPulsar={() => {
                    setBuscado('');
                    alPoner(id);
                  }}
                />
              ))}
            </Fichas>
          )}
        </>
      )}
    </>
  );
}
