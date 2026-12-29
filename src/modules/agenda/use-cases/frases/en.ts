// How people say in English when something happens. Los comentarios, en español como todo.
import {
  diaDeLaSemanaDe,
  mesDe,
  moverDia,
  moverMes,
  primerDiaDe,
  ultimoDiaDe,
} from '@shared/i18n/calendario';
import { EL_ULTIMO } from '@shared/services/contenido/agenda';

import {
  diaYMes,
  enFecha,
  MINUTOS_POR,
  nombresTras,
  proximoNumero,
  unaDe,
  type Franja,
  type HoraDicha,
  type Lengua,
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
const DIAS: Readonly<Record<string, number>> = {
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
const DIA = unaDe(DIAS);
const N = `(?:\\d{1,3}|${unaDe(NUMEROS).slice(3)}`;
const ORDEN = unaDe(ORDENES);
const CUAL = '(\\d{1,2})(?:st|nd|rd|th)?';
const ANO = '(?:,? (\\d{4}))?';

const numero = (dicho = ''): number => NUMEROS[dicho] ?? Number(dicho);

const LAS_HORAS =
  '(?:[01]?\\d|2[0-4]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const PARTE = `(?:\\s?[ap]\\.?\\s?m\\b\\.?|\\s+(?:in the (?:morning|afternoon|evening)|at night)\\b)`;
const HORA =
  `(?:(?:half past|quarter past|quarter to) )?${LAS_HORAS}(?!\\d)(?:[:.][0-5]\\d(?!\\d))?` +
  `(?:\\s?o'?clock\\b)?${PARTE}?`;
const HORA_CLARA = `(?:\\d{1,2}:[0-5]\\d(?!\\d)${PARTE}?|\\d{1,2}(?:[:.][0-5]\\d)?\\s?[ap]\\.?\\s?m\\b\\.?|(?:half past|quarter past|quarter to) ${LAS_HORAS}\\b${PARTE}?|${LAS_HORAS} o'?clock\\b${PARTE}?)`;

const PARTES_DE_LA_HORA = new RegExp(
  `^(?:(half past|quarter past|quarter to) )?(${LAS_HORAS})(?![\\d])(?:[:.]([0-5]\\d))?.*?` +
    '(?:([ap])\\.?\\s?m\\b\\.?|in the (morning|afternoon|evening)|at (night))?$',
);

function horaDicha(dicha: string): HoraDicha {
  const [, fraccion, cual = '', minutos, letra, franja, noche] =
    PARTES_DE_LA_HORA.exec(dicha) ?? [];
  const hora = numero(cual);
  const antes = fraccion === 'quarter to';
  return {
    hora: antes ? (hora === 1 ? 12 : hora - 1) : hora,
    minuto: antes
      ? 45
      : fraccion === undefined
        ? Number(minutos ?? 0)
        : fraccion === 'half past'
          ? 30
          : 15,
    franja:
      letra !== undefined ? `${letra as 'a' | 'p'}m` : (FRANJAS[franja ?? noche ?? ''] ?? null),
    exacta: hora > 12 || hora === 0 || /^0\d/.test(cual),
  };
}

const DETRAS_DE_HORAS = new RegExp(
  `^\\s*(?:$|[,.;\\n]|(?:on|at|in|with|today|tomorrow|this|every|next|for|${DIA})\\b)`,
);

/** «At 2 churches» no es una hora. */
const DE_VARIOS = new RegExp(`^ (?!(?:this|${DIA})\\b)[a-z]+s\\b`);

const dosHoras = ({ grupos: [empieza = '', acaba = ''] }: { grupos: readonly string[] }) => ({
  empieza: horaDicha(empieza),
  ...(acaba === '' ? {} : { acaba: horaDicha(acaba) }),
});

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
    leer: dosHoras,
  },
  {
    patron: new RegExp(
      `\\b(?:at|around|by) (${HORA})(?:\\s?(?:-|–|to|until|till)\\s?(${HORA}))?(?!(?:st|nd|rd|th)| (?:of )?${MES})`,
      'g',
    ),
    leer: (lectura) => (DE_VARIOS.test(lectura.despues) ? null : dosHoras(lectura)),
  },
  {
    patron: new RegExp(`\\b(${HORA_CLARA})(?:\\s?(?:-|–|to|until|till)\\s?(${HORA}))?`, 'g'),
    leer: dosHoras,
  },
  {
    patron: /\b(?:at |around )(noon|midday|midnight)\b/g,
    leer: ({ grupos: [cual] }) => ({
      empieza: { hora: cual === 'midnight' ? 24 : 12, minuto: 0, franja: null, exacta: true },
    }),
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
    patron: /^\s*(?:remind me|remember|don['’]t forget)\b(?: to| that| about)?/g,
    leer: () => ({ esTarea: true, aviso: 0 }),
  },
  { patron: /^\s*(?:task|to-?do)\s?:/g, leer: () => ({ esTarea: true }) },
];

const TODO_EL_DIA: readonly Regla[] = [{ patron: /\ball day(?: long)?\b/g, leer: () => ({}) }];

const DURACIONES: readonly Regla[] = [
  {
    patron: new RegExp(`\\bfor ${CUANTO}\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico] }) => ({ dura: minutosDe(cuantos, unidad, pico) }),
  },
];

const FRANJAS_DICHAS: readonly Regla[] = [
  {
    patron: /\b(?:in the (morning|afternoon|evening)|at (night))\b/g,
    leer: ({ grupos: [franja, noche] }) => ({ franja: FRANJAS[franja || noche || '']! }),
  },
];

const LISTA_DE_DIAS = `${DIA}(?:(?:, | and |, and )(?:every )?${DIA})*`;
const diasEn = (texto: string): readonly number[] => [
  ...new Set((texto.match(new RegExp(`${DIA}\\b`, 'g')) ?? []).map((dia) => DIAS[dia]!)),
];

const REPETICIONES: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:on )?(?:the |every |each )?(${ORDEN}) (${DIA})(?: (?:of|in) (?:every|each|the) month)?\\b`,
      'g',
    ),
    leer: ({ grupos: [orden = '', dia = ''], entero }) =>
      /every|each/.test(entero)
        ? { repite: { cada: 'mes', orden: { cual: ORDENES[orden]!, dia: DIAS[dia]! } } }
        : null,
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
      repite: { cada: 'semana', intervalo: 2, dias: [DIAS[dia]!] },
    }),
  },
  {
    patron: /\b(?:(?:every day |from )?monday to friday|(?:every|on) weekdays?|weekdays)\b/g,
    leer: () => ({ repite: { cada: 'semana', dias: [1, 2, 3, 4, 5] } }),
  },
  {
    patron: /\b(?:every weekend|(?:on )?weekends)\b/g,
    leer: () => ({ repite: { cada: 'semana', dias: [6, 7] } }),
  },
  {
    patron: new RegExp(`\\b(?:every |each |on (?=\\w+days))(${LISTA_DE_DIAS})\\b`, 'g'),
    leer: ({ grupos: [dias = ''] }) => ({ repite: { cada: 'semana', dias: diasEn(dias) } }),
  },
  {
    patron: /\b(?:every|each) (morning|afternoon|evening|night)\b/g,
    leer: ({ grupos: [franja = ''] }) => ({ repite: { cada: 'dia' }, franja: FRANJAS[franja]! }),
  },
  {
    patron: /\b(?:every|each) (day|week|month|year)\b/g,
    leer: ({ grupos: [unidad = ''] }) => ({ repite: { cada: UNIDADES[unidad as 'day'] } }),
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

const proximoDia = (dia: number, hoy: string): string =>
  moverDia(hoy, ((dia - diaDeLaSemanaDe(hoy) + 6) % 7) + 1);
const lunesQueViene = (hoy: string): string => moverDia(hoy, 8 - diaDeLaSemanaDe(hoy));

/** Primero el mes, como en Estados Unidos, salvo que no pueda ser. */
function enCifras([uno = '', otro = '', ano = '']: readonly string[], hoy: string): string | null {
  const [mes, dia] = Number(uno) > 12 ? [otro, uno] : [uno, otro];
  return diaYMes(Number(dia), Number(mes), ano, hoy);
}

const FINALES: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:until|till) (?:${CUAL} (?:of )?(${MES})|(${MES}) ${CUAL})${ANO}\\b`,
      'g',
    ),
    leer: ({ grupos: [uno = '', mesUno = '', mesDos = '', dos = '', ano], hoy }) => {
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
    patron: new RegExp(`\\b(?:until|till) (?:the end of )?(${MES}|(?:the )?year)${ANO}\\b`, 'g'),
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

const FECHAS: readonly Regla[] = [
  {
    // «From May 5 to 7», «May 5-7», «from May 30 to June 2».
    patron: new RegExp(
      `\\b(?:from )?(${MES}) ${CUAL}\\s?(?:to|-|–|until|through)\\s?(?:(${MES}) )?${CUAL}${ANO}\\b(?! ?[ap:])`,
      'g',
    ),
    leer: ({ grupos: [mes = '', uno, otroMes = '', otro, ano], hoy }) => {
      const fecha = diaYMes(Number(uno), MESES[mes]!, ano, hoy);
      const fechaFin =
        fecha === null
          ? null
          : diaYMes(Number(otro), MESES[otroMes === '' ? mes : otroMes]!, undefined, fecha);
      return fecha === null || fechaFin === null ? null : { fecha, fechaFin };
    },
  },
  {
    patron: new RegExp(
      `\\bfrom (?:the )?${CUAL} to (?:the )?${CUAL} (?:of )?(${MES})${ANO}\\b`,
      'g',
    ),
    leer: ({ grupos: [uno, otro, mes = '', ano], hoy }) => {
      const fecha = diaYMes(Number(uno), MESES[mes]!, ano, hoy);
      const fechaFin = fecha === null ? null : diaYMes(Number(otro), MESES[mes]!, undefined, fecha);
      return fecha === null || fechaFin === null ? null : { fecha, fechaFin };
    },
  },
  {
    patron: new RegExp(`\\bfrom (${DIA}) (?:to|until|till|through) (${DIA})\\b`, 'g'),
    leer: ({ grupos: [uno = '', otro = ''], hoy }) => {
      const fecha = proximoDia(DIAS[uno]!, hoy);
      return { fecha, fechaFin: proximoDia(DIAS[otro]!, fecha) };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:on |by |from )?(?:${DIA},? )?(?:the )?(?:(${MES}) (?:the )?${CUAL}|${CUAL} (?:of )?(${MES}))${ANO}\\b(?!:)`,
      'g',
    ),
    leer: ({ grupos: [mesUno = '', uno = '', otro = '', mesDos = '', ano], hoy }) =>
      enFecha(
        diaYMes(Number(uno === '' ? otro : uno), MESES[mesUno === '' ? mesDos : mesUno]!, ano, hoy),
      ),
  },
  {
    patron: /\b(?:on |by )?(\d{4})-(\d{2})-(\d{2})\b/g,
    leer: ({ grupos: [ano, mes, cual], hoy }) =>
      enFecha(diaYMes(Number(cual), Number(mes), ano, hoy)),
  },
  {
    patron: /\b(?:on |by )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g,
    leer: ({ grupos, hoy }) => enFecha(enCifras(grupos, hoy)),
  },
  {
    patron:
      /\b(?:by |for )?(the day after tomorrow|day after tomorrow|tomorrow|today)(?!['’])(?: (morning|afternoon|evening|night))?\b/g,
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
    leer: ({ grupos: [cuantos, unidad = '', pico], hoy }) => {
      const minutos = minutosDe(cuantos, unidad, pico);
      return /^(?:day|week)/.test(unidad)
        ? { fecha: moverDia(hoy, Math.round(minutos / MINUTOS_POR.dia)) }
        : { dentroDe: minutos };
    },
  },
  {
    patron: new RegExp(`\\bin (${N}) (month|year)s?\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad], hoy }) => {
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
      fecha: moverDia(lunesQueViene(hoy), DIAS[grupos.find((uno) => uno !== '')!]! - 1),
    }),
  },
  {
    patron: new RegExp(
      `\\b(?:on |by )?(?:this |next )?(${DIA})(?!['’])(?: (morning|afternoon|evening|night))?\\b`,
      'g',
    ),
    leer: ({ grupos: [dia = '', franja = ''], hoy }) => ({
      fecha: proximoDia(DIAS[dia]!, hoy),
      ...(franja === '' ? {} : { franja: FRANJAS[franja]! }),
    }),
  },
  { patron: /\bnext week(?!['’])\b/g, leer: ({ hoy }) => ({ fecha: lunesQueViene(hoy) }) },
  {
    patron: /\bnext month(?!['’])\b/g,
    leer: ({ hoy }) => ({ fecha: primerDiaDe(moverMes(mesDe(hoy), 1)) }),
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
    patron: /\b(?:on|by) the (\d{1,2})(?:st|nd|rd|th)\b/g,
    leer: ({ grupos: [cual], hoy }) => enFecha(proximoNumero(Number(cual), hoy)),
  },
];

const SE_HACE =
  /^(?:add|answer|apply|arrange|ask|assign|book|bring|buy|call|cancel|check|choose|clean|collect|complete|confirm|contact|cook|copy|create|deliver|do|download|draft|edit|email|fill|find|finish|fix|follow|get|give|invite|learn|look|mail|make|memorize|message|order|organi[sz]e|pack|paint|pay|phone|pick|plan|post|practi[cs]e|prepare|print|publish|read|record|register|renew|repair|reply|reserve|return|review|ring|schedule|sell|send|share|sign|sort|start|study|submit|take|tell|text|thank|think|translate|update|upload|wash|write)$/;

export const EN: Lengua = {
  temas: [
    AVISOS,
    ENCARGOS,
    TODO_EL_DIA,
    HORAS,
    DURACIONES,
    FRANJAS_DICHAS,
    REPETICIONES,
    FINALES,
    FECHAS,
  ],
  anual: /\b(?:birthday|anniversary)\b/,
  seHace: (palabra) => SE_HACE.test(palabra),
  deManana: /\b(?:breakfast|wake|sunrise)\b/,
  deTarde: /\b(?:dinner|supper|vigil|night|evening)\b/,
  colgante: /(?:^|\s)(?:the|a|an|at|on|in|by|for|from|to|of|and|until|till|every)$/i,
  conQuien: nombresTras('with', 'and'),
  entreNombres: /, and |, | and /,
};
