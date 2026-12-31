// Empezar un plan ya escrito, y lo que se guarda de uno de la casa.
import {
  lecturasDelPlan,
  librosDelPlan,
  numeroDePlan,
  planDeLaCasa,
} from '../contenido/planesDeLaCasa';
import type { Inscripcion } from '../models/plan';
import {
  nombreQueCabe,
  SIN_AJUSTES,
  type AjustesDePlan,
  type PlanPropio,
} from '../models/planPropio';
import type { RepositorioSeguimiento } from '../repositories/repositorioSeguimiento';

export function propioDeLaCasa(parametros: {
  readonly guia: number;
  readonly idioma: string;
  readonly hoy: string;
  readonly ajustes?: AjustesDePlan;
}): PlanPropio {
  const { guia, idioma, hoy, ajustes = SIN_AJUSTES } = parametros;
  const plan = planDeLaCasa(guia, idioma)?.plan;
  if (plan === undefined) throw new Error('Ese plan no está en esta versión');
  return {
    nombre: nombreQueCabe(plan.titulo),
    que: { tipo: 'libros', libros: librosDelPlan(guia) },
    lecturas: lecturasDelPlan(guia),
    orden: 'seguido',
    dias: ajustes.dias,
    empieza: hoy,
    aviso: ajustes.aviso,
    grupo: null,
    dejeDe: null,
    vueltaDe: null,
    guia,
  };
}

/**
 * Empieza uno de los que se ofrecen, por el identificador de su ficha. Si ya se seguía, es ese.
 *
 * Uno de la casa va entero en el sobre: el servidor no sabe cuál es. De los de una iglesia sí ha
 * de saberlo, que los tiene él.
 */
export function empezarPlan(
  repositorio: Pick<RepositorioSeguimiento, 'empezar' | 'crearPropio'>,
  parametros: {
    readonly planId: string;
    readonly idioma: string;
    readonly hoy: string;
    readonly ajustes?: AjustesDePlan;
  },
): Promise<Inscripcion> {
  const { planId, ajustes, ...resto } = parametros;
  const guia = numeroDePlan(planId);
  return guia === null
    ? repositorio.empezar(planId, ajustes)
    : repositorio.crearPropio(
        propioDeLaCasa({ guia, ...resto, ...(ajustes === undefined ? {} : { ajustes }) }),
      );
}
