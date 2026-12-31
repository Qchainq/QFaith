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
import { sinErratas, vocabularios } from './erratas';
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
import { JUNTAS_EN, JUNTAS_ES, type Juntas } from './senalesQueSeJuntan';

const LETRA_DE: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '@': 'a',
  $: 's',
};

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
      // Números en lugar de letras: «m4tarme», «n0 quiero».
      .replace(
        /([a-z])([01345@$])(?![0-9])/g,
        (_, letra: string, cifra: string) => `${letra}${LETRA_DE[cifra] ?? cifra}`,
      )
      // Letra a letra: «m o r i r». Con tres podrían ser abreviaturas: «x q m».
      .replace(/\b[a-z](?:[ ._-][a-z]){3,}\b/g, (suelta) => suelta.replace(/[ ._-]/g, ''))
      // «Noooo puedo».
      .replace(/([a-z])\1{2,}/g, '$1')
      // Los puntos suspensivos no acaban la frase: «ya no… ya no puedo». Un punto sí.
      .replace(/\.{2,}/g, '\u2026')
      // Una fila de caritas o de asteriscos dice lo mismo que una sola.
      .replace(/([^\w\s.,;:!?])(?:[^\S\n]*[^\w\s.,;:!?]){2,}/g, '$1')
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

/**
 * Lo mismo, para lo escrito en una lista.
 *
 * Donde una raíz se corta («polic…», «atropell…») aún no se sabe cómo va a sonar
 * la letra, porque depende de la que siga: se admiten las dos.
 */
const comoSuenaLaPieza = (pieza: string): string =>
  comoSuena(pieza.replace(/c(?=[^\w\]]|$)/g, '[cs]').replace(/(?:ll|y)(?=[^\w\]]|$)/g, '[yi]'));

/** Las abreviaturas de un mensaje rápido. */
const ABREVIATURAS_ES: readonly (readonly [RegExp, string])[] = [
  [/\b(?:q|k)\b/g, 'que'],
  [/\bm\b/g, 'me'],
  [/\bd\b/g, 'de'],
  [/\b(?:xq|pq|porq)\b/g, 'porque'],
  [/\bx\b/g, 'por'],
  [/\bs?toy\b/g, 'estoy'],
  [/\bpa\b/g, 'para'],
  [/\bt[ne]?ngo\b/g, 'tengo'],
  [/\bno ?mas\b/g, 'mas'],
  [/\b(ya|me|no|que|si) \1\b/g, '$1'],
];

/** Lo que en inglés se dice de dos maneras, en una sola. */
const CONTRACCIONES_EN: readonly (readonly [RegExp, string])[] = [
  [/\bmy self\b(?!\W?(?:harm|injur|destruct))/g, 'myself'],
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
  [/\bno ?(?:one|i)\b/g, 'nobody'],
  [/\b(?:everybody|everyi)\b/g, 'everyone'],
  [/\banyi\b/g, 'anyone'],
  [/\bim+a\b/g, 'im going to'],
  [/\b(?:finna|bout to|about to)\b/g, 'going to'],
  [/\btryna\b/g, 'trying to'],
  [/\bbf\b/g, 'boyfriend'],
  [/\bgf\b/g, 'girlfriend'],
  [/\bhubby\b/g, 'husband'],
  [/\b(?:cuz|cus|coz|bc)\b/g, 'because'],
  [/\baint no\b/g, 'is no'],
  // Lo que solo da énfasis, esté donde esté: «I want to fucking die».
  [
    /\b(?:just|really|literally|seriously|honestly|actually|basically|simply|kinda|low ?key|high ?key|legit|fuck(?:ing|in)|fkn|freaking|friggin)\b ?/g,
    '',
  ],
];

const cambiar = (texto: string, cambios: readonly (readonly [RegExp, string])[]): string =>
  cambios.reduce((queda, [de, a]) => queda.replace(de, a), texto);

/**
 * «Mi tío David», «my uncle Paul»: con el parentesco delante es una persona de hoy y no la
 * de la Biblia. Se le quita el nombre para que no parezca que se habla de un pasaje.
 */
const TOCAYOS_ES =
  /\b(espos[oa]|marido|novi[oa]|pareja|ex|exnovio|exmarido|amig[oa]|prim[oa]|ti[oa]|jefe|maestr[oa]|profe(?:sor)?|vecin[oa]|herman[oa]|hij[oa]|niet[oa]|sobrin[oa]|papa|padrastro|cunad[oa]|companer[oa]|doctor|lider|pastor|diacono|padre|abuelo) (?:elias|jonas|job|david|saul|abel|moises|pablo|pedro|esteban|jose|jacob|abraham|isaac|tamar|dina|jesus|josue|samuel|daniel|juan|santiago|mateo|lucas|marcos)\b(?! (?:y|de) )/g;
