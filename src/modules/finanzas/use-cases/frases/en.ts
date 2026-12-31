// Cómo se cuenta un gasto en inglés.
import { algunaDe, type LenguaDelDinero } from './comun';

const DAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const MONTHS =
  'january|february|march|april|may|june|july|august|september|october|november|december';
const DEBT = 'debts?|loans?|credit card|mortgage|installments?|instalments?';

export const EN: LenguaDelDinero = {
  sueltos: {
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
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
  },
  multiplican: {
    hundred: 100,
    thousand: 1000,
    k: 1000,
    grand: 1000,
    million: 1e6,
    millions: 1e6,
  },
  entre: ['and'],
  medio: 'half',
  monedas: {
    dollars: 'USD',
    dollar: 'USD',
    bucks: 'USD',
    usd: 'USD',
    euros: 'EUR',
    euro: 'EUR',
    eur: 'EUR',
    pounds: 'GBP',
    quid: 'GBP',
    gbp: 'GBP',
    cop: 'COP',
    mxn: 'MXN',
    soles: 'PEN',
    reais: 'BRL',
  },
  deAhi: ['pesos', 'peso'],
  meses: MONTHS.split('|'),
  dias: DAYS.split('|'),
  fechas: {
    hoy: /\b(?:today|this (?:morning|afternoon|evening)|tonight|just now)\b/,
    ayer: /\b(?:yesterday|last night)\b/,
    anteayer: /\bthe day before yesterday\b/,
    haceDias: /\b(\d{1,2}|a|two|three|four|five|six|seven|ten) days? ago\b/,
    haceSemanas: /\b(\d{1,2}|a|two|three|four) weeks? ago\b/,
    diaDeLaSemana: new RegExp(`\\b(?:on |last |this )(${DAYS})\\b`),
    diaYMes: new RegExp(
      `\\b(?:on )?(?:the )?(?:(?<mes>${MONTHS}) (?<dia>\\d{1,2})(?:st|nd|rd|th)?|(?<dia2>\\d{1,2})(?:st|nd|rd|th)? (?:of )?(?<mes2>${MONTHS}))\\b(?![.,]\\d)`,
    ),
    soloElDia: /\b(?:on )?the (\d{1,2})(?:st|nd|rd|th)\b/,
    conBarra: /\b(?:on )?(\d{1,2})\/(\d{1,2})\b/,
    elDiaVaDelante: false,
  },
  tipos: [
    { tipo: 'prestamo', casa: /\b(?:borrowed|lent me|took out a loan|loaned me)\b/ },
    { tipo: 'traspaso', casa: /\b(?:withdrew|took out)\b/ },
    { tipo: 'aporte', casa: /\b(?:saved|set aside|put aside|put away)\b/ },
    {
      tipo: 'pago',
      casa: new RegExp(`\\b(?:paid|payment|put)\\b.*\\b(?:${DEBT})\\b|\\bpaid (?:off|down)\\b`),
    },
    {
      tipo: 'ingreso',
      casa: /\b(?:received|got paid|paid me|earned|made|sold|was given|gave me|sent me|income|salary|paycheck|wages)\b/,
    },
    {
      tipo: 'gasto',
      casa: /\b(?:spent|paid|bought|cost|gave|donated|tithed|tithe|offering|sent|lent)\b/,
    },
  ],
  pasa: /\b(?:transferred|moved)\b/,
  verbos:
    /\b(?:i (?:just )?(?:spent|paid|bought|gave|got paid|received|earned|made|saved|borrowed|transferred|moved|withdrew|donated|sold|sent)|spent|paid(?: (?:off|down))?|bought|cost(?: me)?|gave|got paid|received|earned|saved|set aside|put aside|borrowed|transferred|moved|withdrew|took out|donated|tithed|they|me|today)\b/g,
  dar: [
    { dar: 'diezmo', casa: /\b(?:tithes?|tithed)\b/ },
    { dar: 'ofrenda', casa: /\bofferings?\b/ },
    { dar: 'misiones', casa: /\b(?:missions?|missionar(?:y|ies))\b/ },
    { dar: 'donacion', casa: /\b(?:donated|donations?|charity)\b/ },
    {
      dar: 'necesidad',
      casa: /\b(?:helped|help(?:ing)?) (?:a|an|someone|some) ?(?:family|person|neighbou?r|homeless|in need)?\b/,
    },
    { dar: 'ministerio', casa: /\b(?:gave|support(?:ed)?|sent)\b.*\bministry\b/ },
    {
      dar: 'ayudaFamiliar',
      casa: /\b(?:helped|gave|sent)\b.*\bmy (?:mom|mum|dad|mother|father|parents|grandma|grandpa|grandparents|brother|sister|aunt|uncle|family|nephew|niece)\b/,
    },
  ],
  categorias: {
    alimentacion:
      'grocer(?:y|ies)|supermarket|food|lunch|dinner|breakfast|restaurant|bakery|bread|meat|vegetables|fruit|milk|eggs|takeout|pizza|burgers?|coffee|snacks?',
    vivienda: 'rent|furniture|repairs?|plumber|paint|hardware|cleaning|appliances?|house|home',
    transporte:
      'gas|petrol|fuel|bus|taxi|uber|lyft|subway|train|tolls?|parking|mechanic|car|motorcycle|tires?|transport(?:ation)?',
    servicios: 'electricity|power bill|water|heating|internet|phone|cell|utilit(?:y|ies)|wifi',
    educacion: 'school|college|university|tuition|books?|course|class(?:es)?|supplies|studies',
    salud:
      'health|doctor|medicines?|medication|pharmacy|dentist|therapy|glasses|vaccines?|hospital|clinic|insurance copay',
    familia: 'family|kids?|children|son|daughter|baby|diapers|toys?|pets?|dog|cat|vet',
    iglesia: 'church|retreat|camp|bible school',
    entretenimiento:
      'movies?|cinema|netflix|spotify|disney|games?|trip|hotel|concert|party|gym|subscription|entertainment',
    compras:
      'clothes|clothing|shoes|shirts?|pants|dress|computer|laptop|tv|gifts?|perfume|makeup|haircut|barber|amazon|shopping',
    impuestos: 'tax(?:es)?|fine|notary',
    salario: 'salary|paycheck|wages|got paid',
    negocio: 'business|company',
    comisiones: 'commissions?',
    ventas: 'sold|sales?',
    honorarios: 'fees|project|consulting|freelance|gig',
    arriendos: 'rent|tenant',
  },
  ahorros: {
    emergencia: 'emergenc(?:y|ies)|rainy day',
    vivienda: 'house|home|apartment|down payment',
    vehiculo: 'car|motorcycle|vehicle',
    estudios: 'college|university|studies|school',
    viaje: 'trips?|vacations?|holidays?|travel',
    emprender: 'business|startup',
    hijos: 'kids?|children|son|daughter',
    jubilacion: 'retirement|pension',
  },
  efectivo: /\b(?:in |with |by )?cash\b|\batm\b/,
  tarjeta: algunaDe('card'),
  sobra:
    /^(?:of |on |in |the |a |an |some |for |to |from |at |with |by |my |and |it |was )+|(?: (?:of|on|in|the|a|an|for|to|from|at|with|by|my|and))+$/,
};
