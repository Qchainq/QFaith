// How people say in English when something happens. Los comentarios, en español como todo.
import {
  diaDeLaSemanaDe,
  mesDe,
  moverDia,
  moverMes,
  primerDiaDe,
  ultimoDiaDe,
} from '@shared/i18n/calendario';
import { EL_ULTIMO, type ClaseDeBloque, type Prioridad } from '@shared/services/contenido/agenda';

import { esCapitulo } from './citas';
import {
  deDiaADia,
  delMesQueViene,
  deNumeroANumero,
  deSeguidas,
  deUnoAOtro,
  diaYMes,
  duranteUnMes,
  elCamino,
  enFecha,
  enFechaConMes,
  esDeCadaDiaConSuRato,
  FIN_DE_TROZO,
  loQueDuraLaCita,
  loQueLleva,
  MINUTOS_POR,
  noEsElPrimero,
  nombresTras,
  ordinalDelMes,
  proximoDia,
  proximoNumero,
  proximoNumeroEn,
  salvoSi,
  trasHueco,
  unaDe,
  vaAparte,
  vanSeguidos,
  yaHaEmpezado,
  type Franja,
  type HoraDicha,
  type Lectura,
  type Lengua,
  type Numerado,
  type Regla,
} from './comun';

const MESES: Readonly<Record<string, number>> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sept: 9,
  sep: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};
const DIAS_ENTEROS: Readonly<Record<string, number>> = {
  monday: 1,
  mondays: 1,
  tuesday: 2,
  tuesdays: 2,
  wednesday: 3,
  wednesdays: 3,
  thursday: 4,
  thursdays: 4,
  friday: 5,
  fridays: 5,
  saturday: 6,
  saturdays: 6,
  sunday: 7,
  sundays: 7,
};
const DIAS_CORTOS: Readonly<Record<string, number>> = {
  mon: 1,
  tue: 2,
  tues: 2,
  wed: 3,
  weds: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  fri: 5,
  sat: 6,
  sun: 7,
};
const DIAS = { ...DIAS_ENTEROS, ...DIAS_CORTOS };
const NUMEROS: Readonly<Record<string, number>> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  'thirty-five': 35,
  'forty-five': 45,
  forty: 40,
  'a couple of': 2,
};
const ORDENES: Readonly<Record<string, number>> = {
  first: 1,
  '1st': 1,
  second: 2,
  '2nd': 2,
  third: 3,
  '3rd': 3,
  fourth: 4,
  '4th': 4,
  last: EL_ULTIMO,
};
const FRANJAS: Readonly<Record<string, Franja>> = {
  morning: 'manana',
  afternoon: 'tarde',
  evening: 'noche',
  night: 'noche',
};
const UNIDADES = { day: 'dia', week: 'semana', month: 'mes', year: 'ano' } as const;

const MES = unaDe(MESES);
const DIA = unaDe(DIAS_ENTEROS);
/**
 * También «Fri» y «Sat.». Sueltos pueden ser otra cosa —«the sun», «we sat»—, y solo valen
 * con algo al lado que diga que son un día.
 */
const DIA_O_CORTO = `(?:${unaDe(DIAS)}\\b\\.?)`;
const N = `(?:\\d{1,3}|${unaDe(NUMEROS).slice(3)}`;
const ORDEN = unaDe(ORDENES);
const CUAL = '(\\d{1,2})(?:st|nd|rd|th)?';
const ANO = '(?:,? (\\d{4}))?';

const numero = (dicho = ''): number => NUMEROS[dicho] ?? Number(dicho);

const LAS_HORAS =
  '(?:[01]?\\d|2[0-4]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
/** «Seven thirty», «seven oh five». */
const MINUTO =
  '(?:oh five|ten|fifteen|twenty-five|twenty|thirty-five|thirty|forty-five|forty|fifty-five|fifty)';
const PARTE = `(?:\\s?[ap]\\.?\\s?m\\b\\.?|\\s+(?:in the (?:morning|afternoon|evening)|at night)\\b)`;
const HORA =
  `(?:(?:half past|quarter past|quarter to) )?${LAS_HORAS}(?!\\d)(?:[:.][0-5]\\d(?!\\d)| ${MINUTO}\\b)?` +
  `(?:\\s?o'?clock\\b)?${PARTE}?`;
const HORA_CLARA = `(?:\\d{1,2}:[0-5]\\d(?!\\d)${PARTE}?|\\d{1,2}(?:[:.][0-5]\\d)?\\s?[ap]\\.?\\s?m\\b\\.?|(?:half past|quarter past|quarter to) ${LAS_HORAS}\\b${PARTE}?|${LAS_HORAS} o'?clock\\b${PARTE}?)`;

const PARTES_DE_LA_HORA = new RegExp(
  `^(?:(half past|quarter past|quarter to) )?(${LAS_HORAS})(?![\\d])(?:[:.]([0-5]\\d)| (${MINUTO})\\b)?.*?` +
    '(?:([ap])\\.?\\s?m\\b\\.?|in the (morning|afternoon|evening)|at (night))?$',
);

const MINUTOS: Readonly<Record<string, number>> = {
  ...NUMEROS,
  'oh five': 5,
  'twenty-five': 25,
  fifty: 50,
  'fifty-five': 55,
};

function horaDicha(dicha: string): HoraDicha {
  const [, fraccion, cual = '', minutos, enLetra = '', letra, franja, noche] =
    PARTES_DE_LA_HORA.exec(dicha) ?? [];
  const hora = numero(cual);
  const antes = fraccion === 'quarter to';
  return {
    hora: antes ? (hora === 1 ? 12 : hora - 1) : hora,
    minuto: antes
      ? 45
      : fraccion === undefined
        ? (MINUTOS[enLetra] ?? Number(minutos ?? 0))
        : fraccion === 'half past'
          ? 30
          : 15,
    franja:
      letra !== undefined ? `${letra as 'a' | 'p'}m` : (FRANJAS[franja ?? noche ?? ''] ?? null),
    exacta: hora > 12 || hora === 0 || /^0\d/.test(cual),
  };
}

const DETRAS_DE_HORAS = new RegExp(
  `^\\s*(?:$|[,.;\\n]|(?:on|at|in|with|today|tomorrow|this|every|next|for|until|till|starting|from|${DIA})\\b)`,
);

/** «At 2 churches» no es una hora. */
const DE_VARIOS = new RegExp(`^ (?!(?:this|${DIA})\\b)[a-z]+s\\b`);
/** Lleva el día delante: «Sunday 10 to 12» son horas. */
const TRAS_EL_DIA = new RegExp(`\\b(?:${DIA_O_CORTO}|today|tomorrow),? $`);

const dosHoras = ({ grupos: [empieza = '', acaba = ''] }: { grupos: readonly string[] }) => ({
  empieza: horaDicha(empieza),
  ...(acaba === '' ? {} : { acaba: horaDicha(acaba) }),
});

/** «Until 5pm» es cuándo acaba, y «before 5pm», ninguna de las dos cosas. */
const OTRO_SENTIDO = '(?:until|till|til|before|after|no later than)(?: (?:about|around|at|on))?';
const TRAS_OTRO_SENTIDO = new RegExp(`\\b${OTRO_SENTIDO} $`);
/** En «lunch after at 1», «after» va por su cuenta y la hora sí es esa. */
const TRAS_ANTES_O_DESPUES = /\b(?:before|after)(?: the)? $/;
/** «Postponed», «moved». Ni «moving day» ni «night shift». */
const TRAS_APLAZAR =
  /\b(?:postpone[ds]?|delay(?:ed|s)?|move[ds]?|pushed|bumped|shifted|reschedule[ds]?)\b/;
/**
 * «Postponed until Monday», «no practice until Thursday» y «I have until Friday to finish it» sí
 * dicen cuándo es. «Fast until Friday», no.
 */
const HASTA_ES_CUANDO = new RegExp(
  `${TRAS_APLAZAR.source}|` +
    "\\b(?:no|not|won['’]?t|(?:is|are|do|does|ca)n['’]?t|cannot|suspended|cancell?ed|closed|wait(?:ing)?|" +
    '(?:have|has|had|got)(?: only| just)? (?:until|till?)|registration|enrollment|sign-?ups?)\\b|' +
    '^[^a-z]*(?:submit|send|turn in|hand in|pay|finish|complete|deliver|return|confirm|reply|respond|register|give)\\b',
);
const TRAS_HASTA = new RegExp(
  `\\b(?:until|till?)(?: (?:about|around|at|on))? (?:the )?(?:${DIA_O_CORTO},? )?$`,
);
const diceCuando = (antes: string): boolean =>
  TRAS_HASTA.test(antes) && HASTA_ES_CUANDO.test(antes);

const A = '(?:to|through|thru|until|till)';
/** Si el día no se lee, su hora tampoco: «fast until Friday at 6pm» no es hoy a las 6. */
const UN_DIA = `(?:${DIA_O_CORTO}|tomorrow)(?:,? (?:the )?\\d{1,2}(?:st|nd|rd|th)?)?|the \\d{1,2}(?:st|nd|rd|th)?`;
const Y_SU_HORA =
  ',? (?:(?:at|around|by|from) )?(?:\\d{1,2}(?::\\d{2})?\\s?(?:-|–|to|until)?\\s?)?$';
