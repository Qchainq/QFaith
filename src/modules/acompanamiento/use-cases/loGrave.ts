// Si lo que alguien escribe de una persona habla de peligro, de abuso o de un menor, para tener la
// guía al lado de lo escrito. No impide nada, no se apunta que se ha visto y no sale de aquí.
//
// Prefiere ofrecerla de más: cuesta una línea que no hacía falta. Solo mira palabras, así que lo
// que falte aquí no quiere decir que no pase nada, y nunca se dice que no pasa.
import { igualar } from '@shared/services/contenido/palabras';
import { hayCrisis, tocaUnTemaDelicado } from '@shared/services/ia/deteccionCrisis';

const DE_MENOR = '(?:1[0-7]|[1-9])';

/** Sin tildes ni mayúsculas, que es como se compara: «violó» es «violo». */
const SENALES: readonly string[] = [
  // Abuso y violencia.
  'abus(?:o|os|a|an|ar|aba|aban|aron|ado|ada|ando|ador|adora|iv[oa]|e|ed|es|ing|er|ive)',
  'maltrat[a-z]*',
  'violencia|violento|violenta|violo|violaron|violad[oa]|violacion|violaciones|violar[a-z]*',
  'golpea[a-z]*|golpeo|golpes|palizas?',
  '(?:le|la|lo|me|les|las|los) peg(?:a|o|an|aba|aban|aron)|pegar(?:le|la|lo|les|me)',
  'amenaz[a-z]*|acos(?:o|a|an|ada|ado|aba|aron|ando|ador)|tocamientos?',
  'no (?:la|lo|le|me) dejan? (?:salir|hablar|trabajar|ver a)',
  'violence|violent|rape|raped|raping|molest(?:ed|ing|ation|er)|assault(?:ed|s)?',
  '(?:hits?|beats?|beating|slaps?|slapped|chok(?:es|ed)) (?:her|him|me|them)',
  'threat[a-z]*|harass[a-z]*',
  // Peligro.
  'peligro|pistola|cuchillo|autolesi[a-z]*|cort(?:a|arse) los brazos',
  'suicid[a-z]*|quitar(?:se|me) la vida|quiere morir(?:se)?|hacer(?:se|me) dano',
  'in danger|unsafe|not safe|a gun|a knife|self.?harm[a-z]*',
  '(?:kill|kills|killing|hurt|hurts|hurting) (?:himself|herself|themself|themselves)',
  // Un menor.
  'menor(?:es)? de edad|una? menor|nin[oa]|adolescentes?',
  `(?:tiene|con) ${DE_MENOR} anos`,
  `(?:hij|sobrin|herman|niet|prim|chic|alumn)[oa]s? de ${DE_MENOR} anos`,
  'underage|is a minor|minors|child|teenagers?',
  `${DE_MENOR}[- ]years?[- ]olds?`,
];

const ALGUNA = new RegExp(`\\b(?:${SENALES.join('|')})\\b`);

export const puedeSerGrave = (texto: string): boolean =>
  texto.trim() !== '' &&
  (ALGUNA.test(igualar(texto)) || hayCrisis(texto) || tocaUnTemaDelicado(texto));
