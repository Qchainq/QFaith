// Cómo se dice en español cuándo es algo.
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
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};
const DIAS: Readonly<Record<string, number>> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sabados: 6,
  domingo: 7,
  domingos: 7,
};
const NUMEROS: Readonly<Record<string, number>> = {
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  quince: 15,
  veinte: 20,
  veinticinco: 25,
  treinta: 30,
  'cuarenta y cinco': 45,
  cuarenta: 40,
  'un par de': 2,
};
const ORDENES: Readonly<Record<string, number>> = {
  primer: 1,
  primero: 1,
  primeros: 1,
  segundo: 2,
  segundos: 2,
  tercer: 3,
  tercero: 3,
  terceros: 3,
  cuarto: 4,
  cuartos: 4,
  ultimo: EL_ULTIMO,
  ultimos: EL_ULTIMO,
};
const FRANJAS: Readonly<Record<string, Franja>> = {
  madrugada: 'madrugada',
  manana: 'manana',
  mananas: 'manana',
  tarde: 'tarde',
  tardes: 'tarde',
  noche: 'noche',
  noches: 'noche',
};

const MES = unaDe(MESES);
const DIA = unaDe(DIAS);
const N = `(?:\\d{1,3}|${unaDe(NUMEROS).slice(3)}`;
const ORDEN = unaDe(ORDENES);
const DE_LA = '(?:de|por|en|a) la';
const ANO = '(?:,? (?:de |del )?(\\d{4}))?';

const numero = (dicho = ''): number => NUMEROS[dicho] ?? Number(dicho);

const LAS_HORAS =
  '(?:[01]?\\d|2[0-4]|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)';
const MINUTO = '(?:media|cuarto|cinco|diez|veinte|veinticinco|pico)';
const DESPUES_DE_LA_HORA =
  '(?:\\s?(?:h|hs|hrs|horas)\\b\\.?)?' +
  '(?:\\s?[ap]\\.?\\s?m\\b\\.?|\\s+(?:de|por|en) la (?:manana|tarde|noche|madrugada)\\b|\\s+del mediodia\\b)?';
const HORA = `${LAS_HORAS}(?!\\d)(?:[:.h]\\s?[0-5]\\d(?!\\d)|\\s+(?:y|menos) ${MINUTO}\\b)?${DESPUES_DE_LA_HORA}`;
/** Las que se saben horas sin que nadie diga «a las»: «17:00», «5 pm», «17h». */
const HORA_CLARA =
  `(?:\\d{1,2}(?::|h)[0-5]\\d(?!\\d)${DESPUES_DE_LA_HORA}|` +
  `\\d{1,2}\\s?(?:h|hs|hrs)\\b|\\d{1,2}\\s?[ap]\\.?\\s?m\\b\\.?|` +
  `${LAS_HORAS}(?: y media| y cuarto| menos cuarto)? (?:de|por) la (?:manana|tarde|noche|madrugada)\\b)`;

const PARTES_DE_LA_HORA = new RegExp(
  `^(${LAS_HORAS})(?!\\d)(?:[:.h]\\s?([0-5]\\d)|\\s+(y|menos) (${MINUTO}))?.*?` +
    '(?:([ap])\\.?\\s?m\\b\\.?|la (manana|tarde|noche|madrugada)|(mediodia))?$',
);
const MINUTOS: Readonly<Record<string, number>> = {
  ...NUMEROS,
  media: 30,
  cuarto: 15,
  pico: 0,
};

function horaDicha(dicha: string): HoraDicha {
  const [, cual = '', minutos, signo, suelto = '', letra, franja = '', mediodia] =
    PARTES_DE_LA_HORA.exec(dicha) ?? [];
  const hora = numero(cual);
  const mas = signo === undefined ? Number(minutos ?? 0) : (MINUTOS[suelto] ?? 0);
  const antes = signo === 'menos' && mas > 0;
  return {
    hora: antes ? (hora === 1 ? 12 : hora - 1) : hora,
    minuto: antes ? 60 - mas : mas,
    franja:
      letra !== undefined
        ? `${letra as 'a' | 'p'}m`
        : mediodia
          ? 'mediodia'
          : (FRANJAS[franja] ?? null),
    exacta: hora > 12 || hora === 0 || /^0\d/.test(cual),
  };
}

