// Rutas tipadas. Ninguna pantalla existe si no está en el Documento 10.
import type { NavigatorScreenParams } from '@react-navigation/native';

/** Qué se abre al llegar a un módulo desde fuera de él. Cada petición es otro objeto. */
export interface PorSeguir {
  /** La del registro, o la del formulario que se quedó a medias. */
  readonly clave: string;
  /** Por dónde se abre un capítulo de la Biblia. */
  readonly versiculo?: number;
  /** Al cerrarlo se vuelve a donde se estaba, y no a la lista del módulo. */
  readonly regresar?: true;
}

export interface ParametrosDeEscritura {
  readonly porSeguir: PorSeguir;
}

/**
 * Pila del inicio. El Diario es un módulo secundario y se alcanza desde aquí,
 * no desde una pestaña propia: las pestañas son cinco y están fijadas.
 */
export type InicioParamList = {
  Portada: undefined;
  /** Se abre encima de lo que hubiera en Inicio. Si se pide desde otra pestaña, se vuelve a ella. */
  Busqueda: { readonly volverA: 'Biblia' } | undefined;
  Diario: ParametrosDeEscritura | undefined;
  /** O algo a medias, o el hábito del que hablaba el aviso que se ha tocado. */
  Habitos: ParametrosDeEscritura | { readonly delAviso: string } | undefined;
  Biblioteca: undefined;
  Memorial: ParametrosDeEscritura | undefined;
  Iglesia: undefined;
  Sermones: ParametrosDeEscritura | undefined;
  Pulso: ParametrosDeEscritura | undefined;
  Planes: ParametrosDeEscritura | undefined;
  PorDecidir: undefined;
};

export type PestanasParamList = {
  Inicio: NavigatorScreenParams<InicioParamList> | undefined;
  /** `volverA`: la pestaña a la que se vuelve al cerrarlo, si no es la de Inicio. */
  Biblia: (ParametrosDeEscritura & { readonly volverA?: 'Oracion' }) | undefined;
  Oracion: ParametrosDeEscritura | undefined;
  IA: undefined;
  Perfil: undefined;
};

export type RaizParamList = {
  Pestanas: undefined;
};
