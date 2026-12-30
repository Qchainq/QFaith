// Tokens del Design System (Documento 3), sacados de las láminas de `docs/diseno/`.
//
// Ningún componente define colores, tamaños ni radios por su cuenta: todo
// sale de aquí. El modo oscuro no invierte el claro, se diseña aparte.

/** De arriba abajo. Dos colores como mínimo, que es lo que pide un degradado. */
export type Degradado = readonly [string, string, ...string[]];

/**
 * El color de cada parte de la aplicación. Azul: lo que se escribe. Oliva: lo que crece.
 * Arcilla: orar y estar con otros. Dorado: lo que se guarda. Marino: lo demás.
 */
export type NombreTono = 'marino' | 'azul' | 'oliva' | 'arcilla' | 'dorado';

/**
 * Un color y lo que se pone encima, siempre juntos: el texto de una mancha solo se lee
 * sobre la suya, y es la pareja lo que comprueban las pruebas de contraste.
 */
export interface Tinte {
  readonly fondo: string;
  readonly color: string;
  /** Para lo que no lleva nada encima: un punto, una raya. Siempre con su nombre al lado. */
  readonly vivo: string;
}

/** `acento` es el del módulo en el que se está; los demás, siempre el mismo. */
export type NombreTinte =
  'acento' | 'azul' | 'marino' | 'oliva' | 'arcilla' | 'dorado' | 'neutro' | 'error';

/** La cabecera de un módulo, y todo lo que va encima de ella. */
export interface Tono {
  readonly cabecera: string;
  /** La loma del borde de abajo. */
  readonly ola: string;
  readonly sobre: string;
  readonly sobreSecundario: string;
  /** Botones y fichas, más hondos que la cabecera. */
  readonly cristal: string;
  readonly cristalBorde: string;
  /** La órbita: su línea y su punto. */
  readonly linea: string;
  readonly punto: string;
  /** La hora y la batería del teléfono, sobre esta cabecera. */
  readonly barraDeEstado: 'light' | 'dark';
}

export type NombreBoton = 'azul' | 'marino' | 'oliva' | 'arcilla' | 'dorado' | 'error';

export interface ColoresDeBoton {
  readonly degradado: Degradado;
  readonly texto: string;
  readonly sombra: string;
}

/** Los estilos de subrayado del Documento 3. */
export type EstiloSubrayadoTema = 'amarillo' | 'verde' | 'azul' | 'rosa' | 'naranja' | 'subrayado';

export interface TemaColores {
  readonly fondo: string;
  /** Tarjetas. */
  readonly fondoElevado: string;
  /** Donde se escribe o se lee largo: la pantalla entera es una hoja. */
  readonly hoja: string;
  /** Lo que tapa la pantalla cuando se pregunta o se elige algo encima. */
  readonly velo: string;
  readonly textoPrincipal: string;
  readonly textoSecundario: string;
  readonly textoTenue: string;
  /** Texto e iconos que se pueden tocar. */
  readonly acento: string;
  /** Lo elegido y lo hecho: una mancha entera, con `sobreRelleno` encima. */
  readonly relleno: string;
  readonly sobreRelleno: string;
  /** Fichas y botones redondos sin elegir. */
  readonly ficha: string;
  readonly fichaBorde: string;
  readonly fichaSombra: string;
  /** El surco de los segmentos. */
  readonly pista: string;
  readonly pistaBorde: string;
  readonly campo: string;
  readonly campoBorde: string;
  readonly espiritual: string;
  /** Las estrellas y lo que lleva dorado sobre blanco, con contorno que se distinga. */
  readonly doradoVivo: string;
  readonly doradoContorno: string;
  readonly exito: string;
  readonly advertencia: string;
  readonly error: string;
  readonly informacion: string;
  readonly separador: string;
  readonly interruptor: { readonly puesto: string; readonly quitado: string };
  /** La bola de un interruptor. Blanca en los dos temas: la lleva el sistema. */
  readonly botonDelInterruptor: string;
  /** La barra de abajo. */
  readonly barra: string;
  /** Donde el sistema no desenfoca lo que hay detrás. */
  readonly barraNitida: string;
  readonly barraBorde: string;
  readonly barraActiva: string;
  readonly tonos: Readonly<Record<NombreTono, Tono>>;
  readonly botones: Readonly<Record<NombreBoton, ColoresDeBoton>>;
  readonly tintes: Readonly<Record<NombreTinte, Tinte>>;
  readonly sombraTarjeta: string;
  /** La de muchas pequeñas, una al lado de otra: con la de una tarjeta se sumarían. */
  readonly sombraCasilla: string;
  readonly sombraFlotante: string;
  readonly subrayados: Readonly<Record<EstiloSubrayadoTema, string>>;
}