const HASTA_UN_DIA = new RegExp(`\\b(?:until|till?) (?:${UN_DIA})${Y_SU_HORA}`);
const ANTES_DE_UN_DIA = new RegExp(
  `\\b(?:before|after(?! tomorrow)|no later than) (?:${UN_DIA}|${MES} \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}\\/\\d{1,2})${Y_SU_HORA}`,
);
/** «Thursday until Saturday at 7» y «every Tuesday until the 30th at 7» sí dicen su día. */
const DICE_OTRO_DIA = new RegExp(
  `\\b(?:every|each|daily|today|tomorrow|${DIA_O_CORTO}|the \\d{1,2}(?:st|nd|rd|th)|${MES} \\d{1,2})\\b[^]*\\b(?:until|till?)\\b`,
);
/** «Friday in two weeks», «two weeks from Friday», «10 days from today». */
const EL_DIA_EN_CUANTO = new RegExp(`\\b${DIA_O_CORTO},? in ${N} (?:day|week|month)s?${Y_SU_HORA}`);
const CUANTO_DESDE_UN_DIA = new RegExp(
  `(\\bfor )?\\b(${N} (?:(day)|week|month|year)s? from (?:(today|tomorrow)|${DIA_O_CORTO}))${Y_SU_HORA}`,
);
/** «The 12th to the 14th», con su hora detrás. */
const DE_UN_NUMERO_A_OTRO = new RegExp(
  `\\bthe (\\d{1,2})(?:st|nd|rd|th)(\\s?(?:${A}|[-–—])\\s?(?:the )?\\d{1,2}(?:st|nd|rd|th)?)${Y_SU_HORA}`,
);
/** «Every Tuesday from the 5th to the 30th at 7», o si se cambia de día, sí dice de cuándo es. */
const TRAS_DECIR_CUANDO = new RegExp(
  `\\b(?:every|each|daily|today|tomorrow|weekend|${DIA_O_CORTO})\\b|${TRAS_APLAZAR.source}`,
);
const esDeDiasSinLeer = ({ antes, hoy }: Lectura): boolean => {
  if (EL_DIA_EN_CUANTO.test(antes)) return true;
  const desde = CUANTO_DESDE_UN_DIA.exec(antes);
  if (desde !== null) {
    const [, durante, entero = '', dias, hoyOManana] = desde;
    // «Fast 3 days from Monday at 6» y «for a week from today at 6» sí dicen cuándo empiezan.
    return (
      durante === undefined &&
      (dias === undefined || hoyOManana !== undefined) &&
      (!EN_UNA_SEMANA.test(entero) || DURA_ESA_SEMANA.test(antes.slice(0, desde.index)))
    );
  }
  const tramo = DE_UN_NUMERO_A_OTRO.exec(antes);
  if (tramo === null || TRAS_DECIR_CUANDO.test(antes.slice(0, tramo.index))) return false;
  const otro = elOtroDia(Number(tramo[1]), tramo[2] ?? '');
  return otro !== null && yaHaEmpezado(Number(tramo[1]), otro, hoy);
};
const esDeUnDiaSinLeer = (lectura: Lectura): boolean =>
  ANTES_DE_UN_DIA.test(lectura.antes) ||
  (HASTA_UN_DIA.test(lectura.antes) &&
    !HASTA_ES_CUANDO.test(lectura.antes) &&
    !DICE_OTRO_DIA.test(lectura.antes)) ||
  esDeDiasSinLeer(lectura);
const noEsEsaHora = (lectura: Lectura): boolean => {
  const { antes, entero } = lectura;
  return (
    (TRAS_OTRO_SENTIDO.test(antes) &&
      !(TRAS_ANTES_O_DESPUES.test(antes) && entero.startsWith('at ')) &&
      !diceCuando(antes)) ||
    esDeUnDiaSinLeer(lectura)
  );
};
/** Y entonces «in the afternoon» es de esa hora: no dice cuándo empieza. */
const DE_OTRA_HORA = new RegExp(`\\b${OTRO_SENTIDO} ${HORA} $`);

const TRAS_UN_MES = new RegExp(`\\b${MES} $`);
/** «Concert 3/13 - 7pm», «Saturday 13 - 7pm»: el trece no puede ser la hora de unas 7pm. */
const esDeUnaFecha = ({ grupos: [uno = ''], entero, antes }: Lectura): boolean =>
  antes.endsWith('/') || Number(uno) > 12 || (/ [-–] /.test(entero) && TRAS_UN_MES.test(antes));

const TRAS_DECIR_EL_DIA = new RegExp(`\\b(?:${DIA_O_CORTO}|today|tomorrow),? $`);
const HORAS: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:from|between) (${HORA}) (?:to|and|until|till) (${HORA})(?!(?:st|nd|rd|th)| (?:of )?${MES})`,
      'g',
    ),
    leer: (lectura) =>
      /[:.]\d|\d ?[ap]\.? ?m\b|in the|at night|clock/.test(lectura.entero) ||
      DETRAS_DE_HORAS.test(lectura.despues)
        ? dosHoras(lectura)
        : null,
  },
  {
    patron: new RegExp(
      `\\b(\\d{1,2}(?::[0-5]\\d)?)\\s?(?:-|–|to)\\s?(\\d{1,2}(?::[0-5]\\d)?\\s?[ap]\\.?\\s?m\\b\\.?)`,
      'g',
    ),
    // «Concert March 20 - 7pm»: el veinte es de la fecha.
    leer: (lectura) => (esDeUnaFecha(lectura) ? null : dosHoras(lectura)),
  },
  {
    patron: new RegExp(
      `\\b(\\d{1,2})\\s?(?:-|–|to)\\s?(\\d{1,2})\\b(?!(?:st|nd|rd|th)|\\s?(?:of )?${MES}|[/:.%]\\d)`,
      'g',
    ),
    leer: (lectura) =>
      TRAS_EL_DIA.test(lectura.antes) && DETRAS_DE_HORAS.test(lectura.despues)
        ? dosHoras(lectura)
        : null,
  },
  {
    patron: new RegExp(
      `\\b(?:at|around|by) (${HORA})(?:\\s?(?:-|–|to|until|till)\\s?(${HORA}))?(?!(?:st|nd|rd|th)| (?:of )?${MES}|[/-]\\d)`,
      'g',
    ),
    leer: (lectura) => (DE_VARIOS.test(lectura.despues) ? null : dosHoras(lectura)),
  },
  {
    patron: new RegExp(`\\b(${HORA_CLARA})(?:\\s?(?:-|–|to|until|till)\\s?(${HORA}))?`, 'g'),
    leer: dosHoras,
  },
  {
    // «Lunch Friday noon», pegado al día, también es la hora. «The noon service», no.
    patron: /\b(at |around )?(noon|midday|midnight)\b/g,
    leer: ({ grupos: [delante, cual], antes }) =>
      delante === '' && !TRAS_DECIR_EL_DIA.test(antes)
        ? null
        : {
            empieza: { hora: cual === 'midnight' ? 24 : 12, minuto: 0, franja: null, exacta: true },
          },
  },
];

const CUANTO = `(half an|${N}(?: and a half)?)\\s?(minutes?|mins?|hours?|days?|weeks?)( and a half)?`;
function minutosDe(cuantos = '', unidad = '', pico = ''): number {
  const una = unidad.startsWith('min')
    ? MINUTOS_POR.minuto
    : { hour: MINUTOS_POR.hora, day: MINUTOS_POR.dia, week: MINUTOS_POR.semana }[
        unidad.replace(/s$/, '') as 'hour'
      ];
  if (cuantos === 'half an') return una / 2;
  const media = pico !== '' || cuantos.endsWith(' and a half');
  return una * (numero(cuantos.replace(' and a half', '')) + (media ? 0.5 : 0));
}

const AVISOS: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:and )?(?:(?:remind me|let me know|alert me|with (?:a )?reminder) )?${CUANTO} (?:before|earlier)\\b`,
      'g',
    ),
    leer: ({ grupos: [cuantos, unidad, pico] }) => ({ aviso: minutosDe(cuantos, unidad, pico) }),
  },
];