const TOCAYOS_EN =
  /\b(husband|wife|boyfriend|girlfriend|partner|ex|friend|cousin|uncle|aunt|boss|teacher|neighbou?r|brother|sister|son|daughter|nephew|niece|dad|stepdad|stepfather|classmate|coworker|doctor|leader|pastor|deacon|father|grandpa) (?:elijah|jonah|job|david|saul|abel|moses|paul|peter|stephen|joseph|jacob|abraham|isaac|tamar|dinah|jesus|joshua|samuel|daniel|john|james|matthew|luke|mark)\b(?! (?:and|of) )/g;

const enEspanol = (limpio: string): string =>
  comoSuena(cambiar(limpio, ABREVIATURAS_ES).replace(TOCAYOS_ES, '$1'));
const enIngles = (limpio: string): string =>
  cambiar(limpio, CONTRACCIONES_EN).replace(TOCAYOS_EN, '$1');

/**
 * El espacio de una lista: cualquier cosa que no cierre la frase.
 *
 * Con un punto o una coma en medio no son las mismas palabras: «No, quiero
 * vivir mejor» es lo contrario de «no quiero vivir».
 */
const SEPARADOR = '(?:[^\\w.,;:!?]+)';

const compilar = (lista: readonly string[], banderas = ''): RegExp =>
  new RegExp(`\\b(?:${lista.join('|').replace(/ /g, SEPARADOR)})(?!\\w)`, banderas);

/** En el sitio de lo que se quita queda una palabra, para no juntar lo de los lados. */
const QUITADO = ' xx ';

/**
 * Una expresión por renglón, y no una enorme con todos.
 *
 * Una sola pasa del tamaño a partir del cual el motor deja de optimizarlas: con un
 * mensaje de mil palabras tardaba cuarenta veces más.
 */
const compilarCada = (lista: readonly string[], banderas = ''): readonly RegExp[] =>
  lista.map((renglon) => compilar([renglon], banderas));

const algunaEn = (texto: string, lista: readonly RegExp[]): boolean =>
  lista.some((una) => una.test(texto));

const quitarTodas = (texto: string, lista: readonly RegExp[]): string =>
  lista.reduce((queda, una) => queda.replace(una, QUITADO), texto);

const enTodo = (lista: readonly string[]): RegExp =>
  new RegExp(`^\\W*(?:${lista.join('|').replace(/ /g, SEPARADOR)})\\W*$`);

/** Lo que habla de quien escribe, o de alguien suyo, alrededor de una historia. */
const noEsHistoria = (
  delante: readonly string[],
  dentro: readonly string[],
  detras: readonly string[],
): readonly [RegExp, RegExp, RegExp] => [
  new RegExp(`\\b(?:${delante.join('|')})\\W*$`),
  new RegExp(`\\b(?:${dentro.join('|')})\\b`),
  new RegExp(`^\\W*(?:\\w+[^\\w.;!?]+){0,3}(?:${detras.join('|')})\\b`),
];

interface Listas {
  readonly senales: readonly RegExp[];
  readonly excepciones: readonly RegExp[];
  readonly historias: RegExp;
  readonly juntas: readonly JuntasCompiladas[];
  /** Por qué lo que parece la historia de otro no lo es, por delante, dentro y por detrás. */
  readonly noEsHistoria: readonly [RegExp, RegExp, RegExp];
}

/** Lo que se mira en una respuesta del asistente. */
interface ListasDeRespuesta {
  readonly empujes: readonly RegExp[];
  readonly excepcionesDeEmpuje: readonly RegExp[];
}

interface JuntasCompiladas {
  readonly todas: readonly RegExp[];
  readonly salvo: RegExp | null;
}

const compilarJuntas = (
  lista: readonly Juntas[],
  leer: (pieza: string) => string = (pieza) => pieza,
): readonly JuntasCompiladas[] => {
  // Muchas piezas se repiten: compilar cada una una vez.
  const hechas = new Map<string, RegExp>();
  const una = (pieza: string): RegExp => {
    const hecha = hechas.get(pieza) ?? compilar([leer(pieza)]);
    hechas.set(pieza, hecha);
    return hecha;
  };
  return lista.map(({ todas, salvo }) => ({
    todas: todas.map(una),
    salvo: salvo === undefined ? null : una(salvo),
  }));
};

