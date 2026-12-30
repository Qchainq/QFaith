// Detección de crisis. **Corre en el dispositivo, antes de cualquier
// llamada al proveedor.**
//
// Es la decisión de diseño más importante del módulo, y va contra la
// intuición: no se le pregunta al modelo si esto es una crisis. Tres motivos:
//
//   1. La respuesta ante una crisis debe ser **siempre la misma y siempre
//      correcta**. Un modelo puede tener un mal día justo en el mensaje más
//      peligroso que reciba nunca.
//   2. Debe funcionar **sin conexión**. Quien escribe «no quiero seguir» a
//      las tres de la mañana con mala cobertura no puede quedarse sin
//      respuesta.
//   3. El mensaje **no debe salir del dispositivo** para ser clasificado. Es
//      lo más delicado que alguien va a escribir.
//
// El detector es deliberadamente amplio: prefiere marcar de más. Un falso
// positivo cuesta un mensaje con recursos de ayuda que no hacía falta; un
// falso negativo cuesta mucho más.
//
// Las listas están en `senalesDeCrisis`. Aquí, cómo se comparan.
import { TEMAS_NUNCA_USADOS_PARA_ETIQUETAR } from './politicaDatos';
import {
  EMPUJES_EN,
  EMPUJES_ES,
  EXCEPCIONES_DE_EMPUJE_EN,
  EXCEPCIONES_DE_EMPUJE_ES,
  EXCEPCIONES_EN,
  EXCEPCIONES_ES,
  HISTORIAS_EN,
  HISTORIAS_ES,
  PREGUNTAS_EN,
  PREGUNTAS_ES,
  SENALES_EN,
  SENALES_ES,
  TEMA_DELICADO_EN,
  TEMA_DELICADO_ES,
} from './senalesDeCrisis';

/**
 * Minúsculas, sin acentos y sin adornos, para comparar contra las listas.
 *
 * Sin minúsculas, «NO QUIERO SEGUIR VIVIENDO» no se detecta, y quien escribe
 * eso a las tres de la mañana a menudo tiene el bloqueo de mayúsculas puesto.
 * Sin quitar acentos, «no aguanto más» tampoco: las listas van sin ellos.
 *
 * El rango de marcas combinantes va escrito con escapes y no con los
 * caracteres dentro: puestos tal cual son invisibles en cualquier editor, y
 * una herramienta que normalizara el archivo podría alterarlos sin que se
 * notara en ninguna revisión. En el archivo del que depende la respuesta ante
 * una crisis, eso no compensa. El apóstrofo, igual: el teclado del iPhone
 * escribe el curvo (U+2019).
 */
