// Cómo se dice en español cuándo es algo.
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
  type Hallazgo,
  type HoraDicha,
  type Lectura,
  type Lengua,
  type Numerado,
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
  'treinta y cinco': 35,
  'cuarenta y cinco': 45,
  cuarenta: 40,
  'un par de': 2,
};
/** Los del mes en letra: «el dos de abril», «el primero de cada mes». */
const DEL_MES: Readonly<Record<string, number>> = {
  primero: 1,
  ...Object.fromEntries(
    (
      'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince ' +
      'dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres ' +
      'veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve treinta'
    )
      .split(' ')
      .map((dicho, i) => [dicho, i + 1]),
  ),
  'treinta y uno': 31,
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
/** «14», «1º», «1ro», «dos». */
const CUAL = `(?:\\d{1,2}(?:ro|[º°])?|${unaDe(DEL_MES)})`;
/** Desde cuándo, que es también cuándo. */
const PARA = '(?:para |desde |a partir del? |empezando )?';

const numero = (dicho = ''): number => NUMEROS[dicho] ?? Number(dicho);
const delMes = (dicho = ''): number => DEL_MES[dicho] ?? parseInt(dicho, 10);

const LAS_HORAS =
  '(?:[01]?\\d|2[0-4]|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)';
/**
 * «Y media», «y treinta», «y 20», «menos cuarto». En cifras, «a las 9 y 11» y «a las 8 y 10»
 * son dos horas: solo las que no pueden ser la hora de otra cosa.
 */
const MINUTO =
  '(?:y (?:media|cuarto|pico|cinco|diez|quince|veinte|veinticinco|treinta y cinco|treinta|' +
  'cuarenta y cinco|cuarenta|cincuenta y cinco|cincuenta|05|[1-5]5|[2-5]0)|' +
  'menos (?:cuarto|cinco|diez|quince|veinte|veinticinco|5|10|15|20|25))';
const DESPUES_DE_LA_HORA =
  '(?:\\s?(?:h|hs|hrs|horas)\\b\\.?)?' +
  '(?:\\s?[ap]\\.?\\s?m\\b\\.?|\\s+(?:de|por|en) la (?:manana|tarde|noche|madrugada)\\b|\\s+del mediodia\\b)?';
const HORA = `${LAS_HORAS}(?!\\d)(?:[:.h]\\s?[0-5]\\d(?!\\d)|\\s+${MINUTO}\\b(?!\\s?min))?${DESPUES_DE_LA_HORA}`;
/** «17h», «09 hs». «Ayuno de 24 h» es lo que dura. */
const CON_H = '(?:[01]?\\d|2[0-3])\\s?(?:h|hs|hrs)\\b';
/** Las que se saben horas sin que nadie diga «a las»: «17:00», «5 pm», «17h». */
const HORA_CLARA =
  `(?:\\d{1,2}(?::|h)[0-5]\\d(?!\\d)${DESPUES_DE_LA_HORA}|` +
  `${CON_H}|\\d{1,2}\\s?[ap]\\.?\\s?m\\b\\.?|` +
  `${LAS_HORAS}(?: ${MINUTO})? (?:de|por) la (?:manana|tarde|noche|madrugada)\\b)`;

const PARTES_DE_LA_HORA = new RegExp(
  `^(${LAS_HORAS})(?!\\d)(?:[:.h]\\s?([0-5]\\d)|\\s+(${MINUTO})\\b)?.*?` +
    '(?:([ap])\\.?\\s?m\\b\\.?|la (manana|tarde|noche|madrugada)|(mediodia))?$',
);
const MINUTOS: Readonly<Record<string, number>> = {
  ...NUMEROS,
  media: 30,
  cuarto: 15,
  pico: 0,
  cincuenta: 50,
  'cincuenta y cinco': 55,
};

function horaDicha(dicha: string): HoraDicha {
  const [, cual = '', minutos, pico, letra, franja = '', mediodia] =
    PARTES_DE_LA_HORA.exec(dicha) ?? [];
  const hora = numero(cual);
  const suelto = pico?.replace(/^(?:y|menos) /, '') ?? minutos ?? '0';
  const mas = MINUTOS[suelto] ?? Number(suelto);
  const antes = pico !== undefined && pico.startsWith('menos');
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
  `^\\s*(?:$|[,.;\\n]|(?:el|en|con|hoy|manana|este|esta|pasado|los|cada|todos|todas|para|hasta|desde|durante|a partir|${DIA})\\b)`,
);
/** «A las 2 familias» no es una hora, ni «a las 10 madres». */
const DE_MUJERES =
  /^ (?:(?!(?:todas|las|estas|horas)\b)[a-z]+as|mujeres|madres|jovenes|lideres|tribus)\b/;
/**
 * «Estudiar 3 h» y «vigilia de 3 h» también es lo que dura; «ensayo 6 h», la hora. Van uno a
 * uno: «Javier», «taller» y «salir» acaban igual, y «misa de 6 h» es a las seis.
 */
const DURA_UNAS_HORAS = /^[1-6]\s?(?:h|hs|hrs)$/;
const PUEDE_DURAR = /^[1-3]/;
const TRAS_LO_QUE_PUEDE_DURAR =
  /\b(?:reunion|clase|curso|taller|charla|sesion|estudio|examen|ensayo)(?: de [a-z]+)? de $/;
const TRAS_LO_QUE_DURA =
  /\b(?:estudiar|orar|ayunar|leer|ensayar|practicar|trabajar|meditar|interceder|velar|caminar|conducir|manejar|dormir|descansar|escribir|repasar|(?:vigilia|ayuno|viaje|turno|cadena|jornada|maraton|caminata)(?: de [a-z]+)? de) $/;
/** Lleva el día delante: «domingo 10 a 12» son horas. */
const TRAS_EL_DIA = new RegExp(`\\b(?:${DIA}|hoy|manana),? $`);

/**
 * En un cartel, lo de delante del guion es el día, o cuál es la lección, y no otra hora:
 * «13/3 - 20h», «el 14 - 11 h», «Romanos 8 - 19 h».
 */
const COMO_EN_UN_CARTEL = /^\d+ [-–] .*[h:]/;
const TRAS_UNA_FECHA = /\/$|\b(?:el|dia) $/;
const TRAS_UN_DIA = new RegExp(`\\b(${DIA}),? $`);
const noPuedeSerHora = ({ grupos: [uno = ''], entero, antes }: Lectura): boolean =>
  TRAS_UNA_FECHA.test(antes) || parseInt(uno, 10) > (/m\.?$/.test(entero) ? 12 : 23);
/** «Sábado 13 - 19 h»: el próximo sábado 13, si hay un día de la semana delante. */
const elDiaDeDelante = ({ grupos: [uno = ''], antes, hoy }: Lectura): string | null => {
  const dia = TRAS_UN_DIA.exec(antes)?.[1];
  return dia === undefined ? null : proximoNumeroEn(Number(uno), DIAS[dia]!, hoy);
};
/** Un día que cae más lejos no es de lo que se habla: «domingo 10 - 13 h» son horas. */
const DOS_MESES = 62;

const TERMINA = '(?:[aeo]|ar|amos|aron|ad[ao]s?|an)';
/** «Aplazado», «se pospone», «movida». Ni «movimiento» ni «atrás». */
const APLAZA =
  `(?:(?:aplaz|atras|retras)${TERMINA}|pospon(?:er|en?|emos)|pospus(?:o|imos|ieron)|pospuest[ao]s?|` +
  'mov(?:er|id[ao]s?|io|imos|emos|ieron)|muev[aeo]n?)';
const TRAS_APLAZAR = new RegExp(`\\b${APLAZA}\\b`);
/**
 * «Cambiar el ensayo del viernes 12 al domingo 14» no dura tres días: es el domingo. «Pasar el
 * fin de semana del viernes 12 al domingo 14», sí.
 */
const CAMBIA_DE_DIA = new RegExp(
  `\\b(?:${APLAZA}|(?:cambi|traslad|reprogram|adelant(?!e))${TERMINA}|` +
    'pas(?:ar?|o|amos|aron|ad[ao]s?)(?! (?:el fin|el finde|el dia|la noche|las vacaciones|unos dias)))\\b',
);
/** En «reprogramado: retiro viernes 12 al domingo 14» ya se dice cuándo queda. */
const cambiaDeDia = ({ antes, entero }: Lectura): boolean =>
  CAMBIA_DE_DIA.test(antes) && (!antes.includes(':') || /^(?:del|desde) /.test(entero));
/**
 * «Aplazado hasta el lunes», «no hay ensayo hasta el jueves» y «tengo hasta el viernes para
 * entregarlo» sí dicen cuándo es. «Ayuno hasta el viernes», no.
 */
const HASTA_ES_CUANDO = new RegExp(
  `${CAMBIA_DE_DIA.source}|` +
    '\\b(?:no|suspendid[ao]s?|suspenden?|cancelad[ao]s?|cerrad[ao]s?|esper(?:ar|an?|o|amos)|' +
    '(?:tengo|tienes?|tenemos|tienen|hay)(?: de)?(?: tiempo)? hasta|plazo|inscripci(?:on|ones))\\b|' +
    '^[^a-z]*(?:entregar|enviar|mandar|pagar|devolver|terminar|acabar|completar|confirmar|presentar|' +
    'responder|contestar|renovar|solicitar|reservar|(?:inscribir|registrar|apuntar)(?:me|nos|se)?)\\b',
);
const TRAS_HASTA = new RegExp(`\\bhasta (?:el |las? )?(?:${DIA},? )?$`);
const diceCuando = (antes: string): boolean =>
  TRAS_HASTA.test(antes) && HASTA_ES_CUANDO.test(antes);

/** «Hasta las 6 de la tarde» es cuándo acaba, y «antes de las 6», ninguna de las dos cosas. */
const NO_ES_ESA_HORA = /\b(?:hasta|antes de|despues de) (?:las? )?$/;
/** Si el día no se lee, su hora tampoco: «ayuno hasta el viernes a las 6» no es hoy a las 6. */
const UN_DIA = `(?:${DIA}|(?:pasado )?manana)(?:,? \\d{1,2})?|\\d{1,2}`;
const Y_SU_HORA =
  ',? (?:(?:a|sobre|hacia|de)(?: las?)? )?(?:\\d{1,2}(?::\\d{2})?\\s?(?:-|–|a|en)?\\s?)?$';
const HASTA_UN_DIA = new RegExp(`\\bhasta (?:el )?(?:${UN_DIA})${Y_SU_HORA}`);
const ANTES_DE_UN_DIA = new RegExp(
  `\\b(?:antes|despues) del? (?:${UN_DIA}|\\d{1,2}(?: de ${MES}|\\/\\d{1,2}))${Y_SU_HORA}`,
);
/** «Desde el jueves hasta el sábado a las 7» y «cada martes hasta el 30 a las 7» sí dicen su día. */
const DICE_OTRO_DIA = new RegExp(
  `\\b(?:cada|todos|todas|desde|hoy|manana|${DIA}|(?:el|del|dias?) \\d{1,2}|\\d{1,2} de ${MES})\\b[^]*\\bhasta\\b`,
);
/** «El domingo en 8 días», «el viernes en dos semanas», «de hoy en ocho». */
const EL_DIA_EN_CUANTO = new RegExp(
  `\\b(este |proximo )?(${DIA}|hoy|manana),? (?:en|dentro de) (?:(ocho|8)(?: dias)?|quince|15|${N} (?:dias?|semanas?|mes(?:es)?))${Y_SU_HORA}`,
);
/** «Del 26 al 28», «el 26 al 28», «los días 26 al 28». */
const LOS_DIAS = '(?:(?:del|desde el|a partir del|el)(?: dia)?|(?:los )?dias)';
const AL = '(?:al|hasta el)(?: dia)?';
const DE_UN_NUMERO_A_OTRO = new RegExp(
  `\\b(?:(?:del |desde el |el )?(${DIA}),?|${LOS_DIAS}) (\\d{1,2}) ${AL} (\\d{1,2})\\b${Y_SU_HORA}`,
);
/** «Los lunes del 5 al 30 a las 7»: no se sabe de qué mes es el 5, pero la hora es la de los lunes. */
const TRAS_DECIR_CUANDO = new RegExp(
  `\\b(?:cada|todos|todas|hoy|manana|fin de semana|finde|${DIA})\\b`,
);
const esDeDiasSinLeer = (lectura: Lectura): boolean => {
  const { antes, hoy } = lectura;
  const [, este, elDia = '', ocho] = EL_DIA_EN_CUANTO.exec(antes) ?? [];
  if (elDia !== '') {
    return este !== undefined || ocho === undefined || enOchoDias(elDia, hoy) === null;
  }
  const tramo = DE_UN_NUMERO_A_OTRO.exec(antes);
  if (tramo === null) return false;
  const [entero, dia, uno, otro] = tramo;
  const suyo = { ...lectura, entero, antes: antes.slice(0, tramo.index) };
  if (TRAS_DECIR_CUANDO.test(suyo.antes)) return false;
  // «Cambiar el ensayo del 12 al 14 a las 7» no se lee; con «hasta el 14», es el 14.
  if (cambiaDeDia(suyo)) return !entero.includes('hasta');
  return (
    dia === undefined &&
    yaHaEmpezado(Number(uno), Number(otro), hoy) &&
    !diceCual(suyo) &&
    !sonNumerosDe(suyo.antes, Number(uno))
  );
};
const esDeUnDiaSinLeer = (lectura: Lectura): boolean =>
  ANTES_DE_UN_DIA.test(lectura.antes) ||
  (HASTA_UN_DIA.test(lectura.antes) &&
    !HASTA_ES_CUANDO.test(lectura.antes) &&
    !DICE_OTRO_DIA.test(lectura.antes)) ||
  esDeDiasSinLeer(lectura);
/** Y entonces «en la tarde» es de esa hora: no dice cuándo empieza. */
const DE_OTRA_HORA = new RegExp(`\\b(?:hasta|antes de|despues de) las? ${HORA} $`);

const HORAS: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(\\d{1,2}(?::[0-5]\\d)?)\\s?(?:a|-|–)\\s?(${HORA})(?!\\s?(?:de )?${MES}|[/%º°])`,
      'g',
    ),
    leer: (lectura) => {
      const { grupos, entero, antes, despues, hoy } = lectura;
      const [empieza = '', acaba = ''] = grupos;
      if (!TRAS_EL_DIA.test(antes) || !DETRAS_DE_HORAS.test(despues)) return null;
      const esElDia =
        COMO_EN_UN_CARTEL.test(entero) &&
        elDiaDeDelante(lectura) === proximoNumero(Number(empieza), hoy);
      return esElDia || noPuedeSerHora(lectura)
        ? null
        : { empieza: horaDicha(empieza), acaba: horaDicha(acaba) };
    },
  },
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
    patron: new RegExp(
      `\\b(\\d{1,2})\\s?(?:-|–|a)\\s?(\\d{1,2}\\s?[ap]\\.?\\s?m\\b\\.?|${CON_H})`,
      'g',
    ),
    leer: (lectura) => {
      const { grupos, entero, antes, hoy } = lectura;
      const [empieza = '', acaba = ''] = grupos;
      if (noPuedeSerHora(lectura)) return null;
      const dia = TRAS_UN_DIA.test(antes) ? elDiaDeDelante(lectura) : hoy;
      return COMO_EN_UN_CARTEL.test(entero) && dia !== null && dia <= moverDia(hoy, DOS_MESES)
        ? null
        : { empieza: horaDicha(empieza), acaba: horaDicha(acaba) };
    },
  },
  {
    patron: new RegExp(`\\b(${HORA_CLARA})(?:\\s?(?:-|–|a|hasta)\\s?(?:las? )?(${HORA}))?`, 'g'),
    leer: ({ grupos: [empieza = '', acaba = ''], antes }) =>
      acaba === '' &&
      DURA_UNAS_HORAS.test(empieza) &&
      (TRAS_LO_QUE_DURA.test(antes) ||
        (PUEDE_DURAR.test(empieza) && TRAS_LO_QUE_PUEDE_DURAR.test(antes)))
        ? null
        : { empieza: horaDicha(empieza), ...(acaba === '' ? {} : { acaba: horaDicha(acaba) }) },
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
      // La palabra entera: de «Recuérdame devolver el libro» se comía «de».
      /^\s*(?:recuerda(?:me)?|recordar(?:me)?|acuerdate|acordarme|no olvidar|no olvides)\b(?: (?:que|de)\b)?/g,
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
const TODOS = [...LABORABLES, 6, 7];
/** «El lunes y el miércoles» son esos dos, y no todos: aquí no lleva nada delante. */
const CON_ARTICULO = /\b(?:el|del?|al?|este|proximo|santo|san|don|con) $/;
/** «El segundo día hábil de cada mes»: cuál es no se ha entendido, así que tampoco cada cuánto. */
const DE_UNO_DE_CADA =
  /\b(?:\d+|primer[ao]?s?|segund[ao]s?|tercer[ao]?s?|cuart[ao]s?|ultim[ao]s?|principios?|inicios?|mediados|fin|fines|finales) (?:[a-z]+ ){0,3}de $/;
/** Va detrás de otro: «el segundo y cuarto martes» son dos, y no solo el segundo de ellos. */
const TRAS_OTRO_ORDEN = new RegExp(`\\b${ORDEN}(?:,| y)(?: el)? $`);
const TRAS_UN_NUMERO = /(\d{1,3})(,| y)(?: el)? $/;
const TRAS_UN_DIA_DE_LA_LISTA = new RegExp(
  `\\b(?:el|los dias|dias?|${DIA}),? (?:\\d{1,2}, )*\\d{1,2}(?:,| y)(?: el)? $`,
);
const CON_SU_DIA = new RegExp(`\\b${DIA}\\b`);
/** «El 5, 12 de mayo» son dos días. «Efesios 2, domingo 14 de marzo» y «lección 3, 14 de marzo», no. */
const esDeUnaLista = ({ antes, entero }: Lectura): boolean => {
  const previo = TRAS_UN_NUMERO.exec(antes);
  if (previo === null || TRAS_UN_DIA_DE_LA_LISTA.test(antes)) return previo !== null;
  const esDeOtraCosa =
    previo[2] === ',' && esElNumeroDe(antes.slice(0, previo.index), Number(previo[1]));
  return !CON_SU_DIA.test(entero) && !esDeOtraCosa;
};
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
      `\\b(?:cada dia|todos los dias) (?:menos|excepto|salvo) (?:(?:el |los )?(${LISTA_DE_DIAS})|(?:el |los )?fin(?:es)? de semana)\\b`,
      'g',
    ),
    leer: ({ grupos: [menos = ''] }) => {
      const quitados = menos === '' ? [6, 7] : diasEn(menos);
      return { repite: { cada: 'semana', dias: TODOS.filter((dia) => !quitados.includes(dia)) } };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:el |los |cada |todos los )*(${ORDEN}) (${DIA})(?: (?:de|del) (?:cada |todos los )?mes(?:es)?)?\\b`,
      'g',
    ),
    leer: ({ grupos: [orden = '', dia = ''], entero, antes }) =>
      /cada|\blos /.test(entero) && !TRAS_OTRO_ORDEN.test(antes)
        ? { repite: { cada: 'mes', orden: { cual: ORDENES[orden]!, dia: DIAS[dia]! } } }
        : null,
  },
  {
    // El último es el 31, que donde no lo hay cae el último. Empieza en el primer mes que lo
    // tenga: desde uno de 30 se quedaría en el 30 para siempre.
    patron:
      /\b(?:(?:el |los |cada )?(?:primer|ultimo) dia de (?:cada mes|todos los meses)|cada primero de mes|(?:cada|los|todos los) fin(?:es|ales)? de mes|(?:a )?fin(?:es|ales)? de (?:cada mes|todos los meses))\b/g,
    leer: ({ entero, hoy }) => {
      const fecha = proximoNumero(/primer/.test(entero) ? 1 : 31, hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'mes' } };
    },
  },
  {
    patron: new RegExp(`\\b(?:cada|todos los) (\\d{1,2}) de (${MES})\\b`, 'g'),
    leer: ({ grupos: [cual, mes = ''], hoy }) => {
      const fecha = diaYMes(Number(cual), MESES[mes]!, undefined, hoy);
      return fecha === null ? null : { fecha, repite: { cada: 'ano' } };
    },
  },
  {
    // «Orar cada día 15 minutos» no es el día 15.
    patron: new RegExp(
      `\\b(?:(?:el |los |cada )?(?:dias? )?(${CUAL}) de (?:cada mes|todos los meses)|` +
        `(?:cada mes|todos los meses),? el (?:dia )?(${CUAL})|` +
        '(?:cada|los|todos los) dias? (\\d{1,2})(?! (?:veces|[a-z]{4,}s)\\b))(?![\\da-z])(?! de| y \\d|, \\d| (?:al|hasta el) \\d)',
      'g',
    ),
    leer: ({ grupos, antes, hoy }) => {
      if (TRAS_UN_NUMERO.test(antes)) return null;
      const fecha = proximoNumero(delMes(grupos.find((uno) => uno !== '')), hoy);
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
      /\b(?:(?:cada dia |todos los dias )?(?:de )?lunes a viernes|entre semana|(?:cada|los|todos los) dias? laborables?)\b/g,
    leer: () => ({ repite: { cada: 'semana', dias: LABORABLES } }),
  },
  {
    // «De viernes a domingo» es un retiro. De lunes a sábado, un horario.
    patron: /\b(?:(?:cada dia |todos los dias )?(?:de )?lunes a (jueves|sabado|domingo))\b/g,
    leer: ({ grupos: [hasta = ''] }) => ({
      repite: { cada: 'semana', dias: TODOS.slice(0, DIAS[hasta]) },
    }),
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
    // «Lunes y miércoles a las 7», sin más, es cada semana. «Sábado y domingo», no.
    patron: new RegExp(`\\b${DIA}(?:(?:, | y |, y )${DIA})*\\b`, 'g'),
    leer: ({ entero, antes }) => {
      const dias = diasEn(entero);
      const enPlural = /sabados|domingos/.test(entero);
      return CON_ARTICULO.test(antes) || (!enPlural && (dias.length < 2 || vanSeguidos(dias)))
        ? null
        : { repite: { cada: 'semana', dias } };
    },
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
    leer: ({ grupos: [unidad = '', adverbio = ''], antes }) =>
      DE_UNO_DE_CADA.test(antes)
        ? null
        : {
            repite: {
              cada:
                unidad !== ''
                  ? DE_LA_REPETICION[unidad as 'dia']
                  : (({ semanal: 'semana', mensual: 'mes', anual: 'ano' } as const)[
                      adverbio as 'semanal'
                    ] ?? 'dia'),
            },
          },
  },
];

