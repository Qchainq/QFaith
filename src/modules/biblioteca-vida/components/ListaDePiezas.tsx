// Varias cosas escritas, una debajo de otra, y más si se piden. Con miles no se pintan todas.
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza } from '../models/biblioteca';
import { TarjetaDePieza, type Linea } from './TarjetaDePieza';

const DE_UNA_VEZ = 20;

/** Lo que se hace con una pieza, igual en todas las formas de mirarlas. */
export interface ConPiezas {
  /** La abre, y por eso solo se pide de las que se ven. */
  readonly lineaDe: (pieza: Pieza) => Linea;
  readonly alAbrir?: ((pieza: Pieza) => void) | undefined;
  readonly alCorregir: (pieza: Pieza) => void;
}

export interface PropsListaDePiezas extends ConPiezas {
  readonly piezas: readonly Pieza[];
  /** En qué tramo va cada una, si se reparten. Se titula al empezar otro. */
  readonly tramoDe?: (pieza: Pieza) => string;
}

export function ListaDePiezas({
  piezas,
  tramoDe,
  lineaDe,
  alAbrir,
  alCorregir,
}: PropsListaDePiezas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);
  const aLaVista = piezas.slice(0, cuantas);
  const tramos = aLaVista.map((pieza) => tramoDe?.(pieza));
  return (
    <View style={{ gap: espaciado.sm + espaciado.xs }}>
      {aLaVista.map((pieza, i) => (
        <Fragment key={pieza.id}>
          {tramos[i] === undefined || tramos[i] === tramos[i - 1] ? null : (
            <Texto
              nivel="tituloSecundario"
              serif
              accessibilityRole="header"
              style={{ marginTop: i === 0 ? 0 : espaciado.md }}
            >
              {tramos[i]}
            </Texto>
          )}
          <TarjetaDePieza
            pieza={pieza}
            linea={lineaDe(pieza)}
            alAbrir={alAbrir === undefined ? undefined : () => alAbrir(pieza)}
            alCorregir={() => alCorregir(pieza)}
          />
        </Fragment>
      ))}
      {piezas.length <= cuantas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('biblioteca.verMas')}
          onPress={() => setCuantas(cuantas + DE_UNA_VEZ)}
        />
      )}
    </View>
  );
}
