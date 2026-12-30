// Lo que tienen igual todas las paradas del taller: el camino a un toque, si está guardado y
// «Seguir» hacia la siguiente.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { useSobreElTeclado } from '@shared/theme/useSobreElTeclado';

import type { Predicacion } from '../models/predicacion';
import { hayAlgoEn, siguienteParada, type Parada } from '../use-cases/paradas';
import { CaminoEnFila } from './CaminoEnFila';
import type { PropsDeParada } from './deParada';
import { MarcoQueSeGuarda, type Guardandose, type PropsMarcoQueSeGuarda } from './MarcoQueSeGuarda';

/** Para una parada en la que no se escribe nada. */
export const NADA_QUE_GUARDAR: Guardandose = {
  estado: 'quieto',
  error: null,
  sinGuardar: false,
  recuperado: false,
  asentar: () => Promise.resolve(true),
  descartar: () => undefined,
};

export interface PropsMarcoDeParada
  extends
    Pick<PropsDeParada, 'alTocar' | 'alIr' | 'alVolver'>,
    Pick<PropsMarcoQueSeGuarda, 'botones' | 'menu' | 'pie' | 'encima' | 'fallo'> {
  readonly parada: Parada;
  readonly predicacion: Predicacion;
  /** Lo que da `useParteDelTaller`, o `NADA_QUE_GUARDAR`. */
  readonly guardado: Guardandose;
  /** Hay algo abierto que comparte el sitio con lo que se escribe. */
  readonly compartido?: boolean;
  /**
   * El cuerpo, que pone él lo que se desplaza. `seguir` es el botón hacia la siguiente
   * parada, para el final; en la última, `null`.
   */
  readonly children: (seguir: ReactNode) => ReactNode;
}

/** Con menos que esto a la vista, mientras se escribe el camino estorba. */
const CON_EL_CAMINO = 420;

export function MarcoDeParada({
  parada,
  predicacion,
  compartido = false,
  alIr,
  children,
  ...marco
}: PropsMarcoDeParada) {
  const { t } = useTranslation();
  const siguiente = siguienteParada(parada);
  const sobreElTeclado = useSobreElTeclado();
  const sinCamino = sobreElTeclado !== null && (compartido || sobreElTeclado < CON_EL_CAMINO);
  return (
    <MarcoQueSeGuarda
      titulo={t(`predicaciones.paradas.${parada}.nombre`)}
      deCual={predicacion.titulo}
      sinPestanas={compartido}
      {...marco}
      arriba={(trasGuardar) =>
        sinCamino ? null : (
          <CaminoEnFila
            enCual={parada}
            conAlgo={(cual) => hayAlgoEn(predicacion, cual)}
            alIr={(cual) => trasGuardar(() => alIr(cual))}
          />
        )
      }
    >
      {(trasGuardar) =>
        children(
          siguiente === null ? null : (
            <Boton
              etiqueta={t(`predicaciones.paradas.${siguiente}.seguir`)}
              iconoFinal="seguir"
              onPress={() => trasGuardar(() => alIr(siguiente))}
            />
          ),
        )
      }
    </MarcoQueSeGuarda>
  );
}
