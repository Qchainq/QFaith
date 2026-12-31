// Lo que contesta el modelo, sin signos de formato.
//
// Se le pide texto corriente y casi siempre lo da. Cuando no, la conversación enseñaba las
// almohadillas y los asteriscos tal cual. Y no es solo cómo se ve: un «**me dijo**» en medio de
// una frase prohibida la escondía del filtro. Por eso se quitan antes de mirar nada.

/** Signos que no se ven y parten una palabra por dentro. */
const INVISIBLES = /[\u00ad\u200b-\u200d\u2060\ufeff]/g;

/** Un par de signos pegados a lo que rodean: `**así**`. Con espacios dentro no es formato. */
const pareja = (signo: string): RegExp =>
  new RegExp(`(^|[^\\w*_])${signo}(?=\\S)([^\\n]*?\\S)${signo}(?![\\w*_])`, 'gm');

const PAREJAS = ['\\*\\*\\*', '\\*\\*', '__', '\\*', '_', '~~', '`'].map(pareja);

export function textoCorriente(texto: string): string {
  const porRenglones = texto
    .replace(INVISIBLES, '')
    // Lo que rodea un bloque, y las rayas de separar.
    .replace(/^[ \t]*(?:```[^\n]*|(?:[-*_][ \t]*){3,})$\n?/gm, '')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*(?:>[ \t]?)+/gm, '')
    .replace(/^([ \t]*)[*+][ \t]+/gm, '$1- ')
    .replace(/\[([^\]\n]+)\]\((?:https?:|mailto:)[^)\s]*\)/g, '$1');
  return PAREJAS.reduce((queda, signos) => queda.replace(signos, '$1$2'), porRenglones).trim();
}
