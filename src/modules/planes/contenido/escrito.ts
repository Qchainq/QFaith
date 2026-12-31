// Cómo está escrito un plan de la casa: los dos idiomas juntos, y las referencias como se citan.
import type {
  Coleccion,
  CuidadoDelDia,
  MinutosDeUnDia,
  Nivel,
  ParaQuien,
  SitioDeLaAccion,
} from '../models/guia';

export interface EnCadaIdioma<T> {
  readonly es: T;
  readonly en: T;
}

export interface TextosDeUnDia {
  readonly titulo: string;
  /** Lo que sitúa el pasaje. */
  readonly texto: string;
  readonly preguntas: readonly string[];
  readonly oracion: string;
  readonly accion: string;
}

export interface DiaEscrito extends EnCadaIdioma<TextosDeUnDia> {
  readonly tipo?: 'repaso';
  /** `MAT 6:5-8`, o `MRK 1` si es el capítulo entero. Nunca el texto: ese lo pone la Biblia de cada quien. */
  readonly leer: readonly string[];
  readonly corto: string;
  readonly hondo?: readonly string[];
  readonly abre?: SitioDeLaAccion;
  readonly cuidado?: CuidadoDelDia;
}

export interface FichaEscrita extends EnCadaIdioma<{
  readonly titulo: string;
  readonly descripcion: string;
}> {
  /** No cambia nunca: es con lo que cada quien sabe qué plan sigue. Ni él, ni cuántos días tiene. */
  readonly numero: number;
  readonly clave: string;
  readonly dias: number;
  readonly coleccion: Coleccion;
  readonly nivel: Nivel;
  readonly minutos: MinutosDeUnDia;
  readonly para: readonly ParaQuien[];
  /** Los que vienen bien detrás de este, por su número. El primero, el que más. */
  readonly luego: readonly number[];
  readonly semanas: readonly EnCadaIdioma<{
    readonly titulo: string;
    readonly objetivo: string;
  }>[];
}
