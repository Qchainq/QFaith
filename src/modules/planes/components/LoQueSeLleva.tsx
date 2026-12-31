// Lo que se ha leído de un plan. Solo crece, y no se compara con nada: ni con lo que queda ni
// con lo que se pensaba (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { enumerar } from '@shared/i18n/enumerar';
import { nombreDeLibro } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { LoQueLlevas } from '../use-cases/recorrido';

/** Más nombres seguidos ya no se leen: se dice cuántos son. */
const LIBROS_QUE_SE_NOMBRAN = 6;

export interface PropsLoQueSeLleva {
  readonly lecturas: number;
  /** `null` en los del catálogo, donde un día puede ser solo unos versículos. */
  readonly lleva: LoQueLlevas | null;
  /** En uno guiado se cuentan días, y las acciones que se hicieron. */
  readonly hechas?: number | undefined;
}

export function LoQueSeLleva({ lecturas, lleva, hechas }: PropsLoQueSeLleva) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const libros = lleva?.libros ?? [];
  return (
    <Superficie relleno="md">
      <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
        <Emblema icono="lectura" tinte="oliva" />
        <View style={{ flex: 1, gap: espaciado.xs }}>
          <Texto nivel="boton">
            {[
              // Con un capítulo suelto y ninguna lectura entera, un «0 lecturas» sobraría.
              ...(lecturas === 0
                ? []
                : [
                    t(hechas === undefined ? 'planes.propio.plan.lecturas' : 'planes.duracion', {
                      count: lecturas,
                    }),
                  ]),
              ...(hechas === undefined || hechas === 0
                ? []
                : [t('planes.guiado.practica.hechas', { count: hechas })]),
              ...(lleva === null
                ? []
                : [t('planes.propio.crear.capitulos', { count: lleva.capitulos })]),
            ].join(' · ')}
          </Texto>
          {libros.length === 0 ? null : (
            <Texto nivel="nota" tono="secundario">
              {libros.length > LIBROS_QUE_SE_NOMBRAN
                ? t('planes.propio.plan.muchosLibros', { count: libros.length })
                : t('planes.propio.plan.librosEnteros', {
                    count: libros.length,
                    libros: enumerar(
                      libros.map((libro) => nombreDeLibro(t, libro)),
                      i18n.language,
                    ),
                  })}
            </Texto>
          )}
        </View>
      </View>
    </Superficie>
  );
}
