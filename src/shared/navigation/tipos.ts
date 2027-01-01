// Rutas tipadas. Ninguna pantalla existe si no está en el Documento 10.
import type { NavigatorScreenParams } from '@react-navigation/native';

import type { LoSenalado } from '@shared/services/notificaciones/puertoNotificaciones';

/** Qué se abre al llegar a un módulo desde fuera de él. Cada petición es otro objeto. */
export interface PorSeguir {
  /** La del registro, o la del formulario que se quedó a medias. */
  readonly clave: string;
  /** Por dónde se abre un capítulo de la Biblia. */
  readonly versiculo?: number;
  /** Se dejó a medio escribir: se abre para seguir, y no para mirarlo. */
  readonly escribir?: true;
  /** Al cerrarlo se vuelve a donde se estaba, y no a la lista del módulo. */
  readonly regresar?: true;
  /** De algo que se repite, de qué día es la vez que se quiere ver. */
  readonly dia?: string;
  /** Lo nuevo es con esta persona: se propone su nombre. */
  readonly con?: string;
  /** Lo nuevo es una tarea para hoy, y esto es lo que hay que hacer. */
  readonly tarea?: string;
  /** Lo que se anota en ella. */
  readonly notas?: string;
  /** De qué día de un plan es la acción (`claveDeDia`): al hacerla, el plan lo sabe. */
  readonly accionDe?: string;
  /** Lo nuevo es este hábito, de los que se proponen (`habitos/models/ideas`). */
  readonly idea?: string;
  /** El capítulo es de esta lectura de un plan (`claveDeDia`): al acabarlo se sigue con ella. */
  readonly lectura?: string;
}

/** Lo que no cuelga de Inicio. */
export type OtraPestana = 'Agenda' | 'Biblia' | 'Oracion';

/** La pestaña a la que se vuelve al cerrarlo, si no es de Inicio de donde se vino. */
export interface VolverA {
  readonly volverA?: OtraPestana;
}

export interface ParametrosDeEscritura extends VolverA {
  readonly porSeguir: PorSeguir;
}

/**
 * Pila del inicio. El Diario es un módulo secundario y se alcanza desde aquí,
 * no desde una pestaña propia: las pestañas son cuatro y están fijadas.
 */
export type InicioParamList = {
  Portada: undefined;
  /** «Tu camino de hoy», por dentro. `desde`: el paso que se ha tocado. */
  Camino: { readonly desde?: number } | undefined;
  /** Sobre qué se reflexiona lo dice la clave: ver `claveDeReflexion`. */
  Reflexion: ParametrosDeEscritura;
  /** Todos los módulos, por categorías. */
  Explorar: undefined;
  /** Cómo quiere cada quien que le acompañe Inicio. */
  MiInicio: undefined;
  /** Qué quiere tener a mano en Inicio: a dónde ir y qué apuntar. */
  Accesos: undefined;
  /** Se abre encima de lo que hubiera en Inicio. Si se pide desde otra pestaña, se vuelve a ella. */
  Busqueda: VolverA | undefined;
  Personas: Partial<ParametrosDeEscritura> | undefined;
  /** Lo de quien es acompañado por otra persona. */
  MiProceso: Partial<ParametrosDeEscritura> | undefined;
  Predicaciones: Partial<ParametrosDeEscritura> | undefined;
  Diario: ParametrosDeEscritura | undefined;
  Habitos: ParametrosDeEscritura | undefined;
  Metas: Partial<ParametrosDeEscritura> | undefined;
  /** También «Mayordomía», que es una parte suya. */
  Finanzas: Partial<ParametrosDeEscritura> | undefined;
  Biblioteca: undefined;
  Memorial: Partial<ParametrosDeEscritura> | undefined;
  Iglesia: Partial<ParametrosDeEscritura> | undefined;
  Sermones: ParametrosDeEscritura | undefined;
  /** `elegido`: la respuesta que ya se ha tocado, sin guardar todavía. */
  Pulso: ParametrosDeEscritura | { readonly elegido: string } | undefined;
  Planes: ParametrosDeEscritura | undefined;
  /** Habla con un modelo de IA, y lo dice. */
  Acompanante: undefined;
  PorDecidir: undefined;
  Perfil: undefined;
  /** El mismo que se abre en el Perfil, desde «Tu semana». */
  Progreso: undefined;
  /** Lo que había en un aviso de varias cosas a la misma hora. */
  VariosAvisos: { readonly junto: readonly LoSenalado[] };
  /** Desde un formulario cuyo aviso no va a sonar, que se queda abierto debajo. */
  Avisos: VolverA | undefined;
};

export type PestanasParamList = {
  Inicio: NavigatorScreenParams<InicioParamList> | undefined;
  Agenda: ParametrosDeEscritura | undefined;
  Biblia: ParametrosDeEscritura | undefined;
  Oracion: ParametrosDeEscritura | undefined;
};

export type RaizParamList = {
  Pestanas: undefined;
};