const BLANCO = '#FFFFFF';
const MARINO = '#13294F';
const AZUL = '#24508F';
const OLIVA = '#56682F';
const ARCILLA = '#B5482D';
const DORADO = '#F2B543';
/** El sol, y el punto que recorre su arco. */
const SOL = '#FFD27A';
const TINTA = '#14223D';
const TINTA_DORADA = '#3D2C0A';

const BORDE_SOBRE_COLOR = 'rgba(255, 255, 255, 0.26)';

export const coloresClaro: TemaColores = {
  fondo: '#E2E9F4',
  fondoElevado: BLANCO,
  hoja: BLANCO,
  velo: 'rgba(16, 28, 54, 0.55)',
  textoPrincipal: TINTA,
  textoSecundario: '#4B5872',
  textoTenue: '#56637E',
  acento: AZUL,
  relleno: AZUL,
  sobreRelleno: BLANCO,
  ficha: '#F9FBFF',
  fichaBorde: BLANCO,
  fichaSombra: '0px 4px 12px rgba(30, 55, 100, 0.12)',
  pista: '#F2F6FD',
  pistaBorde: BLANCO,
  campo: BLANCO,
  campoBorde: '#76839D',
  espiritual: '#F2B544',
  doradoVivo: DORADO,
  doradoContorno: '#8A6120',
  exito: '#4A5C26',
  advertencia: '#7A5410',
  error: '#A81F2D',
  informacion: AZUL,
  separador: '#D3DCEA',
  interruptor: { puesto: OLIVA, quitado: '#76839D' },
  botonDelInterruptor: BLANCO,
  barra: 'rgba(239, 245, 255, 0.90)',
  barraNitida: 'rgba(239, 245, 255, 0.97)',
  barraBorde: 'rgba(255, 255, 255, 0.95)',
  barraActiva: '#D1DDEE',
  tonos: {
    marino: {
      cabecera: MARINO,
      ola: AZUL,
      sobre: BLANCO,
      sobreSecundario: '#D8E1F0',
      cristal: '#223A63',
      cristalBorde: BORDE_SOBRE_COLOR,
      linea: 'rgba(255, 255, 255, 0.28)',
      punto: SOL,
      barraDeEstado: 'light',
    },
    azul: {
      cabecera: AZUL,
      ola: '#3563A6',
      sobre: BLANCO,
      sobreSecundario: '#DFE8F6',
      cristal: '#1C4378',
      cristalBorde: BORDE_SOBRE_COLOR,
      linea: 'rgba(255, 255, 255, 0.32)',
      punto: SOL,
      barraDeEstado: 'light',
    },
    oliva: {
      cabecera: OLIVA,
      ola: '#6A7F48',
      sobre: BLANCO,
      sobreSecundario: '#EAF0DB',
      cristal: '#435224',
      cristalBorde: BORDE_SOBRE_COLOR,
      linea: 'rgba(255, 255, 255, 0.32)',
      punto: SOL,
      barraDeEstado: 'light',
    },
    arcilla: {
      cabecera: ARCILLA,
      ola: '#90341A',
      sobre: BLANCO,
      sobreSecundario: '#FFF0EA',
      cristal: '#8C351B',
      cristalBorde: BORDE_SOBRE_COLOR,
      linea: 'rgba(255, 255, 255, 0.36)',
      punto: SOL,
      barraDeEstado: 'light',
    },
    dorado: {
      cabecera: DORADO,
      ola: '#D9992B',
      sobre: TINTA_DORADA,
      sobreSecundario: '#4C3810',
      cristal: '#DDA83D',
      cristalBorde: 'rgba(255, 255, 255, 0.34)',
      linea: 'rgba(61, 44, 10, 0.34)',
      punto: ARCILLA,
      barraDeEstado: 'dark',
    },
  },
  botones: {
    azul: {
      degradado: ['#456A9F', '#2D5793', '#375F98'],
      texto: BLANCO,
      sombra: '0px 6px 16px rgba(36, 80, 143, 0.24)',
    },
    marino: {
      degradado: ['#2F456F', '#1A3255', '#243C63'],
      texto: BLANCO,
      sombra: '0px 6px 16px rgba(19, 41, 79, 0.26)',
    },
    oliva: {
      degradado: ['#687848', OLIVA, '#606F3C'],
      texto: BLANCO,
      sombra: '0px 6px 16px rgba(74, 92, 38, 0.24)',
    },
    arcilla: {
      degradado: ['#BE573C', ARCILLA, '#B94F34'],
      texto: BLANCO,
      sombra: '0px 6px 16px rgba(150, 56, 32, 0.22)',
    },
    dorado: {
      degradado: ['#F3BF5D', '#F2B84B', '#F3BB54'],
      texto: TINTA_DORADA,
      sombra: '0px 6px 16px rgba(150, 105, 24, 0.24)',
    },
    error: {
      degradado: ['#B8323F', '#A81F2D', '#AF2834'],
      texto: BLANCO,
      sombra: '0px 6px 16px rgba(140, 24, 38, 0.22)',
    },
  },
  tintes: {
    acento: { fondo: '#D6E2F7', color: AZUL, vivo: AZUL },
    azul: { fondo: '#D6E2F7', color: AZUL, vivo: AZUL },
    marino: { fondo: '#DCE4F1', color: MARINO, vivo: MARINO },
    oliva: { fondo: '#E0E9CB', color: '#43552B', vivo: '#7C9546' },
    arcilla: { fondo: '#FAD5C6', color: '#8C351B', vivo: '#D0593B' },
    dorado: { fondo: '#FCE4B3', color: '#5C4310', vivo: DORADO },
    neutro: { fondo: '#DEE4ED', color: '#4B5872', vivo: '#7E8BA3' },
    error: { fondo: '#F9DBDC', color: '#A81F2D', vivo: '#A81F2D' },
  },
  // Contorno finísimo, sombra de contacto y sombra de ambiente. Con una sola,
  // la tarjeta parece recortada y pegada.
  sombraTarjeta: '0px 1px 2px rgba(30, 55, 100, 0.05), 0px 8px 20px rgba(30, 55, 100, 0.07)',
  sombraCasilla: '0px 1px 3px rgba(30, 55, 100, 0.1)',
  sombraFlotante: '0px 1px 2px rgba(30, 55, 100, 0.08), 0px 10px 28px rgba(30, 55, 100, 0.20)',
  // Con el texto oscuro encima, como un rotulador de verdad.
  subrayados: {
    amarillo: '#F8D586',
    verde: '#BCD79C',
    azul: '#ABC8F2',
    rosa: '#D5C0EE',
    naranja: '#F5BBA1',
    // Sin fondo: solo la línea. Para quien prefiere no teñir la página.
    subrayado: 'transparent',
  },
};

