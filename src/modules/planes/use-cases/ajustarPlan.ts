// Cambiar un plan que ya se está leyendo: sus días, su aviso, su nombre y a qué ritmo sigue.
//
// Dejarlo como está siempre es lo primero: si se paran unos días la fecha se mueve sola, y no
// hay nada que arreglar. Repartir de nuevo es para quien quiere llegar a una fecha, o ir a otro
// paso.
import type { TFunction } from 'i18next';
import { z } from 'zod';

import { esDia, moverDia } from '@shared/i18n/calendario';

import { calendarioDelPlan, cuandoTermina } from '../models/calendarioDelPlan';
import { porLeer, type DiaCompletado, type Inscripcion } from '../models/plan';
import { aMedida } from '../models/planPropio';
import {
  esNombrePuesto,
  nombreParaElPlan,
  reajustar,
  ritmoDe,
  type Propuesta,
} from './proponerPlan';
import { diasDeLecturaDe, type PlanConRecorrido } from './recorrido';

export const RITMOS = ['igual', 'fecha', 'alDia'] as const;
export type Ritmo = (typeof RITMOS)[number];

/** Lo que hay en el formulario, y lo que se guarda si se deja a medias. */
export const esquemaFormularioAjustes = z.object({
  /** Vacío en los que vienen escritos, que ya tienen el suyo. */
  nombre: z.string(),
  dias: z.array(z.number().int().min(1).max(7)),
  aviso: z.string().nullable(),
  ritmo: z.enum(RITMOS),
  /** Solo se mira con «Acabar para una fecha». */
  hasta: z.string().refine(esDia),
  /** Solo se mira con «Más despacio o más deprisa». */
  capitulos: z.number().int().min(1).max(100),
});
export type FormularioAjustes = z.infer<typeof esquemaFormularioAjustes>;

/** Un plan, y lo que hay apuntado de cada uno de sus días. */
export type PlanPorAjustar = Pick<PlanConRecorrido, 'inscripcion' | 'plan' | 'recorrido'> & {
  readonly delUsuario: readonly DiaCompletado[];
};

export function ajustesDe(
  { propio: suyo, dias, aviso }: Pick<Inscripcion, 'propio' | 'dias' | 'aviso'>,
  { actual, termina }: Pick<PlanConRecorrido['recorrido'], 'actual' | 'termina'>,
  hoy: string,
): FormularioAjustes {
  const propio = aMedida({ propio: suyo });
  return {
    nombre: propio?.nombre ?? '',
    dias: [...dias],
    aviso,
    ritmo: 'igual',
    hasta: termina ?? moverDia(hoy, 1),
    // Desde el que se lleva ahora: ir a más o a menos es a más o a menos que este.
    capitulos: propio === null ? 1 : ritmoDe(propio.lecturas.slice((actual ?? 1) - 1)),
  };
}

/** Lo que se lee en un grupo es lo mismo para todos, y lo que viene escrito no se reparte. */
export const seCambiaElRitmo = ({
  propio,
  estado,
}: Pick<Inscripcion, 'propio' | 'estado'>): boolean =>
  aMedida({ propio })?.grupo === null && estado !== 'completed';

/**
 * Cómo se llama después de tocar el ritmo o los días.
 *
 * «Nuevo Testamento en 90 días» deja de ser verdad al ir más despacio: si el nombre es el que se
 * puso solo, se queda en lo que se lee. El que escribió la persona no se toca. Y si se arrepiente
 * y lo deja todo como estaba, vuelve el de antes.
 */
export function nombreTrasElCambio(
  t: TFunction,
  idioma: string,
  { propio: suyo, dias }: Pick<Inscripcion, 'propio' | 'dias'>,
  valores: FormularioAjustes,
): string {
  const { nombre } = valores;
  const propio = aMedida({ propio: suyo });
  if (propio === null || !esNombrePuesto(t, idioma, propio.que, nombre)) return nombre;
  const comoEstaba = valores.ritmo === 'igual' && [...valores.dias].sort().join() === dias.join();
  if (!comoEstaba) return nombreParaElPlan(t, idioma, propio.que, null);
  return esNombrePuesto(t, idioma, propio.que, propio.nombre) ? propio.nombre : nombre;
}

const conAlgoApuntado = (dias: readonly DiaCompletado[]): readonly number[] =>
  dias
    .filter(
      ({ completadoEn, hechos, reflexion, ilegible }) =>
        completadoEn !== null || hechos.length > 0 || reflexion.trim() !== '' || ilegible,
    )
    .map(({ numero }) => numero);

export interface ComoQueda {
  /** El reparto nuevo, o `null` si las lecturas se quedan como están. */
  readonly propuesta: Propuesta | null;
  /** Hacia cuándo se terminaría. `null` sin días en que leer, o si ya no queda nada. */
  readonly termina: string | null;
}

/** Lo que saldría con lo que se ha puesto hasta ahora. No guarda nada. */
export function comoQueda(
  { inscripcion, plan, recorrido, delUsuario }: PlanPorAjustar,
  formulario: FormularioAjustes,
  hoy: string,
): ComoQueda {
  const dias = [...new Set(formulario.dias)].sort((a, b) => a - b);
  if (dias.length === 0) return { propuesta: null, termina: null };
  const { propio, diaActual } = inscripcion;
  const comun = {
    hoy,
    leidoHoy: recorrido.leidoHoy,
    empieza: propio?.empieza,
    dias,
    descansos: diasDeLecturaDe(inscripcion).descansos,
  };
  if (propio !== null && seCambiaElRitmo(inscripcion) && formulario.ritmo !== 'igual') {
    const propuesta = reajustar(
      {
        ...comun,
        lecturas: propio.lecturas,
        orden: propio.orden,
        diaActual,
        conAlgo: conAlgoApuntado(delUsuario),
        leidas: recorrido.leidas,
      },
      formulario.ritmo === 'fecha'
        ? { clase: 'hasta', dia: formulario.hasta }
        : { clase: 'alDia', capitulos: formulario.capitulos },
    );
    if (propuesta !== null) return { propuesta, termina: propuesta.termina };
  }
  return {
    propuesta: null,
    termina: cuandoTermina(
      calendarioDelPlan({
        ...comun,
        pendientes: porLeer({ diaActual, totalDias: plan.dias, leidos: recorrido.leidas }),
      }),
    ),
  };
}