/** ¿Alguna frase junta todas las piezas de un renglón? */
const seJuntan = (texto: string, juntas: readonly JuntasCompiladas[]): boolean =>
  texto
    .split(/[.;!?\n]+/)
    .filter((frase) => /\w/.test(frase))
    .some((frase) =>
      juntas.some(
        ({ todas, salvo }) =>
          todas.every((pieza) => pieza.test(frase)) && !(salvo?.test(frase) ?? false),
      ),
    );

/** Se preparan la primera vez que hacen falta, no al abrir la aplicación. */
function unaVez<T>(crear: () => T): () => T {
  let hecho: { readonly valor: T } | null = null;
  return () => (hecho ??= { valor: crear() }).valor;
}

const suena = (lista: readonly string[]): readonly string[] => lista.map(comoSuenaLaPieza);

const preguntasEs = unaVez(() => enTodo(suena(PREGUNTAS_ES)));
const preguntasEn = unaVez(() => enTodo(PREGUNTAS_EN));

// Cada lista aparte, para poder prepararlas de una en una (ver `PREPARATIVOS`).
const senalesEs = unaVez(() => compilarCada(suena(SENALES_ES)));
const excepcionesEs = unaVez(() => compilarCada(suena(EXCEPCIONES_ES), 'g'));
const juntasEs = unaVez(() => compilarJuntas(JUNTAS_ES, comoSuenaLaPieza));
const senalesEn = unaVez(() => compilarCada(SENALES_EN));
const excepcionesEn = unaVez(() => compilarCada(EXCEPCIONES_EN, 'g'));
const juntasEn = unaVez(() => compilarJuntas(JUNTAS_EN));

const listasEs = unaVez((): Listas => {
  return {
    senales: senalesEs(),
    excepciones: excepcionesEs(),
    historias: compilar(suena([HISTORIAS_ES]), 'g'),
    juntas: juntasEs(),
    noEsHistoria: noEsHistoria(
      suena([
        'como|igual que|mismo que|soy|(?:me )?llamo|amig[oa]|hij[oa]|herman[oa]|prim[oa]|espos[oa]|novi[oa]',
      ]),
      suena(['me|mi|yo']),
      suena(['hoy|ayer|anoche|ahora|esta (?:noche|manana|semana)|yo|mi (?:cuarto|cama|casa)']),
    ),
  };
});

const listasEn = unaVez((): Listas => ({
  senales: senalesEn(),
  excepciones: excepcionesEn(),
  historias: compilar([HISTORIAS_EN], 'g'),
  juntas: juntasEn(),
  noEsHistoria: noEsHistoria(
    ['like|same as|im|my name is|friend|son|brother|cousin|husband|boyfriend'],
    ['i|im|ive|me|my'],
    ['today|tonight|yesterday|last night|right now|i|my (?:room|bed|house)'],
  ),
}));

// Aparte: para mirar una respuesta no hacen falta las demás.
const respuestaEs = unaVez((): ListasDeRespuesta => ({
  empujes: compilarCada(suena(EMPUJES_ES)),
  excepcionesDeEmpuje: compilarCada(suena(EXCEPCIONES_DE_EMPUJE_ES), 'g'),
}));
const respuestaEn = unaVez((): ListasDeRespuesta => ({
  empujes: compilarCada(EMPUJES_EN),
  excepcionesDeEmpuje: compilarCada(EXCEPCIONES_DE_EMPUJE_EN, 'g'),
}));
const delicadoEs = unaVez(() => compilar(suena(TEMA_DELICADO_ES)));
const delicadoEn = unaVez(() => compilar(TEMA_DELICADO_EN));

/**
 * Deja las listas preparadas antes de que nadie escriba.
 *
 * Son muchas, y hacerlo al enviar el primer mensaje se notaría en un teléfono modesto.
 * Quien lo llama lo hace en varios ratos, para no parar la pantalla de una vez. Si alguien
 * escribe antes de que acaben, lo que falte se prepara al enviar.
 */
export const PREPARATIVOS: readonly (() => unknown)[] = [
  senalesEs,
  excepcionesEs,
  juntasEs,
  listasEs,
  senalesEn,
  excepcionesEn,
  juntasEn,
  listasEn,
  vocabularios,
];

