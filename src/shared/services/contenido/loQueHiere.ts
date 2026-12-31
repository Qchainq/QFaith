// Si en algo que va a leer otra persona hay insultos, groserías o amenazas.
//
// Se mira **en el teléfono y al enviarlo**: el servidor no puede leer lo cifrado, y lo que hay
// en claro tampoco lo mira nadie antes. No se guarda ni se manda a ningún sitio que se haya
// encontrado algo, y no se dice qué palabra ha sido.
//
// La lista es corta a propósito. Lo que deja pasar tiene remedio, porque quien lo reciba puede
// avisar. Lo que señala sin motivo, no: haría sentir vigilada a una persona que pide oración.
//   · Fuera las que están en la Biblia o son otra cosa: «ramera», «bastardo», «zorra», «maldito»,
//     «whore», «ass», «hell».
//   · Fuera de lo que se pide ayuda: «pornografía», «prostitución», «violación».
//   · Fuera las que solo son poco amables: «tonto», «idiota», «stupid».
//   · Fuera las que sin tilde ni eñe son otra: «coño» se queda en «cono».
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';

import { palabrasDe } from './palabras';

const PALABRAS: ReadonlySet<string> = new Set([
  // En minúsculas, sin tildes y con «n» en lugar de «ñ», como las deja `palabrasDe`.
  ...['puta', 'putas', 'puto', 'putos', 'hijueputa', 'hijueputas', 'hijoputa', 'jueputa'],
  ...['malparido', 'malparida', 'malparidos', 'cabron', 'cabrona', 'cabrones', 'pendejo'],
  ...['pendeja', 'pendejos', 'gilipollas', 'culero', 'culera', 'culeros', 'mierda'],
  ...['chingada', 'chingar', 'chinga', 'follar', 'follarte', 'maricon', 'maricona', 'maricones'],
  ...['marica', 'maricas', 'sudaca', 'sudacas', 'negrata', 'negratas', 'subnormal', 'subnormales'],
  ...['fuck', 'fucks', 'fucked', 'fucker', 'fuckers', 'fucking', 'motherfucker', 'motherfuckers'],
  ...['shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'cunt', 'cunts', 'asshole', 'assholes'],
  ...['dickhead', 'cocksucker', 'slut', 'sluts', 'faggot', 'faggots', 'nigger', 'niggers'],
  ...['nigga', 'niggas', 'wetback', 'wetbacks', 'retard', 'retards'],
]);

/** Varias seguidas: sueltas no dicen nada. */
const FRASES: readonly string[] = [
  'te voy a matar',
  'los voy a matar',
  'ojala te mueras',
  'ojala se mueran',
  'i will kill you',
  'i ll kill you',
  'i am going to kill you',
  'i m going to kill you',
  'kill yourself',
];

/** «puuuta»: tres letras iguales seguidas no las hay en ninguna palabra. */
const estirada = (palabra: string): string => palabra.replace(/(.)\1{2,}/g, '$1');

function puedeHerir(texto: string): boolean {
  const palabras = palabrasDe(texto).map(estirada);
  if (palabras.some((palabra) => PALABRAS.has(palabra))) return true;
  const seguidas = ` ${palabras.join(' ')} `;
  return FRASES.some((frase) => seguidas.includes(` ${frase} `));
}

const CODIGO = 'PUEDE_HERIR';

const error = (claveMensaje: string): ErrorApp =>
  new ErrorApp({
    codigo: CODIGO,
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });

/** Lo que se publica en claro y ve cualquiera: con eso dentro no sale. */
export function exigirQueNoHiera(texto: string): void {
  if (puedeHerir(texto)) throw error('errores.loQueHiere.alPublicar');
}

/**
 * Lo que se envía cerrado a unas personas: se avisa una vez, y decide quien lo escribe.
 *
 * Quien pide oración porque le insultan puede necesitar contarlo con esas palabras.
 */
export function avisarSiPuedeHerir(texto: string, aSabiendas: boolean): void {
  if (!aSabiendas && puedeHerir(texto)) throw error('errores.loQueHiere.alEnviar');
}

/** Si lo que falló fue ese aviso: enviarlo otra vez igual es decir que sí. */
export const eraEseAviso = (causa: unknown): boolean =>
  esErrorApp(causa) && causa.codigo === CODIGO;
