// Lo que tiene que cumplir un plan de la casa. Lo pasa `contenidoDeLosPlanes.test.ts` por todos,
// y sirve igual para mirar uno suelto mientras se escribe.
//
// Nadie vuelve a leer cada día antes de que llegue a los teléfonos: una referencia que no existe
// abre un pasaje en blanco, y una frase que regaña no se puede retirar de quien ya la leyó.

export type Idioma = 'es' | 'en';
export const IDIOMAS: readonly Idioma[] = ['es', 'en'];

export interface TextosDeUnDia {
  readonly titulo: string;
  readonly texto: string;
  readonly preguntas: readonly string[];
  readonly oracion: string;
  readonly accion: string;
}
export interface UnDia {
  readonly tipo?: string;
  readonly leer: readonly string[];
  readonly corto: string;
  readonly hondo?: readonly string[];
  readonly abre?: string;
  readonly cuidado?: string;
  readonly es: TextosDeUnDia;
  readonly en: TextosDeUnDia;
}
export interface UnaFicha {
  readonly titulo: string;
  readonly descripcion: string;
}
export interface UnaSemana {
  readonly titulo: string;
  readonly objetivo: string;
}
export interface UnPlan {
  readonly numero: number;
  readonly clave: string;
  readonly coleccion: string;
  readonly nivel: string;
  readonly minutos: number;
  readonly para: readonly string[];
  readonly es: UnaFicha;
  readonly en: UnaFicha;
  readonly semanas: readonly { readonly es: UnaSemana; readonly en: UnaSemana }[];
  readonly dias: readonly UnDia[];
}

/** «MAT 6» → versículo → texto. */
export type Biblia = ReadonlyMap<string, ReadonlyMap<number, string>>;

export const COLECCIONES = [
  'transformacion',
  'primeros',
  'etapas',
  'familia',
  'lideres',
  'ministerio',
  'dificiles',
  'biblia',
  'fechas',
];
export const NIVELES = ['principiante', 'intermedio', 'profundo'];
export const MINUTOS = [5, 10, 15, 30];
export const PARA = [
  'todos',
  'nuevos',
  'jovenes',
  'adultos',
  'mayores',
  'matrimonio',
  'padres',
  'familia',
  'lideres',
];
/** A dónde lleva la acción dentro de la app. */
export const CUIDADOS = ['ayuda', 'reserva'];
export const SITIOS = [
  'oracion',
  'diario',
  'agenda',
  'habitos',
  'personas',
  'finanzas',
  'memorial',
  'biblia',
  'predicaciones',
];

export function bibliaDe(csv: string): Biblia {
  const biblia = new Map<string, Map<number, string>>();
  for (const [, libro, capitulo, versiculo, texto] of csv.matchAll(
    /^(\w{3}),(\d+),(\d+),"(.*)"$/gm,
  )) {
    const clave = `${libro ?? ''} ${capitulo ?? ''}`;
    if (!biblia.has(clave)) biblia.set(clave, new Map());
    biblia.get(clave)?.set(Number(versiculo), texto ?? '');
  }
  return biblia;
}

interface Pasaje {
  readonly capitulo: string;
  readonly desde: number;
  readonly hasta: number;
}

/** `null` si no existe en la Biblia. */
export function pasajeDe(biblia: Biblia, cita: string): Pasaje | null {
  const partes = /^([1-3A-Z]{3} \d+)(?::(\d+)(?:-(\d+))?)?$/.exec(cita);
  const capitulo = partes?.[1] ?? '';
  const versiculos = biblia.get(capitulo);
  if (versiculos === undefined) return null;
  const desde = partes?.[2] === undefined ? 1 : Number(partes[2]);
  const hasta =
    partes?.[2] === undefined ? Math.max(...versiculos.keys()) : Number(partes[3] ?? partes[2]);
  return versiculos.has(desde) && versiculos.has(hasta) && hasta >= desde
    ? { capitulo, desde, hasta }
    : null;
}

const cuantas = (texto: string): number => texto.split(/\s+/).filter((una) => una !== '').length;

function palabrasDe(biblia: Biblia, cita: string): number {
  const pasaje = pasajeDe(biblia, cita);
  if (pasaje === null) return 0;
  let suma = 0;
  for (let v = pasaje.desde; v <= pasaje.hasta; v += 1) {
    suma += cuantas(biblia.get(pasaje.capitulo)?.get(v) ?? '');
  }
  return suma;
}

