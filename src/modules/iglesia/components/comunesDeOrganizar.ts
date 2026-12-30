// Lo que reciben todas las partes de «Organizar».
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { Iglesia } from '../models/iglesia';
import type { QuienOrganiza } from '../models/organizar';

export interface ParaOrganizar {
  readonly iglesia: Iglesia;
  readonly quien: QuienOrganiza;
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio: RepositorioOrganizarIglesia | undefined;
  readonly alVolver: () => void;
}