const ENCARGOS: readonly Regla[] = [
  {
    // La palabra entera: de «Remember tomatoes» se comía «to».
    patron: /^\s*(?:remind me|remember|don['’]t forget)\b(?: (?:to|that|about)\b)?/g,
    leer: () => ({ esTarea: true, aviso: 0 }),
  },
  { patron: /^\s*(?:task|to-?do)\s?:/g, leer: () => ({ esTarea: true }) },
];

const TODO_EL_DIA: readonly Regla[] = [{ patron: /\ball day(?: long)?\b/g, leer: () => ({}) }];

/** «Practice every day at 7 for 3 weeks»: lo que dura es la repetición, y no cada vez. */
const TRAS_REPETIRSE = new RegExp(
  `\\b(?:(?:every|each) (?:other |${N} )?(?:day|morning|afternoon|evening|night|week|month|weekday|weekend|${DIA})s?|daily|weekly|(?:mon|tues|wednes|thurs|fri|satur|sun|week)days|weekends)\\s*$`,
);
const DURACIONES: readonly Regla[] = [
  {
    patron: new RegExp(`\\bfor ${CUANTO}\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico], antes }) => {
      const dura = minutosDe(cuantos, unidad, pico);
      // «Buy food for 3 days» no es estar tres días comprando.
      const esEncargo = SE_HACE.test(/[a-z]+/.exec(antes)?.[0] ?? '');
      return dura >= MINUTOS_POR.dia && esEncargo && !TRAS_REPETIRSE.test(antes) ? null : { dura };
    },
  },
];

const FRANJAS_DICHAS: readonly Regla[] = [
  {
    patron: /\b(?:in the (morning|afternoon|evening)|at (night))\b/g,
    leer: ({ grupos: [franja, noche] }) => ({ franja: FRANJAS[franja || noche || '']! }),
  },
];

const LISTA_DE_DIAS = `${DIA_O_CORTO}(?:(?:, | and |, and | ?& ?|/)(?:every )?${DIA_O_CORTO})*`;
const EN_LISTA = new RegExp(`\\b${unaDe(DIAS)}\\b`, 'g');
const diasEn = (texto: string): readonly number[] => [
  ...new Set((texto.match(EN_LISTA) ?? []).map((dia) => DIAS[dia as keyof typeof DIAS]!)),
];
const TODOS = [1, 2, 3, 4, 5, 6, 7];
/** «Monday to Thursday», «Mon-Sat», y hasta qué día. */
const DE_LUNES_A = `(?:monday|mon)\\s?(?:to|through|thru|-|–)\\s?`;
/** «On Monday and Wednesday» son esos dos, y no todos: aquí no lleva nada delante. */
const CON_PREPOSICION = /\b(?:on|by|this|next|last|the|from|for|with|good|palm|easter|ash|holy) $/;
/** «The second business day of every month»: ni cuál es, ni entonces cada cuánto. */
const DE_UNO_DE_CADA =
  /\b(?:\d+(?:st|nd|rd|th)?|first|second|third|fourth|last|start|beginning|middle|end) (?:[a-z]+ ){0,3}of $/;

/** Va detrás de otro: «the first and third Sunday» son dos, y no solo el tercero. */
const TRAS_OTRO_ORDEN = new RegExp(`\\b${ORDEN}(?:,| and)(?: the)? $`);

const REPETICIONES: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\bevery day (?:except|but)(?: for)?(?: on)? (?:(${LISTA_DE_DIAS})|(?:the )?weekends?)(?![a-z])`,
      'g',
    ),
    leer: ({ grupos: [menos = ''] }) => {
      const quitados = menos === '' ? [6, 7] : diasEn(menos);
      return { repite: { cada: 'semana', dias: TODOS.filter((dia) => !quitados.includes(dia)) } };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:on )?(?:the |every |each )?(${ORDEN}) (${DIA})(?: (?:of|in) (?:every|each|the) month)?\\b`,
      'g',
    ),
    leer: ({ grupos: [orden = '', dia = ''], entero, antes }) =>
      /every|each/.test(entero) && !TRAS_OTRO_ORDEN.test(antes)
        ? { repite: { cada: 'mes', orden: { cual: ORDENES[orden]!, dia: DIAS_ENTEROS[dia]! } } }
        : null,
  },
  {
    // El último es el 31, que donde no lo hay cae el último. Empieza en el primer mes que lo
    // tenga: desde uno de 30 se quedaría en el 30 para siempre.
    patron: /\b(?:on )?(?:the )?(?:(first|last) day|(first)|end) of (?:every|each) month\b/g,
    leer: ({ entero, hoy }) => {
      const fecha = proximoNumero(/first/.test(entero) ? 1 : 31, hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'mes' } };
    },
  },
  {
    patron: new RegExp(`\\b(?:every|each) (?:${CUAL} (?:of )?(${MES})|(${MES}) ${CUAL})\\b`, 'g'),
    leer: ({ grupos: [uno = '', mesUno = '', mesDos = '', dos = ''], hoy }) => {
      const mes = MESES[mesUno === '' ? mesDos : mesUno]!;
      const fecha = diaYMes(Number(uno === '' ? dos : uno), mes, undefined, hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'ano' } };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:(?:on )?the ${CUAL} of (?:every|each) month|(?:every|each) month,? on the ${CUAL})\\b`,
      'g',
    ),
    leer: ({ grupos, hoy }) => {
      const fecha = proximoNumero(Number(grupos.find((uno) => uno !== '')), hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'mes' } };
    },
  },
  {
    patron: new RegExp(`\\bevery (${N}|other) (day|week|month|year)s?\\b`, 'g'),
    leer: ({ grupos: [cuantos = '', unidad = ''] }) => {
      const intervalo = cuantos === 'other' ? 2 : numero(cuantos);
      return intervalo < 1 || intervalo > 99
        ? null
        : { repite: { cada: UNIDADES[unidad as 'day'], intervalo } };
    },
  },
  {
    patron: new RegExp(`\\bevery other (${DIA})\\b`, 'g'),
    leer: ({ grupos: [dia = ''] }) => ({
      repite: { cada: 'semana', intervalo: 2, dias: [DIAS_ENTEROS[dia]!] },
    }),
  },
  {
    patron: new RegExp(
      `\\b(?:(?:every day |from )?${DE_LUNES_A}(?:friday|fri)|(?:every|on) weekdays?|weekdays)\\b`,
      'g',
    ),
    leer: () => ({ repite: { cada: 'semana', dias: [1, 2, 3, 4, 5] } }),
  },
  {
    // «From Friday to Sunday» es un retiro. De lunes a sábado, un horario.
    patron: new RegExp(
      `\\b(?:every day |from )?${DE_LUNES_A}(thursday|thu(?:rs?)?|saturday|sat|sunday|sun)\\b`,
      'g',
    ),
    leer: ({ grupos: [hasta = ''] }) => ({
      repite: { cada: 'semana', dias: TODOS.slice(0, DIAS[hasta as keyof typeof DIAS]) },
    }),
  },
  {
    patron: /\b(?:every weekend|(?:on )?weekends)\b/g,
    leer: () => ({ repite: { cada: 'semana', dias: [6, 7] } }),
  },
  {
    patron: new RegExp(`\\b(?:every |each |on (?=\\w+days))(${LISTA_DE_DIAS})(?![a-z'’])`, 'g'),
    leer: ({ grupos: [dias = ''] }) => ({ repite: { cada: 'semana', dias: diasEn(dias) } }),
  },
  {
    // «Mondays and Wednesdays», «Tue & Thu», sin más, es cada semana. «Sat and Sun», no.
    patron: new RegExp(`\\b${LISTA_DE_DIAS}(?![a-z'’])`, 'g'),
    leer: ({ entero, antes }) => {
      const dias = diasEn(entero);
      const enPlural = /days\b/.test(entero);
      return CON_PREPOSICION.test(antes) || (!enPlural && (dias.length < 2 || vanSeguidos(dias)))
        ? null
        : { repite: { cada: 'semana', dias } };
    },
  },
  {
    patron: /\b(?:every|each) (morning|afternoon|evening|night)\b/g,
    leer: ({ grupos: [franja = ''] }) => ({ repite: { cada: 'dia' }, franja: FRANJAS[franja]! }),
  },
  {
    patron: /\b(?:every|each) (day|week|month|year)\b/g,
    leer: ({ grupos: [unidad = ''], antes }) =>
      DE_UNO_DE_CADA.test(antes) ? null : { repite: { cada: UNIDADES[unidad as 'day'] } },
  },
  {
    patron: /\b(daily|weekly|monthly|yearly|annually)\b(?= *(?:$|[,.;\n]|at\b|on\b))/g,
    leer: ({ grupos: [como = ''] }) => ({
      repite: {
        cada:
          ({ daily: 'dia', weekly: 'semana', monthly: 'mes' } as const)[como as 'daily'] ?? 'ano',
      },
    }),
  },
];

/**
 * «Tuesdays in January», «every Tuesday at 7 in March», «from January to March». Pegado a lo que
 * se repite o a su hora, o delante de todo.
 */