/** Lo que puede venir detrás de «de 5 a 7» para que sean horas y no capítulos. */
const DETRAS_DE_HORAS = new RegExp(
  `^\\s*(?:$|[,.;\\n]|(?:el|en|con|hoy|manana|este|esta|pasado|los|cada|todos|todas|para|${DIA})\\b)`,
);
/** «A las 2 familias» no es una hora. */
const DE_MUJERES = /^ (?!(?:todas|las|estas|horas)\b)[a-z]+as\b/;

const HORAS: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:de|desde|entre) (?:las? )?(${HORA}) (?:a|hasta|y) (?:las? )?(${HORA})(?! de ${MES})`,
      'g',
    ),
    leer: ({ grupos: [empieza = '', acaba = ''], entero, despues }) =>
      / las? |:|\d ?h|\d ?[ap]\.? ?m\b|la (?:manana|tarde|noche)/.test(entero) ||
      DETRAS_DE_HORAS.test(despues)
        ? { empieza: horaDicha(empieza), acaba: horaDicha(acaba) }
        : null,
  },
  {
    patron: new RegExp(
      `\\b(?:a|sobre|hacia|para|desde) las? (${HORA})(?:\\s?(?:-|–|a|hasta)\\s?(?:las? )?(${HORA}))?`,
      'g',
    ),
    leer: ({ grupos: [empieza = '', acaba = ''], despues }) =>
      DE_MUJERES.test(despues)
        ? null
        : { empieza: horaDicha(empieza), ...(acaba === '' ? {} : { acaba: horaDicha(acaba) }) },
  },
  {
    patron: new RegExp(`\\b(\\d{1,2})\\s?(?:-|–)\\s?(\\d{1,2}\\s?[ap]\\.?\\s?m\\b\\.?)`, 'g'),
    leer: ({ grupos: [empieza = '', acaba = ''] }) => ({
      empieza: horaDicha(empieza),
      acaba: horaDicha(acaba),
    }),
  },
  {
    patron: new RegExp(`\\b(${HORA_CLARA})(?:\\s?(?:-|–|a|hasta)\\s?(?:las? )?(${HORA}))?`, 'g'),
    leer: ({ grupos: [empieza = '', acaba = ''] }) => ({
      empieza: horaDicha(empieza),
      ...(acaba === '' ? {} : { acaba: horaDicha(acaba) }),
    }),
  },
  {
    patron: /\b(?:al?|sobre el|hacia el) (mediodia|medianoche)\b/g,
    leer: ({ grupos: [cual] }) => ({
      empieza: { hora: cual === 'mediodia' ? 12 : 24, minuto: 0, franja: null, exacta: true },
    }),
  },
];

/** «Media hora», «una hora y media», «10 minutos», «dos días». */
const CUANTO = `(${N}|media)\\s?(minutos?|min|horas?|dias?|semanas?)( y media| y cuarto)?`;
function minutosDe(cuantos = '', unidad = '', pico = ''): number {
  const una = unidad.startsWith('min')
    ? MINUTOS_POR.minuto
    : MINUTOS_POR[unidad.replace(/s$/, '') as 'hora' | 'dia' | 'semana'];
  const enteras = cuantos === 'media' ? 0.5 : numero(cuantos);
  return una * (enteras + (pico === ' y media' ? 0.5 : pico === ' y cuarto' ? 0.25 : 0));
}

const AVISOS: readonly Regla[] = [
  {
    patron: new RegExp(
      '\\b(?:y )?(?:(?:avisa(?:r|me|rme)?|recuerda(?:me|melo)?|recordar(?:me|melo)?|' +
        `con (?:un )?(?:aviso|recordatorio)(?: de)?) )?(?:con )?${CUANTO} antes\\b`,
      'g',
    ),
    leer: ({ grupos: [cuantos, unidad, pico] }) => ({ aviso: minutosDe(cuantos, unidad, pico) }),
  },
];

const ENCARGOS: readonly Regla[] = [
  {
    patron:
      /^\s*(?:recuerda(?:me)?|recordar(?:me)?|acuerdate|acordarme|no olvidar|no olvides)\b(?: que| de)?/g,
    leer: () => ({ esTarea: true, aviso: 0 }),
  },
  { patron: /^\s*(?:tarea|pendiente)\s?:/g, leer: () => ({ esTarea: true }) },
];

const TODO_EL_DIA: readonly Regla[] = [
  { patron: /\b(?:durante )?todo el dia\b/g, leer: () => ({}) },
];

const DURACIONES: readonly Regla[] = [
  {
    patron: new RegExp(`\\bdurante ${CUANTO}\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico] }) => ({ dura: minutosDe(cuantos, unidad, pico) }),
  },
];

