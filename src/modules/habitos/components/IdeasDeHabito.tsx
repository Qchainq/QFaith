// Por dónde empezar, para quien no sabe qué escribir. Pequeñas a propósito: lo que cuesta
// un minuto se hace también el día malo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { useTema } from '@shared/theme/ProveedorTema';

import { IDEAS, type Idea } from '../models/ideas';

export function IdeasDeHabito({ alElegir }: { readonly alElegir: (idea: Idea) => void }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('habitos.ideas.titulo')} />
      <Fichas>
        {IDEAS.map((idea) => (
          <Ficha
            key={idea.clave}
            accion
            etiqueta={t(`habitos.ideas.${idea.clave}`)}
            alPulsar={() => alElegir(idea)}
          />
        ))}
      </Fichas>
    </View>
  );
}
