import type { NombreIcono } from '@shared/components/Icono';

import type { Parada } from '../use-cases/paradas';

export const ICONO_DE_LA_PARADA: Readonly<Record<Parada, NombreIcono>> = {
  pasaje: 'biblia',
  estudio: 'buscar',
  idea: 'luz',
  bosquejo: 'organizar',
  ensayo: 'historial',
};
