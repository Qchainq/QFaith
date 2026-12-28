// De una oración respondida a su memorial: empieza uno con lo que ya se escribió
// en ella o, si ya nació uno, lo abre. Dos recuerdos de lo mismo no son de nadie.
import { useTranslation } from 'react-i18next';

import type { Peticion } from '@modules/oracion/models/peticion';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';

import { useMemorialDePeticion } from '../hooks/useMemorial';
import type { BorradorMemorial, Memorial } from '../models/memorial';
import { borradorDesdePeticion } from '../use-cases/gestionMemoriales';

export interface PropsBotonMemorial {
  readonly peticion: Peticion;
  readonly alAbrir: (memorial: Memorial | BorradorMemorial) => void;
}

export function BotonMemorial({ peticion, alAbrir }: PropsBotonMemorial) {
  const { t } = useTranslation();
  const { data: memorial } = useMemorialDePeticion(peticion.id);
  // Hasta saber si hay uno no se ofrece: saldría otro igual.
  if (memorial === undefined) return null;
  return (
    <BotonDeSalida
      variante="secundario"
      icono="memorial"
      etiqueta={t(memorial === null ? 'memorial.guardarOracion' : 'memorial.verOracion')}
      onPress={() => alAbrir(memorial ?? borradorDesdePeticion(peticion))}
    />
  );
}