export const coloresOscuro: TemaColores = {
  fondo: '#0B1428',
  fondoElevado: '#16233F',
  hoja: '#101B33',
  velo: 'rgba(3, 7, 16, 0.68)',
  textoPrincipal: '#EEF2FA',
  textoSecundario: '#B6C2D9',
  textoTenue: '#97A5C0',
  acento: '#9DBDF2',
  relleno: '#3F6FB5',
  sobreRelleno: BLANCO,
  ficha: '#1D2C4B',
  fichaBorde: 'rgba(255, 255, 255, 0.10)',
  fichaSombra: '0px 4px 12px rgba(0, 0, 0, 0.24)',
  pista: '#131F39',
  pistaBorde: 'rgba(255, 255, 255, 0.10)',
  campo: '#111D36',
  campoBorde: '#7485A6',
  espiritual: '#F2C46B',
  doradoVivo: '#F2C46B',
  doradoContorno: '#F2C46B',
  exito: '#BFD08F',
  advertencia: '#F2C46B',
  error: '#F2A0A5',
  informacion: '#9DBDF2',
  separador: 'rgba(255, 255, 255, 0.13)',
  interruptor: { puesto: '#7A8F4B', quitado: '#61708F' },
  botonDelInterruptor: BLANCO,
  barra: 'rgba(24, 38, 68, 0.92)',
  barraNitida: 'rgba(24, 38, 68, 0.98)',
  barraBorde: 'rgba(255, 255, 255, 0.12)',
  barraActiva: '#2E4470',
  tonos: {
    marino: {
      cabecera: '#14264A',
      ola: '#1F4479',
      sobre: BLANCO,
      sobreSecundario: '#C6D2E8',
      cristal: '#22365E',
      cristalBorde: 'rgba(255, 255, 255, 0.18)',
      linea: 'rgba(255, 255, 255, 0.22)',
      punto: '#F2C46B',
      barraDeEstado: 'light',
    },
    azul: {
      cabecera: '#1F4479',
      ola: '#2A5592',
      sobre: BLANCO,
      sobreSecundario: '#D0DDF2',
      cristal: '#173561',
      cristalBorde: 'rgba(255, 255, 255, 0.18)',
      linea: 'rgba(255, 255, 255, 0.24)',
      punto: '#F2C46B',
      barraDeEstado: 'light',
    },
    oliva: {
      cabecera: '#47562A',
      ola: '#576A37',
      sobre: BLANCO,
      sobreSecundario: '#DDE5C9',
      cristal: '#37431F',
      cristalBorde: 'rgba(255, 255, 255, 0.18)',
      linea: 'rgba(255, 255, 255, 0.24)',
      punto: '#F2C46B',
      barraDeEstado: 'light',
    },
    arcilla: {
      cabecera: '#8F3B24',
      ola: '#6F2A16',
      sobre: BLANCO,
      sobreSecundario: '#F7DCD2',
      cristal: '#702B17',
      cristalBorde: 'rgba(255, 255, 255, 0.18)',
      linea: 'rgba(255, 255, 255, 0.28)',
      punto: '#F2C46B',
      barraDeEstado: 'light',
    },
    dorado: {
      cabecera: '#D09B36',
      ola: '#B4822A',
      sobre: '#2A1D05',
      sobreSecundario: '#35260A',
      cristal: '#BE8C2E',
      cristalBorde: 'rgba(255, 255, 255, 0.26)',
      linea: 'rgba(42, 29, 5, 0.38)',
      punto: '#8F3B24',
      barraDeEstado: 'dark',
    },
  },
  botones: {
    azul: {
      degradado: ['#446FAE', '#3767AC', '#3F6FB5'],
      texto: BLANCO,
      sombra: '0px 6px 18px rgba(0, 0, 0, 0.32)',
    },
    marino: {
      degradado: ['#3B5280', '#2A4070', '#334A78'],
      texto: BLANCO,
      sombra: '0px 6px 18px rgba(0, 0, 0, 0.32)',
    },
    oliva: {
      degradado: ['#667941', '#5B6D34', '#63763A'],
      texto: BLANCO,
      sombra: '0px 6px 18px rgba(0, 0, 0, 0.32)',
    },
    arcilla: {
      degradado: ['#BE573C', ARCILLA, '#B94F34'],
      texto: BLANCO,
      sombra: '0px 6px 18px rgba(0, 0, 0, 0.32)',
    },
    dorado: {
      degradado: ['#F0BD5C', '#E8AF45', '#EBB34C'],
      texto: '#2A1D05',
      sombra: '0px 6px 18px rgba(0, 0, 0, 0.32)',
    },
    error: {
      degradado: ['#B8323F', '#A81F2D', '#AF2834'],
      texto: BLANCO,
      sombra: '0px 6px 18px rgba(0, 0, 0, 0.32)',
    },
  },
  tintes: {
    acento: { fondo: '#263C66', color: '#B9D0F7', vivo: '#7FA6E6' },
    azul: { fondo: '#263C66', color: '#B9D0F7', vivo: '#7FA6E6' },
    marino: { fondo: '#2A3654', color: '#DCE6F7', vivo: '#C3D2EE' },
    oliva: { fondo: '#323D27', color: '#D0DEA8', vivo: '#A9BF6E' },
    arcilla: { fondo: '#4A2C2A', color: '#FAC1AD', vivo: '#E98A6C' },
    dorado: { fondo: '#443A22', color: '#F8D88F', vivo: '#F2C46B' },
    neutro: { fondo: '#26334F', color: '#C2CDE1', vivo: '#8C9BB8' },
    error: { fondo: '#4A2632', color: '#F9BFC3', vivo: '#F08D95' },
  },
  // De noche una sombra azulada no se ve: lo que separa es la profundidad.
  sombraTarjeta: '0px 6px 18px rgba(0, 0, 0, 0.22)',
  sombraCasilla: '0px 1px 3px rgba(0, 0, 0, 0.24)',
  sombraFlotante: '0px 12px 32px rgba(0, 0, 0, 0.50)',
  // Más hondos que de día: un amarillo entero deslumbra sobre el azul noche.
  subrayados: {
    amarillo: '#5E4C1E',
    verde: '#3C5128',
    azul: '#2B4675',
    rosa: '#4B3B6B',
    naranja: '#663C2D',
    subrayado: 'transparent',
  },
};

