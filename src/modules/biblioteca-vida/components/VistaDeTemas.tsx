// La portada: de qué se ha escrito, y lo último. Un tema se abre en su propia pantalla.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Seccion } from '@shared/components/Seccion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza, Tema } from '../models/biblioteca';
import { loUltimo, temasConTextos } from '../use-cases/vistas';
import { ListaDePiezas, type ConPiezas } from './ListaDePiezas';
import { TarjetaDeTema } from './TarjetaDeTema';

const TEMAS_A_LA_VISTA = 4;

export interface PropsVistaDeTemas extends ConPiezas {
  readonly piezas: readonly Pieza[];
  readonly alVerTema: (tema: Tema) => void;
  readonly alVerTodo: () => void;
}

export function VistaDeTemas({ piezas, alVerTema, alVerTodo, ...conPiezas }: PropsVistaDeTemas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [desplegados, setDesplegados] = useState(false);
  const temas = useMemo(() => temasConTextos(piezas), [piezas]);
  const ultimas = loUltimo(piezas);
  return (
    <>
      {temas.length === 0 ? null : (
        <View style={{ gap: espaciado.sm }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>
            {(desplegados ? temas : temas.slice(0, TEMAS_A_LA_VISTA)).map((uno) => (
              <TarjetaDeTema key={uno.tema} {...uno} alPulsar={() => alVerTema(uno.tema)} />
            ))}
          </View>
          {temas.length <= TEMAS_A_LA_VISTA ? null : (
            <Boton
              variante="texto"
              compacto
              etiqueta={t(desplegados ? 'biblioteca.verMenosTemas' : 'biblioteca.verMasTemas')}
              onPress={() => setDesplegados(!desplegados)}
            />
          )}
        </View>
      )}
      <Seccion
        titulo={t('biblioteca.loUltimo')}
        {...(piezas.length <= ultimas.length
          ? {}
          : { accion: { etiqueta: t('biblioteca.verTodo'), alPulsar: alVerTodo } })}
      >
        <ListaDePiezas piezas={ultimas} {...conPiezas} />
      </Seccion>
    </>
  );
}