const MESES_EN_QUE_SE_REPITE: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:in|of|during|from)(?: the month of)? (${MES})(?: (to|through|until|till|and) (${MES}))?${ANO}\\b(?! \\d)`,
      'g',
    ),
    leer: (lectura) => {
      const { grupos, entero, antes } = lectura;
      const [mes = '', hasta = '', otro = '', ano] = grupos;
      if (!trasHueco(antes) && antes.trim() !== '') return null;
      // «From January», sin más, no dice cuándo acaba.
      if (entero.startsWith('from') && otro === '') return null;
      const [uno, dos] = [MESES[mes]!, MESES[otro]];
      if (hasta === 'and' && dos !== (uno % 12) + 1) return null;
      return duranteUnMes(uno, dos, ano, lectura);
    },
  },
  {
    patron: /\b(?:(?:in|of|during) )?(this|next) month\b(?!['’])/g,
    leer: (lectura) => {
      const { ano, mes } = moverMes(mesDe(lectura.hoy), lectura.grupos[0] === 'next' ? 1 : 0);
      return trasHueco(lectura.antes) ? duranteUnMes(mes, undefined, String(ano), lectura) : null;
    },
  },
];

const lunesQueViene = (hoy: string): string => moverDia(hoy, 8 - diaDeLaSemanaDe(hoy));

/** Primero el mes, como en Estados Unidos, salvo que no pueda ser. */
function enCifras([uno = '', otro = '', ano = '']: readonly string[], hoy: string): string | null {
  const [mes, dia] = Number(uno) > 12 ? [otro, uno] : [uno, otro];
  return diaYMes(Number(dia), Number(mes), ano, hoy);
}

/** «1/2 pound» y «24/7» no son un día. */
const FRACCION = /^(?:1\/[234]|2\/3|3\/4|24\/7)$/;
const SIGUE_LA_FRASE = /^ (?!(?:with|at|in|for|by|on|to|and|from|until|till)\b)[a-z]/;
/** «Sunday service», «the 13th wedding», «1st and 2nd service». */
const SIGUE_UN_NOMBRE =
  /^(?:(?:,| and| or| &) (?:the )?\d{1,2}(?:st|nd|rd|th))* (?!(?:with|w|at|in|for|by|on|to|through|thru|and|or|from|until|till|before|after|if|so|because|when|then|please)\b)[a-z]/;
const esFraccion = (cifras: string, despues: string): boolean =>
  FRACCION.test(cifras) && (cifras === '24/7' || SIGUE_LA_FRASE.test(despues));

/** «September 4 until June 19» es un tramo, y se lee entero. */
const TRAS_EL_PRIMERO = new RegExp(`\\b${MES} ${CUAL} $`);

const FINALES: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:until|till) (?:${CUAL} (?:of )?(${MES})|(${MES}) ${CUAL})${ANO}\\b`,
      'g',
    ),
    leer: ({ grupos: [uno = '', mesUno = '', mesDos = '', dos = '', ano], antes, hoy }) => {
      if (mesDos !== '' && TRAS_EL_PRIMERO.test(antes)) return null;
      const mes = MESES[mesUno === '' ? mesDos : mesUno]!;
      const hasta = diaYMes(Number(uno === '' ? dos : uno), mes, ano, hoy);
      return hasta === null ? null : { hasta };
    },
  },
  {
    patron: /\b(?:until|till) (\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g,
    leer: ({ grupos, hoy }) => {
      const hasta = enCifras(grupos, hoy);
      return hasta === null ? null : { hasta };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:until|till) (?:the end of )?(${MES}|(?:the )?year)${ANO}\\b(?! \\d)`,
      'g',
    ),
    leer: ({ grupos: [mes = '', ano], hoy }) => {
      const primero = diaYMes(
        1,
        MESES[mes] ?? 12,
        ano === '' ? undefined : ano,
        primerDiaDe(mesDe(hoy)),
      );
      return primero === null ? null : { hasta: ultimoDiaDe(mesDe(primero)) };
    },
  },
];

/** Desde cuándo, que es también cuándo. */
const PARA = '(?:on |by |from |(?:starting|beginning) (?:on |from )?)?';
/** «Last Sunday», sin decir de qué mes, no es el próximo domingo. Ni lo es el de Ramos. */
const TRAS_UN_ORDEN = new RegExp(`\\b(?:${ORDEN}|good|palm|easter|ash|holy|maundy|black) $`);
/** Lo que va al lado de un día abreviado para que lo sea. */
const DICE_QUE_ES_UN_DIA = /\b(?:on|by|this|next|from|starting) $/;
const DETRAS_DE_UN_DIA = /^\s*(?:$|[,;\n]|\d|(?:at|from|morning|afternoon|evening|night)\b)/;
const NO_ES_UN_DIA = /\b(?:the|in|a|my|we|he|she|they|i|you|it) $/;

/** «Invitations for the May 2 event» y «prepare Sunday sermon»: el día es del acto, no de la tarea. */
const PARA_EL = /\bfor the $/;
const LO_QUE_SE_PREPARA = /^ (?:sermon|message|homily|teaching|lesson)\b/;
const PRIMERA_PALABRA = /[a-z]+/;

/** «Before Friday» y «until Friday the 19th» no son ese día. */
const TRAS_OTRO_LIMITE = new RegExp(`\\b${OTRO_SENTIDO} (?:the )?(?:${DIA_O_CORTO},? )?$`);
/** «A week from Friday», tampoco. «2 weeks from June 1» y «from Friday to Sunday» son desde cuándo. */
const TRAS_CUANTO = new RegExp(`\\b${N} (?:(day)|week|month|year)s? $`);
const DESDE_UN_DIA = new RegExp(
  `^from (?!${MES}|\\d)(?!.*(?: (?:to|through|thru|until|till) |[-–]))`,
);
const noEsEseDia = ({ antes, entero, despues }: Lectura): boolean => {
  if (diceCuando(antes)) return false;
  if (PARA_EL.test(antes + /^(?:the )?/.exec(entero)![0]) && SIGUE_UN_NOMBRE.test(despues))
    return true;
  if (
    /^(?:mon|tues|wednes|thurs|fri|satur|sun)day$/.test(entero) &&
    LO_QUE_SE_PREPARA.test(despues)
  )
    return SE_HACE.test(PRIMERA_PALABRA.exec(antes)?.[0] ?? '');
  if (TRAS_OTRO_LIMITE.test(antes)) {
    // «Lunch after on Sunday» y «lunch after Sunday service» sí son el domingo.
    const siDiceCuando =
      /^(?:on|from|starting|beginning) /.test(entero) || SIGUE_UN_NOMBRE.test(despues);
    return !(TRAS_ANTES_O_DESPUES.test(antes) && siDiceCuando);
  }
  const cuanto = TRAS_CUANTO.exec(antes);
  if (cuanto === null || !DESDE_UN_DIA.test(entero)) return false;
  // «Fast 3 days from Monday» empieza el lunes; «10 days from today», no hoy, salvo con «for».
  return (
    cuanto[1] === undefined ||
    (/today|tomorrow/.test(entero) && !antes.endsWith(`for ${cuanto[0]}`))
  );
};

/** «April 31 to May 2»: abril no los tiene, y el 2 de mayo solo no es lo que se dijo. «Lesson 3 - May 2», sí. */
const TRAS_OTRO_DIA = new RegExp(
  `(?:\\d(?:st|nd|rd|th)?\\s?${A}|(?:\\b(?:${MES}|${DIA_O_CORTO},?|the) \\d{1,2}|\\d(?:st|nd|rd|th))\\s?[-–—]|\\d[-–])` +
    `\\s?(?:the )?(?:${DIA_O_CORTO},? )?$`,
);
/** «Lesson 3 - 20 March»: el tres es de la lección. */
const TRAS_LO_NUMERADO =
  /\b(?:lesson|chapter|psalm|part|session|class|group|room|unit|module|level|step|topic|study|message|sermon|series|episode|week|team|round|phase|table|page|book|number|no\.?|#) ?$/;
const esElNumeroDe = (antes: string, numero: number): boolean =>
  TRAS_LO_NUMERADO.test(antes) || esCapitulo(antes, numero);
const NUMERADO: Numerado = {
  esElNumeroDe,
  duraPoco: /\b(?:meeting|service|rehearsal|practice|appointment|visit|dinner) $/,
  duraDias:
    /\b(?:fast|prayer|campaign|crusade|camp|retreat|revival|vacation|holiday|trip|tour|conference|seminar|mission|outreach|vbs|fair|festival|course|exam)s?(?: [a-z]+){0,3} $/,
};
/**
 * «Friday the 12th grade graduation» y «the 25th anniversary»: el número no es del día. En
 * «Friday the 12th Grade 5 class», el del curso va detrás.
 */
const NO_ES_SU_NUMERO =
  '(?! (?:annual|anniversary|birthday|grade(?! \\d)|graders?|floor|street)\\b| of (?!(?:the|this|next) month\\b))';
/** «Sunday the 2nd service is at 11:30»: el segundo es de los cultos. */
const CUAL_DE_ELLOS =
  '[1-6](?:st|nd|rd|th) (?:services?|mass|teams?|groups?|class|rehearsals?|sessions?|shifts?|choirs?|meeting|half|round|reading|bus|crew)\\b';
/** Si detrás va una fecha que no se ha entendido, el día de la semana solo tampoco vale. */
const CON_SU_FECHA =
  `,? (?:(?:morning|afternoon|evening|night),? )?(?:the (?!${CUAL_DE_ELLOS})(?:[12]?\\d|3[01])(?:st|nd|rd|th)?\\b${NO_ES_SU_NUMERO}|` +
  `(?:the )?(?:${MES} \\d|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MES}\\b|\\d{1,2}(?:\\/\\d|-\\d{1,2}-\\d)))`;
/** «The 12th» y «12». Lo que lleva detrás dice que es otra cosa. */
const CON_NUMERO = '(\\d{1,2})(?:st|nd|rd|th)?\\b(?![-/.:,]\\d|%)';
/** «Friday-Sunday the 12th-14th»: el 12 es el viernes. */
const DESDE_OTRO_DIA = new RegExp(`\\b${unaDe(DIAS)}\\b\\.?(?:,| and| &|\\s?(?:${A}|[-–—]))\\s?$`);
const ES_UN_ORDINAL = /\bthe \d|\d(?:st|nd|rd|th)\b/;
/**
 * «-14th», «to the 14th» y, pegado, «-14» detrás de un 12 son otro día. «-5» puede ser la hora, y
 * en «the 12th - 3rd chapter» el tercero es de los capítulos.
 */
const OTRO_DIA = `(\\s*(?:${A}|[-–—])\\s*(?:the )?)${CON_NUMERO}(?! (?:of )?${MES}\\b)${NO_ES_SU_NUMERO}`;
const SIGUE_OTRO_DIA = new RegExp(`^${OTRO_DIA}`);
const elOtroDia = (uno: number, despues: string): number | null => {
  const [entero = '', enMedio = '', otro] = SIGUE_OTRO_DIA.exec(despues) ?? [];
  const pegado = /^[-–—]$/.test(enMedio) && uno < Number(otro);
  const esOtraCosa = SIGUE_UN_NOMBRE.test(despues.slice(entero.length)) && /^ /.test(enMedio);
  return otro !== undefined && (pegado || ES_UN_ORDINAL.test(entero)) && !esOtraCosa
    ? Number(otro)
    : null;
};
/** «Friday the 12th-5»: el doce es el día. El cinco, la hora o hasta cuándo, se queda escrito. */
const PUEDE_SER_LA_HORA = new RegExp(`^-(\\d{1,2})\\b(?![-/.:,]\\d|%| (?:of )?${MES}\\b)`);
/** «A week from today» es dentro de siete días. «Fast a week from today» puede durar esos siete. */
const EN_UNA_SEMANA = /^(?:a|one|1) week from today$/;
const DURA_ESA_SEMANA = /\b(?:for|fast(?:ing)?|pray(?:ing|er)?|off|away|out) $/;
const DIA_CON_NUMERO = `(${unaDe(DIAS)})\\b\\.?,? (?:the )?${CON_NUMERO}`;

/** «Move rehearsal from Friday the 12th to Sunday the 14th» no dura tres días. */
const CAMBIA_DE_DIA = new RegExp(`${TRAS_APLAZAR.source}|\\b(?:changed?|switch(?:ed)?)\\b`);
/** En «Rescheduled: small group Friday the 12th to Saturday the 13th» ya se dice cuándo queda. */
const cambiaDeDia = (antes: string): boolean => CAMBIA_DE_DIA.test(antes) && !antes.includes(':');
/** Y el primero de los dos es de cuando era. */
const ERA_ANTES = new RegExp(
  `^(?:from )?${DIA_CON_NUMERO}\\s*(?:to|until|till) (?:${DIA_O_CORTO}|the \\d)`,
);

/** «May 5 to 7 at the lake» son días; «May 5 to 7pm», no. */
const NO_ES_LA_HORA = '(?!:| ?[ap]\\.? ?m\\b)';

/** Un día de la semana con su número y sin nada más, solo si no hay que irse más lejos. */
const DOS_MESES = 62;
const DIAS_DE_LA_SEMANA = 7;
/** «The 5th-7th and the 12th-14th» son dos tramos, y no se elige uno. */
const OTRO_TRAMO = /^(?:,| and| or| &|, and) (?:the )?\d/;
const TRAS_OTRO_TRAMO = /\d(?:st|nd|rd|th)(?:,| and| or| &|, and) $/;

const FECHAS: readonly Regla[] = [
  {
    // «May 5 and 6». «May 5 and 12» son dos días sueltos, y se quedan escritos.
    patron: new RegExp(
      `\\b${PARA}(${MES}) ${CUAL} (?:and|&) ${CUAL}${ANO}\\b${NO_ES_LA_HORA}`,
      'g',
    ),
    leer: ({ grupos: [mes = '', uno, otro, ano], hoy }) =>
      deSeguidas([uno, otro].map((cual) => diaYMes(Number(cual), MESES[mes]!, ano, hoy))),
  },
  {
    // «Food drive 10-2 April 17», «Lesson 3 March 20»: el día va detrás del mes, y lo de delante
    // son horas o cuál es la lección.
    patron: new RegExp(
      `\\b(${MES}) ${CUAL}${ANO}\\b(?!\\s?(?:to|through|until|and|&|-|–)\\s?(?:${MES} )?\\d)`,
      'g',
    ),
    leer: ({ grupos: [mes = '', cual, ano], antes, despues, hoy }) => {
      const numero = /\d{1,2} $/.exec(antes)?.[0] ?? '';
      const delante = antes.slice(0, antes.length - numero.length);
      const esDeOtraCosa =
        numero !== '' &&
        (/\d\s?(?:to|-|–)\s?$|\bday $/.test(delante) || esElNumeroDe(delante, Number(numero)));
      return esDeOtraCosa && !SIGUE_UN_NOMBRE.test(despues)
        ? enFechaConMes(diaYMes(Number(cual), MESES[mes]!, ano, hoy))
        : null;
    },
  },
  {
    // «From May 5 to 7», «May 5-7», «from May 30 to June 2».
    patron: new RegExp(
      `\\b(?:from )?(${MES}) ${CUAL}\\s?(?:to|-|–|until|through)\\s?(?:(${MES}) )?${CUAL}${ANO}\\b${NO_ES_LA_HORA}`,
      'g',
    ),
    leer: ({ grupos: [dicho = '', uno, otroMes = '', otro, ano], entero, hoy }) => {
      const mes = MESES[dicho]!;
      // «Concert March 20 - 7» puede ser la hora.
      if (otroMes === '' && Number(uno) > Number(otro) && / [-–] /.test(entero)) return null;
      // «March 30 to 2» acaba en abril.
      const suMes = Number(uno) > Number(otro) ? (mes % 12) + 1 : mes;
      return deUnoAOtro(
        { numero: Number(uno), mes },
        { numero: Number(otro), mes: MESES[otroMes] ?? suMes },
        ano,
        hoy,
      );
    },
  },
  {
    patron: new RegExp(
      `\\b(?:from )?(?:${DIA_O_CORTO},? )?(?:the )?${CUAL}\\s?(?:to|through|-|–)\\s?(?:${DIA_O_CORTO},? )?(?:the )?${CUAL} (?:of )?(${MES})${ANO}\\b`,
      'g',
    ),
    leer: (lectura) => {
      const [uno, otro, mes = '', ano] = lectura.grupos;
      const tramo = deUnoAOtro(
        { numero: Number(uno), mes: undefined },
        { numero: Number(otro), mes: MESES[mes]! },
        ano,
        lectura.hoy,
      );
      return tramo === null || noEsElPrimero(lectura, tramo, NUMERADO) ? null : tramo;
    },
  },
  {
    // «Friday the 12th to Sunday the 14th», «the 12th to Sunday the 14th», y con la hora entre
    // los dos.
    patron: new RegExp(
      `\\b(?:from )?(?:${DIA_CON_NUMERO}|the ${CON_NUMERO})\\s*(?:${A}\\s*(${unaDe(DIAS)})\\b(?!,? (?:the )?\\d|['’])|(?:${A}|-|–|—)\\s*${DIA_CON_NUMERO}(?! (?:of )?${MES}))`,
      'g',
    ),
    leer: ({
      grupos: [dia = '', uno = '', sinDia, soloDia = '', otroDia = '', otro],
      entero,
      antes,
      hoy,
    }) => {
      const suDia = DIAS[(soloDia === '' ? otroDia : soloDia) as keyof typeof DIAS]!;
      const tramo = deDiaADia(
        { numero: Number(uno || sinDia), dia: DIAS[dia as keyof typeof DIAS] ?? null },
        soloDia === '' ? { numero: Number(otro), dia: suDia } : { numero: null, dia: suDia },
        hoy,
      );
      if (tramo?.fecha === undefined || cambiaDeDia(antes)) return null;
      // «Lock-in Friday 8 to Saturday 9» son las horas, salvo si esos son los días que vienen.
      const puedenSerHoras =
        !ES_UN_ORDINAL.test(entero) && Math.max(Number(uno), Number(otro)) <= 12;
      return puedenSerHoras && tramo.fecha > moverDia(hoy, 7) ? null : tramo;
    },
  },
  {
    // «Friday the 12th-14th», «Friday the 12th to the 14th». «Friday 12-14» son horas.
    patron: new RegExp(
      `\\b(?:from )?(${unaDe(DIAS)})\\b\\.?,? (?:the )?(\\d{1,2})(?:st|nd|rd|th)?(\\s*(?:${A}|-|–|—)\\s*(?:the )?)${CON_NUMERO}(?! (?:of )?${MES}\\b)${NO_ES_SU_NUMERO}`,
      'g',
    ),
    leer: ({ grupos: [dia = '', uno, enMedio = '', otro], entero, antes, despues, hoy }) => {
      const seguidos = /^[-–—]$/.test(enMedio) && Number(uno) < Number(otro);
      const elOtro = entero.slice(entero.lastIndexOf(enMedio));
      if (!ES_UN_ORDINAL.test(seguidos ? entero : elOtro)) return null;
      if (DESDE_OTRO_DIA.test(antes) || (cambiaDeDia(antes) && !/[-–—]/.test(enMedio))) return null;
      const numero = Number(uno);
      const tramo = deDiaADia(
        { numero, dia: DIAS[dia as keyof typeof DIAS]! },
        { numero: Number(otro), dia: null },
        hoy,
      );
      // «Friday the 12th - 3rd chapter» y «Saturday 2nd to 4th shift» no son un tramo.
      const deOtraCosa =
        SIGUE_UN_NOMBRE.test(despues) &&
        (/^ /.test(enMedio) || tramo?.fecha !== proximoNumero(numero, hoy));
      return deOtraCosa ? null : tramo;
    },
  },
  {
    // «The 12th-14th», «from the 12th to the 14th of next month».
    patron: new RegExp(
      `\\b(?:on |from |starting )?the (\\d{1,2})(?:st|nd|rd|th)${OTRO_DIA}( of next month\\b)?`,
      'g',
    ),
    leer: ({ grupos: [primero, , , queViene = ''], entero, antes, despues, hoy }) => {
      if (TRAS_EL_DIA.test(antes) || DESDE_OTRO_DIA.test(antes)) return null;
      if (cambiaDeDia(antes) && !/[-–—]/.test(entero)) return null;
      if (TRAS_OTRO_TRAMO.test(antes)) return null;
      const uno = Number(primero);
      const otro = elOtroDia(uno, entero.replace(/^\D*\d+../, ''));
      if (otro === null || SIGUE_UN_NOMBRE.test(despues) || OTRO_TRAMO.test(despues)) return null;
      return queViene === '' ? deNumeroANumero(uno, otro, hoy) : delMesQueViene(uno, otro, hoy);
    },
  },
  {
    patron: new RegExp(
      `\\b(?:from )?(${unaDe(DIAS)}) ?(?:to|until|till|through|thru|-|–) ?(${unaDe(DIAS)})(?![a-z'’])`,
      'g',
    ),
    leer: ({ grupos: [uno = '', otro = ''], hoy }) => {
      const fecha = proximoDia(DIAS[uno as keyof typeof DIAS]!, hoy);
      return { fecha, fechaFin: proximoDia(DIAS[otro as keyof typeof DIAS]!, fecha) };
    },
  },
  {
    patron: new RegExp(`\\b(?:on |this )?(${LISTA_DE_DIAS})(?![a-z'’])`, 'g'),
    leer: ({ grupos: [lista = ''], hoy }) => {
      const dias = diasEn(lista);
      if (!vanSeguidos(dias)) return null;
      const fecha = proximoDia(dias[0]!, hoy);
      return { fecha, fechaFin: moverDia(fecha, dias.length - 1) };
    },
  },
  {
    // «The last Sunday of March», «the first Sunday of the month», «the last day of May».
    patron: new RegExp(
      `\\b${PARA}(?:the )?(${ORDEN}) (${DIA}|day) (?:of|in) (?:(${MES})${ANO}|(?:the|this|(next)) month)\\b`,
      'g',
    ),
    leer: ({ grupos: [orden = '', dia = '', mes = '', ano, queViene = ''], antes, hoy }) => {
      if (TRAS_OTRO_ORDEN.test(antes)) return null;
      const desde = queViene === '' ? hoy : primerDiaDe(moverMes(mesDe(hoy), 1));
      const cuando = { mes: MESES[mes], ano };
      return enFecha(ordinalDelMes(ORDENES[orden]!, DIAS_ENTEROS[dia] ?? null, cuando, desde));
    },
  },
  {
    patron: new RegExp(
      `\\b${PARA}(?:${DIA_O_CORTO},? )?(?:the )?(?:(${MES}) (?:the )?${CUAL}|${CUAL} (?:of )?(${MES}))${ANO}\\b(?!:\\d| (?:and|&) \\d)`,
      'g',
    ),
    leer: ({ grupos: [mesUno = '', uno = '', otro = '', mesDos = '', ano], antes, hoy }) =>
      TRAS_OTRO_DIA.test(antes)
        ? null
        : enFechaConMes(
            diaYMes(
              Number(uno === '' ? otro : uno),
              MESES[mesUno === '' ? mesDos : mesUno]!,
              ano,
              hoy,
            ),
          ),
  },
  {
    patron: /\b(?:on |by )?(\d{4})-(\d{2})-(\d{2})\b/g,
    leer: ({ grupos: [ano, mes, cual], hoy }) =>
      enFechaConMes(diaYMes(Number(cual), Number(mes), ano, hoy)),
  },
  {
    patron: new RegExp(
      `\\b${PARA}(?:${DIA_O_CORTO},? )?(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{4}|\\d{2}))?\\b`,
      'g',
    ),
    leer: ({ grupos, entero, despues, hoy }) =>
      esFraccion(entero, despues) ? null : enFechaConMes(enCifras(grupos, hoy)),
  },
  {
    patron: /\b(?:in )?(?:a|one|1) week from today\b(?!['’])/g,
    leer: ({ antes, hoy }) =>
      DURA_ESA_SEMANA.test(antes) ? null : { fecha: moverDia(hoy, DIAS_DE_LA_SEMANA) },
  },
  {
    patron:
      /\b(?:by |for |from |starting |beginning )?(the day after tomorrow|day after tomorrow|tomorrow|today)(?!['’])(?: (morning|afternoon|evening|night))?\b/g,
    leer: ({ grupos: [cual = '', franja = ''], hoy }) => ({
      fecha: moverDia(hoy, cual === 'today' ? 0 : cual === 'tomorrow' ? 1 : 2),
      ...(franja === '' ? {} : { franja: FRANJAS[franja]! }),
    }),
  },
  {
    patron: /\b(tonight|this (?:morning|afternoon|evening))\b/g,
    leer: ({ grupos: [cual = ''], hoy }) => ({
      fecha: hoy,
      franja: FRANJAS[cual.replace('this ', '')] ?? 'noche',
    }),
  },
  {
    patron: new RegExp(`\\bin ${CUANTO}(?!['’])\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad = '', pico], antes, hoy }) => {
      // «Friday in two weeks» es un viernes, y no el día que hace catorce.
      if (TRAS_EL_DIA.test(antes)) return null;
      const minutos = minutosDe(cuantos, unidad, pico);
      return /^(?:day|week)/.test(unidad)
        ? { fecha: moverDia(hoy, Math.round(minutos / MINUTOS_POR.dia)) }
        : { dentroDe: minutos };
    },
  },
  {
    patron: new RegExp(`\\bin (${N}) (month|year)s?\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad], antes, hoy }) => {
      if (TRAS_EL_DIA.test(antes)) return null;
      const mes = moverMes(mesDe(hoy), numero(cuantos) * (unidad === 'year' ? 12 : 1));
      const ultimo = ultimoDiaDe(mes);
      const mismo = `${ultimo.slice(0, 8)}${hoy.slice(8)}`;
      return { fecha: mismo > ultimo ? ultimo : mismo };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:on )?(?:(${DIA}) (?:of )?next week|next week (?:on )?(${DIA}))\\b`,
      'g',
    ),
    leer: ({ grupos, hoy }) => ({
      fecha: moverDia(lunesQueViene(hoy), DIAS_ENTEROS[grupos.find((uno) => uno !== '')!]! - 1),
    }),
  },
  {
    // «Sunday the 21st»: el próximo en que coincidan. «Friday 7» suele ser la hora: sin «the»
    // ni terminación, solo los números que no pueden serlo.
    patron: new RegExp(
      `\\b${PARA}(?:this |next )?(${unaDe(DIAS)})\\b\\.?(?: (morning|afternoon|evening|night))?,? (?:(the )?(\\d{1,2})(?:st|nd|rd|th)|(the )(\\d{1,2})|(1[3-9]|2\\d|3[01]))\\b(?![/.:,]\\d|%| (?:of )?${MES}\\b| of next\\b)${NO_ES_SU_NUMERO}(?: of (?:the|this) month\\b)?(?: (morning|afternoon|evening|night)\\b(?! of))?`,
      'g',
    ),
    leer: ({ grupos, entero, antes, despues, hoy }) => {
      const [dia = '', antesDelNumero = '', el1 = '', uno = '', el2 = '', dos = '', tres = ''] =
        grupos;
      if (TRAS_OTRO_DIA.test(antes) && !cambiaDeDia(antes)) return null;
      if (cambiaDeDia(antes) && ERA_ANTES.test(entero + despues)) return null;
      if (entero.startsWith(dia) && TRAS_UN_ORDEN.test(antes)) return null;
      if (dia in DIAS_CORTOS && NO_ES_UN_DIA.test(antes)) return null;
      const cual = Number(uno || dos || tres);
      if (/^-\d/.test(despues)) {
        const suelto = PUEDE_SER_LA_HORA.exec(despues)?.[1];
        if (uno === '' || suelto === undefined || Number(suelto) > cual) return null;
      }
      const fecha = proximoNumeroEn(cual, DIAS[dia as keyof typeof DIAS]!, hoy);
      const esElProximo = fecha === proximoNumero(cual, hoy);
      // «Saturday the 13th wedding» es el 13 si el próximo cae en sábado. «Sunday the 2nd
      // service» y «Saturday 5th grade picnic», no.
      if (SIGUE_UN_NOMBRE.test(despues) && !(el1 + el2 !== '' && esElProximo)) return null;
      // Ni «dinner Friday 15» es de aquí a siete meses, ni «Friday 15 to 20 people» el 15.
      const estaCerca = fecha !== null && fecha <= moverDia(hoy, DOS_MESES);
      if (tres !== '' && (!estaCerca || /^\s?(?:to|or|and|&|-|–)\s?\d/.test(despues))) return null;
      const franja = FRANJAS[antesDelNumero || (grupos[7] ?? '')];
      return fecha === null ? null : { fecha, ...(franja === undefined ? {} : { franja }) };
    },
  },
  {
    // «The Friday after next» no es el que viene. De «Sunday school», mira ESCUELA_DOMINICAL.
    patron: new RegExp(
      `\\b${PARA}(?:this |next )?(${DIA})(?!['’]| after next\\b| of (?!this)| in ${N} (?:day|week|month)|${CON_SU_FECHA})(?: (morning|afternoon|evening|night))?\\b`,
      'g',
    ),
    leer: ({ grupos: [dia = '', franja = ''], entero, antes, despues, hoy }) =>
      (entero.startsWith(dia) && TRAS_UN_ORDEN.test(antes)) ||
      (dia === 'sunday' && /^ school\b/.test(despues))
        ? null
        : {
            fecha: proximoDia(DIAS_ENTEROS[dia]!, hoy),
            ...(franja === '' ? {} : { franja: FRANJAS[franja]! }),
          },
  },
  {
    // «Meeting Fri 7pm» sí; «sit in the sun at 5» y «buy sun cream», no.
    patron: new RegExp(
      `\\b(${PARA}(?:this |next )?)(${unaDe(DIAS_CORTOS)})\\b(?!['’]|${CON_SU_FECHA})\\.?(?: (morning|afternoon|evening|night)\\b)?`,
      'g',
    ),
    leer: ({ grupos: [delante = '', dia = '', franja = ''], antes, despues, hoy }) =>
      TRAS_UN_ORDEN.test(antes) ||
      NO_ES_UN_DIA.test(antes) ||
      !(DICE_QUE_ES_UN_DIA.test(delante) || DETRAS_DE_UN_DIA.test(despues))
        ? null
        : {
            fecha: proximoDia(DIAS_CORTOS[dia]!, hoy),
            ...(franja === '' ? {} : { franja: FRANJAS[franja]! }),
          },
  },
  { patron: /\bnext week(?!['’])\b/g, leer: ({ hoy }) => ({ fecha: lunesQueViene(hoy) }) },
  {
    patron: /\b(?:on |by |from )?the (\d{1,2})(?:st|nd|rd|th) of next month(?!['’])\b/g,
    leer: ({ grupos: [cual], antes, hoy }) => {
      if (TRAS_OTRO_DIA.test(antes) && !cambiaDeDia(antes)) return null;
      const { ano, mes } = moverMes(mesDe(hoy), 1);
      return enFecha(diaYMes(Number(cual), mes, String(ano), hoy));
    },
  },
  {
    patron: /\b(?:(?:at |by )?(?:the )?(?:start|beginning) of |(of ))?next month(?!['’])\b/g,
    leer: ({ grupos: [de], hoy }) =>
      de === '' ? { fecha: primerDiaDe(moverMes(mesDe(hoy), 1)) } : null,
  },
  {
    patron: /\b(?:this |next |on the |at the )weekend\b/g,
    leer: ({ hoy }) => ({
      fecha: diaDeLaSemanaDe(hoy) >= 6 ? hoy : moverDia(hoy, 6 - diaDeLaSemanaDe(hoy)),
    }),
  },
  {
    patron: /\b(?:at|by) the end of the month\b/g,
    leer: ({ hoy }) => ({ fecha: ultimoDiaDe(mesDe(hoy)) }),
  },
  {
    // Sin «on», solo si ahí acaba lo que dice: «read the 15th chapter» no es el día 15.
    patron: new RegExp(
      `\\b(on |by |from |starting )?the (\\d{1,2})(?:st|nd|rd|th)\\b(?! of (?!(?:the|this) month)|\\s?(?:to|through|until|-|–)\\s?(?:the )?(?:${MES} \\d|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MES}))`,
      'g',
    ),
    leer: ({ grupos: [delante, cual], antes, despues, hoy }) =>
      TRAS_EL_DIA.test(antes) ||
      (delante === '' && !/^\s*(?:$|[,;\n]|(?:at|from|with)\b)/.test(despues)) ||
      // De «the 12th to the 14th», si no se ha leído entero, tampoco vale solo uno. Ni el primero
      // de «from the 1st to the 5th floor».
      elOtroDia(Number(cual), despues) !== null ||
      /^ (?:to|through|thru) (?:the )?\d{1,2}(?:st|nd|rd|th)\b/.test(despues) ||
      (TRAS_OTRO_DIA.test(antes) && !cambiaDeDia(antes))
        ? null
        : enFecha(proximoNumero(Number(cual), hoy)),
  },
];

/** «Sunday school» es un nombre, y se queda en el título. Pero si no se dice otro día, es en domingo. */
const ESCUELA_DOMINICAL: Regla = {
  patron: /\b(?=sunday school\b)/g,
  leer: ({ hoy }) => ({ fecha: proximoDia(DIAS_ENTEROS.sunday!, hoy), supuesta: true }),
};

const SE_HACE =
  /^(?:add|answer|apply|arrange|ask|assign|book|bring|buy|call|cancel|check|choose|clean|collect|complete|confirm|contact|cook|copy|create|deliver|do|download|draft|edit|email|fill|find|finish|fix|follow|get|give|invite|learn|look|mail|make|memorize|message|order|organi[sz]e|pack|paint|pay|phone|pick|plan|post|practi[cs]e|prepare|print|publish|read|record|register|renew|repair|reply|reserve|return|review|ring|schedule|sell|send|share|sign|sort|start|study|submit|take|tell|text|thank|think|translate|update|upload|wash|write)$/;

/** «Wake» es también un velatorio: «wake for Brother Tom», «wake at the funeral home». */
const PARA_QUE_DESPIERTA =
  'for (?:(?:early|morning) )?(?:school|work|church|prayers?|class|breakfast|devotions?|sunrise)\\b';
const DESPERTAR = new RegExp(
  `^[^a-z]*wake (?:${PARA_QUE_DESPIERTA}|up\\b|(?!(?:for|at|from|on|in|of|by|to|with|and|is|will|starts?|begins?|before|after|this|next|tonight|services?|viewing|visitation|reception|meeting|gathering|planning|hosted|funeral)\\b)[a-z])(?!.*\\bnap\\b)`,
);
const VELATORIO = `\\b(?:the|an?|[a-z]+['’]s) wake\\b|\\bwake (?:for (?!the\\b|my\\b)(?!${PARA_QUE_DESPIERTA.slice(4)})[a-z]|(?:services?|viewing|visitation|reception)\\b|.*\\bfuneral\\b)`;
/** «Easter sunrise service», y no la reunión en que se prepara ni el ensayo. */
const AL_AMANECER = new RegExp(
  `^(?!.*\\b(?:plan|planning|prep|rehearsal|practice|committee|team|volunteers?|clean|service meeting)\\b)[^a-z]*(?!${SE_HACE.source.slice(1, -1)}\\b)(?:(?!(?:for|about|to|of|with|before|after)\\b)[a-z'’-]+ ){0,3}sunrise\\b`,
);
const PRIMER_DESAYUNO = 5;
/** «Men's breakfast», y no «plan breakfast», «bread for breakfast» ni «breakfast planning meeting». */
const DESAYUNO = new RegExp(
  `^[^a-z]*(?!${SE_HACE.source.slice(1, -1)}\\b)(?:(?!(?:for|about|to|of|with|before|after)\\b)[a-z'’-]+ ){0,3}` +
    'breakfast\\b(?! (?:clean|committee|plan|prep|set|shop|team))',
);

// ── Lo de organizarse ────────────────────────────────────────────────────

/** «Prayer time with the youth» es una reunión: el rato propio acaba ahí. */
const SOLO_ESO = `(?: alone)?${FIN_DE_TROZO}`;
/** En familia se está en el parque o con los abuelos. En la iglesia, es un culto. */
const CON_ELLOS = `(?:${FIN_DE_TROZO}|(?= (?:at|in|with) )(?!.*\\b(?:church|chapel|congregation)\\b))`;
const RATOS: readonly (readonly [bloque: ClaseDeBloque, dicho: string])[] = [
  [
    'oracion',
    `(?:(?:prayer|quiet|devotional) time|time (?:of|for|in) prayer|time to pray|time (?:alone )?with (?:god|the lord))${SOLO_ESO}`,
  ],
  ['estudio', `(?:(?:bible )?study time|time (?:of|for|to) (?:bible )?study)${SOLO_ESO}`],
  [
    'familia',
    `(?:family time|time (?:with|for) (?:the |my |our )?family|time as a family)${CON_ELLOS}`,
  ],
  ['descanso', `(?:rest time|down ?time|time (?:to|for|of) rest)${SOLO_ESO}`],
  ['pendientes', `(?:time for (?:my )?to-?dos|to-?do time)${SOLO_ESO}`],
];
/** Dicho con una sola palabra, solo si es de cada día: «Prayer Thursday at 7» es un culto. */
const DE_CADA_DIA: Readonly<Record<string, ClaseDeBloque>> = {
  prayer: 'oracion',
  pray: 'oracion',
  devotions: 'oracion',
  devotional: 'oracion',
  study: 'estudio',
  family: 'familia',
  rest: 'descanso',
};
const UN = '(?:(?:some|a|my|our) )?';
const APARTAR = `(?:block|set aside|save|make|reserve) (?:off |out )?(?=${UN}(?:${RATOS.map(([, dicho]) => dicho).join('|')}))`;

const BLOQUES_DICHOS: readonly Regla[] = [
  ...RATOS.map(([bloque, dicho]): Regla => ({
    patron: new RegExp(`^[^a-z]*${UN}${dicho}`, 'g'),
    // Así se llama: «Prayer time».
    leer: () => ({ bloque, seQueda: true }),
  })),
  {
    patron: new RegExp(`^[^a-z]*(${unaDe(DE_CADA_DIA)})${FIN_DE_TROZO}`, 'g'),
    leer: ({ grupos: [cual = ''], despues, hallado }) =>
      esDeCadaDiaConSuRato(hallado) && !/[a-z]/.test(despues)
        ? { bloque: DE_CADA_DIA[cual]!, seQueda: true }
        : null,
  },
];

/** Lo que se tarda es de minutos o de horas. */
const UN_POCO = `(?:(?:about|around) )?(half an|${N}(?: and a half)?)[\\s-]?(minutes?|mins?|hours?)( and a half)?\\b`;

const CAMINOS: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:(?:with|and|allow|allowing|it takes|takes|a|an) )?${UN_POCO} (?:to get there|to get to|to arrive|of travel|travel(?: time)?|drive(?: there)?|away|commute|there)\\b`,
      'g',
    ),
    leer: ({ grupos: [cuantos, unidad, pico], hallado }) =>
      elCamino(minutosDe(cuantos, unidad, pico), hallado),
  },
];

const LO_QUE_DURA_LA_CITA: readonly Regla[] = [
  {
    patron: new RegExp(`\\b(?:lasts )?${UN_POCO}${FIN_DE_TROZO}`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico], antes, hallado }) =>
      vaAparte(antes) ? loQueDuraLaCita(minutosDe(cuantos, unidad, pico), hallado) : null,
  },
];

const SIN_PRISA = "(?:(?:there['’]?s )?no (?:rush|hurry)|(?:it['’]?s )?not urgent)";
/** Lo demás que se dice es que no corre prisa. */
const PRIORIDAD_DE: Readonly<Record<string, Prioridad>> = {
  urgent: 'urgente',
  important: 'importante',
};
/** «Do something urgent», «fix the most urgent»: ahí dice qué. */
const DICE_QUE_ES =
  /\b(?:something|anything|nothing|more|most|less|so|very|is|be|not|a|an|the|and|or|of) $/;
const CON_OBJETO = /[a-z]+[^a-z]+[a-z]/;

const PRIORIDADES_DICHAS: readonly Regla[] = [
  {
    // «Urgent: call Ana», y no «Urgent call with Ana».
    patron: new RegExp(`^\\s*(urgent|important|${SIN_PRISA})\\b!*\\s*[:,.–—-]`, 'g'),
    leer: ({ grupos: [como = ''] }) => ({ prioridad: PRIORIDAD_DE[como] ?? 'baja' }),
  },
  {
    patron: new RegExp(`\\b(?:and )?${SIN_PRISA}${FIN_DE_TROZO}`, 'g'),
    leer: () => ({ prioridad: 'baja' }),
  },
  {
    patron: new RegExp(
      `\\b(?:(?:and|it[\'’]?s) )?(?:very )?(urgent|important)${FIN_DE_TROZO}`,
      'g',
    ),
    leer: ({ grupos: [como = ''], antes }) =>
      vaAparte(antes) ? { prioridad: PRIORIDAD_DE[como]! } : null,
  },
  {
    patron: new RegExp(`\\burgent(?:ly)?${FIN_DE_TROZO}`, 'g'),
    leer: ({ antes }) =>
      CON_OBJETO.test(antes) && !DICE_QUE_ES.test(antes) ? { prioridad: 'urgente' } : null,
  },
];

/** «Read 15 minutes»: los minutos son lo que se hace, y sin ellos la frase se queda coja. */
const TRAS_LO_QUE_SE_MIDE =
  /^[^a-z]*(?:pray|read|study|practi[cs]e|write|clean|memorize|review)\s+$/;
/** «Ask for 30 minutes», «extend the rehearsal 30 minutes»: es cuánto se mueve, o qué se pide. */
const MIDE_OTRA_COSA =
  /^[^a-z]*(?:add|ask|book|cancel|cook|give|move|order|record|reserve|schedule|set|shorten|extend|delay)\b/;
/** «The 20 minutes», «every 20 min», «in the first 30 minutes». */
const ES_DE_LO_DE_DELANTE =
  /\b(?:of|the|at|in|on|by|every|each|first|last|next|other|another|more|less|within|and|or|to|than|from|with) $/;

const LO_QUE_LLEVA: readonly Regla[] = [
  {
    patron: new RegExp(`\\b${UN_POCO}${FIN_DE_TROZO}`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico], antes }) => {
      const lleva = TRAS_LO_QUE_SE_MIDE.test(antes)
        ? loQueLleva(minutosDe(cuantos, unidad, pico))
        : null;
      return lleva && { ...lleva, seQueda: true };
    },
  },
  {
    patron: new RegExp(
      `(?:\\(\\s*)?\\b(?:it )?(?:(?:takes|will take|should take) )?${UN_POCO}(?:\\s*\\))?${FIN_DE_TROZO}`,
      'g',
    ),
    leer: ({ grupos: [cuantos, unidad, pico], entero, antes }) =>
      entero.startsWith('(') || vaAparte(antes)
        ? loQueLleva(minutosDe(cuantos, unidad, pico))
        : null,
  },
  {
    patron: new RegExp(`\\b${UN_POCO}${FIN_DE_TROZO}`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico], antes }) =>
      CON_OBJETO.test(antes) && !MIDE_OTRA_COSA.test(antes) && !ES_DE_LO_DE_DELANTE.test(antes)
        ? loQueLleva(minutosDe(cuantos, unidad, pico))
        : null,
  },
];

export const EN: Lengua = {
  temas: [
    AVISOS,
    ENCARGOS,
    TODO_EL_DIA,
    salvoSi(noEsEsaHora, HORAS),
    DURACIONES,
    salvoSi(
      (lectura) => DE_OTRA_HORA.test(lectura.antes) || esDeUnDiaSinLeer(lectura),
      FRANJAS_DICHAS,
    ),
    REPETICIONES,
    MESES_EN_QUE_SE_REPITE,
    // «Postponed until March 15» es el 15, y no de aquí al 15.
    salvoSi(({ antes }) => TRAS_APLAZAR.test(antes), FINALES),
    [...salvoSi(noEsEseDia, FECHAS), ESCUELA_DOMINICAL],
  ],
  deCitas: [
    [{ patron: new RegExp(`^\\s*${APARTAR}`, 'g'), leer: () => ({}) }],
    BLOQUES_DICHOS,
    CAMINOS,
    LO_QUE_DURA_LA_CITA,
  ],
  deTareas: [PRIORIDADES_DICHAS, LO_QUE_LLEVA],
  deEntrada: new RegExp(
    `^\\s*(?:(?:urgent|important|${SIN_PRISA})\\b!*\\s*[:,.–—-]+\\s*|${APARTAR})`,
  ),
  // Solo si se trata de eso: ni la fiesta, ni el regalo, ni ir a él son cada año.
  anual:
    /^[^a-z]*(?!(?:attend|celebrate|visit|host|join|enjoy) )(?:(?:my|our|the) )?(?:(?:[a-z-]+ )?[a-z-]+['’]s? )?(?:wedding |church )?(?:birthday|anniversary)\b(?! (?:[a-z]+ )?(?:party|gift|present|cake|card|dinner|lunch|service)\b)/,
  seHace: (palabra) => SE_HACE.test(palabra),
  deManana: new RegExp(`\\b(?:breakfast|sunrise)\\b|^(?!.*(?:${VELATORIO})).*\\bwake\\b`),
  esAlEmpezarElDia: (frase, hora) =>
    // «Men's breakfast: buy the eggs at 6» es la hora de comprarlos.
    !SE_HACE.test(/:\s*([a-z]+)/.exec(frase)?.[1] ?? '') &&
    (DESPERTAR.test(frase) ||
      AL_AMANECER.test(frase) ||
      (hora >= PRIMER_DESAYUNO && DESAYUNO.test(frase))),
  deTarde: /\b(?:dinner|supper|vigil|night|evening)\b/,
  deNoche:
    /\b(?:party|parties|weddings?|concerts?|overnight|nightclub|lock-?in|christmas eve|new year['’]?s eve)\b/,
  colgante: /(?:^|\s)(?:the|a|an|at|on|in|by|for|from|to|of|and|until|till|every)$/i,
  alEmpezar: /^(?:to|that|about) /i,
  conQuien: nombresTras('with', 'and'),
  entreNombres: /, and |, | and /,
};
