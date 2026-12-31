// Se acaba de hacer lo que otra estaba esperando: se dice cuál, y se abre de un toque.
//
// Abajo, donde está el dedo que la ha marcado: arriba no se vería sin subir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsYaPuedes {
  readonly tareas: readonly { readonly id: string; readonly titulo: string }[];
  readonly alAbrir: (id: string) => void;
  readonly alCerrar: () => void;
}

/** Más taparían lo que se está mirando. Las demás ya han salido de «Esperan a otra». */
const COMO_MUCHO = 2;

export function YaPuedes({ tareas, alAbrir, alCerrar }: PropsYaPuedes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}
    >
      <View style={{ flex: 1, gap: espaciado.sm }}>
        {tareas.slice(0, COMO_MUCHO).map(({ id, titulo }) => (
          <AvisoPulsable
            key={id}
            tinte="oliva"
            icono="tarea"
            texto={t('agenda.ver.yaPuedes', { titulo })}
            alPulsar={() => alAbrir(id)}
          />
        ))}
      </View>
      <BotonDeIcono icono="cerrar" etiqueta={t('comun.cerrar')} alPulsar={alCerrar} />
    </View>
  );
}
