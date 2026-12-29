// Tokens del Design System Liquid Glass (Documento 3).
//
// Ningún componente define colores, tamaños ni radios por su cuenta: todo
// sale de aquí. El modo oscuro no invierte el claro, se diseña aparte.
import type { DegradadoDeFondo } from '@shared/theme/degradado';

export const paleta = {
  // Azul profundo: acción principal, enlaces, estado activo.
  azul: {
    50: '#EEF3FB',
    100: '#D3E0F4',
    300: '#7FA3DC',
    500: '#2F5DA8',
    700: '#1D3E77',
    900: '#12274B',
  },
  // Verde oliva suave: hábitos, progreso, respuestas de oración.
  oliva: {
    100: '#E8EDDF',
    300: '#BFCB9E',
    500: '#8A9A5B',
    700: '#5F6B3E',
  },
  // Dorado tenue: solo detalles pequeños. Nunca brillante, nunca de fondo.
  dorado: {
    300: '#E3D3A8',
    500: '#C9AE6C',
  },
  neutro: {
    0: '#FFFFFF',
    50: '#FAF9F7', // blanco cálido
    100: '#F2F1EE',
    200: '#E4E2DD',
    400: '#A8A59E',
    // Añadido al auditar el contraste: el 400 se usaba como texto tenue y se
    // quedaba en 2,3:1 sobre el fondo claro, muy por debajo del 4,5:1 que
    // exige WCAG AA. El 400 sigue valiendo para bordes e iconos, que solo
    // necesitan 3:1; el texto usa este.
    // Se oscureció otra vez con el degradado: arriba el fondo es azulado, y ahí
    // el anterior bajaba de 4,5:1.
    500: '#696762',
    600: '#5F5C57',
    800: '#2E2C29',
    900: '#1C1B19', // negro grafito
  },
  noche: {
    700: '#16203A',
    800: '#101728',
    900: '#0A0F1C', // azul noche
  },
  // Estados. Nunca saturados; siempre acompañados de icono o texto.
  exito: { claro: '#3A754C', oscuro: '#7FBF92' },
  // El claro se oscureció al auditar el contraste: a #A8762A se quedaba en
  // 3,97:1 sobre blanco, y estos colores se usan como texto —«se guardará
  // cuando haya conexión»—, no solo como adorno.
  advertencia: { claro: '#8A6120', oscuro: '#E0B369' },
  error: { claro: '#A5484A', oscuro: '#E29193' },
  informacion: { claro: '#2F5DA8', oscuro: '#8AB0E8' },
  /**
   * Colores de subrayado bíblico.
   *
   * Van aquí y no en el módulo porque son Design System: un componente que
   * eligiera sus propios colores rompería el invariante 9.
   *
   * Son fondos translúcidos, no rellenos: el texto tiene que seguir leyéndose
   * encima, y dos subrayados superpuestos —que el esquema permite a
   * propósito— deben distinguirse igual. En oscuro son más tenues todavía,
   * porque sobre fondo noche un amarillo saturado deslumbra.
   */
  subrayado: {
    amarillo: { claro: 'rgba(224, 179, 105, 0.38)', oscuro: 'rgba(224, 179, 105, 0.28)' },
    verde: { claro: 'rgba(63, 125, 82, 0.28)', oscuro: 'rgba(127, 191, 146, 0.24)' },
    azul: { claro: 'rgba(47, 93, 168, 0.24)', oscuro: 'rgba(138, 176, 232, 0.24)' },
    rosa: { claro: 'rgba(165, 72, 74, 0.24)', oscuro: 'rgba(226, 145, 147, 0.24)' },
    naranja: { claro: 'rgba(168, 118, 42, 0.30)', oscuro: 'rgba(224, 179, 105, 0.22)' },
    // Sin fondo: solo la línea. Para quien prefiere no teñir la página.
    subrayado: { claro: 'transparent', oscuro: 'transparent' },
  },
} as const;

/**
 * Un tono y su fondo a juego, para emblemas e insignias.
 *
 * Van en pareja porque se eligen juntos: el color solo se lee sobre su fondo,
 * y es la pareja lo que comprueban las pruebas de contraste.
 */
export interface Tinte {
  readonly fondo: string;
  readonly color: string;
}

/** De arriba abajo. Dos colores como mínimo, que es lo que pide un degradado. */
export type Degradado = readonly [string, string, ...string[]];

/** Los seis estilos de subrayado del Documento 3. */
export type EstiloSubrayadoTema = keyof typeof paleta.subrayado;

/** Azul, lo de siempre; oliva, hábitos y respuestas; dorado, lo que se guarda. */
export type NombreTinte = 'acento' | 'marino' | 'oliva' | 'dorado' | 'neutro' | 'error';

