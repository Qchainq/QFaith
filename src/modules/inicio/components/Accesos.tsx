// Lo que cada quien tiene a mano, y la puerta a todo lo demás.
//
// Cuatro, y no todo lo que hay: Inicio acompaña el día y no es un catálogo. Lo demás se alcanza
// desde «Ver todos», ordenado por para qué sirve.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { EmblemaLleno, MEDIDAS } from '@shared/components/Emblema';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { medidaDe } from '@shared/theme/dimensiones';
import { espaciado, tipografia } from '@shared/theme/tokens';

import type { Modulo } from '../models/modulos';
import { ASPECTO_DE_MODULO, claveDelNombre } from './aspectoDeModulos';

/** Lo que se puede encoger un nombre sin que se note. */
const LO_QUE_ENCOGE = 0.85;

/**
 * Lo que mide cada uno puestos en una línea, o `null` si así no caben enteros: van entonces de
 * dos en dos. Todos iguales, menos el que tenga un nombre que pida más: «Predicaciones» cortada
 * no dice a dónde va, y a los demás no les hace falta tanto.
 */
export function anchosDeAccesos(
  nombres: readonly string[],
  ancho: number,
  fontScale: number,
): readonly number[] | null {
  const letra = tipografia.escala.etiqueta.tamano * Math.max(1, fontScale) * LO_QUE_ENCOGE;
  const pide = nombres.map(
    (nombre) => Math.max(MEDIDAS.grande.lado, anchoEscrito(nombre) * letra) + espaciado.sm,
  );
  if (pide.reduce((suma, uno) => suma + uno, 0) > ancho) return null;
  // Del que más pide al que menos: cada uno, su parte de lo que queda, o lo que pida si es más.
  const anchos = [...pide];
  let libre = ancho;
  let quedan = pide.length;
  const delMayor = pide.map((suyo, cual) => ({ suyo, cual })).sort((a, b) => b.suyo - a.suyo);
  for (const { suyo, cual } of delMayor) {
    const leToca = Math.max(suyo, libre / quedan);
    anchos[cual] = leToca;
    libre -= leToca;
    quedan -= 1;
  }
  return anchos;
}

export interface PropsFilaDeAccesos {
  readonly accesos: readonly Modulo[];
  readonly alAbrir: (modulo: Modulo) => void;
}

export function Accesos({
  accesos,
  alAbrir,
  alVerTodos,
}: PropsFilaDeAccesos & { readonly alVerTodos: () => void }) {
  const { t } = useTranslation();
  return (
    <Seccion
      titulo={t('inicio.accesos.titulo')}
      accion={{
        etiqueta: t('inicio.accesos.verTodos'),
        nombre: t('inicio.accesos.verTodosNombre'),
        alPulsar: alVerTodos,
      }}
    >
      <FilaDeAccesos accesos={accesos} alAbrir={alAbrir} />
    </Seccion>
  );
}

function FilaDeAccesos({ accesos, alAbrir }: PropsFilaDeAccesos) {
  const { t } = useTranslation();
  const { width, height, fontScale } = useWindowDimensions();
  const nombres = accesos.map((acceso) => t(`inicio.accesos.${acceso}`));
  const anchos = anchosDeAccesos(nombres, medidaDe(width, height).anchoDeContenido, fontScale);
  return (
    <View
      style={{
        flexDirection: 'row',
        // En una línea ya suman lo justo: por un redondeo, el último bajaría solo.
        flexWrap: anchos === null ? 'wrap' : 'nowrap',
        justifyContent: 'center',
        rowGap: espaciado.ml,
        // Mientras no se sepan se les guarda el sitio.
        minHeight: MEDIDAS.grande.lado + espaciado.sm + tipografia.escala.etiqueta.alturaLinea,
      }}
    >
      {accesos.map((acceso, posicion) => (
        <Pulsable
          key={acceso}
          onPress={() => alAbrir(acceso)}
          accessibilityLabel={t(claveDelNombre(acceso))}
          estilo={{ width: anchos?.[posicion] ?? '50%' }}
          estiloInterior={{
            alignItems: 'center',
            gap: espaciado.sm,
            paddingHorizontal: espaciado.xs,
          }}
        >
          <EmblemaLleno {...ASPECTO_DE_MODULO[acceso]} tamano="grande" />
          <Texto
            nivel="etiqueta"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={LO_QUE_ENCOGE}
          >
            {nombres[posicion]}
          </Texto>
        </Pulsable>
      ))}
    </View>
  );
}