/**
 * «Cada martes de enero», «los martes a las 7 en marzo», «de enero a marzo». Pegado a lo que se
 * repite o a su hora, o delante de todo: «preparar el retiro de enero cada martes» no acaba.
 */
const MESES_EN_QUE_SE_REPITE: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:(?:en|durante)(?: todo)?(?: el mes de)?|del?(?: mes de)?) (${MES})(?: (?:a|hasta|y) (${MES}))?${ANO}\\b(?! \\d)`,
      'g',
    ),
    leer: (lectura) => {
      const { grupos, entero, antes } = lectura;
      const [mes = '', otro = '', ano] = grupos;
      const alPrincipio = antes.trim() === '' && !entero.startsWith('de');
      if (!trasHueco(antes) && !alPrincipio) return null;
      const [uno, dos] = [MESES[mes]!, MESES[otro]];
      // «De enero y marzo» no son seguidos, y no se elige uno.
      if (/ y /.test(entero) && dos !== (uno % 12) + 1) return null;
      return duranteUnMes(uno, dos, ano, lectura);
    },
  },
  {
    patron:
      /\b(?:(?:(?:de|en|durante) )?(este) mes|(?:del|(?:en|durante) el) (?:mes (?:que viene|proximo|siguiente)|proximo mes))\b/g,
    leer: (lectura) => {
      const { ano, mes } = moverMes(mesDe(lectura.hoy), lectura.grupos[0] === '' ? 1 : 0);
      return trasHueco(lectura.antes) ? duranteUnMes(mes, undefined, String(ano), lectura) : null;
    },
  },
];

const LA_QUE_VIENE = '(?:la semana (?:que viene|proxima|siguiente)|la proxima semana)';
const lunesQueViene = (hoy: string): string => moverDia(hoy, 8 - diaDeLaSemanaDe(hoy));

/** «En ocho días» y «en ocho», y no «en ocho iglesias» ni «en 8 de Octubre». */
const SIN_DECIR_DE_QUE =
  '\\b(?: dias\\b(?! de [a-z])|(?! (?:de [a-z]|(?!con\\b|dias\\b)[a-z]{3,})))';
/**
 * «El domingo en 8 días» no es este domingo: es el de la semana que viene. Dicho un viernes, «el
 * jueves en 8 días» puede ser el que viene o el siguiente, y no se elige.
 */
const enOchoDias = (dia: string, hoy: string): string | null => {
  const cual = DIAS[dia] ?? 0;
  return cual < diaDeLaSemanaDe(hoy) ? null : moverDia(lunesQueViene(hoy), cual - 1);
};

/** «14/5», «14/05/28» y, con guiones, solo con el año entero: «5-6» puede ser de cinco a seis. */
const CIFRAS =
  '(\\d{1,2})(?:\\/(\\d{1,2})(?:\\/(\\d{4}|\\d{2}))?|\\s?-\\s?(\\d{1,2})\\s?-\\s?(20\\d{2}))';
const enCifras = (
  [dia = '', mes = '', ano = '', conGuion = '', suAno = '']: readonly string[],
  hoy: string,
) => diaYMes(Number(dia), Number(mes || conGuion), ano || suAno, hoy);

/** «Medio kilo» y «a todas horas», escritos con una barra, no son un día. */
const FRACCION = /^(?:1\/[234]|2\/3|3\/4|24\/7)$/;
const SIGUE_LA_FRASE = /^ (?!(?:con|en|para|a|por|sobre|y|hasta|desde)\b)[a-z]/;
const esFraccion = (cifras: string, delante: string, despues: string): boolean =>
  delante === '' && FRACCION.test(cifras) && (cifras === '24/7' || SIGUE_LA_FRASE.test(despues));

/** «Del 28 hasta el 2 de abril» es un tramo, y se lee entero. */
const TRAS_EL_PRIMERO = new RegExp(`\\b(?:el|del) \\d{1,2}(?: de ${MES})? $`);

const FINALES: readonly Regla[] = [
  {
    patron: new RegExp(`\\bhasta (?:el )?(?:dia )?(\\d{1,2})(?: de)? (${MES})${ANO}\\b`, 'g'),
    leer: ({ grupos: [cual, mes = '', ano], antes, hoy }) => {
      if (TRAS_EL_PRIMERO.test(antes)) return null;
      const hasta = diaYMes(Number(cual), MESES[mes]!, ano, hoy);
      return hasta === null ? null : { hasta };
    },
  },
  {
    patron: new RegExp(`\\bhasta (?:el )?${CIFRAS}\\b`, 'g'),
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

/** «El último domingo», sin decir de qué mes, no es el próximo domingo. */
const TRAS_UN_ORDEN = new RegExp(`\\b${ORDEN} $`);
/** Un sitio o una persona: «Santo Domingo», «con Domingo». */
const TRAS_UN_NOMBRE = /\b(?:santo|san|don|con|a) $/;
const noEsCuando = (entero: string, antes: string): boolean =>
  /^(?:lu|ma|mi|ju|vi|sa|do)/.test(entero) &&
  (TRAS_UN_ORDEN.test(antes) || TRAS_UN_NOMBRE.test(antes));

/** «Hasta el viernes» y «antes de mañana» no son ese día, salvo lo que mira `diceCuando`. */
const NO_ES_ESE_DIA = new RegExp(`\\b(?:hasta|(?:antes|despues) del?) (?:el )?(?:${DIA},? )?$`);
/** «El viernes 20 sillas» son veinte sillas, salvo que el próximo 20 caiga en viernes. */
const DE_VARIOS = /^ (?!(?:antes|despues|tras|los|las)\b)[a-z]{2,}s\b/;
/** Si detrás va una fecha que no se ha entendido, el día de la semana solo tampoco vale. */
const CON_SU_FECHA = `,? (?:el |dia )?\\d{1,2}(?:\\/\\d|\\s?-\\s?\\d{1,2}\\s?-\\s?\\d| de ${MES}| ${AL} \\d)`;
/**
 * «Del 31 al 2 de mayo» y «del 31 de abril al 2 de mayo»: abril no los tiene, y el 2 de mayo
 * solo no es lo que se dijo. «Tema 4 - 2 de mayo», sí.
 */
const TRAS_OTRO_DIA = new RegExp(
  `(?:(?:\\d|\\bdel (?:${DIA} )?${CUAL})(?: de ${MES})?\\s?(?:al?|hasta el)|` +
    `(?:\\b(?:el|del|${DIA},?) \\d{1,2}|\\d de ${MES})\\s?[-–—]|\\d[-–])\\s?(?:${DIA},? )?$`,
);
/** Una fecha que no existe, o un tramo que no se ha entendido: «el 31 - 4 - 2027». */
const SIGUE_OTRA_COSA = `\\s?(?:%|[-/:.,]\\d|-\\s?\\d{1,2}\\s?-\\s?\\d)| (?:al?|hasta el) (?:${DIA} )?\\d{1,2}(?: de)? ${MES}| ${AL} (?:[12]?\\d|3[01])\\b(?!\\s?%)`;
/** «Lección 4 - 15 de marzo»: el cuatro es de la lección. */
const TRAS_LO_NUMERADO =
  /\b(?:leccion|tema|clase|capitulo|parte|modulo|unidad|sesion|nivel|grupo|aula|sala|salon|estudio|numero|mensaje|sermon|predica|predicacion|serie|episodio|semana|equipo|celula|fase|etapa|paso|punto|ronda|mesa|pagina|libro|tomo|volumen|n[.º°]+|#) ?$/;
const esElNumeroDe = (antes: string, numero: number): boolean =>
  TRAS_LO_NUMERADO.test(antes) || esCapitulo(antes, numero);
/** «Salmos del 26 al 28», «páginas del 3 al 5» y «contar del 1 al 10» no son días. */
const TRAS_LO_QUE_SE_NUMERA =
  /\b(?:capitulos?|versiculos?|paginas?|salmos?|lecciones|temas|himnos|coros|numeros?|puntos|pasos|preguntas|ejercicios|articulos|episodios|unidades|modulos|niveles|grados|cursos|grupos|mesas|aulas|salas|salones|filas|asientos|habitaciones|casas|pisos?|tomos|libros|notas?|escala|leer|repasar|memorizar|estudiar|cantar|copiar|imprimir|contar|puntuar|valorar|calificar|subir|bajar) $/;
/** Pero «viaje a Roma del 3 al 7» no va de Romanos, ni «vacaciones de Reyes» de la Biblia. */
const TRAS_IRSE = /\b(?:viaje|vacaciones|retiro|campamento|congreso)s?(?: [a-z]+){0,3} $/;
const sonNumerosDe = (antes: string, numero: number): boolean =>
  TRAS_LO_QUE_SE_NUMERA.test(antes) || (esCapitulo(antes, numero) && !TRAS_IRSE.test(antes));
/** El 12 al 14, y si son los del mes que viene. «Niños del 3 al 5 grado» no son días. */
const DE_UNO_A_OTRO =
  `(\\d{1,2})\\s*${AL}\\s*(\\d{1,2})\\b(?:( del (?:mes (?:que viene|proximo|siguiente)|proximo mes)\\b)|` +
  `(?!(?: de)? ${MES}\\b| del | (?:grado|ano|piso|nivel|curso|capitulo|versiculo)s?\\b|${SIGUE_OTRA_COSA}))` +
  // Si detrás va otro tramo, no se elige uno.
  '(?!(?:,| y|, y)(?: el| del)? \\d)';
/** «Este fin de semana del 12 al 14»: si esos días no lo cogen, algo no se ha entendido. */
const esDeFinDeSemana = (tramo: Hallazgo | null, este: boolean, hoy: string): boolean => {
  const { fecha = '', fechaFin = '' } = tramo ?? {};
  if (fecha === '') return false;
  const sabado = moverDia(fecha, 6 - diaDeLaSemanaDe(fecha));
  return sabado <= fechaFin && (!este || sabado <= moverDia(hoy, 6));
};
const SE_ESTA_EN_ELLO =
  /^[^a-z]*(?:[a-z]+|(?:orar|ayunar|interceder|velar|descansar|trabajar|ensayar|cuidar|servir|evangelizar)\b.*) $/;
/** «Preparar el retiro del 26 al 28» dice qué retiro es. «Orar por Ana del 26 al 28», cuándo. */
const diceCual = ({ entero, antes }: Lectura): boolean =>
  entero.startsWith('del ') &&
  seHace(/[a-z]+/.exec(antes)?.[0] ?? '') &&
  !SE_ESTA_EN_ELLO.test(antes) &&
  !trasHueco(antes);
const noEsUnTramo = (lectura: Lectura): boolean =>
  cambiaDeDia(lectura) ||
  diceCual(lectura) ||
  esDeUnaLista(lectura) ||
  // «Leer Romanos del 5 al 7 y del 12 al 14»: los primeros están tapados.
  /#(?:,| y) $/.test(lectura.antes);
const NUMERADO: Numerado = {
  esElNumeroDe,
  duraPoco: /\b(?:reunion|junta|culto|servicio|charla|cita|ensayo|visita|cena) $/,
  duraDias:
    /\b(?:ayuno|oracion|campana|campamento|retiro|vacaciones|viaje|gira|congreso|conferencia|jornada|seminario|encuentro|mision|misione|evangelismo|feria|fiesta|festival|curso|obra|examene)s?(?: [a-z]+){0,3} $/,
};

const DE_UNA_FECHA = new RegExp(`^ (?:del (?:${DIA} )?\\d|de \\d{1,2}(?: de ${MES}|\\/\\d))`);

const FECHAS: readonly Regla[] = [
  {
    // «Del 5 al 7 de marzo», «10 al 14 de julio», «10-14 julio».
    patron: new RegExp(
      `\\b(?:del |desde el |el |(?:los )?dias )?(?:${DIA} )?(${CUAL})(?: de (${MES}))?\\s?(?:al|hasta el|a|-|–)\\s?(?:${DIA} )?(${CUAL})(?: de)? (${MES})${ANO}\\b`,
      'g',
    ),
    leer: (lectura) => {
      const [uno, mesDeUno = '', otro, mes = '', ano] = lectura.grupos;
      const tramo = deUnoAOtro(
        { numero: delMes(uno), mes: MESES[mesDeUno] },
        { numero: delMes(otro), mes: MESES[mes]! },
        ano,
        lectura.hoy,
      );
      return tramo === null || noEsElPrimero(lectura, tramo, NUMERADO) ? null : tramo;
    },
  },
  {
    // «El 5 y 6 de mayo». «El 5 y 12 de mayo» son dos días sueltos, y se quedan escritos.
    patron: new RegExp(
      `\\b(?:el |los dias )?((?:${DIA} )?\\d{1,2}(?:, (?:${DIA} )?\\d{1,2})* y (?:el )?(?:${DIA} )?\\d{1,2}) de (${MES})${ANO}\\b`,
      'g',
    ),
    leer: ({ grupos: [unos = '', mes = '', ano], hoy }) =>
      deSeguidas(
        (unos.match(/\d+/g) ?? []).map((uno) => diaYMes(Number(uno), MESES[mes]!, ano, hoy)),
      ),
  },
  {
    // Con la hora entre los dos: «del viernes a las 9 al sábado».
    patron: new RegExp(`\\b(?:del? |desde el )?(${DIA})\\s+(?:al?|hasta el) (${DIA})\\b`, 'g'),
    leer: ({ grupos: [uno = '', otro = ''], hoy }) => {
      const fecha = proximoDia(DIAS[uno]!, hoy);
      return { fecha, fechaFin: proximoDia(DIAS[otro]!, fecha) };
    },
  },
  {
    patron: new RegExp(`\\b(?:el |este )?${DIA}(?:, (?:el )?${DIA})* y (?:el )?${DIA}\\b`, 'g'),
    leer: ({ entero, antes, hoy }) => {
      const dias = diasEn(entero);
      if (!vanSeguidos(dias) || CON_ARTICULO.test(antes)) return null;
      const fecha = proximoDia(dias[0]!, hoy);
      return { fecha, fechaFin: moverDia(fecha, dias.length - 1) };
    },
  },
  {
    // «El último domingo de marzo», «el primer domingo del mes que viene», «el último día del mes».
    patron: new RegExp(
      `\\b(?:(del )|${PARA})(?:el |este )?(${ORDEN}) (${DIA}|dia) (?:de (${MES})${ANO}|(?:del|de este) mes( que viene| proximo| siguiente)?|del (proximo) mes)\\b`,
      'g',
    ),
    leer: ({ grupos, antes, hoy }) => {
      const [del = '', orden = '', dia = '', mes = '', ano, queViene = '', proximo = ''] = grupos;
      if ((del !== '' && !trasHueco(antes)) || TRAS_OTRO_ORDEN.test(antes)) return null;
      const desde = queViene === '' && proximo === '' ? hoy : primerDiaDe(moverMes(mesDe(hoy), 1));
      const cuando = { mes: MESES[mes], ano };
      return enFecha(ordinalDelMes(ORDENES[orden]!, DIAS[dia] ?? null, cuando, desde));
    },
  },
  {
    patron: new RegExp(
      `\\b(?:(del )|${PARA})(?:el |este )?(?:${DIA},? )?(?:el )?(?:dia )?(${CUAL})(?: de)? (${MES})${ANO}\\b`,
      'g',
    ),
    leer: (lectura) => {
      const { antes, hoy } = lectura;
      const [del, cual, mes = '', ano] = lectura.grupos;
      return (del === '' || trasHueco(antes)) &&
        !esDeUnaLista(lectura) &&
        !TRAS_OTRO_DIA.test(antes)
        ? enFechaConMes(diaYMes(delMes(cual), MESES[mes]!, ano, hoy))
        : null;
    },
  },
  {
    patron: /\b(?:para |desde )?(?:el )?(\d{4})-(\d{2})-(\d{2})\b/g,
    leer: ({ grupos: [ano, mes, cual], hoy }) =>
      enFechaConMes(diaYMes(Number(cual), Number(mes), ano, hoy)),
  },
  {
    patron: new RegExp(`\\b(${PARA}(?:el )?(?:${DIA},? )?(?:dia )?)${CIFRAS}\\b`, 'g'),
    leer: ({ grupos: [delante = '', ...cifras], entero, despues, hoy }) =>
      esFraccion(entero, delante, despues) ? null : enFechaConMes(enCifras(cifras, hoy)),
  },
  {
    // «Del viernes 19 al domingo 21», «del 19 al domingo 21», y con la hora entre los dos.
    patron: new RegExp(
      `\\b(?:(?:del |desde el |el )?(${DIA}),? (?:el )?|(?:del|desde el|el) )(\\d{1,2})\\s*(?:(?:al?|hasta el)\\s*(${DIA})\\b(?!,? \\d)|(?:al?|hasta el|-|–|—)\\s*(${DIA}),? (\\d{1,2})\\b(?! de ${MES}|${SIGUE_OTRA_COSA}))`,
      'g',
    ),
    leer: (lectura) => {
      const [dia = '', uno, soloDia = '', otroDia = '', otro] = lectura.grupos;
      return cambiaDeDia(lectura)
        ? null
        : deDiaADia(
            { numero: Number(uno), dia: DIAS[dia] ?? null },
            {
              numero: soloDia === '' ? Number(otro) : null,
              dia: DIAS[soloDia === '' ? otroDia : soloDia]!,
            },
            lectura.hoy,
          );
    },
  },
  {
    // «Viernes 12 al 14».
    patron: new RegExp(
      `\\b(?:del |desde el |el |este )?(${DIA}),? (?:el |del |dia )?${DE_UNO_A_OTRO}(?! de (?:este|cada|todos)\\b)`,
      'g',
    ),
    leer: (lectura) => {
      const { entero, antes, hoy } = lectura;
      const [dia = '', primero, ultimo, queViene = ''] = lectura.grupos;
      if (noEsCuando(entero, antes) || noEsUnTramo(lectura)) return null;
      const [uno, otro] = [Number(primero), Number(ultimo)];
      if (queViene === '') {
        return deDiaADia({ numero: uno, dia: DIAS[dia]! }, { numero: otro, dia: null }, hoy);
      }
      const tramo = delMesQueViene(uno, otro, hoy);
      return diaDeLaSemanaDe(tramo?.fecha ?? hoy) === DIAS[dia] ? tramo : null;
    },
  },
  {
    // «Del 26 al 28», «los días 26 al 28 del mes que viene». «Del 3 al 5 de primaria», no.
    patron: new RegExp(`\\b(?:(el|este) fin de semana )?${LOS_DIAS} ${DE_UNO_A_OTRO}(?! de )`, 'g'),
    leer: (lectura) => {
      const { antes, hoy } = lectura;
      const [finde = '', primero, ultimo, queViene = ''] = lectura.grupos;
      const [uno, otro] = [Number(primero), Number(ultimo)];
      if (noEsUnTramo(lectura) || sonNumerosDe(antes, uno)) return null;
      const tramo =
        queViene === '' ? deNumeroANumero(uno, otro, hoy) : delMesQueViene(uno, otro, hoy);
      return finde === '' || esDeFinDeSemana(tramo, finde === 'este', hoy) ? tramo : null;
    },
  },
  {
    // Con el número y el día de la semana, el próximo en que coincidan.
    patron: new RegExp(
      `\\b(?:(del )|${PARA})(?:el |este )?(${DIA}),? (?:el |dia )?(\\d{1,2})\\b(?! de|${SIGUE_OTRA_COSA})`,
      'g',
    ),
    leer: ({ grupos: [del, dia = '', cual], entero, antes, despues, hoy }) => {
      if ((del !== '' && !trasHueco(antes)) || noEsCuando(entero, antes)) return null;
      if (TRAS_OTRO_DIA.test(antes) && !CAMBIA_DE_DIA.test(antes)) return null;
      const fecha = proximoNumeroEn(Number(cual), DIAS[dia]!, hoy);
      if (DE_VARIOS.test(despues) && fecha !== proximoNumero(Number(cual), hoy)) return null;
      return enFecha(fecha);
    },
  },
  {
    patron: new RegExp(
      // «De hoy en ocho» no es hoy, y no todos cuentan igual cuál es.
      `\\b(la |cada )?${PARA}(hoy|pasado manana|manana)(?: mismo)?(?:,? ${DIA})?\\b(?! en (?:ocho|8|quince|15)${SIN_DECIR_DE_QUE})`,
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
    // «El domingo en 8 días». Y en México, «el domingo en ocho».
    patron: new RegExp(
      `\\b(?:(del )|${PARA})(?:el )?(${DIA}),? (?:en|dentro de) (?:ocho|8)${SIN_DECIR_DE_QUE}`,
      'g',
    ),
    leer: ({ grupos: [del, dia = ''], entero, antes, hoy }) =>
      (del !== '' && !trasHueco(antes)) ||
      noEsCuando(entero, antes) ||
      /\b(?:este|proximo) $/.test(antes)
        ? null
        : enFecha(enOchoDias(dia, hoy)),
  },
  {
    patron: new RegExp(`\\b(?:dentro de|en) ${CUANTO}\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad = '', pico], antes, hoy }) => {
      // «El domingo en ocho días» es otro domingo, y no el día que hace ocho.
      if (TRAS_EL_DIA.test(antes)) return null;
      const minutos = minutosDe(cuantos, unidad, pico);
      return /^(?:dia|semana)/.test(unidad)
        ? { fecha: moverDia(hoy, Math.round(minutos / MINUTOS_POR.dia)) }
        : { dentroDe: minutos };
    },
  },
  {
    patron: new RegExp(`\\b(?:dentro de|en) (${N}) (mes|ano)(?:e?s)?\\b`, 'g'),
    leer: ({ grupos: [cuantos, unidad], antes, hoy }) => {
      if (TRAS_EL_DIA.test(antes)) return null;
      const mes = moverMes(mesDe(hoy), numero(cuantos) * (unidad === 'ano' ? 12 : 1));
      const ultimo = ultimoDiaDe(mes);
      const mismo = `${ultimo.slice(0, 8)}${hoy.slice(8)}`;
      return { fecha: mismo > ultimo ? ultimo : mismo };
    },
  },
  {
    patron: new RegExp(
      `\\b(?:(?:el )?(${DIA}) de ${LA_QUE_VIENE}|(?:para )?${LA_QUE_VIENE},? (?:el )?(${DIA}))\\b`,
      'g',
    ),
    leer: ({ grupos, hoy }) => ({
      fecha: moverDia(lunesQueViene(hoy), DIAS[grupos.find((uno) => uno !== '')!]! - 1),
    }),
  },
  {
    patron: new RegExp(
      `\\b(?:(del )|${PARA})(?:el |este )?(?:proximo |dia )?(${DIA})(?: que viene| proximo| siguiente)?\\b(?! (?:santo|pasado|(?:en|dentro de) (?:ocho|8|quince|15|${CUANTO}|${N} mes(?:es)?)|de (?:la semana|ramos|resurreccion|pascua|gloria|ceniza))\\b|${CON_SU_FECHA})`,
      'g',
    ),
    // «La reunión del domingo» es cuál, no cuándo, y el Viernes Santo no es este. «A las 5 de la tarde del domingo», sí.
    leer: ({ grupos: [del, dia = ''], entero, antes, hoy }) =>
      (del !== '' && !trasHueco(antes)) || noEsCuando(entero, antes)
        ? null
        : { fecha: proximoDia(DIAS[dia]!, hoy) },
  },
  {
    patron: new RegExp(`\\b(?:para )?${LA_QUE_VIENE}\\b`, 'g'),
    leer: ({ hoy }) => ({ fecha: lunesQueViene(hoy) }),
  },
  {
    patron:
      /\b(?:para )?(?:el |dia )*(\d{1,2}) del (?:mes (?:que viene|proximo|siguiente)|proximo mes)\b/g,
    leer: ({ grupos: [cual], antes, hoy }) => {
      if (TRAS_OTRO_DIA.test(antes) && !CAMBIA_DE_DIA.test(antes)) return null;
      const { ano, mes } = moverMes(mesDe(hoy), 1);
      return enFecha(diaYMes(Number(cual), mes, String(ano), hoy));
    },
  },
  {
    patron: /\b(?:para )?(?:el mes (?:que viene|proximo|siguiente)|el proximo mes)\b/g,
    leer: ({ hoy }) => ({ fecha: primerDiaDe(moverMes(mesDe(hoy), 1)) }),
  },
  {
    patron: /\b(?:para )?(?:el |este )?(?:proximo )?(?:fin de semana|finde)(?: que viene)?\b/g,
    leer: ({ entero, despues, hoy }) =>
      // «El fin de semana del 17 de abril» no es el que viene. «Este fin de semana del 12 al 14», sí.
      DE_UNA_FECHA.test(despues) && !/este|proximo|que viene/.test(entero)
        ? null
        : { fecha: diaDeLaSemanaDe(hoy) >= 6 ? hoy : moverDia(hoy, 6 - diaDeLaSemanaDe(hoy)) },
  },
  {
    patron: /\b(?:a|para) (?:fin|finales) de mes\b/g,
    leer: ({ hoy }) => ({ fecha: ultimoDiaDe(mesDe(hoy)) }),
  },
  {
    patron: new RegExp(
      `\\b(?:para |desde )?(?:el (?:dia )?|dia )(\\d{1,2})\\b(?!${SIGUE_OTRA_COSA}| de [a-z]| del (?:proximo mes|mes [a-z])| y (?:el )?\\d|, \\d)`,
      'g',
    ),
    leer: ({ grupos: [cual], hoy }) => enFecha(proximoNumero(Number(cual), hoy)),
  },
];