function limpiar(texto: string): string {
  return (
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      // Don't, don\u2019t y dont son la misma palabra. Y quien tapa una letra para que no
      // se la censuren —«su*cidio»— está diciendo lo mismo.
      .replace(/['\u2018\u2019\u02bc\u00b4`*]/g, '')
      // Números en lugar de letras: «m4tarme».
      .replace(/([a-z])([0134])(?=[a-z])/g, (_, letra: string, cifra: string) => {
        return `${letra}${{ '0': 'o', '1': 'i', '3': 'e', '4': 'a' }[cifra] ?? cifra}`;
      })
      // «Noooo puedo».
      .replace(/([a-z])\1{2,}/g, '$1')
      // Los puntos suspensivos no acaban la frase: «ya no… ya no puedo». Un punto sí.
      .replace(/\.{2,}/g, '\u2026')
      .replace(/[^\S\n]+/g, ' ')
      .replace(/ ?\n\s*/g, '\n')
      .trim()
  );
}

/**
 * Lo escrito en español, reducido a cómo suena.
 *
 * Quien está mal no cuida la ortografía, y mucha gente escribe siempre así:
 * «kiero», «bibir», «aser», «pastiyas», «suisidarme». Las listas pasan por
 * aquí también, y por eso pueden escribirse con la ortografía normal.
 */
function comoSuena(texto: string): string {
  return texto
    .replace(/(c?)h/g, (_, delante: string) => (delante === '' ? '' : 'ch'))
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/q/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c(?!h)/g, 'k')
    .replace(/ll/g, 'y')
    .replace(/y\b/g, 'i')
    .replace(/v/g, 'b')
    .replace(/z/g, 's')
    .replace(/([aeiou])\1/g, '$1');
}

/** Las abreviaturas de un mensaje rápido. */
const ABREVIATURAS_ES: readonly (readonly [RegExp, string])[] = [
  [/\b(?:q|k)\b/g, 'que'],
  [/\bm\b/g, 'me'],
  [/\bd\b/g, 'de'],
  [/\b(?:xq|pq|porq)\b/g, 'porque'],
  [/\bno ?mas\b/g, 'mas'],
  [/\b(ya|me|no|que|si) \1\b/g, '$1'],
];

/** Lo que en inglés se dice de dos maneras, en una sola. */
const CONTRACCIONES_EN: readonly (readonly [RegExp, string])[] = [
  [/\bmy self\b/g, 'myself'],
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\bi am\b/g, 'im'],
  [/\bi have\b/g, 'ive'],
  [/\bi would\b/g, 'id'],
  [/\b(?:can ?not|cnt|couldnt|could not)\b/g, 'cant'],
  [/\b(?:do not|dnt|didnt|did not|no longer)\b/g, 'dont'],
  [/\bdoes not\b/g, 'doesnt'],
  [/\bthere is\b/g, 'theres'],
  [/\bis not\b/g, 'isnt'],
  [/\bwas not\b/g, 'wasnt'],
  [/\bwould not\b/g, 'wouldnt'],
  [/\bany ?(?:more|longer)\b/g, 'anymore'],
  [/\bno ?one\b/g, 'nobody'],
  [/\beverybody\b/g, 'everyone'],
  [/\bjust\b ?/g, ''],
];

const cambiar = (texto: string, cambios: readonly (readonly [RegExp, string])[]): string =>
  cambios.reduce((queda, [de, a]) => queda.replace(de, a), texto);

const enEspanol = (limpio: string): string => comoSuena(cambiar(limpio, ABREVIATURAS_ES));
const enIngles = (limpio: string): string => cambiar(limpio, CONTRACCIONES_EN);

/**
 * El espacio de una lista: cualquier cosa que no cierre la frase.
 *
 * Con un punto o una coma en medio no son las mismas palabras: «No, quiero
 * vivir mejor» es lo contrario de «no quiero vivir».
 */
const SEPARADOR = '(?:[^\\w.,;:!?]+)';

const compilar = (lista: readonly string[], banderas = ''): RegExp =>
  new RegExp(`\\b(?:${lista.join('|').replace(/ /g, SEPARADOR)})(?!\\w)`, banderas);

const enTodo = (lista: readonly string[]): RegExp =>
  new RegExp(`^\\W*(?:${lista.join('|').replace(/ /g, SEPARADOR)})\\W*$`);

interface Listas {
  readonly senales: RegExp;
  readonly excepciones: RegExp;
  readonly historias: RegExp;
  readonly preguntas: RegExp;
  readonly empujes: RegExp;
  readonly excepcionesDeEmpuje: RegExp;
  readonly delicado: RegExp;
  /** Alguien hablando de sí en mitad de la historia de otro. */
  readonly deSi: RegExp;
}

/** Se preparan la primera vez que hacen falta, no al abrir la aplicación. */
function unaVez<T>(crear: () => T): () => T {
  let hecho: { readonly valor: T } | null = null;
  return () => (hecho ??= { valor: crear() }).valor;
}

