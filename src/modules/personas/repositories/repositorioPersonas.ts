// Dónde se guardan las personas.
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
  type RepositorioCifrado,
} from '@shared/services/contenido/repositorioCifrado';

import { esquemaContenidoPersona, type ContenidoPersona } from '../models/persona';

export const TIPO_PERSONA = 'people';

export const crearRepositorioPersonas = (
  dependencias: DependenciasDeSesion,
): RepositorioCifrado<ContenidoPersona> =>
  crearRepositorioCifrado({
    ...dependencias,
    tipo: TIPO_PERSONA,
    esquema: esquemaContenidoPersona,
  });

export type RepositorioPersonas = RepositorioCifrado<ContenidoPersona>;
