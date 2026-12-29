// Qué cambia entre dos versiones de un texto, para poder resaltarlo.
//
// Por palabras y no por letras: «cenando» frente a «cantando» son dos palabras, no una con
// dos letras distintas, y así es como se lee.

export interface Trozo {
  readonly texto: string;
  readonly cambia: boolean;
}

/** Lo que separa las palabras. También es parte del texto: una coma de más es un cambio. */
const SEPARADOR = /(\s+|[.,;:!?¡¿()«»"“”…·—-])/;

/** Más comparaciones que estas se notan. Lo que quede en medio se da entero por cambiado. */
const MAXIMO = 1_000_000;

/** Lo igual entre dos cambios, si es así de corto, solo salpica: se resalta con ellos. */
const PALABRAS_SUELTAS = 2;

interface Tramo {
  readonly igual: boolean;
  readonly uno: readonly string[];
  readonly otro: readonly string[];
}

const partir = (texto: string): readonly string[] =>
  texto.split(SEPARADOR).filter((parte) => parte !== '');

const cuantasPalabras = (partes: readonly string[]): number =>
  partes.filter((parte) => !SEPARADOR.test(parte)).length;

/** Las dos a la vez, cada una con sus trozos en orden. */
export function compararTextos(
  uno: string,
  otro: string,
): readonly [readonly Trozo[], readonly Trozo[]] {
  const a = partir(uno);
  const b = partir(otro);

  let principio = 0;
  while (principio < a.length && principio < b.length && a[principio] === b[principio]) {
    principio += 1;
  }
  let final = 0;
  while (
    final < a.length - principio &&
    final < b.length - principio &&
    a[a.length - 1 - final] === b[b.length - 1 - final]
  ) {
    final += 1;
  }

  const comunes = (desde: number, hasta: number): Tramo => ({
    igual: true,
    uno: a.slice(desde, hasta),
    otro: a.slice(desde, hasta),
  });
  const tramos = juntarSueltos([
    comunes(0, principio),
    ...enMedio(a.slice(principio, a.length - final), b.slice(principio, b.length - final)),
    comunes(a.length - final, a.length),
  ]);

  const de = (cual: 'uno' | 'otro'): readonly Trozo[] =>
    tramos
      .map((tramo) => ({ texto: tramo[cual].join(''), cambia: !tramo.igual }))
      .filter(({ texto }) => texto !== '');
  return [de('uno'), de('otro')];
}

/** La subsecuencia común más larga, que es lo de siempre para comparar textos. */
function enMedio(a: readonly string[], b: readonly string[]): readonly Tramo[] {
  if (a.length === 0 && b.length === 0) return [];
  if (a.length === 0 || b.length === 0 || a.length * b.length > MAXIMO) {
    return [{ igual: false, uno: a, otro: b }];
  }

  const ancho = b.length + 1;
  const largos = new Uint32Array((a.length + 1) * ancho);
  const largo = (i: number, j: number): number => largos[i * ancho + j] ?? 0;
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      largos[i * ancho + j] =
        a[i] === b[j] ? largo(i + 1, j + 1) + 1 : Math.max(largo(i + 1, j), largo(i, j + 1));
    }
  }

  const tramos: Tramo[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const [desdeI, desdeJ] = [i, j];
    while (i < a.length && j < b.length && a[i] === b[j]) {
      i += 1;
      j += 1;
    }
    if (i > desdeI) {
      tramos.push({ igual: true, uno: a.slice(desdeI, i), otro: b.slice(desdeJ, j) });
      continue;
    }
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) break;
      if (j >= b.length || (i < a.length && largo(i + 1, j) >= largo(i, j + 1))) i += 1;
      else j += 1;
    }
    tramos.push({ igual: false, uno: a.slice(desdeI, i), otro: b.slice(desdeJ, j) });
  }
  return tramos;
}

/** Sin esto, de una frase reescrita quedarían sin resaltar una «y» y el punto final. */
function juntarSueltos(tramos: readonly Tramo[]): readonly Tramo[] {
  const llenos = tramos.filter(({ uno, otro }) => uno.length + otro.length > 0);
  const juntos: Tramo[] = [];
  for (const [posicion, tramo] of llenos.entries()) {
    const enElBorde = posicion === 0 || posicion === llenos.length - 1;
    const suelto = cuantasPalabras(tramo.uno) <= (enElBorde ? 0 : PALABRAS_SUELTAS);
    const igual = tramo.igual && !(suelto && llenos.length > 1);
    const anterior = juntos.at(-1);
    if (anterior?.igual === igual) {
      juntos[juntos.length - 1] = {
        igual,
        uno: [...anterior.uno, ...tramo.uno],
        otro: [...anterior.otro, ...tramo.otro],
      };
    } else {
      juntos.push({ ...tramo, igual });
    }
  }
  return juntos;
}