/** Citas aunque empiecen por un verbo: se va a ellas. */
const SE_VA =
  /^(?:desayunar|almorzar|comer|merendar|cenar|quedar|reunir|asistir|ir|salir|viajar|volar|celebrar|cantar|predicar)(?:me|nos|se)?$/;
/** Acaban como un verbo y no lo son. */
const NO_ES_VERBO =
  /^(?:taller|mujer|altar|hogar|lugar|bar|mar|lider|ayer|alquiler|familiar|celular|militar|popular|pilar|collar|bazar|poder|deber|placer|cancer|par|azar|particular|singular|escolar|regular|dolar|souvenir|elixir|sur|ester|esther|oscar|cesar|edgar|javier|walter|roger|elmer|wilmer|oliver|alexander|jennifer|gaspar|baltasar)(?:es)?$/;
/**
 * Lo que queda antes del pronombre tiene que poder ser un verbo: «charla» no es «char» más
 * «la», ni «Carlos» «car» más «los». Con cuatro letras o menos, solo los que lo son.
 */
const INFINITIVO = /^([a-z]*(?:ar|er|ir))(?:me|te|se|nos|lo|la|le|los|las|les|selo|sela)?$/;
const VERBO_CORTO = /^(?:dar|ver|leer|orar|usar|unir|amar|atar|izar|arar|asar)$/;
const esInfinitivo = (palabra: string): boolean => {
  const verbo = INFINITIVO.exec(palabra)?.[1] ?? '';
  return verbo.length > 4 || VERBO_CORTO.test(verbo);
};

