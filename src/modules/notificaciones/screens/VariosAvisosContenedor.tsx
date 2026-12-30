// Busca en el teléfono cómo se llama cada cosa de la que avisaba. En el aviso solo iba su
// identificador.
import type { LoSenalado } from '@shared/services/notificaciones/puertoNotificaciones';

import { useNombreDe } from '../hooks/useNombreDe';
import { PantallaVariosAvisos } from './PantallaVariosAvisos';

export interface PropsVariosAvisosContenedor {
  readonly junto: readonly LoSenalado[];
  readonly alAbrir: (uno: LoSenalado) => void;
}

export function VariosAvisosContenedor({ junto, alAbrir }: PropsVariosAvisosContenedor) {
  const { cargando, sinCargar, nombreDe } = useNombreDe();
  return (
    <PantallaVariosAvisos
      varios={junto.map((de) => ({ de, titulo: nombreDe(de) }))}
      cargando={cargando}
      alReintentar={sinCargar?.alReintentar}
      alAbrir={alAbrir}
    />
  );
}
