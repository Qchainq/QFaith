// Qué hábitos tocan hoy, para Inicio, para la agenda y para la lista de todos.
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
    if (estaTerminado(habito, hoy)) return false;

    const repeticion = repeticionDeHabito(habito);
    if (repeticion.tipo === 'diaria') return true;
    return repeticion.tipo === 'semanal'
      ? repeticion.dias.includes(diaDeLaSemana)
      : repeticion.dia === dia.getUTCDate();
  });
}

export const GRUPOS = ['hoy', 'otrosDias', 'enPausa', 'terminados'] as const;
export type Grupo = (typeof GRUPOS)[number];

/** Terminado es que llegó a la fecha que se puso, y no que se dejara. */
export const estaTerminado = ({ fechaFin }: Pick<Habito, 'fechaFin'>, hoy: string): boolean =>
  fechaFin !== null && fechaFin < hoy;

/** Los de hoy, delante. Los grupos sin ninguno no están. */
export function agruparHabitos(
  habitos: readonly Habito[],
  hoy: string,
): readonly { readonly grupo: Grupo; readonly habitos: readonly Habito[] }[] {
  const tocan = new Set(habitosDeHoy(habitos, hoy));
  const grupoDe = (habito: Habito): Grupo => {
    if (tocan.has(habito)) return 'hoy';
    if (estaTerminado(habito, hoy)) return 'terminados';
    return habito.activo ? 'otrosDias' : 'enPausa';
  };
  return GRUPOS.map((grupo) => ({
    grupo,
    habitos: habitos.filter((habito) => grupoDe(habito) === grupo),
  })).filter((uno) => uno.habitos.length > 0);
}