const seHace = (palabra: string): boolean =>
  esInfinitivo(palabra) && palabra.length > 3 && !SE_VA.test(palabra) && !NO_ES_VERBO.test(palabra);

const LEVANTARSE =
  /^[^a-z]*(?:madrugar|levantar(?:me|te|se|nos)|despertar(?:me|te|se|nos|l[aeo]s?| a))\b(?!.*\bsiesta\b)/;
/** «Oración de madrugada», y no la reunión para la oración de madrugada ni el ensayo de ese culto. */
const DE_MADRUGADA =
  /^[^a-z]*(?!(?:reunion (?:de|para) )?(?:ensay|prepar|organiz|planific|planear|coordin|compr|avis|invit|anunci|confirm)[a-z]* (?!de (?:madrugada|amanecer)\b))(?!(?!(?:ir|irse|irnos|salir|viajar|volar|llegar|quedar|vernos|reunirnos)\b).*\b(?:para|sobre) (?:el|la|los|las|una?) .*\bde (?:madrugada|amanecer)\b).*\bde (?:madrugada|amanecer)\b/;
const PRIMER_DESAYUNO = 5;
/** «Desayuno de varones» y «quedar a desayunar», y no «organizar el desayuno» ni «pan para el desayuno». */
const DESAYUNO =
  /^[^a-z]*(?:(?:ir|quedar|salir|vernos|reunirnos) (?:a|para) |(?:el|un|mi|gran) )?desayun/;

