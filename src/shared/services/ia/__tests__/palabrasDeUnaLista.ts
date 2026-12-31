// Qué palabras puede encontrar un renglón de las listas de crisis.
//
// Los renglones son expresiones regulares: «(?:cort|abr)\\w+ las venas», «cansad[oa]». Aquí se
// recorren y se apuntan todas las palabras que caben en cada hueco. Solo entiende lo que las
// listas usan; con otra cosa falla, y no se la salta.

/** Lo que sale de un trozo de expresión. Un espacio separa palabras. */
interface Trozo {
  /** Palabras acabadas: con un espacio, o el borde, a cada lado. */
  readonly enteras: ReadonlySet<string>;
  /** Sin ningún espacio: se pega a lo de los dos lados. */
  readonly pegado: ReadonlySet<string>;
  /** Lo de antes del primer espacio, que se pega a lo de la izquierda. */
  readonly delante: ReadonlySet<string>;
  /** Lo de después del último, que se pega a lo de la derecha. */
  readonly detras: ReadonlySet<string>;
}

type Palabras = ReadonlySet<string>;

const NADA: Palabras = new Set();
const VACIO: Palabras = new Set(['']);
/** En el sitio de `\\w+`: una palabra que sigue y no se sabe cómo. */
const SIGUE = '~';

const juntas = (...conjuntos: readonly Palabras[]): Palabras =>
  new Set(conjuntos.flatMap((uno) => [...uno]));
const cruzadas = (unas: Palabras, otras: Palabras): Palabras =>
  new Set([...unas].flatMap((una) => [...otras].map((otra) => una + otra)));

const pegado = (...textos: readonly string[]): Trozo => ({
  enteras: NADA,
  pegado: new Set(textos),
  delante: NADA,
  detras: NADA,
});
const ESPACIO: Trozo = { enteras: NADA, pegado: NADA, delante: VACIO, detras: VACIO };

const seguidos = (uno: Trozo, otro: Trozo): Trozo => ({
  enteras: juntas(uno.enteras, otro.enteras, cruzadas(uno.detras, otro.delante)),
  pegado: cruzadas(uno.pegado, otro.pegado),
  delante: juntas(uno.delante, cruzadas(uno.pegado, otro.delante)),
  detras: juntas(otro.detras, cruzadas(uno.detras, otro.pegado)),
});
const cualquiera = (uno: Trozo, otro: Trozo): Trozo => ({
  enteras: juntas(uno.enteras, otro.enteras),
  pegado: juntas(uno.pegado, otro.pegado),
  delante: juntas(uno.delante, otro.delante),
  detras: juntas(uno.detras, otro.detras),
});

function leer(patron: string): Trozo {
  let aqui = 0;
  const viene = (texto: string): boolean => patron.startsWith(texto, aqui);
  const pasar = (texto: string): boolean => {
    if (!viene(texto)) return false;
    aqui += texto.length;
    return true;
  };

  function alternativas(): Trozo {
    let todas = seguido();
    while (pasar('|')) todas = cualquiera(todas, seguido());
    return todas;
  }

  function seguido(): Trozo {
    let todo = pegado('');
    while (aqui < patron.length && !viene('|') && !viene(')')) todo = seguidos(todo, pieza());
    return todo;
  }

  /** Lo que solo mira, sin ocupar sitio: `(?!…)`. */
  function saltarMirada(): Trozo {
    let abiertos = 0;
    do {
      if (viene('\\')) aqui += 1;
      else if (viene('(')) abiertos += 1;
      else if (viene(')')) abiertos -= 1;
      aqui += 1;
    } while (abiertos > 0);
    return pegado('');
  }

  function suelta(): Trozo {
    if (viene('(?!') || viene('(?=')) return saltarMirada();
    if (pasar('(?:')) {
      const dentro = alternativas();
      aqui += 1;
      return dentro;
    }
    if (viene('[')) {
      const cierre = patron.indexOf(']', aqui);
      const letras = patron.slice(aqui + 1, cierre);
      aqui = cierre + 1;
      return /^[a-z]+$/.test(letras) ? pegado(...letras) : pegado(SIGUE);
    }
    if (pasar('\\w')) return pegado(SIGUE);
    if (pasar('\\b')) return pegado('');
    if (pasar('^') || pasar('$')) return pegado('');
    const signo = patron.charAt(aqui);
    aqui += 1;
    if (signo === ' ') return ESPACIO;
    if (/[a-z0-9,'-]/.test(signo)) return pegado(signo);
    throw new Error(`No se entiende «${patron.slice(aqui - 1, aqui + 20)}»`);
  }

  function pieza(): Trozo {
    const una = suelta();
    if (pasar('?') || pasar('*') || pasar('{0,')) {
      if (patron.charAt(aqui - 1) === ',') aqui = patron.indexOf('}', aqui) + 1;
      return cualquiera(una, pegado(''));
    }
    if (viene('{')) aqui = patron.indexOf('}', aqui) + 1;
    pasar('+');
    return una;
  }

  const todo = alternativas();
  if (aqui < patron.length) throw new Error(`Sobra «${patron.slice(aqui, aqui + 20)}»`);
  return todo;
}

/** Las palabras de unos renglones, en orden. Las que acaban en «~» son solo el principio. */
export function palabrasDe(patrones: readonly string[]): readonly string[] {
  const todas = new Set<string>();
  for (const patron of new Set(patrones)) {
    const { enteras, pegado: solas, delante, detras } = leer(patron);
    for (const grupo of [enteras, solas, delante, detras]) {
      // Lo que lleva guion o coma son dos palabras.
      for (const palabra of grupo) palabra.split(/[^a-z0-9~]+/).forEach((una) => todas.add(una));
    }
  }
  return [...todas].filter((una) => /^[a-z]+~?$/.test(una)).sort();
}
