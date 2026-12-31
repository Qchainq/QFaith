// Tener en el teléfono los planes que se siguen.
//
// Se baja el plan entero en cuanto se empieza, no día a día: quien lo empezó con
// wifi en casa tiene que poder leerlo en el metro (Documento 7).
import { configuracion } from '@shared/constants/configuracion';

import { guiaDe } from '../contenido/planesDeLaCasa';
import { estaViva, type Inscripcion } from '../models/plan';
import type { RepositorioCatalogoPlanes } from '../repositories/repositorioCatalogoPlanes';
import type {
  PlanGuardado,
  RepositorioPlanesGuardados,
} from '../repositories/repositorioPlanesGuardados';

export interface ParametrosTraerPlanes {
  readonly inscripciones: readonly Inscripcion[];
  readonly catalogo: Pick<RepositorioCatalogoPlanes, 'planesPorId' | 'dias'>;
  readonly guardados: RepositorioPlanesGuardados;
  readonly ahora?: () => Date;
}

/**
 * Uno a medida no está en ningún catálogo: va entero en su inscripción. Y los de la casa los
 * lleva la aplicación.
 */
export const hayQueBajarlo = (inscripcion: Inscripcion): boolean =>
  !inscripcion.esPropio && guiaDe(inscripcion) === null;

/** Un reloj que se ha atrasado daría copias del futuro, que no caducarían nunca. */
function haCaducado({ descargadoEn }: PlanGuardado, ahora: Date): boolean {
  const edad = ahora.getTime() - Date.parse(descargadoEn);
  return edad < 0 || edad > configuracion.descargas.vigenciaMs;
}

/**
 * Baja lo que falta y vuelve a pedir lo que lleva tiempo aquí.
 *
 * Lo segundo, solo de los planes que se están leyendo: es por si se ha corregido
 * algo. De uno terminado basta con lo que hay.
 *
 * Quién puede leer un plan lo decide el servidor. Si deja de publicarse, sus días
 * dejan de llegar y se van también de aquí; el título se queda, porque lo que se
 * escribió al leerlo sigue siendo de quien lo escribió.
 */
export async function traerPlanes(parametros: ParametrosTraerPlanes): Promise<void> {
  const { catalogo, guardados } = parametros;
  const inscripciones = parametros.inscripciones.filter(hayQueBajarlo);
  const ahora = (parametros.ahora ?? (() => new Date()))();

  const tengo = await guardados.listar();
  const leyendo = new Set(inscripciones.filter(estaViva).map(({ planId }) => planId));
  const porTraer = [...new Set(inscripciones.map(({ planId }) => planId))].filter((id) => {
    const copia = tengo.get(id);
    return copia === undefined || (leyendo.has(id) && haCaducado(copia, ahora));
  });
  const fichas = new Map((await catalogo.planesPorId(porTraer)).map((plan) => [plan.id, plan]));

  const fallos: unknown[] = [];
  for (const id of porTraer) {
    const plan = fichas.get(id) ?? tengo.get(id)?.plan;
    // Ya no se publica y nunca se llegó a tener: no hay nada que guardar.
    if (plan === undefined) continue;
    try {
      const dias = await catalogo.dias(id);
      await guardados.guardar({ plan, dias, descargadoEn: ahora.toISOString() });
    } catch (causa) {
      // Que uno no llegue no deja sin los demás.
      fallos.push(causa);
    }
  }
  if (fallos.length > 0) throw fallos[0];
}
