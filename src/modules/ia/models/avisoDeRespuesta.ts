// Avisar de una respuesta del Acompañante.

/** Por qué se avisa. Coincide con `ai_response_reports.reason`. */
export const MOTIVOS = ['offensive', 'harmful', 'false', 'speaks_for_god', 'other'] as const;
export type Motivo = (typeof MOTIVOS)[number];

/** Todo lo que sale del teléfono al avisar. La respuesta no está, y no es un olvido. */
export interface AvisoDeRespuesta {
  /** Lo pone el teléfono: repetir un envío que se cortó no es avisar dos veces. */
  readonly id: string;
  readonly motivo: Motivo;
  /** Con qué instrucciones contesta el Acompañante. */
  readonly version: number;
}
