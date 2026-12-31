// En qué se va la semana, de un vistazo: una barra y, debajo, cuánto de cada cosa. Se enseña y
// no se juzga: ni metas, ni porcentajes, ni «poco tiempo con tu familia».
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Ambito } from '@shared/services/contenido/agenda';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { RepartoDeHoras } from '../../use-cases/organizar/reparto';
import { TINTE_DE_AMBITO, useDuracionLegible } from '../organizar/aspecto';

/** Lo que se suele quedar sin sitio, primero. */
const EN_ORDEN: readonly Ambito[] = ['personal', 'familia', 'ministerio', 'trabajo'];
const PUNTO = 10;

export function BarraDeReparto({ minutos, sinDecir }: RepartoDeHoras) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const duracion = useDuracionLegible();
  const partes: readonly {
    readonly clave: string;
    readonly nombre: string;
    readonly tinte: NombreTinte;
    readonly cuanto: number;
  }[] = [
    ...EN_ORDEN.map((cual) => ({
      clave: cual,
      nombre: t(`agenda.organizar.semana.propuesta.ambitos.${cual}`),
      tinte: TINTE_DE_AMBITO[cual],
      cuanto: minutos[cual],
    })),
    {
      clave: 'sinDecir',
      nombre: t('agenda.organizar.semana.propuesta.ambitos.sinDecir'),
      tinte: 'neutro' as const,
      cuanto: sinDecir,
    },
  ].filter(({ cuanto }) => cuanto > 0);
  if (partes.length === 0) return null;
  return (
    <Superficie separacion="md">
      <View
        // Lo mismo se lee debajo, con sus horas.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          flexDirection: 'row',
          gap: 3,
          height: PUNTO + 2,
          borderRadius: radios.completo,
          overflow: 'hidden',
        }}
      >
        {partes.map(({ clave, tinte, cuanto }) => (
          <View
            key={clave}
            style={{
              flexGrow: cuanto,
              flexBasis: 0,
              // Media hora entre cuarenta también se ve.
              minWidth: PUNTO,
              backgroundColor: colores.tintes[tinte].vivo,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>
        {partes.map(({ clave, nombre, tinte, cuanto }) => (
          <View
            key={clave}
            accessible
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.xs + 2,
              paddingRight: espaciado.sm,
            }}
          >
            <View
              style={{
                width: PUNTO,
                height: PUNTO,
                borderRadius: radios.completo,
                backgroundColor: colores.tintes[tinte].vivo,
              }}
            />
            <Texto nivel="nota" tono="secundario">
              {nombre} <Texto nivel="etiqueta">{duracion(cuanto)}</Texto>
            </Texto>
          </View>
        ))}
      </View>
    </Superficie>
  );
}
