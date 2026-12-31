// Traer a la aplicación algo que la persona elige: una foto, un audio, un documento.
//
// Quien lo implementa entrega los bytes **y no deja copia**. Los selectores del
// sistema entregan una copia en claro dentro de la aplicación, y ahí se quedaría
// la foto que después guardamos cifrada (Documento 5: borrar los temporales).

export type DeDonde = 'fotos' | 'camara' | 'documento';

/** Para verse uno mismo no se elige un documento. */
export type DeDondeElRetrato = Exclude<DeDonde, 'documento'>;

export interface ArchivoElegido {
  readonly tipo: string;
  /** Vacío en las fotos: `IMG_0412` no le dice nada a nadie. */
  readonly nombre: string;
  /** JPEG pequeño en base64. Vacía si no es una foto. */
  readonly miniatura: string;
  readonly contenido: Uint8Array;
}

export interface QueSePuedeElegir {
  readonly tipos: readonly string[];
  readonly maximoBytes: number;
}

export interface SelectorDeArchivos {
  /**
   * Entrega lo elegido de uno en uno, según está listo. Nada, si se cierra sin elegir.
   *
   * Lo que no se puede leer no deja fuera a lo demás: se dice al final.
   */
  elegir(
    deDonde: DeDonde,
    admite: QueSePuedeElegir,
    alTener: (elegido: ArchivoElegido) => Promise<void>,
  ): Promise<void>;
}
