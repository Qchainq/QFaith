// El micrófono y el altavoz del teléfono.
//
// Se entregan y se reciben bytes. Grabar y escuchar pasan por un archivo sin cifrar (ver
// `temporales.ts`), y borrarlo es cosa de quien implementa esto: quien lo usa no se entera
// de dónde estaba.
//
// Una sola cosa a la vez: ponerse a grabar o a escuchar suelta lo que hubiera.

export interface Grabado {
  readonly tipo: 'audio/m4a';
  readonly contenido: Uint8Array;
  readonly segundos: number;
}

export interface Grabacion {
  /** Lo que lleva. */
  readonly segundos: () => number;
  /**
   * Falso cuando el teléfono la ha parado por su cuenta: el máximo, una llamada, un fallo.
   * No avisa de todas, así que hay que ir preguntando.
   */
  readonly sigue: () => boolean;
  /** Para, y entrega lo grabado. `null` si no dio tiempo a grabar nada. */
  readonly parar: () => Promise<Grabado | null>;
  /** Para, y no queda nada. Nunca lanza. */
  readonly descartar: () => Promise<void>;
}

export interface Avance {
  readonly segundos: number;
  readonly duracion: number;
  readonly sonando: boolean;
  /** Ha terminado, o se ha soltado. Para volver a oírlo hay que abrirlo otra vez. */
  readonly cerrada: boolean;
}

export interface Reproduccion {
  /** Lanza si ahora mismo no se puede: durante una llamada. */
  readonly reproducir: () => void;
  readonly pausar: () => void;
  readonly irA: (segundos: number) => void;
  /** Deja de sonar, y no queda copia. Se puede llamar las veces que sea. */
  readonly cerrar: () => void;
}

export interface Audio {
  /** Enseña la pregunta del teléfono si no se ha contestado todavía. */
  readonly pedirMicrofono: () => Promise<boolean>;
  readonly grabar: (maximoSegundos: number) => Promise<Grabacion>;
  readonly abrir: (
    audio: { readonly contenido: Uint8Array; readonly extension: string },
    alCambiar: (avance: Avance) => void,
  ) => Promise<Reproduccion>;
}
