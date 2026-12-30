// Puerto del sistema de notificaciones.
//
// Separa la política —que es toda de QFaith y se puede probar— de la API del
// sistema operativo, que no se puede ejecutar fuera de un teléfono. Es la
// misma división que entre `almacenamientoExpo` y `sistemaDeArchivosExpo`, y
// por el mismo motivo.
//
// El puerto habla de **avisos ya decididos**: cuándo suena, qué claves de
// texto lleva y a dónde va. Nunca recibe el contenido de la persona, porque
// para cuando algo llega aquí el catálogo cerrado ya eligió el texto. Un
// puerto que aceptara `titulo: string` invitaría a saltarse todo lo anterior
// desde el sitio donde más a mano está el texto de verdad.
import type { AvisoTocado } from './aperturaDeNotificacion';
import type { Ruta } from './cargaRemota';
import type { Categoria } from './politica';
import type { DiaSemana, MinutoDelDia } from './programacion';

/**
 * Permiso del sistema para mostrar notificaciones.
 *
 * `aplazado` es haber dicho que no en un teléfono que deja volver a preguntar, como Android la
 * primera vez. No es `sinDecidir`: insistir a quien ya contestó es lo que no se quiere.
 */
export const PERMISOS = ['concedido', 'denegado', 'aplazado', 'sinDecidir'] as const;
export type Permiso = (typeof PERMISOS)[number];

/** Cada cuánto lo repite el sistema. Uno semanal es siempre de un solo día. */
export type Cadencia =
  | { readonly tipo: 'diaria' }
  | { readonly tipo: 'semanal'; readonly dia: DiaSemana }
  | { readonly tipo: 'mensual'; readonly dia: number }
  | { readonly tipo: 'unica'; readonly fecha: string };

/** Algo de lo que se avisa: qué es y dónde se abre. Nunca contenido. */
export interface LoSenalado {
  /** A dónde lleva al tocarlo. De la lista cerrada. */
  readonly ruta: Ruta;
  /** Identificador opaco de la entidad, para poder abrirla. */
  readonly entidadId: string;
  readonly categoria: Categoria;
  /** De qué día es la vez de la que avisa, si es de algo que se repite. */
  readonly dia?: string | undefined;
}

/** Un aviso listo para programar. Sin texto libre: solo claves. */
export interface AvisoProgramable extends LoSenalado {
  /**
   * Identificador estable. Programar dos veces el mismo sustituye, no suma.
   */
  readonly id: string;
  readonly claveTitulo: string;
  readonly claveCuerpo: string;
  /** Hora local. El sistema la mantiene aunque cambie la hora o el país. */
  readonly minutoDelDia: MinutoDelDia;
  readonly cadencia: Cadencia;
  /** Todo de lo que avisa, si a esa hora hay más de una cosa. */
  readonly junto?: readonly LoSenalado[];
}

/** Lo que hace falta para enseñar uno de muestra: qué dice y a qué hora. */
export type AvisoDePrueba = Pick<AvisoProgramable, 'claveTitulo' | 'claveCuerpo' | 'minutoDelDia'>;

export interface PuertoNotificaciones {
  permisoActual(): Promise<Permiso>;
  /** Pide el permiso del sistema. Solo se llama tras explicar para qué. */
  pedirPermiso(): Promise<Permiso>;

  programar(aviso: AvisoProgramable): Promise<void>;
  /**
   * Hace llegar uno de muestra dentro de unos segundos, igual que los de verdad. Al tocarlo
   * se abre la aplicación y nada más.
   */
  probar(aviso: AvisoDePrueba): Promise<void>;
  cancelar(id: string): Promise<void>;
  /**
   * Los que hay programados ahora, para poder reprogramar sin duplicar. El de muestra no
   * cuenta: volver a la aplicación mientras llega lo quitaría.
   */
  programados(): Promise<readonly string[]>;
  cancelarTodos(): Promise<void>;

  /**
   * Avisa de cada aviso que se toca, también del que abrió la aplicación. Devuelve
   * cómo dejar de escuchar.
   */
  alTocar(oyente: (tocado: AvisoTocado) => void): () => void;

  /** Token de push de este dispositivo, o `null` si no hay. */
  tokenPush(): Promise<string | null>;
}

/**
 * Implementación vacía, para cuando no hay sistema debajo.
 *
 * Se usa en las pruebas de otras capas y en cualquier entorno sin
 * notificaciones. **Devuelve `denegado`, no `concedido`**: sin sistema
 * debajo, un permiso concedido haría creer a la aplicación que sus avisos
 * llegan cuando no llega ninguno, y eso es peor que no tenerlos.
 */
export const notificacionesNoDisponibles: PuertoNotificaciones = {
  permisoActual: async () => 'denegado',
  pedirPermiso: async () => 'denegado',
  programar: async () => undefined,
  probar: async () => undefined,
  cancelar: async () => undefined,
  programados: async () => [],
  cancelarTodos: async () => undefined,
  alTocar: () => () => undefined,
  tokenPush: async () => null,
};
