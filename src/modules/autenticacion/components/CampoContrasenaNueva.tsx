// El campo de una contraseña que se está eligiendo, con lo que cuesta adivinarla.
//
// Lo dice mientras se escribe, y con palabras: cuatro rayas verdes no le dicen a nadie qué
// tiene que hacer. No sustituye a la revisión, que es la que decide si vale.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoContrasena, type PropsCampoContrasena } from '@shared/components/CampoContrasena';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { fuerzaDeContrasena } from '../use-cases/validacion';

export interface PropsCampoContrasenaNueva extends Omit<PropsCampoContrasena, 'nueva'> {
  readonly value: string;
  /** Una parecida al correo es de las primeras que se prueban. */
  readonly correo: string;
}

const TRAMOS = [1, 2, 3, 4] as const;
const NOMBRES = {
  corta: 'autenticacion.fuerza.corta',
  facil: 'autenticacion.fuerza.facil',
  vale: 'autenticacion.fuerza.vale',
  segura: 'autenticacion.fuerza.segura',
  muySegura: 'autenticacion.fuerza.muySegura',
} as const;

export function CampoContrasenaNueva({ correo, ...resto }: PropsCampoContrasenaNueva) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const fuerza = resto.value === '' ? null : fuerzaDeContrasena(resto.value, correo);
  const color = fuerza !== null && fuerza.tramos > 1 ? colores.exito : colores.advertencia;

  return (
    <View style={{ gap: espaciado.sm }}>
      <CampoContrasena {...resto} nueva />
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs, minHeight: 17 }}
      >
        {TRAMOS.map((tramo) => (
          <View
            key={tramo}
            style={{
              flex: 1,
              height: 4,
              borderRadius: radios.completo,
              backgroundColor:
                fuerza !== null && tramo <= fuerza.tramos ? color : colores.separador,
            }}
          />
        ))}
        {fuerza === null ? null : (
          <Texto
            nivel="pie"
            accessibilityLiveRegion="polite"
            style={{ color, fontWeight: '600', marginLeft: espaciado.xs }}
          >
            {t(NOMBRES[fuerza.nombre])}
          </Texto>
        )}
      </View>
    </View>
  );
}