// ── Lo de organizarse ────────────────────────────────────────────────────

const UN_RATO = '(?:(?:un|mi|el) )?(?:tiempo|rato|ratito|momento) ';
/** «Tiempo de oración con los jóvenes» es una reunión: el rato propio acaba ahí. */
const SOLO_ESO = `(?: personal| a solas)?${FIN_DE_TROZO}`;
/** En familia se está en el parque o con los abuelos. En la iglesia, es un culto. */
const CON_ELLOS = `(?:${FIN_DE_TROZO}|(?= (?:en|con|por) )(?!.*\\b(?:iglesia|templo|congregacion)\\b))`;
const RATOS: readonly (readonly [bloque: ClaseDeBloque, dicho: string])[] = [
  [
    'oracion',
    `(?:(?:de|para la) oracion|para orar|devocional|(?:a solas )?con (?:dios|el senor))${SOLO_ESO}`,
  ],
  ['estudio', `(?:(?:de|para el) estudio(?: biblico)?|para estudiar)${SOLO_ESO}`],
  ['familia', `(?:(?:de|en|con la|con mi|para la|para mi) familia|familiar)${CON_ELLOS}`],
  ['descanso', `(?:(?:de|para el) descanso|para descansar)${SOLO_ESO}`],
  ['pendientes', `(?:de|para(?: los| mis)?) pendientes${SOLO_ESO}`],
];
/** Dicho con una sola palabra, solo si es de cada día: «Oración el jueves a las 7» es un culto. */
const DE_CADA_DIA: Readonly<Record<string, ClaseDeBloque>> = {
  oracion: 'oracion',
  orar: 'oracion',
  devocional: 'oracion',
  estudio: 'estudio',
  estudiar: 'estudio',
  familia: 'familia',
  descanso: 'descanso',
  descansar: 'descanso',
};
const APARTAR = `(?:apartar|reservar|sacar) (?=${UN_RATO}(?:${RATOS.map(([, dicho]) => dicho).join('|')}))`;