const FRANJAS_DICHAS: readonly Regla[] = [
  {
    patron: new RegExp(`\\b${DE_LA} (manana|tarde|noche|madrugada)\\b`, 'g'),
    leer: ({ grupos: [franja = ''], entero }) =>
      // «La reunión de la mañana» es cuál, no cuándo.
      entero.startsWith('de') ? null : { franja: FRANJAS[franja]! },
  },
];

const LISTA_DE_DIAS = `${DIA}(?:(?:, | y |, y )(?:los |el |cada )?${DIA})*`;
const diasEn = (texto: string): readonly number[] => [
  ...new Set((texto.match(new RegExp(DIA, 'g')) ?? []).map((dia) => DIAS[dia]!)),
];
const LABORABLES = [1, 2, 3, 4, 5];
const DE_LA_REPETICION = {
  dia: 'dia',
  semana: 'semana',
  mes: 'mes',
  meses: 'mes',
  ano: 'ano',
} as const;

const REPETICIONES: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b((?:el |los |cada |todos los )*)(${ORDEN}) (${DIA})( (?:de|del) (?:cada |todos los )?mes(?:es)?)?\\b`,
      'g',
    ),
    leer: ({ grupos: [antes = '', orden = '', dia = ''], entero }) =>
      /cada|todos|los /.test(entero) && antes !== ''
        ? { repite: { cada: 'mes', orden: { cual: ORDENES[orden]!, dia: DIAS[dia]! } } }
        : null,
  },
  {
    patron: new RegExp(`\\b(?:cada|todos los) (\\d{1,2}) de (${MES})\\b`, 'g'),
    leer: ({ grupos: [cual, mes = ''], hoy }) => {
      const fecha = diaYMes(Number(cual), MESES[mes]!, undefined, hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'ano' } };
    },
  },
  {
    patron:
      /\b(?:(?:el |los |cada )?(?:dias? )?(\d{1,2}) de (?:cada mes|todos los meses)|(?:cada mes|todos los meses),? el (?:dia )?(\d{1,2})|(?:cada|los|todos los) dias? (\d{1,2}))\b(?! de)/g,
    leer: ({ grupos, hoy }) => {
      const fecha = proximoNumero(Number(grupos.find((uno) => uno !== '')), hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'mes' } };
    },
  },
  {
    patron: new RegExp(`\\bcada (${N}) (dia|semana|mes(?=es)|ano)(?:e?s)\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad = 'dia'] }) => {
      const intervalo = numero(cuantos);
      if (intervalo < 1 || intervalo > 99) return null;
      // Se dice contando los dos extremos: cada ocho días es cada semana.
      if (unidad === 'dia' && (intervalo === 8 || intervalo === 15)) {
        return { repite: { cada: 'semana', intervalo: intervalo === 8 ? 1 : 2 } };
      }
      return { repite: { cada: DE_LA_REPETICION[unidad as 'dia'], intervalo } };
    },
  },
  {
    patron: new RegExp(`\\bcada (${N}) (${DIA})\\b`, 'g'),
    leer: ({ grupos: [cuantos, dia = ''] }) => ({
      repite: { cada: 'semana', intervalo: numero(cuantos), dias: [DIAS[dia]!] },
    }),
  },
  {
    patron:
      /\b(?:(?:cada dia |todos los dias )?de lunes a viernes|entre semana|(?:cada|los|todos los) dias? laborables?)\b/g,
    leer: () => ({ repite: { cada: 'semana', dias: LABORABLES } }),
  },
  {
    patron: /\b(?:cada|los|todos los) fin(?:es)? de semana\b/g,
    leer: () => ({ repite: { cada: 'semana', dias: [6, 7] } }),
  },
  {
    patron: new RegExp(`\\b(?:cada|todos los|los) (?:dias? )?(${LISTA_DE_DIAS})\\b`, 'g'),
    leer: ({ grupos: [dias = ''] }) => ({ repite: { cada: 'semana', dias: diasEn(dias) } }),
  },
  {
    patron: /\b(?:todas las|cada) (mananas?|tardes?|noches?)\b/g,
    leer: ({ grupos: [franja = ''] }) => ({ repite: { cada: 'dia' }, franja: FRANJAS[franja]! }),
  },
  {
    patron: /\b(?:quincenalmente|cada quincena|semana si,? semana no)\b/g,
    leer: () => ({ repite: { cada: 'semana', intervalo: 2 } }),
  },
  {
    patron:
      /\b(?:(?:todos los|todas las|cada) (dia|semana|mes|ano)(?:e?s)?|a diario|(diaria|semanal|mensual|anual)mente)\b/g,
    leer: ({ grupos: [unidad = '', adverbio = ''] }) => ({
      repite: {
        cada:
          unidad !== ''
            ? DE_LA_REPETICION[unidad as 'dia']
            : (({ semanal: 'semana', mensual: 'mes', anual: 'ano' } as const)[
                adverbio as 'semanal'
              ] ?? 'dia'),
      },
    }),
  },
];

