// Contrato con el servidor.
//
// El motor de sincronización habla solo con esta interfaz, nunca con
// Supabase directamente. Así la lógica se puede probar sin red y el
// proveedor se puede cambiar sin tocarla.
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import type { Metadatos, OperacionSincronizacion } from '@shared/database/tipos';

/** Cambio que el dispositivo quiere subir. */
export interface CambioSaliente {
  readonly id: string;
  readonly tipoEntidad: string;
  readonly operacion: OperacionSincronizacion;
  readonly sobre: SobreCifrado;
  readonly metadatos: Metadatos;
  /**
   * Versión sobre la que se basó este cambio. El servidor la compara con la
   * que tiene: si no coinciden, otro dispositivo escribió primero.
   */
  readonly versionBase: number;
  /**
   * La revisión que tenía esa versión.
   *
   * El número de versión no basta: lo que se purga y vuelve a subir empieza otra vez por
   * la primera, y un teléfono que llevara meses sin conexión creería que es la suya. Las
   * revisiones no se repiten nunca.
   */
  readonly revisionBase: number;
  readonly dispositivoId: string | null;
  /** Cuándo se escribió aquí, que puede ser días antes de poder subirlo. */
  readonly creadoEn: string;
}

export type ResultadoCambio =
  | {
      readonly estado: 'aceptado';
      readonly id: string;
      readonly revision: number;
      readonly version: number;
      /** Desde cuándo está en la papelera, según el reloj del servidor. */
      readonly eliminadoEn: string | null;
    }
  | {
      readonly estado: 'conflicto';
      readonly id: string;
      readonly revisionRemota: number;
      readonly versionRemota: number;
      readonly sobreRemoto: SobreCifrado;
      readonly metadatosRemotos: Metadatos;
      readonly eliminadoRemotoEn: string | null;
      readonly actualizadoRemotoEn: string | null;
    }
  | {
      /**
       * El servidor no tiene ese registro: o nunca llegó, o ya cumplió su
       * plazo en la papelera.
       */
      readonly estado: 'ausente';
      readonly id: string;
    }
  | {
      readonly estado: 'rechazado';
      readonly id: string;
      readonly motivo: string;
      readonly reintentable: boolean;
    };

/** Cambio que llega desde el servidor. */
export interface CambioEntrante {
  readonly id: string;
  readonly tipoEntidad: string;
  /** `purge`: cumplió su plazo en la papelera y ya no existe. */
  readonly operacion: OperacionSincronizacion | 'purge';
  readonly revision: number;
  readonly version: number;
  readonly sobre: SobreCifrado | null;
  readonly metadatos: Metadatos;
  readonly eliminadoEn: string | null;
  /** Cuándo se escribió y cuándo se tocó. `null` si ya no existe. */
  readonly creadoEn: string | null;
  readonly actualizadoEn: string | null;
}

/** Un dato que nombra a otro registro: el servidor no lo admite si no lo tiene. */
export interface Referencia {
  readonly columna: string;
  /** Qué es aquello que nombra. Sin él, algo que no se sincroniza: un sermón publicado. */
  readonly tipo?: string;
  /** Puede ir vacío: lo que lo nombra vale igual sin él. */
  readonly opcional?: true;
}

/**
 * Lo que va adjunto a otro registro, que el servidor guarda sin atarlo a él.
 *
 * Se borra con él, y por eso también se purga con él. Si aquel vuelve, esto también.
 */
export interface Adjuntos {
  readonly tipo: string;
  /** Las dos columnas que dicen de quién es: qué clase de cosa, y cuál. */
  readonly columnaClase: string;
  readonly columnaId: string;
  /** Cómo se llama en esa columna cada tipo de los que pueden llevarlos. */
  readonly claseDe: Readonly<Record<string, string>>;
  /**
   * Lo que hay que decir de ellos al subirlos otra vez desde cero. El archivo se fue con
   * la ficha: si siguiera constando como subido, nadie lo volvería a subir.
   */
  readonly alVolver: Metadatos;
}

/** Por qué se rechaza algo que nombra a otro registro que el servidor no tiene. */
export const FALTA_LO_QUE_NOMBRA = '23503';

export interface PuertoRemoto {
  /** Qué tiene que estar antes en el servidor, por tipo de entidad. */
  readonly referencias?: Readonly<Record<string, readonly Referencia[]>>;
  readonly adjuntos?: Adjuntos;
  /** De qué no guarda el sobre. De los demás, que vuelva vacío es que allí no lo hay. */
  readonly sinSobre?: readonly string[];
  /** Sube unos cambios, en orden, y devuelve el resultado de cada uno. */
  enviar(cambios: readonly CambioSaliente[]): Promise<readonly ResultadoCambio[]>;
  /** Descarga los cambios posteriores a una revisión. */
  descargar(parametros: {
    readonly desdeRevision: number;
    readonly limite: number;
  }): Promise<{ readonly cambios: readonly CambioEntrante[]; readonly revisionFinal: number }>;
}
