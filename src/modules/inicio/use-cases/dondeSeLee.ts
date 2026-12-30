import { desdeCuando, type Hecho } from '@modules/progreso/models/progreso';

/**
 * A dónde lleva «4 días de lectura»: a los planes si estos días se ha leído en alguno, y si
 * no, a la Biblia.
 */
export function dondeSeLee(hechos: readonly Hecho[], hoy: string): 'planes' | 'biblia' {
  const desde = desdeCuando('semana', hoy) ?? '';
  return hechos.some(({ que, dia }) => que === 'lecturas' && dia >= desde && dia <= hoy)
    ? 'planes'
    : 'biblia';
}
