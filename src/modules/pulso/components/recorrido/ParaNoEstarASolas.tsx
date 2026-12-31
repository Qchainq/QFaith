// Cuando pesa: personas antes que pasajes.
//
// Es la misma puerta que la de la Ayuda, con sus mismas palabras. No diagnostica ni alarma:
// dice que hay alguien a quien se le puede contar, y lo deja a un toque.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TarjetaHablarAhora } from '@modules/ayuda/components/HablarAhora';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsParaNoEstarASolas {
  readonly alHablar: () => void;
  /** Solo si alguien le acompaña. */
  readonly alAbrirMiProceso?: (() => void) | undefined;
}

export function ParaNoEstarASolas({ alHablar, alAbrirMiProceso }: PropsParaNoEstarASolas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm + espaciado.xs }}>
      <TarjetaHablarAhora alPulsar={alHablar} />
      {alAbrirMiProceso === undefined ? null : (
        <Boton
          variante="secundario"
          color="arcilla"
          icono="persona"
          etiqueta={t('pulso.ahora.miProceso')}
          onPress={alAbrirMiProceso}
        />
      )}
    </View>
  );
}

/**
 * En los días difíciles, una sugerencia tranquila por el botón que se tocó. Si lo pide lo que
 * se ha escrito, va lo de arriba, que lo dice de otra manera.
 */
export function PorSiQuieresHablar({ alHablar }: { readonly alHablar: () => void }) {
  const { t } = useTranslation();
  return (
    <Aviso tinte="arcilla" icono="persona" texto={t('pulso.hablarConAlguien')}>
      <Boton
        variante="texto"
        compacto
        color="arcilla"
        etiqueta={t('pulso.hablar')}
        onPress={alHablar}
      />
    </Aviso>
  );
}
