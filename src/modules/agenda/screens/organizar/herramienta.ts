// Lo que recibe cada herramienta de «Organizar mi tiempo».
import type { AgendaEntera } from '../../hooks/useAgenda';
import type { Organizado } from '../../hooks/useOrganizar';
import type { Herramienta } from '../../models/clave';
import type { Renglon } from '../../models/renglon';
import type { DatosDeApunte } from '../../use-cases/formularioApunte';
import type { CualApunte } from '../../use-cases/gestionAgenda';
import type { Ahora } from '../../use-cases/organizar/huecos';

export interface PropsHerramienta {
  /** Lo que hay apuntado y lo que tiene día en los demás sitios. Ya leído. */
  readonly agenda: AgendaEntera;
  /** El horario, las semanas preparadas y los días. Ya leído. */
  readonly organizado: Organizado;
  readonly cuando: Ahora;
  /** De una semana, su lunes, si se pidió una. */
  readonly pedida: string | null;
  /** Cómo se llaman las personas que se acompañan, para proponerlas. */
  readonly conocidos: readonly string[];
  readonly alVolver: () => void;
  /** Al acabar, a verlo en la agenda, aunque se viniera de otra herramienta. */
  readonly alVerAgenda: (dia: string, vista: 'dia' | 'semana') => void;
  /** A otra herramienta. Al volver de ella, se vuelve a esta. */
  readonly alIr: (que: Herramienta) => void;
  /** Abre lo de un día donde se ve entero, sea de la agenda o de otro sitio. */
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alAbrirApunte: (cual: CualApunte) => void;
  /** Lo que se habló, por el identificador de su encuentro. */
  readonly alAbrirEncuentro: (id: string) => void;
  /** A apuntar algo nuevo, con esto ya puesto. */
  readonly alEscribir: (yaSabido: Partial<DatosDeApunte>) => void;
}