/** El próximo de ese día de la semana. Hoy no: para hoy se dice «hoy». */
const proximoDia = (dia: number, hoy: string): string =>
  moverDia(hoy, ((dia - diaDeLaSemanaDe(hoy) + 6) % 7) + 1);
const lunesQueViene = (hoy: string): string => moverDia(hoy, 8 - diaDeLaSemanaDe(hoy));

const enCifras = ([dia = '', mes = '', ano = '']: readonly string[], hoy: string) =>
  diaYMes(Number(dia), Number(mes), ano, hoy);

const FINALES: readonly Regla[] = [
  {
    patron: new RegExp(`\\bhasta (?:el )?(?:dia )?(\\d{1,2})(?: de)? (${MES})${ANO}\\b`, 'g'),
    leer: ({ grupos: [cual, mes = '', ano], hoy }) => {
      const hasta = diaYMes(Number(cual), MESES[mes]!, ano, hoy);
      return hasta === null ? null : { hasta };
    },
  },
  {
    patron: /\bhasta (?:el )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g,
    leer: ({ grupos, hoy }) => {
      const hasta = enCifras(grupos, hoy);
      return hasta === null ? null : { hasta };
    },
  },
  {
    patron: new RegExp(`\\bhasta (?:finales de |fin de )?(${MES}|ano)${ANO}\\b`, 'g'),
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
    patron: new RegExp(
      `\\b(?:del|desde el) (?:${DIA} )?(\\d{1,2})(?: de (${MES}))? (?:al|hasta el) (?:${DIA} )?(\\d{1,2}) de (${MES})${ANO}\\b`,
      'g',
    ),
    leer: ({ grupos: [uno, mesDeUno = '', otro, mes = '', ano], hoy }) => {
      const fecha = diaYMes(Number(uno), MESES[mesDeUno === '' ? mes : mesDeUno]!, ano, hoy);
      const fechaFin = fecha === null ? null : diaYMes(Number(otro), MESES[mes]!, undefined, fecha);
      return fecha === null || fechaFin === null ? null : { fecha, fechaFin };
    },
  },
  {
    patron: new RegExp(`\\b(?:del?|desde el) (${DIA}) (?:al?|hasta el) (${DIA})\\b`, 'g'),
    leer: ({ grupos: [uno = '', otro = ''], hoy }) => {
      const fecha = proximoDia(DIAS[uno]!, hoy);
      return { fecha, fechaFin: proximoDia(DIAS[otro]!, fecha) };
    },
  },
  {
    patron: new RegExp(
      `\\b(del )?(?:para |desde )?(?:el |este )?(?:${DIA},? )?(?:el )?(?:dia )?(\\d{1,2}|primero)(?: de)? (${MES})${ANO}\\b`,
      'g',
    ),
    leer: ({ grupos: [del, cual = '', mes = '', ano], hoy }) =>
      del === ''
        ? enFecha(diaYMes(cual === 'primero' ? 1 : Number(cual), MESES[mes]!, ano, hoy))
        : null,
  },
  {
    patron: /\b(?:para |desde )?(?:el )?(\d{4})-(\d{2})-(\d{2})\b/g,
    leer: ({ grupos: [ano, mes, cual], hoy }) =>
      enFecha(diaYMes(Number(cual), Number(mes), ano, hoy)),
  },
  {
    patron: /\b(?:para |desde )?(?:el )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g,
    leer: ({ grupos, hoy }) => enFecha(enCifras(grupos, hoy)),
  },
  {
    // Con el número y el día de la semana, el próximo en que coincidan.
    patron: new RegExp(
      `\\b(del )?(?:para |desde )?(?:el |este )?(${DIA}),? (?:el |dia )?(\\d{1,2})\\b(?! de)`,
      'g',
    ),
    leer: ({ grupos: [del, dia = '', cual], hoy }) => {
      if (del !== '') return null;
      const primero = proximoNumero(Number(cual), hoy);
      for (let fecha = primero, i = 0; fecha !== null && i < 12; i += 1) {
        if (diaDeLaSemanaDe(fecha) === DIAS[dia]) return { fecha };
        fecha = proximoNumero(Number(cual), moverDia(fecha, 1));
      }
      return enFecha(primero);
    },
  },
  {
    patron: new RegExp(
      `\\b(la |cada )?(?:para |desde )?(hoy|pasado manana|manana)(?: mismo)?(?:,? ${DIA})?\\b`,
      'g',
    ),
    leer: ({ grupos: [antes, cual], hoy }) =>
      antes === ''
        ? { fecha: moverDia(hoy, cual === 'hoy' ? 0 : cual === 'manana' ? 1 : 2) }
        : null,
  },
  {
    patron: /\besta (manana|tarde|noche|madrugada)\b/g,
    leer: ({ grupos: [franja = ''], hoy }) => ({ fecha: hoy, franja: FRANJAS[franja]! }),
  },
  {
    patron: new RegExp(`\\b(?:dentro de|en) ${CUANTO}\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad = '', pico], hoy }) => {
      const minutos = minutosDe(cuantos, unidad, pico);
      return /^(?:dia|semana)/.test(unidad)
        ? { fecha: moverDia(hoy, Math.round(minutos / MINUTOS_POR.dia)) }
        : { dentroDe: minutos };
    },
  },
  {
    patron: new RegExp(`\\b(?:dentro de|en) (${N}) (mes|ano)(?:e?s)?\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad], hoy }) => {
      const mes = moverMes(mesDe(hoy), numero(cuantos) * (unidad === 'ano' ? 12 : 1));
      const ultimo = ultimoDiaDe(mes);
      const mismo = `${ultimo.slice(0, 8)}${hoy.slice(8)}`;
      return { fecha: mismo > ultimo ? ultimo : mismo };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:el )?(${DIA}) de la (?:semana que viene|proxima semana|semana proxima|semana siguiente)\\b`,
      'g',
    ),
    leer: ({ grupos: [dia = ''], hoy }) => ({
      fecha: moverDia(lunesQueViene(hoy), DIAS[dia]! - 1),
    }),
  },
  {
    patron: new RegExp(
      `\\b(del )?(?:para |desde )?(?:el |este )?(?:proximo |dia )?(${DIA})(?: que viene| proximo| siguiente)?\\b`,
      'g',
    ),
    // «La reunión del domingo» es cuál, no cuándo.
    leer: ({ grupos: [del, dia = ''], hoy }) =>
      del === '' ? { fecha: proximoDia(DIAS[dia]!, hoy) } : null,
  },
  {
    patron: /\b(?:para )?(?:la semana (?:que viene|proxima|siguiente)|la proxima semana)\b/g,
    leer: ({ hoy }) => ({ fecha: lunesQueViene(hoy) }),
  },
  {
    patron: /\b(?:para )?(?:el mes (?:que viene|proximo|siguiente)|el proximo mes)\b/g,
    leer: ({ hoy }) => ({ fecha: primerDiaDe(moverMes(mesDe(hoy), 1)) }),
  },
  {
    patron: /\b(?:para )?(?:el |este )?(?:proximo )?(?:fin de semana|finde)(?: que viene)?\b/g,
    leer: ({ hoy }) => ({
      fecha: diaDeLaSemanaDe(hoy) >= 6 ? hoy : moverDia(hoy, 6 - diaDeLaSemanaDe(hoy)),
    }),
  },
  {
    patron: /\b(?:a|para) (?:fin|finales) de mes\b/g,
    leer: ({ hoy }) => ({ fecha: ultimoDiaDe(mesDe(hoy)) }),
  },
  {
    patron: /\b(?:para |desde )?(?:el (?:dia )?|dia )(\d{1,2})\b(?!\s?(?:%|[/:.]\d)| de [a-z])/g,
    leer: ({ grupos: [cual], hoy }) => enFecha(proximoNumero(Number(cual), hoy)),
  },
];

/** Citas aunque empiecen por un verbo: se va a ellas. */
const SE_VA =
  /^(?:desayunar|almorzar|comer|merendar|cenar|quedar|reunir|asistir|ir|salir|viajar|volar|celebrar|cantar|predicar)(?:me|nos|se)?$/;
/** Acaban como un verbo y no lo son. */
const NO_ES_VERBO =
  /^(?:taller|mujer|altar|hogar|lugar|bar|mar|lider|ayer|alquiler|familiar|celular|militar|popular|pilar|collar|bazar|poder|deber|placer|cancer|par|azar|particular|singular|escolar|regular|dolar|souvenir|elixir|sur)(?:es)?$/;

export const ES: Lengua = {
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
  anual: /\b(?:cumpleanos|cumple|aniversario)\b/,
  seHace: (palabra) =>
    /(?:ar|er|ir)(?:me|te|se|nos|lo|la|le|los|las|les|selo|sela)?$/.test(palabra) &&
    palabra.length > 3 &&
    !SE_VA.test(palabra) &&
    !NO_ES_VERBO.test(palabra),
  deManana: /\b(?:desayun\w*|madrug\w*|levant\w*|despert\w*|amanecer)\b/,
  // La santa cena es un culto, y suele ser por la mañana.
  deTarde: /^(?!.*\bsanta cena\b).*\b(?:cen\w+|merend\w*|vigilia|noche)\b/,
  colgante: /(?:^|\s)(?:el|la|los|las|a|al|de|del|en|para|por|desde|hasta|sobre|y|que)$/i,
  conQuien: nombresTras('con', '[ye]'),
  entreNombres: /, [ye] |, | [ye] /,
};
