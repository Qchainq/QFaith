// Rutas tipadas. Ninguna pantalla existe si no está en el Documento 10.

/** Con qué formulario a medias se abre una pantalla. Cada vez es otro objeto. */
export interface ParametrosDeEscritura {
  readonly porSeguir: { readonly clave: string };
}

/**
 * Pila del inicio. El Diario es un módulo secundario y se alcanza desde aquí,
 * no desde una pestaña propia: las pestañas son cinco y están fijadas.
 */
export type InicioParamList = {
  Portada: undefined;
  Diario: ParametrosDeEscritura | undefined;
  Habitos: undefined;
  Biblioteca: undefined;
  Memorial: ParametrosDeEscritura | undefined;
  Iglesia: undefined;
  Sermones: ParametrosDeEscritura | undefined;
  Pulso: ParametrosDeEscritura | undefined;
  Planes: ParametrosDeEscritura | undefined;
  PorDecidir: undefined;
};

export type PestanasParamList = {
  Inicio: undefined;
  Biblia: ParametrosDeEscritura | undefined;
  Oracion: ParametrosDeEscritura | undefined;
  IA: undefined;
  Perfil: undefined;
};

export type RaizParamList = {
  Pestanas: undefined;
};
