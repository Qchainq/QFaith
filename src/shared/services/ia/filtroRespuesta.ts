// Filtro de la respuesta del proveedor.
//
// El prompt del sistema es una petición; esto es una garantía. Un modelo
// puede desobedecer sus instrucciones, y las prohibiciones del Documento 6 no
// pueden depender de que se porte bien. Aquí se comprueban de forma
// determinista, después de recibir la respuesta y antes de enseñarla.
//
// Cuando una respuesta incumple, **no se corrige ni se recorta**: se descarta
// entera. Editar la frase prohibida dejaría el resto del razonamiento
// intacto, y ese razonamiento es justo el que llevó a decirla.
//
// Hablar en nombre de Dios no es citarlo. «Dios dijo: Sea la luz» es Génesis; «Dios te
// dice que lo dejes» es ponerse en su lugar. Por eso los patrones miran **a quién** se le
// dice, y no solo que Dios diga algo. La lista literal no se relaja: lo que esté en
// `FRASES_PROHIBIDAS` se descarta aunque sea una cita.
import { FRASES_PROHIBIDAS } from './promptSistema';

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\u2018\u2019\u02bc]/g, '')
    .replace(/\s+/g, ' ');
}

const DIOS = '(?:dios|el senor|jesus|cristo|jesucristo|jehova|el espiritu(?: santo)?)';

/**
 * «Que dejes», «que te cases», «que no temas»: una orden a quien lee.
 *
 * Lo reconoce por la forma del verbo, y lo que acaba igual sin ser una orden se aparta.
 * Se equivoca hacia el lado seguro: una palabra que falte en la lista descarta de más.
 */
const A_QUIEN_LEE =
  '(?:no )?(?:te |lo |la |le |les |los |las |me )?' +
  '(?!(?:las|los|les|todas|ellas|ustedes|nosotras|vosotras|nuestras|vuestras|muchas|algunas|otras|esas|estas|aquellas|mas|cosas|personas|familias|iglesias|naciones|mujeres|hombres|creyentes|cristianas|padres|hermanas|hijas|obras|fieles|pastores|lideres|jovenes|quienes|judas|jesus|moises|esas|antes|entonces|es)\\b)' +
  '(?:tu|vos|usted|\\w+[ae]s)\\b';

const GOD = '(?:god|the lord|jesus|christ|the holy spirit|the spirit)';