/**
 * Lo que se tarda, sin adornos: leer despacio, pensar y escribir cada respuesta, y orar. Un plan
 * de «10 minutos» que son veinte se deja al tercer día.
 */
const PASO: Readonly<Record<number, { palabras: number; pregunta: number; orar: number }>> = {
  5: { palabras: 200, pregunta: 1, orar: 1 },
  10: { palabras: 200, pregunta: 2, orar: 1.5 },
  15: { palabras: 200, pregunta: 2.5, orar: 2 },
  30: { palabras: 150, pregunta: 3.5, orar: 3 },
};

export function minutosDelDia(biblia: Biblia, plan: Pick<UnPlan, 'minutos'>, dia: UnDia): number {
  const paso = PASO[plan.minutos];
  if (paso === undefined) return 0;
  const leer = dia.leer.reduce((suma, cita) => suma + palabrasDe(biblia, cita), 0);
  const nuestras = cuantas(`${dia.es.texto} ${dia.es.oracion} ${dia.es.accion}`);
  return (
    leer / paso.palabras + nuestras / 200 + dia.es.preguntas.length * paso.pregunta + paso.orar
  );
}

/** Las semanas de un plan: la última se queda con los días sueltos, si son pocos. */
export const semanasDe = (dias: number): number => Math.max(1, Math.round(dias / 7));

const palabras = (texto: string): readonly string[] =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];

const tiras = (texto: string, largo: number): readonly string[] => {
  const todas = palabras(texto);
  return todas.slice(largo - 1).map((_, i) => todas.slice(i, i + largo).join(' '));
};

