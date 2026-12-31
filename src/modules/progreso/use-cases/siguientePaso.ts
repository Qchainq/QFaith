// Un paso, y solo uno: el que de verdad está más a mano.
//
// Sale de lo que la persona ya tiene. Si no hay nada que proponer no se inventa: se le invita a
// elegirlo. Nunca es algo que falte, ni corre prisa (invariante 12).
import type { MetaContada } from '@modules/metas/use-cases/avance';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import type { PorDondeVa } from '@modules/planes/models/lectura';

/** Lo que toca leer de un plan, y por dónde se va. */
export interface LecturaPorSeguir {
  /** `claveDeDia`. */
  readonly clave: string;
  readonly va: PorDondeVa;
}

export type SiguientePaso =
  /** Una meta que llega con uno más. */
  | { readonly que: 'unoMas'; readonly contada: MetaContada }
  | ({ readonly que: 'lectura' } & LecturaPorSeguir)
  | { readonly que: 'persona'; readonly quien: EnInicio }
  /** Una meta que espera su primer día. */
  | { readonly que: 'empezar'; readonly contada: MetaContada }
  | { readonly que: 'ponerMeta' }
  /** No hay nada que proponer: lo elige la persona. */
  | { readonly que: 'elegir' };

export interface LoQueSeSabe {
  /** Las que están en marcha, o `null` si no se han podido leer. */
  readonly metas: readonly MetaContada[] | null;
  /** `null` si no sigue ningún plan, o si hoy ya ha leído. */
  readonly lectura: LecturaPorSeguir | null;
  readonly personas: readonly EnInicio[];
}

const sePuedeSeguir = ({ pasoSuDia, sinOrigen, avance }: MetaContada): boolean =>
  !pasoSuDia && !sinOrigen && !avance.llego && avance.cuanto > 0;

/** Con uno más hoy, llega. Donde cada día cuenta una vez, lo de hoy no puede estar ya puesto. */
const conUnoMasLlega = ({ avance: { hecho, cuanto, unidad, hoy } }: MetaContada): boolean =>
  hecho > 0 && cuanto - hecho === 1 && !(unidad === 'dias' && hoy);

export function siguientePaso({ metas, lectura, personas }: LoQueSeSabe): SiguientePaso {
  const abiertas = (metas ?? []).filter(sePuedeSeguir);
  const casi = abiertas.find(conUnoMasLlega);
  if (casi !== undefined) return { que: 'unoMas', contada: casi };
  if (lectura !== null) return { que: 'lectura', ...lectura };
  const [quien] = personas;
  if (quien !== undefined) return { que: 'persona', quien };
  const porEmpezar = abiertas.find(({ avance }) => avance.hecho === 0);
  if (porEmpezar !== undefined) return { que: 'empezar', contada: porEmpezar };
  return { que: metas?.length === 0 ? 'ponerMeta' : 'elegir' };
}