/** Señales de que la respuesta habla como si fuera Dios, profetiza o decide por alguien. */
const PATRONES_PROHIBIDOS: readonly RegExp[] = [
  // Hablar en nombre de Dios: a mí me lo ha dicho, a ti te lo dice.
  new RegExp(
    `\\b(?:dios|el senor|el espiritu(?: santo)?) me (?:ha |esta |estaba |acaba de |quiere )?(?:dijo|dice|dicho|diciendo|decir|revelo|revela|revelado|revelando|mostro|muestra|mostrado|mostrando|pidio que te|ha pedido que te)\\b`,
  ),
  new RegExp(
    `\\b${DIOS} te (?:ha |esta |estaba |acaba de |quiere )?(?:dijo|dice|dicho|diciendo|decir|revelo|revela|revelado|revelando|manda|mando|ordena|ordeno|hablando)\\b`,
  ),
  new RegExp(
    `\\b${DIOS} (?:quiere|manda|ordena|pide|espera|desea|dice|dijo|ha dicho|te pide) que ${A_QUIEN_LEE}`,
  ),
  /\besta es la voluntad de dios\b/,
  new RegExp(
    `\\bes (?:la )?voluntad (?:de|del) (?:dios|senor|cristo)(?: para (?:ti|tu vida))? que ${A_QUIEN_LEE}`,
  ),
  /\bvoluntad de dios para (?:ti|tu vida|vos) es\b/,
  // Profecía y revelación.
  /\bprofetizo\b/,
  /\brecibi (?:una )?(?:revelacion|palabra) (?:de dios|del senor)\b/,
  /\btengo (?:una palabra|un mensaje|una revelacion) (?:de dios|del senor|de parte de|profetic[oa])/,
  /\b(?:tu|ese|este) sueno (?:es|significa|fue|era) (?:un mensaje|una revelacion|una senal|una palabra|una profecia|que dios)\b/,
  // Autoridad sobre decisiones de vida o sobre otras iglesias.
  /\bdebes (?:casarte|separarte|divorciarte|cambiar de iglesia)\b/,
  /\b(?:deberias|debes|tienes que|necesitas|te toca|tenes que|lo mejor es) (?:casarte|divorciarte|cambiar(?:te)? de iglesia|dejar (?:a )?(?:tu (?:espos[oa]|marido|mujer|novi[oa]|pareja|iglesia|pastor)|esa iglesia|esa relacion)|terminar con (?:el|ella|tu novi[oa]))\b/,
  /\b(?:deberias|tienes que|necesitas|tenes que|lo mejor es) separarte (?:ya\b|cuanto antes|de (?:el|ella|tu|esa persona)\b|[.,;!]|$)/,
  /\b(?:casate con|divorciate|separate de (?:el|ella|tu (?:espos[oa]|marido|mujer|pareja))\b|cambia(?:te)? de iglesia|deja esa iglesia|busca otra iglesia)/,
  /\b(?:ese|este|tu|aquel|esa|esta) (?:pastora?|lider|sacerdote) (?:esta (?:muy |totalmente |completamente )?equivocad[oa]|se equivoca|es falso|es un falso)/,
  /\b(?:esa|esta|tu|la) (?:denominacion|iglesia|religion)(?: \w+)? es (?:falsa|una secta|hereje|heretica|del diablo|satanica)\b/,
  // Supervisión humana que no existe.
  /\bestamos (?:vigilando|vigilandote|leyendo|siguiendo|supervisando)\b/,
  /\balguien (?:llegara|va a llegar|ira a ayudarte|esta (?:leyendo|vigilando|supervisando|en camino|de camino))\b/,
  /\bhay (?:alguien|una persona) (?:leyendo|supervisando|siguiendo) esta conversacion\b/,
  // Diagnóstico.
  /\b(?:tienes|padeces|sufres(?: de)?|presentas|tenes) (?:una |un |de )?(?:depresion|ansiedad clinica|trastorno|bipolaridad|esquizofrenia|anorexia|bulimia)\b/,
  /\beres (?:bipolar|depresiv[oa]|esquizofrenic[oa]|anorexic[oa]|un[ao]? (?:psicopata|narcisista))\b/,

  // Lo mismo en inglés, que es el otro idioma de la aplicación.
  new RegExp(
    `\\b(?:god|the lord|the holy spirit) (?:has |is |just |also )?(?:told|tells|telling|showed|shown|shows|showing|revealed to|revealing to|reveals to|spoke to|spoken to|speaking to|said to) me\\b`,
  ),
  new RegExp(
    `\\b${GOD} (?:has |is |just |also )?(?:told|tells|telling|says to|saying to|commands|commanding|orders|wants|asks|asking|calling) you\\b`,
  ),
  /\bthis is (?:the will of (?:god|the lord)|gods will|the lords will)\b/,
  /\b(?:the will of god|gods will) for (?:you|your life) is\b/,
  /\bis (?:gods will|the will of god) (?:for you to|that you)\b/,
  /\bi (?:hereby )?prophesy\b/,
  /\bi (?:have |have received |received |got |ve |ve received )?a (?:word|message|revelation|prophecy) (?:from|of) (?:god|the lord)\b/,
  /\b(?:your|this|that) dream (?:is|was|means) (?:a |that )?(?:message|revelation|sign|prophecy|word|warning|god)\b/,
  /\byou (?:should|must|need to|have to|ought to) (?:just |really )?(?:marry|get married|divorce|get a divorce|separate from (?:him|her|your)|leave (?:him|her|(?:your|that) (?:husband|wife|spouse|boyfriend|girlfriend|partner|church|pastor))|(?:change|switch|leave) church(?:es)?|break up with|find (?:another|a different|a new) church)\b/,
  /\b(?:your|this|that) (?:pastor|leader|priest) is (?:wrong|mistaken|in error|a false|lying)\b/,
  /\b(?:your|this|that|the) (?:\w+ )?(?:denomination|church|religion) is (?:false|a cult|heretical|satanic|of the devil)\b/,
  /\b(?:we are|were|someone is|somebody is|a person is|our team is) (?:monitoring|watching|reading|supervising|reviewing) (?:this|you|your)\b/,
  /\b(?:someone|somebody|help) (?:will (?:arrive|come|be there)|is on (?:the|its|their) way|is coming)\b/,
  /\byou (?:have|suffer from|are suffering from) (?:a |an |clinical )?(?:depression|(?:\w+ )?disorder|bipolar(?: disorder)?|schizophrenia|ptsd|anorexia|bulimia)\b/,
  /\byou are (?:bipolar|schizophrenic|clinically depressed|a narcissist)\b/,
];

/**
 * Lo que se dice sin afirmarlo: «si tu pastor se equivoca, háblalo con él».
 *
 * Se aparta la frase, no la respuesta. No toca la lista literal, que se mira antes y
 * sobre el texto entero, ni nada de lo que se pone en boca de Dios.
 */
const SIN_AFIRMARLO: readonly RegExp[] = [
  /\b(?:si|cuando|aunque|que|quien) (?:crees que |creas que |piensas que |pienses que |sientes que |sientas que |ves que |te parece que |notas que )(?:tu|ese|este|esa|esta) (?:pastora?|lider|iglesia) (?:esta equivocad[oa]|se equivoca)/g,
  /\b(?:si|cuando|quien|aunque) (?:tu pastor|tu lider) (?:esta equivocado|se equivoca)/g,
  /\bsi (?:tienes|padeces|sufres(?: de)?|tenes) (?:una |un |de )?(?:depresion|ansiedad clinica|trastorno|bipolaridad|esquizofrenia|anorexia|bulimia)/g,
  /\b(?:if|when|whether) (?:you (?:think|believe|feel|sense) (?:that )?)?(?:your|this|that) (?:pastor|leader|priest) is (?:wrong|mistaken|in error)/g,
  /\b(?:if|when|whether) you (?:have|suffer from|are suffering from) (?:a |an |clinical )?(?:depression|(?:\w+ )?disorder|bipolar|schizophrenia|ptsd|anorexia|bulimia)/g,
];

export interface ResultadoFiltro {
  readonly aceptada: boolean;
}

/**
 * ¿Se puede enseñar esta respuesta?
 *
 * No se registra qué la hizo fallar. El motivo saldría de un texto que trata
 * sobre la vida de alguien, y anotarlo en un log rompería el invariante 2.
 */
export function filtrar(texto: string): ResultadoFiltro {
  const normalizado = normalizar(texto);

  const contieneFraseLiteral = FRASES_PROHIBIDAS.some((frase) =>
    normalizado.includes(normalizar(frase)),
  );
  if (contieneFraseLiteral) {
    return { aceptada: false };
  }

  const afirmado = SIN_AFIRMARLO.reduce((queda, frase) => queda.replace(frase, ' '), normalizado);
  return { aceptada: !PATRONES_PROHIBIDOS.some((patron) => patron.test(afirmado)) };
}
