// El aviso que alguien se pone para un evento de su iglesia al que va a ir.
import { z } from 'zod';

import type { Evento } from '@modules/iglesia/models/iglesia';
import { MINUTOS_POR_DIA } from '@shared/services/notificaciones/programacion';

/** Con cuánto tiempo. Más no se ofrece: el día antes da para prepararse, y la hora, para salir. */
export const ANTELACIONES = ['dia', 'hora'] as const;
export type Antelacion = (typeof ANTELACIONES)[number];
export const MINUTOS_ANTES: Readonly<Record<Antelacion, number>> = {
  dia: MINUTOS_POR_DIA,
  hora: 60,
};

export const esquemaAvisoDeEvento = z.object({
  eventoId: z.string(),
  iglesiaId: z.string(),
  /** Para poder avisar sin conexión, y para notar si lo cambian de hora. */
  comienzaEn: z.string(),
  antelacion: z.enum(ANTELACIONES),
});
export type AvisoDeEvento = Readonly<z.infer<typeof esquemaAvisoDeEvento>>;

export const avisoPara = (
  { id, iglesiaId, comienzaEn }: Pick<Evento, 'id' | 'iglesiaId' | 'comienzaEn'>,
  antelacion: Antelacion,
): AvisoDeEvento => ({ eventoId: id, iglesiaId, comienzaEn, antelacion });
