// Qué hábitos se enseñan hoy en Inicio.
//
// El día que toca es el mismo en que avisaría: dos cuentas distintas acabarían
// sonando un martes por algo que Inicio enseña los miércoles.
import { repeticionDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';

import type { Habito } from '../models/habito';

/** `hoy` es el día del teléfono, en formato `AAAA-MM-DD`. */
export function habitosDeHoy(habitos: readonly Habito[], hoy: string): readonly Habito[] {
  const dia = new Date(`${hoy}T00:00:00.000Z`);
  // Domingo es 0 para JavaScript y 7 para el resto del mundo (ISO 8601).
  const diaDeLaSemana = dia.getUTCDay() || 7;

  return habitos.filter((habito) => {
    if (!habito.activo) return false;
    if (habito.fechaInicio > hoy) return false;
    if (habito.fechaFin !== null && habito.fechaFin < hoy) return false;

    const repeticion = repeticionDeHabito(habito);
    if (repeticion.tipo === 'diaria') return true;
    return repeticion.tipo === 'semanal'
      ? repeticion.dias.includes(diaDeLaSemana)
      : repeticion.dia === dia.getUTCDate();
  });
}
