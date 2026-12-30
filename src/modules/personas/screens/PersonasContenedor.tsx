// Contenedor de las personas: la lista, y lo que hay abierto encima.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import type { PorSeguir } from '@shared/navigation/tipos';

/** Lo que se tiene con alguien vive en otros sitios, y se abre en ellos. */
export interface PropsPersonasContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, encontrado al buscar, o una nueva. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Una cita, o lo que se habló en ella: ver `models/clave.ts` de la agenda. */
  readonly alAbrirDeLaAgenda: (clave: string) => void;
  readonly alAbrirOracion: (id: string) => void;
  /** Con su nombre ya puesto. */
  readonly alProponerCita: (nombre: string) => void;
  readonly alAnotarCharla: (nombre: string) => void;
  readonly alPedirOracion: (nombre: string) => void;
}

export function PersonasContenedor(_props: PropsPersonasContenedor) {
  const { t } = useTranslation();
  return <PantallaBase titulo={t('personas.titulo')} />;
}
