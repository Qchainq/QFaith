// «Rosa», «Rosa y Julián», «Rosa, Julián e Inés».
//
// A mano porque el motor de JavaScript del teléfono no trae `Intl.ListFormat`.

/** En español «y» pasa a «e» delante del sonido «i»: «Rosa e Inés», pero «agua y hielo». */
const SUENA_A_I = /^h?[ií](?![aeouáéóú])/i;

export function enumerar(nombres: readonly string[], idioma: string): string {
  const ultimo = nombres.at(-1);
  if (ultimo === undefined) return '';
  if (nombres.length === 1) return ultimo;
  const nexo = idioma.startsWith('en') ? 'and' : SUENA_A_I.test(ultimo) ? 'e' : 'y';
  return `${nombres.slice(0, -1).join(', ')} ${nexo} ${ultimo}`;
}
