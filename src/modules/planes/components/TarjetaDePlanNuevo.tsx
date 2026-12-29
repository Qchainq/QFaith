// Un plan que se puede empezar. Con sus primeros días a la vista se sabe de qué va.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Insignia } from '@shared/components/Insignia';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { comoReferencia, type DiaPlan, type Plan } from '../models/plan';

export interface PropsTarjetaDePlanNuevo {
  readonly plan: Plan;
  /** Los primeros, si se saben. */
  readonly dias: readonly DiaPlan[];
  readonly empezando: boolean;
  readonly alEmpezar: () => void;
}

export function TarjetaDePlanNuevo({ plan, dias, empezando, alEmpezar }: PropsTarjetaDePlanNuevo) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <Superficie separacion="md">
      <View style={{ gap: espaciado.xs }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: espaciado.sm,
          }}
        >
          <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
            {t('planes.duracion', { count: plan.dias })}
          </Texto>
          {plan.esDePago ? <Insignia tinte="dorado" texto={t('planes.dePago')} /> : null}
        </View>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {plan.titulo}
        </Texto>
        {plan.descripcion === '' ? null : (
          <Texto nivel="nota" tono="secundario">
            {plan.descripcion}
          </Texto>
        )}
      </View>
      {dias.length === 0 ? null : (
        <View>
          {dias.map(({ numero, titulo, referencias: [primera] }, i) => {
            const lectura =
              primera === undefined ? '' : referenciaLegible(t, comoReferencia(primera));
            return (
              <View
                key={numero}
                accessible
                accessibilityLabel={[
                  t('planes.posicion.sinTotal', { dia: numero }),
                  titulo,
                  lectura,
                ]
                  .filter((parte) => parte !== '')
                  .join(', ')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: espaciado.md,
                  paddingVertical: espaciado.sm + espaciado.xs,
                  ...(i === 0 ? {} : { borderTopWidth: 1, borderTopColor: colores.separador }),
                }}
              >
                <Texto
                  nivel="lectura"
                  serif
                  style={{ minWidth: 18, color: colores.tintes.oliva.color, fontWeight: '600' }}
                >
                  {numero}
                </Texto>
                <Texto nivel="boton" style={{ flex: 1 }}>
                  {titulo === '' ? lectura : titulo}
                </Texto>
                {titulo === '' ? null : (
                  <Texto
                    nivel="nota"
                    tono="secundario"
                    style={{ flexShrink: 1, textAlign: 'right' }}
                  >
                    {lectura}
                  </Texto>
                )}
              </View>
            );
          })}
        </View>
      )}
      <Boton
        etiqueta={t(empezando ? 'planes.empezando' : 'planes.empezar')}
        deshabilitado={empezando}
        onPress={alEmpezar}
      />
    </Superficie>
  );
}
