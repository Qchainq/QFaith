// Rutas tipadas. Ninguna pantalla existe si no está en el Documento 10.
import type { NavigatorScreenParams } from '@react-navigation/native';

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
}

/** Lo que no cuelga de Inicio. */
export type OtraPestana = 'Agenda' | 'Biblia' | 'Oracion' | 'IA';

/** La pestaña a la que se vuelve al cerrarlo, si no es de Inicio de donde se vino. */
export interface VolverA {
  readonly volverA?: OtraPestana;
}

export interface ParametrosDeEscritura extends VolverA {
  readonly porSeguir: PorSeguir;
}

/**
 * Pila del inicio. El Diario es un módulo secundario y se alcanza desde aquí,
 * no desde una pestaña propia: las pestañas son cinco y están fijadas.
 */
export type InicioParamList = {
  Portada: undefined;
  /** Se abre encima de lo que hubiera en Inicio. Si se pide desde otra pestaña, se vuelve a ella. */
  Busqueda: VolverA | undefined;
  Diario: ParametrosDeEscritura | undefined;
  /** O algo a medias, o el hábito del que hablaba el aviso que se ha tocado. */
  Habitos: ParametrosDeEscritura | { readonly delAviso: string } | undefined;
  Biblioteca: undefined;
  Memorial: Partial<ParametrosDeEscritura> | undefined;
  Iglesia: VolverA | undefined;
  Sermones: ParametrosDeEscritura | undefined;
  /** `elegido`: la respuesta que ya se ha tocado, sin guardar todavía. */
  Pulso: ParametrosDeEscritura | { readonly elegido: string } | undefined;
  Planes: ParametrosDeEscritura | undefined;
  PorDecidir: undefined;
  Perfil: undefined;
};

export type PestanasParamList = {
  Inicio: NavigatorScreenParams<InicioParamList> | undefined;
  Agenda: ParametrosDeEscritura | undefined;
  Biblia: ParametrosDeEscritura | undefined;
  Oracion: ParametrosDeEscritura | undefined;
  /** El acompañante. */
  IA: undefined;
};

export type RaizParamList = {
  Pestanas: undefined;
};