export interface TemaColores {
  readonly fondo: string;
  readonly fondoElevado: string;
  readonly cristal: string;
  readonly cristalBorde: string;
  /** Más denso: por detrás de la barra pasa texto. */
  readonly cristalBarra: string;
  /** Para la barra donde el sistema no desenfoca lo que hay detrás. */
  readonly cristalBarraNitido: string;
  readonly textoPrincipal: string;
  readonly textoSecundario: string;
  readonly textoTenue: string;
  readonly acento: string;
  readonly acentoContraste: string;
  readonly secundario: string;
  readonly espiritual: string;
  readonly exito: string;
  readonly advertencia: string;
  readonly error: string;
  readonly informacion: string;
  readonly separador: string;
  /** El fondo de toda pantalla. Tan leve que se nota y no se ve. */
  readonly degradadoFondo: DegradadoDeFondo;
  /** La bola de un interruptor. Blanca en los dos temas: la lleva el sistema. */
  readonly botonDelInterruptor: string;
  readonly degradadoBoton: Degradado;
  /** La tarjeta destacada de Inicio. Una por pantalla: dos ya no destacan. */
  readonly degradadoPortada: Degradado;
  readonly sobrePortada: string;
  readonly sobrePortadaSecundario: string;
  readonly cristalPortada: string;
  readonly doradoPortada: string;
  readonly tintes: Readonly<Record<NombreTinte, Tinte>>;
  readonly sombraTarjeta: string;
  readonly sombraFlotante: string;
  readonly sombraBoton: string;
  readonly subrayados: Readonly<Record<EstiloSubrayadoTema, string>>;
}

export const coloresClaro: TemaColores = {
  fondo: paleta.neutro[50],
  fondoElevado: paleta.neutro[0],
  // El cristal es translúcido a propósito: nunca una tarjeta opaca.
  cristal: 'rgba(255, 255, 255, 0.72)',
  // El filo claro del cristal. El contorno lo dibuja la sombra, por fuera.
  cristalBorde: 'rgba(255, 255, 255, 0.90)',
  cristalBarra: 'rgba(255, 255, 255, 0.88)',
  cristalBarraNitido: 'rgba(255, 255, 255, 0.97)',
  textoPrincipal: paleta.neutro[900],
  textoSecundario: paleta.neutro[600],
  textoTenue: paleta.neutro[500],
  acento: paleta.azul[500],
  acentoContraste: paleta.neutro[0],
  secundario: paleta.oliva[500],
  espiritual: paleta.dorado[500],
  exito: paleta.exito.claro,
  advertencia: paleta.advertencia.claro,
  error: paleta.error.claro,
  informacion: paleta.informacion.claro,
  separador: 'rgba(18, 39, 75, 0.12)',
  degradadoFondo: ['#E3EBF7', '#F4F4F4', '#FAF6EE'],
  botonDelInterruptor: '#FFFFFF',
  degradadoBoton: ['#3565B4', '#274F95'],
  degradadoPortada: [paleta.azul[500], '#214888', '#142C56'],
  sobrePortada: paleta.neutro[0],
  sobrePortadaSecundario: paleta.azul[100],
  cristalPortada: 'rgba(255, 255, 255, 0.14)',
  doradoPortada: paleta.dorado[300],
  tintes: {
    acento: { fondo: '#E6EDF9', color: paleta.azul[500] },
    marino: { fondo: '#E1E6EF', color: paleta.azul[900] },
    oliva: { fondo: '#ECF0E3', color: paleta.oliva[700] },
    dorado: { fondo: '#F5EEDC', color: '#7D6226' },
    neutro: { fondo: '#EFEDE8', color: paleta.neutro[600] },
    error: { fondo: '#F8EAEA', color: paleta.error.claro },
  },
  // Contorno finísimo, sombra de contacto y sombra de ambiente. Con una sola,
  // la tarjeta parece recortada y pegada.
  sombraTarjeta:
    '0px 0px 0px 1px rgba(18, 39, 75, 0.05), 0px 1px 2px rgba(18, 39, 75, 0.04), 0px 10px 28px rgba(18, 39, 75, 0.08)',
  sombraFlotante: '0px 0px 0px 1px rgba(18, 39, 75, 0.06), 0px 12px 32px rgba(18, 39, 75, 0.18)',
  sombraBoton: '0px 6px 16px rgba(47, 93, 168, 0.28)',
  subrayados: {
    amarillo: paleta.subrayado.amarillo.claro,
    verde: paleta.subrayado.verde.claro,
    azul: paleta.subrayado.azul.claro,
    rosa: paleta.subrayado.rosa.claro,
    naranja: paleta.subrayado.naranja.claro,
    subrayado: paleta.subrayado.subrayado.claro,
  },
};

