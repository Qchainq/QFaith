// Lo que necesita Inicio para enseñar lo que toca leer hoy, y para abrirlo de un toque.
import { tocaLeer } from '../models/calendarioDelPlan';
import type { PorDondeVa } from '../models/lectura';
import type { Inscripcion } from '../models/plan';
import { diasDeLecturaDe } from '../use-cases/recorrido';
import { useMisPlanes, usePlanesConRecorrido } from './usePlanes';
import { usePorDondeVan } from './usePorDondeVan';

export interface LecturaDeHoyPorAbrir {
  /** Hay un plan al que hoy le toca, y todavía no se sabe qué o por dónde se iba. */
  readonly porSaber: boolean;
  /**
   * Por qué capítulo se sigue cada lectura (`claveDeDia`). La que no está se abre en su plan:
   * lleva un texto que leer antes del pasaje.
   */
  readonly porDondeVan: ReadonlyMap<string, PorDondeVa>;
}

const leToca = (inscripcion: Inscripcion, hoy: string): boolean =>
  inscripcion.estado === 'active' &&
  (inscripcion.propio?.empieza ?? hoy) <= hoy &&
  tocaLeer(hoy, diasDeLecturaDe(inscripcion));

export function useLecturaDeHoy(hoy: string): LecturaDeHoyPorAbrir {
  const mios = useMisPlanes().data;
  const { datos, cargando, sinCargar } = usePlanesConRecorrido(hoy);
  const { porDondeVan, porSaber } = usePorDondeVan(datos);

  return {
    porSaber:
      porSaber || (cargando && sinCargar === null && (mios ?? []).some((uno) => leToca(uno, hoy))),
    porDondeVan,
  };
}