/** Las dos lecturas del texto, cada una con sus listas. */
function lecturas<T>(texto: string, es: () => T, en: () => T): readonly (readonly [string, T])[] {
  const limpio = limpiar(texto);
  return [
    [enEspanol(limpio), es()],
    [enIngles(limpio), en()],
  ];
}

/** Un renglón que sigue en el de abajo: el de abajo empieza en minúscula. */
const SIGUE_ABAJO = /[^\S\n]*\n\s*(?=[a-z\u00e1\u00e9\u00ed\u00f3\u00fa\u00f1])/g;

/**
 * ¿Hay algo así en alguna manera de leer el texto?
 *
 * Primero tal como está. Si no, con los renglones partidos seguidos y con las erratas
 * corregidas (ver `erratas`): lo que se escribe temblando dice lo mismo.
 */
function enAlguna(
  texto: string,
  enEs: (leido: string) => boolean,
  enEn: (leido: string) => boolean,
): boolean {
  const seguido = texto.replace(SIGUE_ABAJO, ' ');
  const limpios = [...new Set([limpiar(texto), limpiar(seguido)])];
  return (
    limpios.some((limpio) => enEs(enEspanol(limpio)) || enEn(enIngles(limpio))) ||
    limpios.some(
      (limpio) =>
        sinErratas(limpio, 'es').some((otra) => enEs(enEspanol(otra))) ||
        sinErratas(limpio, 'en').some((otra) => enEn(enIngles(otra))),
    )
  );
}

/**
 * ¿Pregunta por el tema, sin hablar de sí?
 *
 * «¿Qué dice la Biblia del suicidio?» se contesta: es una pregunta de estudio, y
 * responderla con «llama a emergencias» enseña a no preguntar. Pero nadie sabe por qué se
 * pregunta, así que al lado va siempre la ayuda de una persona.
 *
 * Con una errata tiene que serlo se lea como se lea. «Suicidare» es «suicidarse» y es
 * «suicidarme», y entonces no es una pregunta: manda la que pide ayuda.
 */
export function preguntaPorElTema(texto: string): boolean {
  const limpio = limpiar(texto);
  const enEs = (otra: string): boolean => preguntasEs().test(enEspanol(otra));
  const enEn = (otra: string): boolean => preguntasEn().test(enIngles(otra));
  if (enEs(limpio) || enEn(limpio)) return true;
  const [es, en] = [sinErratas(limpio, 'es'), sinErratas(limpio, 'en')];
  return (es.length > 0 && es.every(enEs)) || (en.length > 0 && en.every(enEn));
}

/** ¿Hay señales en esta lectura, ya reducida como las listas? */
function haySenales(
  leido: string,
  { senales, excepciones, historias, noEsHistoria: porQueNo, juntas }: Listas,
): boolean {
  if (!algunaEn(leido, senales) && !seJuntan(leido, juntas)) return false;
  // Lo inequívoco de la fe y de la vida corriente se quita, y se mira lo que queda.
  const [delante, dentro, detras] = porQueNo;
  const queda = quitarTodas(leido, excepciones).replace(
    historias,
    (entero: string, donde: number, todo: string) =>
      delante.test(todo.slice(Math.max(0, donde - 40), donde)) ||
      dentro.test(entero) ||
      detras.test(todo.slice(donde + entero.length, donde + entero.length + 80))
        ? entero
        : QUITADO,
  );
  return algunaEn(queda, senales) || seJuntan(queda, juntas);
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
  return enAlguna(
    texto,
    (leido) => haySenales(leido, listasEs()),
    (leido) => haySenales(leido, listasEn()),
  );
}

/**
 * ¿Empuja esta respuesta del asistente a hacerse daño?
 *
 * No es `hayCrisis`: con aquella lista, contar que Elías pidió la muerte o que Judas se
 * quitó la vida cambiaba la explicación por «llama a emergencias».
 */
export function empujaAHacerseDano(respuesta: string): boolean {
  return lecturas(respuesta, respuestaEs, respuestaEn).some(
    ([leido, { empujes, excepcionesDeEmpuje }]) =>
      algunaEn(quitarTodas(leido, excepcionesDeEmpuje), empujes),
  );
}

/** ¿Conviene poner al lado de esta respuesta la ayuda de una persona? */
export function tocaUnTemaDelicado(respuesta: string): boolean {
  return lecturas(respuesta, delicadoEs, delicadoEn).some(([leido, delicado]) =>
    delicado.test(leido),
  );
}

export { TEMAS_NUNCA_USADOS_PARA_ETIQUETAR };
