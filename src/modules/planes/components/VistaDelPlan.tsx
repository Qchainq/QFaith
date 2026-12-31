// De cuánto es y hasta cuándo llega el plan que se está haciendo. Va abajo y siempre a la
// vista: es lo que se mira al cambiar cualquier otra cosa.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { Propuesta } from '../use-cases/proponerPlan';

export interface PropsVistaDelPlan {
  readonly propuesta: Propuesta;
  readonly dias: readonly number[];
  readonly hoy: string;
  /** Es de todo un grupo, y de todos se habla. */
  readonly enGrupo?: boolean;
}

export function VistaDelPlan({ propuesta, dias, hoy, enGrupo }: PropsVistaDelPlan) {
  const { espaciado } = useTema();
  const frases = useFrasesDelPlan(hoy, enGrupo);
  return (
    <View accessible accessibilityLiveRegion="polite" style={{ gap: espaciado.xs / 2 }}>
      <Texto nivel="boton" style={{ textAlign: 'center' }}>
        {frases.cuanto(propuesta, dias)}
      </Texto>
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {frases.termina(propuesta.termina)}
      </Texto>
    </View>
  );
}