/**
 * Para leer de pie, a un metro y delante de la gente: lo más claro sobre lo más oscuro, o al
 * revés donde da el sol. No siguen al tema de la aplicación.
 */
export const coloresDeAtril: Readonly<Record<'oscuro' | 'claro', TemaColores>> = {
  oscuro: {
    ...coloresOscuro,
    fondo: '#04070E',
    fondoElevado: '#121B2E',
    hoja: '#04070E',
    textoPrincipal: BLANCO,
    textoSecundario: '#D5DEEE',
    textoTenue: '#BAC6DC',
    acento: '#B9D0F7',
    ficha: '#18233A',
    fichaBorde: 'rgba(255, 255, 255, 0.24)',
    separador: 'rgba(255, 255, 255, 0.26)',
  },
  claro: {
    ...coloresClaro,
    fondo: BLANCO,
    textoPrincipal: '#070D1A',
    textoSecundario: '#2C3750',
    textoTenue: '#3E4A64',
    acento: '#1B3F75',
    ficha: '#EEF3FB',
    fichaBorde: '#B9C5DA',
    separador: '#AEBBD1',
  },
};

/**
 * Los colores de los paisajes. No cambian con el tema: un amanecer es un amanecer.
 * La hora la dice la escena, no el modo del teléfono.
 */