const PROHIBIDO: readonly (readonly [Idioma, string, RegExp])[] = [
  ['es', 'habla por Dios', /Dios (te (dice|pide|habla|dará|va a)|quiere que|espera que)/i],
  ['en', 'habla por Dios', /God (is telling|tells you|wants you|will|is asking you)/i],
  ['es', 'promete algo', /\b(se te (irá|quitará|pasará)|sentirás|lograrás|garantiza|te curará)/i],
  ['en', 'promete algo', /\b(you will|you’ll|guarantee|will go away|will heal)/i],
  ['es', 'regaña u obliga', /\b(debes|deberías|tienes que|tendrías que|hay que|pecador)\b/i],
  ['en', 'regaña u obliga', /\byou (must|should|have to|need to|ought)\b/i],
  ['es', 'da consejo médico', /\b(medicación|medicamento|diagnóstico|terapia|trastorno)/i],
  ['en', 'da consejo médico', /\b(medication|diagnos|therapy|disorder)/i],
  ['es', 'habla de usted o de vosotros', /\b(usted|ustedes|vosotros|vosotras|vuestr[oa]s?)\b/i],
  ['es', 'lleva palabras en inglés', /\b(the|and|what|with)\b/i],
  ['en', 'lleva el apóstrofo recto', /'/],
  ['en', 'se quedó en español', /[¿¡ñáéíóú]/],
  ['es', 'lleva comillas, y parecería una cita', /["«»“”]/],
  ['en', 'lleva comillas, y parecería una cita', /["«»“”]/],
  ['es', 'lleva un emoji o un signo raro', /[\u2190-\u2bff\u{1f000}-\u{1ffff}]/u],
  ['en', 'lleva un emoji o un signo raro', /[\u2190-\u2bff\u{1f000}-\u{1ffff}]/u],
];

const PARTICULA = '(?:(?:a|de|con|en|para|por|desde|hasta|hacia|sobre|entre) )?';
const ABIERTA: Readonly<Record<Idioma, RegExp>> = {
  es: new RegExp(
    `¿${PARTICULA}(?:qué|quién|quiénes|cómo|cuándo|dónde|cuál|cuáles|cuánt[oa]s?)(?![a-zá-ú])[^¿?]*\\?$`,
    'i',
  ),
  en: /(?:^|: |\. |, )(?:(?:at|in|from|to|with|for|on|by|about|of) )?(?:what|how|who|whose|whom|where|when|which|why)\b[^?]*\?$/i,
};

const PREGUNTAS: Readonly<Record<number, readonly [number, number]>> = {
  5: [1, 2],
  10: [2, 2],
  15: [3, 3],
  30: [4, 4],
};

type Falla = (donde: string, que: string) => void;

function textosDelDia(textos: TextosDeUnDia): readonly string[] {
  return [textos.titulo, textos.texto, ...textos.preguntas, textos.oracion, textos.accion];
}

function mirarLargo(
  falla: Falla,
  donde: string,
  que: string,
  texto: string,
  de: number,
  a: number,
) {
  if (texto.length < de || texto.length > a) {
    falla(donde, `${que}: ${texto.length} letras, y van de ${de} a ${a}`);
  }
}

function mirarTexto(falla: Falla, donde: string, idioma: Idioma, texto: string) {
  if (texto.trim() === '' || texto !== texto.trim()) falla(donde, 'un texto vacío o con espacios');
  for (const [cual, que, malo] of PROHIBIDO) {
    const visto = cual === idioma ? malo.exec(texto) : null;
    if (visto !== null) falla(donde, `${que}: «${visto[0]}»`);
  }
}

function mirarLecturas(falla: Falla, biblia: Biblia, donde: string, dia: UnDia) {
  for (const cita of [...dia.leer, dia.corto, ...(dia.hondo ?? [])]) {
    if (pasajeDe(biblia, cita) === null) falla(donde, `no existe ${cita}`);
  }
  if (dia.leer.length === 0) falla(donde, 'no tiene lectura');
  if ((dia.hondo ?? []).length > 2) falla(donde, 'más de dos lecturas para ir más hondo');
  const corto = pasajeDe(biblia, dia.corto);
  if (corto === null) return;
  // Lo esencial es un trozo de lo de hoy, no otra cosa: así vale lo mismo que se escriba después.
  const dentro = dia.leer.some((cita) => {
    const pasaje = pasajeDe(biblia, cita);
    return (
      pasaje !== null &&
      pasaje.capitulo === corto.capitulo &&
      corto.desde >= pasaje.desde &&
      corto.hasta <= pasaje.hasta
    );
  });
  if (!dentro) falla(donde, `lo esencial (${dia.corto}) no está dentro de la lectura`);
  if (corto.hasta - corto.desde > 7)
    falla(donde, `lo esencial (${dia.corto}) pasa de 8 versículos`);
}

function mirarCopiado(falla: Falla, biblia: Biblia, donde: string, dia: UnDia) {
  const suyas = new Set(
    [...dia.leer, ...(dia.hondo ?? [])].flatMap((cita) =>
      [...(biblia.get(cita.split(':')[0] ?? '')?.values() ?? [])].flatMap((v) => tiras(v, 6)),
    ),
  );
  for (const tira of textosDelDia(dia.es).flatMap((texto) => tiras(texto, 6))) {
    if (suyas.has(tira)) falla(donde, `copia la Biblia: «${tira}»`);
  }
}

function mirarDia(falla: Falla, biblia: Biblia, plan: UnPlan, dia: UnDia, i: number) {
  const donde = `plan ${plan.numero}, día ${i + 1}`;
  mirarLecturas(falla, biblia, donde, dia);
  mirarCopiado(falla, biblia, donde, dia);
  if (dia.abre !== undefined && !SITIOS.includes(dia.abre)) falla(donde, `no se abre ${dia.abre}`);
  if (dia.cuidado !== undefined && !CUIDADOS.includes(dia.cuidado)) {
    falla(donde, `no hay cuidado de tipo ${dia.cuidado}`);
  }
  if (dia.tipo !== undefined) {
    if (dia.tipo !== 'repaso') falla(donde, `no hay días de tipo ${dia.tipo}`);
    if ((i + 1) % 7 !== 0 && i + 1 !== plan.dias.length) falla(donde, 'repasa a mitad de semana');
  }
  const [menos, mas] = PREGUNTAS[plan.minutos] ?? [1, 4];
  for (const idioma of IDIOMAS) {
    const textos = dia[idioma];
    const aqui = `${donde} (${idioma})`;
    for (const texto of textosDelDia(textos)) mirarTexto(falla, aqui, idioma, texto);
    // La cabecera del día no se mueve al bajar: a tres líneas ya se come media pantalla.
    mirarLargo(falla, aqui, 'el título', textos.titulo, 3, 34);
    mirarLargo(falla, aqui, 'la reflexión', textos.texto, 120, plan.minutos === 30 ? 700 : 480);
    mirarLargo(falla, aqui, 'la oración', textos.oracion, 60, 300);
    mirarLargo(falla, aqui, 'la acción', textos.accion, 20, 170);
    if (textos.preguntas.length < menos || textos.preguntas.length > mas) {
      falla(aqui, `${textos.preguntas.length} preguntas, y van de ${menos} a ${mas}`);
    }
    for (const pregunta of textos.preguntas) {
      mirarLargo(falla, aqui, 'una pregunta', pregunta, 10, 120);
      if (!ABIERTA[idioma].test(pregunta)) falla(aqui, `se contesta con un sí: ${pregunta}`);
    }
  }
  if (dia.es.preguntas.length !== dia.en.preguntas.length) falla(donde, 'preguntas sin traducir');
}

function mirarFicha(falla: Falla, plan: UnPlan) {
  const donde = `plan ${plan.numero}`;
  if (!COLECCIONES.includes(plan.coleccion)) falla(donde, `no hay colección ${plan.coleccion}`);
  if (!NIVELES.includes(plan.nivel)) falla(donde, `no hay nivel ${plan.nivel}`);
  if (!MINUTOS.includes(plan.minutos)) falla(donde, `no hay planes de ${plan.minutos} minutos`);
  if (plan.para.length === 0 || plan.para.some((quien) => !PARA.includes(quien))) {
    falla(donde, `no se sabe para quién es: ${plan.para.join(', ')}`);
  }
  if (plan.semanas.length !== semanasDe(plan.dias.length)) {
    falla(donde, `${plan.semanas.length} semanas, y son ${semanasDe(plan.dias.length)}`);
  }
  for (const idioma of IDIOMAS) {
    const aqui = `${donde} (${idioma})`;
    mirarLargo(falla, aqui, 'el título', plan[idioma].titulo, 3, 34);
    mirarLargo(falla, aqui, 'la descripción', plan[idioma].descripcion, 60, 230);
    for (const texto of [plan[idioma].titulo, plan[idioma].descripcion]) {
      mirarTexto(falla, aqui, idioma, texto);
    }
    for (const [i, semana] of plan.semanas.entries()) {
      const { titulo, objetivo } = semana[idioma];
      mirarLargo(falla, `${aqui}, semana ${i + 1}`, 'el título', titulo, 3, 34);
      mirarLargo(falla, `${aqui}, semana ${i + 1}`, 'el objetivo', objetivo, 20, 120);
      mirarTexto(falla, `${aqui}, semana ${i + 1}`, idioma, titulo);
      mirarTexto(falla, `${aqui}, semana ${i + 1}`, idioma, objetivo);
    }
    const titulos = plan.dias.map((dia) => dia[idioma].titulo);
    if (new Set(titulos).size !== titulos.length) falla(aqui, 'dos días con el mismo título');
  }
}

function mirarTiempo(falla: Falla, biblia: Biblia, plan: UnPlan) {
  const suyos = plan.dias.map((dia) => minutosDelDia(biblia, plan, dia));
  const media = suyos.reduce((suma, uno) => suma + uno, 0) / Math.max(1, suyos.length);
  if (Math.abs(media - plan.minutos) > plan.minutos * 0.2 + 0.5) {
    falla(`plan ${plan.numero}`, `dice ${plan.minutos} min y son ${media.toFixed(1)}`);
  }
  for (const [i, uno] of suyos.entries()) {
    if (uno > plan.minutos * 1.5 + 0.5 || uno < plan.minutos * 0.6) {
      falla(
        `plan ${plan.numero}, día ${i + 1}`,
        `son ${uno.toFixed(1)} min, y dice ${plan.minutos}`,
      );
    }
  }
}

/** Todo lo que está mal, con el sitio. Vacío si se puede publicar. */
export function loQueFalla(biblia: Biblia, plan: UnPlan): readonly string[] {
  const fallos: string[] = [];
  const falla: Falla = (donde, que) => void fallos.push(`${donde}: ${que}`);
  mirarFicha(falla, plan);
  for (const [i, dia] of plan.dias.entries()) mirarDia(falla, biblia, plan, dia, i);
  mirarTiempo(falla, biblia, plan);
  return fallos;
}