export const coloresOscuro: TemaColores = {
  fondo: paleta.noche[900],
  fondoElevado: paleta.noche[800],
  cristal: 'rgba(42, 58, 102, 0.38)',
  cristalBorde: 'rgba(255, 255, 255, 0.09)',
  cristalBarra: 'rgba(24, 34, 62, 0.92)',
  cristalBarraNitido: 'rgba(24, 34, 62, 0.97)',
  textoPrincipal: '#F1EFEA',
  textoSecundario: '#B4B1AA',
  textoTenue: '#9B9892',
  acento: '#8FB0E4',
  acentoContraste: paleta.noche[900],
  secundario: paleta.oliva[300],
  espiritual: paleta.dorado[300],
  exito: paleta.exito.oscuro,
  advertencia: paleta.advertencia.oscuro,
  error: paleta.error.oscuro,
  informacion: paleta.informacion.oscuro,
  separador: 'rgba(255, 255, 255, 0.14)',
  degradadoFondo: ['#18233F', '#0D1425', '#090D18'],
  botonDelInterruptor: '#FFFFFF',
  degradadoBoton: ['#98B7E8', '#7499D6'],
  degradadoPortada: ['#2C4D8A', '#1C3364', '#131F40'],
  sobrePortada: paleta.neutro[0],
  sobrePortadaSecundario: paleta.azul[100],
  cristalPortada: 'rgba(255, 255, 255, 0.12)',
  doradoPortada: paleta.dorado[300],
  tintes: {
    acento: { fondo: 'rgba(143, 176, 228, 0.16)', color: '#9DBBEA' },
    // De noche el azul oscuro no se vería: el que se distingue del acento es el pálido.
    marino: { fondo: 'rgba(214, 226, 245, 0.14)', color: '#DCE6F7' },
    oliva: { fondo: 'rgba(191, 203, 158, 0.15)', color: paleta.oliva[300] },
    dorado: { fondo: 'rgba(227, 211, 168, 0.14)', color: paleta.dorado[300] },
    neutro: { fondo: 'rgba(255, 255, 255, 0.09)', color: '#B4B1AA' },
    error: { fondo: 'rgba(226, 145, 147, 0.15)', color: paleta.error.oscuro },
  },
  // De noche una sombra azulada no se ve: lo que separa es la profundidad.
  sombraTarjeta: '0px 8px 24px rgba(0, 0, 0, 0.28)',
  sombraFlotante: '0px 12px 32px rgba(0, 0, 0, 0.50)',
  sombraBoton: '0px 6px 18px rgba(0, 0, 0, 0.35)',
  subrayados: {
    amarillo: paleta.subrayado.amarillo.oscuro,
    verde: paleta.subrayado.verde.oscuro,
    azul: paleta.subrayado.azul.oscuro,
    rosa: paleta.subrayado.rosa.oscuro,
    naranja: paleta.subrayado.naranja.oscuro,
    subrayado: paleta.subrayado.subrayado.oscuro,
  },
};

/** Cuadrícula de espaciado. La aplicación debe respirar. */
export const espaciado = {
  xs: 4,
  sm: 8,
  md: 16,
  ml: 20,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Nunca esquinas completamente rectas. */
export const radios = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 28,
  completo: 999,
} as const;

export const tipografia = {
  familias: {
    // Inter para todo el producto.
    texto: 'Inter',
    // Merriweather solo para títulos espirituales. Nunca una tercera familia.
    espiritual: 'Merriweather',
  },
  escala: {
    tituloPrincipal: { tamano: 30, alturaLinea: 38, peso: '700' },
    tituloSecundario: { tamano: 23, alturaLinea: 30, peso: '600' },
    subtitulo: { tamano: 17, alturaLinea: 24, peso: '600' },
    boton: { tamano: 16, alturaLinea: 22, peso: '600' },
    texto: { tamano: 16, alturaLinea: 24, peso: '400' },
    // El texto bíblico: se lee seguido, y pide más aire entre renglones.
    lectura: { tamano: 18, alturaLinea: 32, peso: '400' },
    // Rótulos de campos y de secciones.
    etiqueta: { tamano: 14, alturaLinea: 20, peso: '600' },
    nota: { tamano: 14, alturaLinea: 20, peso: '400' },
    pie: { tamano: 12, alturaLinea: 17, peso: '400' },
  },
} as const;

/** Movimiento lento, natural y elegante. Nunca rebotes exagerados. */
export const movimiento = {
  duracion: { rapida: 160, normal: 260, lenta: 420 },
  // Curva suave de entrada y salida, sin sobreimpulso.
  curva: [0.32, 0.72, 0.24, 1] as const,
} as const;

export const cristal = { intensidadDesenfoque: 24 } as const;

/** Área táctil mínima recomendada por las guías de accesibilidad. */
export const AREA_TACTIL_MINIMA = 44;