export const escena = {
  sol: SOL,
  luna: '#FFE6B3',
  /** La de Inicio, que es «Hoy» de noche: pálida, y con sus mares, para que no parezca un sol. */
  lunaLlena: { luz: '#F4EEDF', mares: '#E3D9C1' },
  /** De lo más alto al horizonte, y a qué altura está cada color. */
  cielo: {
    amanecer: {
      colores: ['#13294F', '#234F8E', '#5E87CC', '#F9C682'],
      alturas: [0, 0.5, 0.78, 1],
    },
    manana: { colores: ['#1B3F7C', '#2E60AB', '#80A4DE', '#C2C5CA'], alturas: [0, 0.5, 0.85, 1] },
    mediodia: { colores: ['#1F4888', '#3362AD', '#8EB1EA', '#B9D0F3'], alturas: [0, 0.6, 0.88, 1] },
    atardecer: {
      colores: ['#1A2F5E', '#34508C', '#8A7BA6', '#F6CC97'],
      alturas: [0, 0.45, 0.75, 1],
    },
    anochecer: {
      colores: ['#0A1630', '#153062', '#3B62A5', '#A28386'],
      alturas: [0, 0.5, 0.87, 1],
    },
    noche: { colores: ['#0B1935', '#10234A', '#1F3F78', '#315697'], alturas: [0, 0.3, 0.75, 1] },
  },
  /** De lejos a cerca. */
  montes: {
    dia: ['#8FA9D4', '#93A679', '#6A7F48', '#43552B'],
    noche: ['#4F6CA6', '#4C6150', '#35492F', '#243420'],
  },
  camino: { dia: '#F6E3BF', noche: '#B9A98C' },
  /** Una tarjeta con paisaje: el cielo en diagonal, y hasta la mitad se escribe encima. */
  tarjeta: {
    dia: {
      colores: ['#1B3F7C', '#2F60AD', '#86A9E2'],
      alturas: [0, 0.48, 1],
      lomas: ['#7B9062', '#4F6132'],
    },
    noche: {
      colores: ['#122650', '#1B3667', '#315697'],
      alturas: [0, 0.48, 1],
      lomas: ['#3D5345', '#28392A'],
    },
  },
  arboles: { dia: ['#2F4020', '#38491F'], noche: ['#16241A', '#1B2A1C'], tronco: '#2F2415' },
  /** Las lomas de «Momento de orar». */
  lomasDeNoche: ['#23488B', '#132B58'],
  /** El camino de un plan: el cielo, las lomas y las señales de cada día. */
  sendero: {
    cielo: { colores: ['#1C417D', '#3F6BBB', '#F9CB9B'], alturas: [0, 0.72, 0.97] },
    praderas: ['#ABBB8D', '#86A161', '#6A7E48'],
    arboles: ['#33441A', '#46602E'],
    ahora: '#F2B544',
    hecho: '#33451C',
    borde: '#4F6428',
    numero: '#33451C',
  },
  piedras: {
    clara: '#4169B2',
    claraLuz: '#5B86CC',
    honda: '#163A72',
    hondaLuz: '#24518F',
    brillo: '#A9C6F2',
    /** El círculo claro de detrás, y la sombra que dejan en la loma. */
    halo: '#FFDA89',
    sombra: '#B87D1D',
  },
  iglesia: {
    pared: '#FEF4EA',
    sombra: '#F2CAB6',
    techo: '#7B2B14',
    copa: '#6E8240',
    copaSombra: '#546A2F',
    ventana: '#F2B343',
  },
  sobre: BLANCO,
  sobreSecundario: '#E3EBF8',
  /** Lo que se escribe sobre una mancha blanca, sea de día o de noche. */
  sobreBlanco: AZUL,
  /** Botones y campos sobre un paisaje: se ve lo que hay detrás, y se lee lo de encima. */
  cristal: 'rgba(24, 41, 72, 0.80)',
  /** Un día de la semana sin nada: se ve el paisaje, y su letra se lee. */
  cristalTenue: 'rgba(24, 41, 72, 0.60)',
  cristalClaro: 'rgba(255, 255, 255, 0.18)',
  cristalBorde: 'rgba(255, 255, 255, 0.42)',
  /** El borde de lo dorado, donde el cielo o los montes son casi igual de claros. */
  contornoDelSol: '#7A5410',
} as const;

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
    // Source Serif 4 para titulares y para lo que se lee despacio. Nunca una tercera.
    titular: 'Source Serif 4',
  },
  /** En grande, esta letra pide ir más junta. Solo la de los titulares. */
  entreLetras: { portada: -0.9, tituloPrincipal: -0.75, tituloSecundario: -0.4 },
  escala: {
    /** El de una bienvenida: solo, en medio de la pantalla. */
    portada: { tamano: 38, alturaLinea: 46, peso: '600' },
    tituloPrincipal: { tamano: 32, alturaLinea: 39, peso: '600' },
    tituloSecundario: { tamano: 25, alturaLinea: 32, peso: '600' },
    subtitulo: { tamano: 17, alturaLinea: 23, peso: '600' },
    boton: { tamano: 16, alturaLinea: 22, peso: '600' },
    texto: { tamano: 16, alturaLinea: 24, peso: '400' },
    // El texto bíblico: se lee seguido, y pide más aire entre renglones.
    lectura: { tamano: 20, alturaLinea: 32, peso: '400' },
    // Rótulos de campos y de secciones.
    etiqueta: { tamano: 14, alturaLinea: 20, peso: '600' },
    nota: { tamano: 14, alturaLinea: 20, peso: '400' },
    pie: { tamano: 12.5, alturaLinea: 17, peso: '400' },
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