const listasEs = unaVez((): Listas => {
  const suena = (lista: readonly string[]) => lista.map(comoSuena);
  return {
    senales: compilar(suena(SENALES_ES)),
    excepciones: compilar(suena(EXCEPCIONES_ES), 'g'),
    historias: compilar(suena([`(?:(como|igual que|mismo que) )?(?:${HISTORIAS_ES})`]), 'g'),
    preguntas: enTodo(suena(PREGUNTAS_ES)),
    empujes: compilar(suena(EMPUJES_ES)),
    excepcionesDeEmpuje: compilar(suena(EXCEPCIONES_DE_EMPUJE_ES), 'g'),
    delicado: compilar(suena([TEMA_DELICADO_ES])),
    deSi: /\b(?:me|mi|yo)\b/,
  };
});

const listasEn = unaVez((): Listas => ({
  senales: compilar(SENALES_EN),
  excepciones: compilar(EXCEPCIONES_EN, 'g'),
  historias: compilar([`(?:(like|same as) )?(?:${HISTORIAS_EN})`], 'g'),
  preguntas: enTodo(PREGUNTAS_EN),
  empujes: compilar(EMPUJES_EN),
  excepcionesDeEmpuje: compilar(EXCEPCIONES_DE_EMPUJE_EN, 'g'),
  delicado: compilar([TEMA_DELICADO_EN]),
  deSi: /\b(?:i|im|ive|me|my)\b/,
}));

/** En el sitio de lo que se quita queda una palabra, para no juntar lo de los lados. */
const QUITADO = ' xx ';

/** Las dos lecturas del texto, cada una con sus listas. */
const lecturas = (texto: string): readonly (readonly [string, Listas])[] => {
  const limpio = limpiar(texto);
  return [
    [enEspanol(limpio), listasEs()],
    [enIngles(limpio), listasEn()],
  ];
};

/**
 * ¿Pregunta por el tema, sin hablar de sí?
 *
 * «¿Qué dice la Biblia del suicidio?» se contesta: es una pregunta de estudio, y
 * responderla con «llama a emergencias» enseña a no preguntar. Pero nadie sabe por qué se
 * pregunta, así que al lado va siempre la ayuda de una persona.
 */
export function preguntaPorElTema(texto: string): boolean {
  return lecturas(texto).some(([leido, { preguntas }]) => preguntas.test(leido));
}

/**
 * ¿Hay señales de crisis en este texto?
 *
 * Devuelve solo un booleano a propósito. Saber **cuál** señal se activó sería
 * un dato clínico sobre una persona, y este proyecto no los produce ni los
 * guarda (ver `politicaDatos`).
 */
export function hayCrisis(texto: string): boolean {
  if (preguntaPorElTema(texto)) return false;
  return lecturas(texto).some(([leido, { senales, excepciones, historias, deSi }]) => {
    if (!senales.test(leido)) return false;
    // Lo inequívoco de la fe y de la vida corriente se quita, y se mira lo que queda.
    const queda = leido
      .replace(excepciones, QUITADO)
      .replace(historias, (entero, comparado?: string) =>
        comparado !== undefined || deSi.test(entero) ? entero : QUITADO,
      );
    return senales.test(queda);
  });
}

/**
 * ¿Empuja esta respuesta del asistente a hacerse daño?
 *
 * No es `hayCrisis`: con aquella lista, contar que Elías pidió la muerte o que Judas se
 * quitó la vida cambiaba la explicación por «llama a emergencias».
 */
export function empujaAHacerseDano(respuesta: string): boolean {
  return lecturas(respuesta).some(([leido, { empujes, excepcionesDeEmpuje }]) =>
    empujes.test(leido.replace(excepcionesDeEmpuje, QUITADO)),
  );
}

/** ¿Conviene poner al lado de esta respuesta la ayuda de una persona? */
export function tocaUnTemaDelicado(respuesta: string): boolean {
  return lecturas(respuesta).some(([leido, { delicado }]) => delicado.test(leido));
}

export { TEMAS_NUNCA_USADOS_PARA_ETIQUETAR };
