// El cuadro de accesos rápidos: a dónde va cada quien, lo que apunta de un toque y la puerta a todo
// lo demás.
//
// Cuatro sitios, y no todo lo que hay: Inicio acompaña el día y no es un catálogo. Lo demás se
// alcanza desde «Ver todos», ordenado por para qué sirve. Y se cambia desde aquí mismo: lo que hay
// que ir a buscar a unos ajustes, para quien no sabe que existe, no se puede cambiar.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { EmblemaLleno, MEDIDAS } from '@shared/components/Emblema';
import { Ficha } from '@shared/components/Ficha';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { medidaDe } from '@shared/theme/dimensiones';
import { espaciado, tipografia } from '@shared/theme/tokens';

import type { Creable } from '../models/creables';
import type { Modulo } from '../models/modulos';
import { ASPECTO_DE_MODULO, claveDelNombre } from './aspectoDeModulos';
import { PorApuntar } from './PorApuntar';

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

/** El aire de la tarjeta, por los dos lados. */
const RELLENO = 'md';

interface PropsFilaDeAccesos {
  readonly accesos: readonly Modulo[];
  readonly alAbrir: (modulo: Modulo) => void;
}

export interface PropsAccesos extends PropsFilaDeAccesos {
  /** Lo que se apunta de un toque. Puede no haber nada. */
  readonly rapidos: readonly Creable[];
  readonly alApuntar: (que: Creable) => void;
  /** Lleva a donde se eligen unos y otros. */
  readonly alCambiar: () => void;
  readonly alVerTodos: () => void;
}

export function Accesos({
  accesos,
  rapidos,
  alAbrir,
  alApuntar,
  alCambiar,
  alVerTodos,
}: PropsAccesos) {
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
      <Superficie relleno={RELLENO} separacion="md">
        <FilaDeAccesos accesos={accesos} alAbrir={alAbrir} />
        <PorApuntar cuales={rapidos} alApuntar={alApuntar}>
          <Ficha
            suelta
            accion
            icono="configuracion"
            etiqueta={t('inicio.accesos.cambiar')}
            nombre={t('inicio.accesos.cambiarNombre')}
            alPulsar={alCambiar}
          />
        </PorApuntar>
      </Superficie>
    </Seccion>
  );
}

/** Cómo queda, para verlo mientras se elige. No se pulsa ni se lee: abajo ya se dice lo puesto. */
export function MuestraDeAccesos({ accesos, rapidos }: Pick<PropsAccesos, 'accesos' | 'rapidos'>) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ pointerEvents: 'none' }}
    >
      <Superficie relleno={RELLENO} separacion="md">
        <FilaDeAccesos accesos={accesos} alAbrir={nada} />
        {rapidos.length === 0 ? null : <PorApuntar cuales={rapidos} alApuntar={nada} />}
      </Superficie>
    </View>
  );
}
const nada = (): void => undefined;

function FilaDeAccesos({ accesos, alAbrir }: PropsFilaDeAccesos) {
  const { t } = useTranslation();
  const { width, height, fontScale } = useWindowDimensions();
  const nombres = accesos.map((acceso) => t(`inicio.accesos.${acceso}`));
  const ancho = medidaDe(width, height).anchoDeContenido - 2 * espaciado[RELLENO];
  const anchos = anchosDeAccesos(nombres, ancho, fontScale);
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
