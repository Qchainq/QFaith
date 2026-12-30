// Elegir por qué capítulo se abre un libro: el tercer paso. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { PantallaBase } from '@shared/components/PantallaBase';
import { RejillaNumeros } from '@shared/components/RejillaNumeros';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { esCompacta, medidaDe } from '@shared/theme/dimensiones';

import type { Libro } from '../models/biblia';

export interface PropsPantallaCapitulos {
  readonly libro: Libro;
  readonly leidos: ReadonlySet<number>;
  /** Por el que se va, si es de este libro. */
  readonly actual?: number | undefined;
  /** Por dónde se iba en los capítulos. */
  readonly sitio?: Sitio;
  readonly alElegir: (capitulo: number) => void;
  readonly alVolver: () => void;
}

export function PantallaCapitulos({
  libro,
  leidos,
  actual,
  sitio,
  alElegir,
  alVolver,
}: PropsPantallaCapitulos) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  // Tumbado, la cabecera no la enseña: qué quiere decir el azul se dice aquí.
  const sinDescripcion = esCompacta(medidaDe(width, height));
  const cuantos = t('biblia.capitulos.cuantos', { count: libro.capitulos });
  const nombreDe = (numero: number): string => {
    if (leidos.has(numero)) return t('biblia.capitulos.leido', { numero });
    return t(numero === actual ? 'biblia.capitulos.actual' : 'biblia.capitulos.uno', { numero });
  };
  return (
    <PantallaBase
      titulo={libro.nombre}
      // Sin ninguno leído, explicar cómo se ven no explicaría nada.
      descripcion={leidos.size === 0 ? cuantos : `${cuantos} ${t('biblia.capitulos.leyenda')}`}
      sinArco
      alVolver={alVolver}
    >
      <RejillaNumeros
        hasta={libro.capitulos}
        etiqueta={nombreDe}
        hechos={leidos}
        actual={actual}
        alPrincipio={
          <View>
            <Texto nivel="subtitulo" accessibilityRole="header">
              {t('biblia.capitulos.elige')}
            </Texto>
            {sinDescripcion && leidos.size > 0 ? (
              <Texto nivel="nota" tono="secundario">
                {t('biblia.capitulos.leyenda')}
              </Texto>
            ) : null}
          </View>
        }
        sitio={sitio}
        alElegir={alElegir}
      />
    </PantallaBase>
  );
}