const BLOQUES_DICHOS: readonly Regla[] = [
  ...RATOS.map(([bloque, dicho]): Regla => ({
    patron: new RegExp(`^[^a-z]*${UN_RATO}${dicho}`, 'g'),
    // Así se llama: «Tiempo de oración».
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
const UN_POCO = `(?:(?:unos|unas|como) )?(${N}|media)\\s?(minutos?|min|horas?)( y media| y cuarto)?\\b`;

const CAMINOS: readonly Regla[] = [
  {
    patron: new RegExp(
      `\\b(?:(?:con|y|son|hay|a|tardo|tardamos|se tarda) )?${UN_POCO} (?:para llegar|en llegar|de camino|de trayecto|de ida|de viaje|de distancia|en (?:coche|carro|auto|bus|metro|tren))\\b`,
      'g',
    ),
    leer: ({ grupos: [cuantos, unidad, pico], hallado }) =>
      elCamino(minutosDe(cuantos, unidad, pico), hallado),
  },
  {
    patron: new RegExp(`\\b(?:tardo|tardamos|se tarda) ${UN_POCO}${FIN_DE_TROZO}`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico], hallado }) =>
      elCamino(minutosDe(cuantos, unidad, pico), hallado),
  },
];

const LO_QUE_DURA_LA_CITA: readonly Regla[] = [
  {
    patron: new RegExp(`\\b(?:(?:dura|son) )?${UN_POCO}${FIN_DE_TROZO}`, 'g'),
    leer: ({ grupos: [cuantos, unidad, pico], antes, hallado }) =>
      vaAparte(antes) ? loQueDuraLaCita(minutosDe(cuantos, unidad, pico), hallado) : null,
  },
];

const SIN_PRISA =
  '(?:sin (?:ninguna )?prisas?|no (?:es )?urgente|no urge|no (?:corre|hay) (?:ninguna )?prisa)';
/** «Leer el salmo sin prisa» es cómo, y no cuándo. */
const SE_HACE_DESPACIO =
  /^[^a-z]*(?:orar|leer|releer|meditar|caminar|pasear|conversar|hablar|escuchar|descansar|disfrutar|estudiar|repasar|contemplar|dormir)\b/;
/** «Hacer lo más urgente», «preparar algo urgente»: ahí dice qué. */
const DICE_QUE_ES = /\b(?:lo|algo|nada|mas|menos|tan|muy|es|sea|no|un|una|el|la|los|las|y|o|de) $/;
const CON_OBJETO = /[a-z]+[^a-z]+[a-z]/;
/** Lo demás que se dice es que no corre prisa. */
const PRIORIDAD_DE: Readonly<Record<string, Prioridad>> = {
  urgente: 'urgente',
  importante: 'importante',
};

const PRIORIDADES_DICHAS: readonly Regla[] = [
  {
    // «Urgente: llamar» y «Urgente llamar», y no «Importante reunión».
    patron: new RegExp(`^\\s*¡?(urgente|importante|${SIN_PRISA})\\b!*(\\s*[:,.–—-])?`, 'g'),
    leer: ({ grupos: [como = '', aparte], despues }) =>
      aparte !== '' || seHace(/^\s*([a-z]+)/.exec(despues)?.[1] ?? '')
        ? { prioridad: PRIORIDAD_DE[como] ?? 'baja' }
        : null,
  },
  {
    patron: new RegExp(`\\b(?:y )?${SIN_PRISA}${FIN_DE_TROZO}`, 'g'),
    leer: ({ antes }) =>
      vaAparte(antes) || !SE_HACE_DESPACIO.test(antes) ? { prioridad: 'baja' } : null,
  },
  {
    patron: new RegExp(
      `\\b(?:(?:y|que) )?(?:es )?(?:muy )?(urgente|importante)${FIN_DE_TROZO}`,
      'g',
    ),
    leer: ({ grupos: [como = ''], antes }) =>
      vaAparte(antes) ? { prioridad: PRIORIDAD_DE[como]! } : null,
  },
  {
    // «Llamar al contador urgente». De «importante», sin coma, no se sabe si es la llamada.
    patron: new RegExp(`\\b(?:urgente|urgentemente|con urgencia)${FIN_DE_TROZO}`, 'g'),
    leer: ({ antes }) =>
      CON_OBJETO.test(antes) && !DICE_QUE_ES.test(antes) ? { prioridad: 'urgente' } : null,
  },
];

/** «Orar 15 minutos»: los minutos son lo que se hace, y sin ellos la frase se queda coja. */
const TRAS_LO_QUE_SE_MIDE =
  /^[^a-z]*(?:orar|leer|estudiar|meditar|caminar|ensayar|practicar|repasar|trabajar|escribir|interceder|velar|descansar|cantar|limpiar|ordenar)\s+$/;
/** «Adelantar el ensayo 30 minutos», «pedir una hora»: es cuánto se mueve, o qué se pide. */
const MIDE_OTRA_COSA =
  /^[^a-z]*(?:adelantar|atrasar|retrasar|aplazar|posponer|alargar|acortar|ampliar|reducir|extender|mover|correr|esperar|sumar|restar|anadir|agregar|quitar|dar|pedir|solicitar|reservar|poner|grabar)\b/;
/** «Una charla de 30 minutos», «el bus de cada 20 min». */
const ES_DE_LO_DE_DELANTE =
  /\b(?:de|del|los|las|en|a|al|cada|dura|por|el|la|con|sin|hasta|y|o|menos|mas|otros|otras|sobre|primeros|proximos|ultimos) $/;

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
      `(?:\\(\\s*)?\\b(?:(?:me|nos) )?(?:(?:llevara?|tardo|tardare|dura|son|es) )?${UN_POCO}(?:\\s*\\))?${FIN_DE_TROZO}`,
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

export const ES: Lengua = {
  temas: [
    AVISOS,
    ENCARGOS,
    TODO_EL_DIA,
    salvoSi(
      (lectura) =>
        (NO_ES_ESA_HORA.test(lectura.antes) && !diceCuando(lectura.antes)) ||
        esDeUnDiaSinLeer(lectura),
      HORAS,
    ),
    DURACIONES,
    salvoSi(
      (lectura) => DE_OTRA_HORA.test(lectura.antes) || esDeUnDiaSinLeer(lectura),
      FRANJAS_DICHAS,
    ),
    REPETICIONES,
    MESES_EN_QUE_SE_REPITE,
    // «Aplazada hasta el 15 de marzo» es el 15, y no de aquí al 15.
    salvoSi(({ antes }) => TRAS_APLAZAR.test(antes), FINALES),
    salvoSi(({ antes }) => NO_ES_ESE_DIA.test(antes) && !diceCuando(antes), FECHAS),
  ],
  deCitas: [
    [{ patron: new RegExp(`^\\s*${APARTAR}`, 'g'), leer: () => ({}) }],
    BLOQUES_DICHOS,
    CAMINOS,
    LO_QUE_DURA_LA_CITA,
  ],
  deTareas: [PRIORIDADES_DICHAS, LO_QUE_LLEVA],
  deEntrada: new RegExp(
    `^\\s*(?:¡?(?:urgente|importante|${SIN_PRISA})\\b!*[\\s:,.–—-]*|${APARTAR})`,
  ),
  // Solo si se trata de eso: la fiesta de cumpleaños del sábado no es cada año.
  anual: /^[^a-z]*(?:el |mi |su |tu )?(?:cumpleanos|cumple|aniversario)\b/,
  seHace,
  // Levantarse, y no «levantar la ofrenda».
  deManana:
    /\b(?:desayun\w*|madrug\w*|levantar(?:me|te|se|nos)|despertar(?:me|te|se|nos|l[aeo]s?| a)|despertador|amanecer)\b/,
  esAlEmpezarElDia: (frase, hora) =>
    // «Desayuno de varones: comprar los huevos a las 6» es la hora de comprarlos.
    !seHace(/:\s*([a-z]+)/.exec(frase)?.[1] ?? '') &&
    (LEVANTARSE.test(frase) ||
      DE_MADRUGADA.test(frase) ||
      (hora >= PRIMER_DESAYUNO && DESAYUNO.test(frase))),
  // La santa cena es un culto, y suele ser por la mañana.
  // Las formas de «cenar» una a una: «el centro» no es una de ellas.
  deTarde:
    /^(?!.*\bsanta cena\b).*\b(?:cen(?:as?|o|amos|emos|ar\w*)|merend\w*|meriendas?|vigilia|noche)\b/,
  deNoche:
    /\b(?:fiestas?|bodas?|veladas?|verbenas?|conciertos?|discoteca|nochebuena|nochevieja|velorio|velatorio|nocturn[ao]s?|madrugada)\b/,
  colgante: /(?:^|\s)(?:el|la|los|las|a|al|de|del|en|para|por|desde|hasta|sobre|y|que)$/i,
  alEmpezar: /^(?:que|de) /i,
  conQuien: nombresTras('con', '[ye]'),
  entreNombres: /, [ye] |, | [ye] /,
};
