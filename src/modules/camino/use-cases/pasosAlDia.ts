// Los pasos que se están recorriendo, puestos al día sin cambiarlos por otros.
import { claveDe, type Renglon } from '@modules/agenda/models/renglon';

import type { Paso } from '../models/camino';

export interface LoDeAhora {
  /** Los del camino, tal como saldrían ahora. */
  readonly pasos: readonly Paso[];
  readonly deHoy: readonly Renglon[];
  /** Lo que se acaba de tocar vale ya, sin esperar a que se guarde. */
  readonly andados: ReadonlyMap<string, 'pasado' | 'saltado'>;
}

/**
 * Una tarea que se marca deja de proponerse, y su paso ya no sale: cómo está se mira entonces en
 * la agenda.
 */
function deLaAgenda(paso: Paso, deHoy: readonly Renglon[]): Paso {
  if (!('renglon' in paso)) return paso;
  const clave = claveDe(paso.renglon);
  const renglon = deHoy.find((uno) => claveDe(uno) === clave);
  return renglon === undefined
    ? paso
    : { ...paso, renglon, hecho: paso.hecho || renglon.hecho === true };
}

export const pasosAlDia = (
  alEntrar: readonly Paso[],
  { pasos, deHoy, andados }: LoDeAhora,
): readonly Paso[] =>
  alEntrar.map((alPrincipio) => {
    const paso =
      pasos.find(({ clave }) => clave === alPrincipio.clave) ?? deLaAgenda(alPrincipio, deHoy);
    const andado = andados.get(paso.clave);
    if (andado === undefined || paso.hecho) return paso;
    return { ...paso, hecho: andado === 'pasado', saltado: andado === 'saltado' };
  });
