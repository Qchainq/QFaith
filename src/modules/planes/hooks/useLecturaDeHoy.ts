// Lo que necesita Inicio para enseñar lo que toca leer hoy, y para abrirlo de un toque.
import type { Referencia } from '@shared/services/contenido/referencia';

import { tocaLeer } from '../models/calendarioDelPlan';
import { diaDeClave, type Inscripcion } from '../models/plan';
import { estaLeida, paradasDe } from '../use-cases/lecturaDelCapitulo';
import { diasDeLecturaDe } from '../use-cases/recorrido';
import { useBuscarDia, useMisPlanes, usePlanesConRecorrido } from './usePlanes';

export interface LecturaDeHoyPorAbrir {
  /** Hay un plan al que hoy le toca, y todavía no se sabe qué: se le guarda el sitio. */
  readonly porSaber: boolean;
  /**
   * El capítulo por el que se sigue, de una lectura (`claveDeDia`). `null` si no tiene ninguno:
   * hay días de un plan publicado que solo llevan un texto.
   */
  readonly porDondeSeguir: (clave: string) => Promise<Referencia | null>;
}

const leToca = (inscripcion: Inscripcion, hoy: string): boolean =>
  inscripcion.estado === 'active' &&
  (inscripcion.propio?.empieza ?? hoy) <= hoy &&
  tocaLeer(hoy, diasDeLecturaDe(inscripcion));

export function useLecturaDeHoy(hoy: string): LecturaDeHoyPorAbrir {
  const mios = useMisPlanes().data;
  const { datos, cargando, sinCargar } = usePlanesConRecorrido(hoy);
  const { buscar } = useBuscarDia();

  return {
    porSaber: cargando && sinCargar === null && (mios ?? []).some((uno) => leToca(uno, hoy)),
    porDondeSeguir: async (clave) => {
      const { inscripcionId, numero } = diaDeClave(clave);
      const lectura = datos
        ?.find(({ inscripcion }) => inscripcion.id === inscripcionId)
        ?.dias.find((dia) => dia.numero === numero);
      const paradas = lectura === undefined ? [] : paradasDe(lectura);
      // Sin saber qué se lleva se empieza por el principio: peor sería no abrir nada.
      const dia = await buscar(clave).catch(() => null);
      const parada =
        paradas.find((una) => !estaLeida(una, dia?.hechos ?? [])) ?? paradas.at(-1) ?? null;
      return parada === null
        ? null
        : {
            libro: parada.libro,
            capitulo: parada.capitulo,
            versiculoInicio: parada.versiculo,
            versiculoFin: null,
          };
    },
  };
}
