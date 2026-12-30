// Dónde se guardan las predicaciones y las enseñanzas.
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
  type RepositorioCifrado,
} from '@shared/services/contenido/repositorioCifrado';

import { esquemaContenidoPredicacion, type ContenidoPredicacion } from '../models/predicacion';

export const TIPO_PREDICACION = 'teachings';

export const crearRepositorioPredicaciones = (
  dependencias: DependenciasDeSesion,
): RepositorioCifrado<ContenidoPredicacion> =>
  crearRepositorioCifrado({
    ...dependencias,
    tipo: TIPO_PREDICACION,
    esquema: esquemaContenidoPredicacion,
  });

export type RepositorioPredicaciones = RepositorioCifrado<ContenidoPredicacion>;
