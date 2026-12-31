// Lo que se escribe de corrido y lo que se entiende de ello. Hoy es martes, 29 de
// diciembre de 2026, y son las 9:41.
import { entenderFrase, type Entendido } from '../use-cases/entenderFrase';

const HOY = '2026-12-29';

const NADA: Entendido = {
  titulo: '',
  clase: null,
  fecha: null,
  fechaFin: null,
  hora: null,
  horaFin: null,
  personas: [],
  repeticion: null,
  aviso: null,
  bloque: null,
  prioridad: null,
  traslado: null,
  lleva: null,
  sinTitulo: false,
};
const cada = (
  cual: 'dia' | 'semana' | 'mes' | 'ano',
  mas: Partial<NonNullable<Entendido['repeticion']>> = {},
) => ({ cada: cual, intervalo: 1, dias: [], orden: null, hasta: null, ...mas });

const entender = (idioma: string, frase: string, ahora = 9 * 60 + 41, dia = HOY) =>
  entenderFrase(frase, { idioma, hoy: HOY, ahora, dia });

type Caso = readonly [frase: string, titulo: string, resto: Partial<Entendido>];

const cita = (fecha: string | null, hora: string, mas: Partial<Entendido> = {}) =>
  ({ clase: 'cita', fecha, hora, ...mas }) as const;

const EN_ESPANOL: readonly Caso[] = [
  // La que se prometió.
  [
    'Café con Marta mañana a las 5',
    'Café con Marta',
    cita('2026-12-30', '17:00', { personas: ['Marta'] }),
  ],

  // Días.
  ['Reunión hoy a las 19:30', 'Reunión', cita(HOY, '19:30')],
  ['Reunión pasado mañana a las 7', 'Reunión', cita('2026-12-31', '19:00')],
  ['Culto el domingo a las 11', 'Culto', cita('2027-01-03', '11:00')],
  ['Reunión martes 7pm', 'Reunión', cita('2027-01-05', '19:00')],
  ['Reunión el próximo viernes', 'Reunión', { fecha: '2027-01-01' }],
  ['Reunión el jueves que viene a las 8 de la tarde', 'Reunión', cita('2026-12-31', '20:00')],
  ['Visita el jueves de la próxima semana', 'Visita', { fecha: '2027-01-07' }],
  ['Boda de Ana y Luis el 14 de mayo', 'Boda de Ana y Luis', { fecha: '2027-05-14' }],
  ['Boda el sábado, 15 de mayo de 2027 a las 12', 'Boda', cita('2027-05-15', '12:00')],
  ['Dentista el 14 a las 10', 'Dentista', cita('2027-01-14', '10:00')],
  ['Dentista día 5', 'Dentista', { fecha: '2027-01-05' }],
  ['Dentista martes 5', 'Dentista', { fecha: '2027-01-05' }],
  ['Dentista 14/5 9:15', 'Dentista', cita('2027-05-14', '09:15')],
  ['Dentista 14/05/28', 'Dentista', { fecha: '2028-05-14' }],
  ['Dentista 2027-02-03', 'Dentista', { fecha: '2027-02-03' }],
  ['Examen dentro de 3 días', 'Examen', { fecha: '2027-01-01' }],
  ['Examen en dos semanas', 'Examen', { fecha: '2027-01-12' }],
  ['Examen en un mes', 'Examen', { fecha: '2027-01-29' }],
  ['Reunión la semana que viene', 'Reunión', { fecha: '2027-01-04' }],
  ['Inventario el mes que viene', 'Inventario', { fecha: '2027-01-01' }],
  ['Inventario a finales de mes', 'Inventario', { fecha: '2026-12-31' }],
  ['Retiro este fin de semana', 'Retiro', { fecha: '2027-01-02' }],
  ['Año nuevo el primero de enero', 'Año nuevo', { fecha: '2027-01-01' }],
  ['Cita el 29 de febrero', 'Cita', { fecha: '2028-02-29' }],
  // El 31 de abril no existe: se deja escrito para que se vea.
  ['Cita el 31 de abril', 'Cita el 31 de abril', {}],

  // Horas.
  ['Llamada en 2 horas', 'Llamada', cita(HOY, '11:41')],
  ['Llamada dentro de media hora', 'Llamada', cita(HOY, '10:11')],
  ['Llamada mañana a la una y media', 'Llamada', cita('2026-12-30', '13:30')],
  ['Llamada mañana a las ocho menos cuarto de la tarde', 'Llamada', cita('2026-12-30', '19:45')],
  ['Llamada mañana a la una menos diez', 'Llamada', cita('2026-12-30', '12:50')],
  ['Vuelo mañana a las 6 de la mañana', 'Vuelo', cita('2026-12-30', '06:00')],
  ['Vuelo mañana a las 06:30', 'Vuelo', cita('2026-12-30', '06:30')],
  ['Vuelo mañana a las 5 a.m.', 'Vuelo', cita('2026-12-30', '05:00')],
  ['Vuelo el viernes a las 3 de la madrugada', 'Vuelo', cita('2027-01-01', '03:00')],
  ['Vigilia el sábado a las 12 de la noche', 'Vigilia', cita('2027-01-03', '00:00')],
  ['Misa el domingo a las 12 de la mañana', 'Misa', cita('2027-01-03', '12:00')],
  ['Comida mañana al mediodía', 'Comida', cita('2026-12-30', '12:00')],
  ['Comida mañana a las 2 del mediodía', 'Comida', cita('2026-12-30', '14:00')],
  ['Desayuno con el equipo mañana a las 7', 'Desayuno con el equipo', cita('2026-12-30', '07:00')],
  ['Cena mañana a las 9', 'Cena', cita('2026-12-30', '21:00')],
  ['Visita mañana por la tarde', 'Visita', { fecha: '2026-12-30', hora: '16:00' }],
  ['Visita mañana por la mañana a las 7', 'Visita', cita('2026-12-30', '07:00')],
  ['Ensayo esta noche a las 9', 'Ensayo', cita(HOY, '21:00')],
  ['Ensayo mañana 17h', 'Ensayo', cita('2026-12-30', '17:00')],

  // De una hora a otra.
  ['Ensayo mañana de 5 a 7', 'Ensayo', cita('2026-12-30', '17:00', { horaFin: '19:00' })],
  [
    'Ensayo mañana de 5 a 7 de la tarde con Ana',
    'Ensayo con Ana',
    cita('2026-12-30', '17:00', { horaFin: '19:00', personas: ['Ana'] }),
  ],
  [
    'Ensayo mañana de 11 a 1 de la tarde',
    'Ensayo',
    cita('2026-12-30', '11:00', { horaFin: '13:00' }),
  ],
  ['Ensayo mañana de 17:00 a 18:30', 'Ensayo', cita('2026-12-30', '17:00', { horaFin: '18:30' })],
  ['Ensayo mañana 17:00-18:30', 'Ensayo', cita('2026-12-30', '17:00', { horaFin: '18:30' })],
  ['Ensayo mañana 5-7pm', 'Ensayo', cita('2026-12-30', '17:00', { horaFin: '19:00' })],
  [
    'Ensayo mañana entre las 10 y las 12',
    'Ensayo',
    cita('2026-12-30', '10:00', { horaFin: '12:00' }),
  ],
  [
    'Vigilia el viernes de 10 de la noche a 2 de la madrugada',
    'Vigilia',
    cita('2027-01-01', '22:00', { horaFin: '02:00' }),
  ],
  [
    'Ensayo mañana a las 5 durante hora y media',
    'Ensayo durante hora y media',
    cita('2026-12-30', '17:00'),
  ],
  [
    'Ensayo mañana a las 5 durante una hora y media',
    'Ensayo',
    cita('2026-12-30', '17:00', { horaFin: '18:30' }),
  ],

  // Varios días.
  ['Retiro del 5 al 7 de marzo', 'Retiro', { fecha: '2027-03-05', fechaFin: '2027-03-07' }],
  [
    'Retiro del 30 de enero al 2 de febrero',
    'Retiro',
    { fecha: '2027-01-30', fechaFin: '2027-02-02' },
  ],
  ['Retiro del viernes al domingo', 'Retiro', { fecha: '2027-01-01', fechaFin: '2027-01-03' }],
  ['Campaña hasta el 6 de enero', 'Campaña', { fecha: HOY, fechaFin: '2027-01-06' }],

  // Lo que se repite.
  [
    'Oración cada día a las 6 de la mañana',
    'Oración',
    cita('2026-12-30', '06:00', { repeticion: cada('dia') }),
  ],
  [
    'Ensayo todos los jueves a las 8 de la tarde',
    'Ensayo',
    cita('2026-12-31', '20:00', { repeticion: cada('semana', { dias: [4] }) }),
  ],
  [
    'Clase los martes y jueves a las 7',
    'Clase',
    cita(HOY, '19:00', { repeticion: cada('semana', { dias: [2, 4] }) }),
  ],
  [
    'Clase cada lunes, miércoles y viernes',
    'Clase',
    { fecha: '2026-12-30', repeticion: cada('semana', { dias: [1, 3, 5] }) },
  ],
  [
    'Clase de lunes a viernes a las 9',
    'Clase',
    cita('2026-12-30', '09:00', { repeticion: cada('semana', { dias: [1, 2, 3, 4, 5] }) }),
  ],
  [
    'Descanso los fines de semana',
    'Descanso',
    { fecha: '2027-01-02', repeticion: cada('semana', { dias: [6, 7] }) },
  ],
  [
    'Célula cada dos viernes',
    'Célula',
    { fecha: '2027-01-01', repeticion: cada('semana', { intervalo: 2, dias: [5] }) },
  ],
  ['Célula cada 15 días', 'Célula', { fecha: HOY, repeticion: cada('semana', { intervalo: 2 }) }],
  ['Célula cada tres meses', 'Célula', { fecha: HOY, repeticion: cada('mes', { intervalo: 3 }) }],
  [
    'Santa cena el primer domingo de cada mes a las 11',
    'Santa cena',
    cita('2027-01-03', '11:00', { repeticion: cada('mes', { orden: 1 }) }),
  ],
  [
    'Junta cada último viernes',
    'Junta',
    { fecha: '2027-01-29', repeticion: cada('mes', { orden: 5 }) },
  ],
  [
    'Pagar la luz el 5 de cada mes',
    'Pagar la luz',
    { clase: 'tarea', fecha: '2027-01-05', repeticion: cada('mes') },
  ],
  [
    'Escuela semanalmente hasta el 30 de junio',
    'Escuela',
    { fecha: HOY, repeticion: cada('semana', { hasta: '2027-06-30' }) },
  ],
  [
    'Escuela cada sábado hasta junio',
    'Escuela',
    { fecha: '2027-01-02', repeticion: cada('semana', { dias: [6], hasta: '2027-06-30' }) },
  ],
  ['Oración todas las noches', 'Oración', { fecha: HOY, hora: '20:00', repeticion: cada('dia') }],
  [
    'Cumpleaños de Ana el 14 de mayo',
    'Cumpleaños de Ana',
    { fecha: '2027-05-14', repeticion: cada('ano') },
  ],
  ['Fundación cada 9 de julio', 'Fundación', { fecha: '2027-07-09', repeticion: cada('ano') }],

  // Lo que hay que hacer.
  ['Llamar a Juan', 'Llamar a Juan', { clase: 'tarea' }],
  [
    'Llamar a Juan mañana a las 5',
    'Llamar a Juan',
    { clase: 'tarea', fecha: '2026-12-30', hora: '17:00' },
  ],
  ['Comprar el pan para el viernes', 'Comprar el pan', { clase: 'tarea', fecha: '2027-01-01' }],
  [
    'Recuérdame llamar a mamá mañana a las 10',
    'Llamar a mamá',
    { clase: 'tarea', fecha: '2026-12-30', hora: '10:00', aviso: 0 },
  ],
  ['Recuérdame que hay ensayo', 'Hay ensayo', { clase: 'tarea', aviso: 0 }],
  ['Tarea: el presupuesto', 'El presupuesto', { clase: 'tarea' }],
  [
    'Preparar mañana la reunión del domingo',
    'Preparar la reunión del domingo',
    { clase: 'tarea', fecha: '2026-12-30' },
  ],
  // Empiezan como un verbo, y son sitios a los que se va.
  [
    'Cenar con Luis y Ana Ruiz mañana a las 9',
    'Cenar con Luis y Ana Ruiz',
    cita('2026-12-30', '21:00', { personas: ['Luis', 'Ana Ruiz'] }),
  ],
  ['Taller de liderazgo', 'Taller de liderazgo', {}],

  // Avisos.
  [
    'Dentista mañana a las 10, avísame 1 hora antes',
    'Dentista',
    cita('2026-12-30', '10:00', { aviso: 60 }),
  ],
  [
    'Dentista mañana a las 10 avisar media hora antes',
    'Dentista',
    cita('2026-12-30', '10:00', { aviso: 30 }),
  ],
  [
    'Dentista mañana a las 10 y recuérdamelo un día antes',
    'Dentista',
    cita('2026-12-30', '10:00', { aviso: 1440 }),
  ],

  // Lo que se parece y no es.
  ['Leer de 5 a 7 capítulos', 'Leer de 5 a 7 capítulos', { clase: 'tarea' }],
  ['Visitar a las 2 familias nuevas', 'Visitar a las 2 familias nuevas', { clase: 'tarea' }],
  ['Escribir en el diario', 'Escribir en el diario', { clase: 'tarea' }],
  ['Comprar 12 sillas', 'Comprar 12 sillas', { clase: 'tarea' }],
  ['Pedir café con leche', 'Pedir café con leche', { clase: 'tarea' }],
  ['Preparar la reunión de la mañana', 'Preparar la reunión de la mañana', { clase: 'tarea' }],
  [
    'Congreso con todo el día ocupado el 4 de enero',
    'Congreso con ocupado',
    { fecha: '2027-01-04' },
  ],
];

const EN_INGLES: readonly Caso[] = [
  [
    'Coffee with Marta tomorrow at 5',
    'Coffee with Marta',
    cita('2026-12-30', '17:00', { personas: ['Marta'] }),
  ],
  ['Meeting today at 7:30pm', 'Meeting', cita(HOY, '19:30')],
  ['Meeting next Friday at noon', 'Meeting', cita('2027-01-01', '12:00')],
  ['Meeting on Tuesday 7-9pm', 'Meeting', cita('2027-01-05', '19:00', { horaFin: '21:00' })],
  ['Meeting tomorrow from 5 to 7', 'Meeting', cita('2026-12-30', '17:00', { horaFin: '19:00' })],
  [
    'Meeting tomorrow from 10:00 to 11:30',
    'Meeting',
    cita('2026-12-30', '10:00', { horaFin: '11:30' }),
  ],
  [
    'Meeting tomorrow at 5 for an hour and a half',
    'Meeting',
    cita('2026-12-30', '17:00', { horaFin: '18:30' }),
  ],
  ['Meeting tomorrow at half past 5', 'Meeting', cita('2026-12-30', '17:30')],
  ['Meeting tomorrow at quarter to eight in the evening', 'Meeting', cita('2026-12-30', '19:45')],
  ["Meeting tomorrow 8 o'clock", 'Meeting', cita('2026-12-30', '08:00')],
  ['Prayer tonight at 9', 'Prayer', cita(HOY, '21:00')],
  ['Visit tomorrow afternoon', 'Visit', { fecha: '2026-12-30', hora: '16:00' }],
  ['Breakfast on Saturday at 8', 'Breakfast', cita('2027-01-02', '08:00')],
  ['Dinner the day after tomorrow at 8', 'Dinner', cita('2026-12-31', '20:00')],
  ['Wedding on May 14th at 12', 'Wedding', cita('2027-05-14', '12:00')],
  ['Wedding on the 14th of May, 2028', 'Wedding', { fecha: '2028-05-14' }],
  ['Dentist on the 14th at 10', 'Dentist', cita('2027-01-14', '10:00')],
  ['Dentist 5/14', 'Dentist', { fecha: '2027-05-14' }],
  ['Dentist 14/5/2027', 'Dentist', { fecha: '2027-05-14' }],
  ['Dentist 2027-02-03', 'Dentist', { fecha: '2027-02-03' }],
  ['Exam in 3 days', 'Exam', { fecha: '2027-01-01' }],
  ['Exam in two hours', 'Exam', cita(HOY, '11:41')],
  ['Exam in half an hour', 'Exam', cita(HOY, '10:11')],
  ['Exam in 2 months', 'Exam', { fecha: '2027-02-28' }],
  ['Checkup next week', 'Checkup', { fecha: '2027-01-04' }],
  ['Budget next month', 'Budget', { fecha: '2027-01-01' }],
  ['Budget by the end of the month', 'Budget', { fecha: '2026-12-31' }],
  ['Retreat this weekend', 'Retreat', { fecha: '2027-01-02' }],
  ['Class Thursday next week', 'Class', { fecha: '2027-01-07' }],
  ['Retreat from March 5 to 7', 'Retreat', { fecha: '2027-03-05', fechaFin: '2027-03-07' }],
  [
    'Retreat from the 5th to the 7th of March',
    'Retreat',
    { fecha: '2027-03-05', fechaFin: '2027-03-07' },
  ],
  ['Retreat from Friday to Sunday', 'Retreat', { fecha: '2027-01-01', fechaFin: '2027-01-03' }],
  ['Prayer every day at 6am', 'Prayer', cita('2026-12-30', '06:00', { repeticion: cada('dia') })],
  [
    'Rehearsal every Thursday at 8pm',
    'Rehearsal',
    cita('2026-12-31', '20:00', { repeticion: cada('semana', { dias: [4] }) }),
  ],
  [
    'Class on Tuesdays and Thursdays at 7',
    'Class',
    cita(HOY, '19:00', { repeticion: cada('semana', { dias: [2, 4] }) }),
  ],
  [
    'Class Monday to Friday at 9',
    'Class',
    cita('2026-12-30', '09:00', { repeticion: cada('semana', { dias: [1, 2, 3, 4, 5] }) }),
  ],
  [
    'Rest on weekends',
    'Rest',
    { fecha: '2027-01-02', repeticion: cada('semana', { dias: [6, 7] }) },
  ],
  [
    'Group every other Friday',
    'Group',
    { fecha: '2027-01-01', repeticion: cada('semana', { intervalo: 2, dias: [5] }) },
  ],
  ['Group every 3 months', 'Group', { fecha: HOY, repeticion: cada('mes', { intervalo: 3 }) }],
  [
    'Communion on the first Sunday of every month at 11',
    'Communion',
    cita('2027-01-03', '11:00', { repeticion: cada('mes', { orden: 1 }) }),
  ],
  [
    'Pay rent on the 5th of every month',
    'Pay rent',
    { clase: 'tarea', fecha: '2027-01-05', repeticion: cada('mes') },
  ],
  ['School weekly until June 30', 'School weekly', { fecha: HOY, fechaFin: '2027-06-30' }],
  [
    'School every Saturday until June',
    'School',
    { fecha: '2027-01-02', repeticion: cada('semana', { dias: [6], hasta: '2027-06-30' }) },
  ],
  ['Prayer every night', 'Prayer', { fecha: HOY, hora: '20:00', repeticion: cada('dia') }],
  ["Ana's birthday on May 14", "Ana's birthday", { fecha: '2027-05-14', repeticion: cada('ano') }],
  ['Anniversary every July 9', 'Anniversary', { fecha: '2027-07-09', repeticion: cada('ano') }],
  ['Call John', 'Call John', { clase: 'tarea' }],
  [
    'Remind me to call mom tomorrow at 10',
    'Call mom',
    { clase: 'tarea', fecha: '2026-12-30', hora: '10:00', aviso: 0 },
  ],
  ['Task: the budget', 'The budget', { clase: 'tarea' }],
  [
    'Dentist tomorrow at 10, remind me an hour before',
    'Dentist',
    cita('2026-12-30', '10:00', { aviso: 60 }),
  ],
  [
    'Dentist tomorrow at 10 with a reminder half an hour before',
    'Dentist',
    cita('2026-12-30', '10:00', { aviso: 30 }),
  ],
  [
    'Lunch with Luis, Ana and Eva Ruiz tomorrow at 1',
    'Lunch with Luis, Ana and Eva Ruiz',
    cita('2026-12-30', '13:00', { personas: ['Luis', 'Ana', 'Eva Ruiz'] }),
  ],
  [
    "Prepare tomorrow Sunday's meeting",
    "Prepare Sunday's meeting",
    { clase: 'tarea', fecha: '2026-12-30' },
  ],
  ['Read from 5 to 7 chapters', 'Read from 5 to 7 chapters', { clase: 'tarea' }],
  ['Meeting tomorrow at 5 this time', 'Meeting this time', cita('2026-12-30', '17:00')],
  ['Songs at 2 churches', 'Songs at 2 churches', {}],
  ['Buy 12 chairs', 'Buy 12 chairs', { clase: 'tarea' }],
];

it.each(EN_ESPANOL)('«%s»', (frase, titulo, resto) => {
  expect(entender('es', frase)).toEqual({ ...NADA, titulo, ...resto });
});

it.each(EN_INGLES)('“%s”', (frase, titulo, resto) => {
  expect(entender('en', frase)).toEqual({ ...NADA, titulo, ...resto });
});

describe('sin decir el día', () => {
  it('es el que se está mirando, y no se da por dicho', () => {
    expect(entender('es', 'Café a las 5', 0, '2027-01-20')).toMatchObject({
      fecha: null,
      hora: '17:00',
    });
  });

  it('si para hoy ya ha pasado, es mañana', () => {
    expect(entender('es', 'Café a las 5', 18 * 60)).toMatchObject({
      fecha: '2026-12-30',
      hora: '17:00',
    });
    // Las ocho de la mañana ya pasaron; las de la tarde, no.
    expect(entender('es', 'Café a las 8', 12 * 60)).toMatchObject({ fecha: null, hora: '20:00' });
  });

  it('lo que se repite empieza la próxima vez que toque', () => {
    expect(entender('es', 'Oración cada día a las 6 de la mañana', 5 * 60).fecha).toBe(HOY);
    expect(entender('es', 'Oración cada día a las 6 de la mañana', 7 * 60).fecha).toBe(
      '2026-12-30',
    );
  });
});

/** Que la frase diga exactamente eso, en español y en inglés. */
const dice = (idioma: string, casos: readonly Caso[]): void => {
  it.each(casos)(`${idioma}: «%s»`, (frase, titulo, resto) => {
    expect(entender(idioma, frase)).toEqual({ ...NADA, titulo, ...resto });
  });
};

describe('un nombre con «de», «del» o «de la» es un solo nombre', () => {
  const con = (...personas: string[]) => ({ personas });
  dice('es', [
    [
      'Café con María del Carmen mañana',
      'Café con María del Carmen',
      { fecha: '2026-12-30', ...con('María del Carmen') },
    ],
    [
      'Reunión con Pedro de la Cruz el lunes',
      'Reunión con Pedro de la Cruz',
      { fecha: '2027-01-04', ...con('Pedro de la Cruz') },
    ],
    [
      'Cena con María de los Ángeles Soto, Juan de Dios y María del Mar mañana a las 9',
      'Cena con María de los Ángeles Soto, Juan de Dios y María del Mar',
      cita(
        '2026-12-30',
        '21:00',
        con('María de los Ángeles Soto', 'Juan de Dios', 'María del Mar'),
      ),
    ],
    [
      'Café con Rosa de las Heras y Leo van Dijk',
      'Café con Rosa de las Heras y Leo van Dijk',
      con('Rosa de las Heras', 'Leo van Dijk'),
    ],
    [
      'Reunión con D. José de la Fuente mañana',
      'Reunión con D. José de la Fuente',
      { fecha: '2026-12-30', ...con('D. José de la Fuente') },
    ],
    // Lo que va detrás con minúscula no es de su nombre.
    [
      'Café con Marta de la iglesia mañana',
      'Café con Marta de la iglesia',
      { fecha: '2026-12-30', ...con('Marta') },
    ],
    [
      'Café con Marta de la iglesia de Sevilla',
      'Café con Marta de la iglesia de Sevilla',
      con('Marta'),
    ],
    [
      'Visita con Luis del 3 al 5 de marzo',
      'Visita con Luis',
      {
        fecha: '2027-03-03',
        fechaFin: '2027-03-05',
        ...con('Luis'),
      },
    ],
  ]);
  dice('en', [
    [
      'Coffee with Maria del Carmen tomorrow',
      'Coffee with Maria del Carmen',
      { fecha: '2026-12-30', ...con('Maria del Carmen') },
    ],
    [
      'Lunch with Jan van der Berg, Otto von Braun and Ana dos Santos tomorrow at 1',
      'Lunch with Jan van der Berg, Otto von Braun and Ana dos Santos',
      cita('2026-12-30', '13:00', con('Jan van der Berg', 'Otto von Braun', 'Ana dos Santos')),
    ],
    ['Lunch with Marta in January', 'Lunch with Marta in January', con('Marta')],
  ]);
});

describe('de siete a cuatro se trabaja por la mañana', () => {
  const LUNES = '2027-01-04';
  dice('es', [
    ['Trabajo el lunes de 7 a 4', 'Trabajo', cita(LUNES, '07:00', { horaFin: '16:00' })],
    // Hoy a las siete ya ha pasado: es mañana, y no esta noche.
    ['Colegio de 7 a 2', 'Colegio', cita('2026-12-30', '07:00', { horaFin: '14:00' })],
    ['Colegio hoy de 7 a 2', 'Colegio', cita(HOY, '07:00', { horaFin: '14:00' })],
    [
      'Colegio de lunes a viernes de 7 a 2',
      'Colegio',
      cita('2026-12-30', '07:00', {
        horaFin: '14:00',
        repeticion: cada('semana', { dias: [1, 2, 3, 4, 5] }),
      }),
    ],
    // Si acaba antes de la medianoche, sigue siendo por la tarde.
    ['Ensayo el lunes de 7 a 9', 'Ensayo', cita(LUNES, '19:00', { horaFin: '21:00' })],
    ...(
      [
        ['Vigilia el lunes de 7 a 4', 'Vigilia'],
        ['Turno de noche el lunes de 7 a 4', 'Turno de noche'],
        ['Fiesta el lunes de 7 a 4', 'Fiesta'],
      ] as const
    ).map(
      ([frase, titulo]) => [frase, titulo, cita(LUNES, '19:00', { horaFin: '04:00' })] as const,
    ),
    [
      'Trabajo el lunes de 7 a 4 de la madrugada',
      'Trabajo',
      cita(LUNES, '19:00', { horaFin: '04:00' }),
    ],
  ]);
  dice('en', [
    ['Work Monday 7 to 4', 'Work', cita(LUNES, '07:00', { horaFin: '16:00' })],
    ['Work on Monday from 7 to 4', 'Work', cita(LUNES, '07:00', { horaFin: '16:00' })],
    ['Night shift Monday 7 to 4', 'Night shift', cita(LUNES, '19:00', { horaFin: '04:00' })],
    ['Party on Monday from 7 to 2', 'Party', cita(LUNES, '19:00', { horaFin: '02:00' })],
  ]);
});

describe('durante cuánto tiempo se repite', () => {
  dice('en', [
    [
      'Practice every day at 7 for 3 weeks',
      'Practice',
      {
        clase: 'cita',
        fecha: HOY,
        hora: '19:00',
        repeticion: cada('dia', { hasta: '2027-01-18' }),
      },
    ],
    [
      'Read the Bible every morning for 21 days',
      'Read the Bible',
      {
        clase: 'cita',
        fecha: '2026-12-30',
        hora: '09:00',
        repeticion: cada('dia', { hasta: '2027-01-19' }),
      },
    ],
    // Lo que dura es lo que se compra, y no cuántas semanas se compra.
    [
      'Buy food for 3 days every Friday',
      'Buy food for 3 days',
      {
        clase: 'tarea',
        fecha: '2027-01-01',
        repeticion: cada('semana', { dias: [5] }),
      },
    ],
  ]);
});

describe('lo que se repite solo durante un mes', () => {
  const MARTES = { dias: [2] };
  dice('es', [
    [
      'Curso cada martes de enero a las 7',
      'Curso',
      cita('2027-01-05', '19:00', {
        repeticion: cada('semana', { ...MARTES, hasta: '2027-01-31' }),
      }),
    ],
    [
      'Curso los martes a las 7 en marzo',
      'Curso',
      cita('2027-03-02', '19:00', {
        repeticion: cada('semana', { ...MARTES, hasta: '2027-03-31' }),
      }),
    ],
    [
      'En febrero, curso los martes',
      'Curso',
      { fecha: '2027-02-02', repeticion: cada('semana', { ...MARTES, hasta: '2027-02-28' }) },
    ],
    [
      'Ayuno todos los días de enero de 2028',
      'Ayuno',
      { fecha: '2028-01-01', repeticion: cada('dia', { hasta: '2028-01-31' }) },
    ],
    [
      'Curso cada martes de enero a marzo',
      'Curso',
      { fecha: '2027-01-05', repeticion: cada('semana', { ...MARTES, hasta: '2027-03-31' }) },
    ],
    [
      'Curso cada martes del mes que viene',
      'Curso',
      { fecha: '2027-01-05', repeticion: cada('semana', { ...MARTES, hasta: '2027-01-31' }) },
    ],
    [
      'Curso cada jueves de este mes',
      'Curso',
      { fecha: '2026-12-31', repeticion: cada('semana', { dias: [4], hasta: '2026-12-31' }) },
    ],
    // Lo que queda de este mes. Si ya no queda ninguno, el del año que viene.
    [
      'Curso cada jueves de diciembre',
      'Curso',
      { fecha: '2026-12-31', repeticion: cada('semana', { dias: [4], hasta: '2026-12-31' }) },
    ],
    [
      'Curso cada lunes de diciembre',
      'Curso',
      { fecha: '2027-12-06', repeticion: cada('semana', { dias: [1], hasta: '2027-12-31' }) },
    ],
    // De noviembre a febrero ya ha empezado, y «junio y agosto» no son de uno a otro.
    [
      'Ensayo cada martes de noviembre a febrero',
      'Ensayo',
      { fecha: HOY, repeticion: cada('semana', { ...MARTES, hasta: '2027-02-28' }) },
    ],
    [
      'Curso los martes de junio y agosto',
      'Curso de junio y agosto',
      { fecha: HOY, repeticion: cada('semana', MARTES) },
    ],
    // Sin nada que se repita, el mes se queda escrito.
    ['Curso de enero', 'Curso de enero', {}],
    [
      'Preparar el retiro de enero cada martes',
      'Preparar el retiro de enero',
      { clase: 'tarea', fecha: HOY, repeticion: cada('semana', MARTES) },
    ],
    [
      'Pagar la luz el 5 de cada mes en enero',
      'Pagar la luz en enero',
      { clase: 'tarea', fecha: '2027-01-05', repeticion: cada('mes') },
    ],
  ]);
  dice('en', [
    [
      'Class Tuesdays in January',
      'Class',
      { fecha: '2027-01-05', repeticion: cada('semana', { ...MARTES, hasta: '2027-01-31' }) },
    ],
    [
      'Class every Tuesday next month',
      'Class',
      { fecha: '2027-01-05', repeticion: cada('semana', { ...MARTES, hasta: '2027-01-31' }) },
    ],
    [
      'Class every Tuesday from January to March',
      'Class',
      { fecha: '2027-01-05', repeticion: cada('semana', { ...MARTES, hasta: '2027-03-31' }) },
    ],
    [
      'Class every Tuesday from January',
      'Class from January',
      { fecha: HOY, repeticion: cada('semana', MARTES) },
    ],
    [
      'Class every Tuesday at 7pm in March',
      'Class',
      cita('2027-03-02', '19:00', {
        repeticion: cada('semana', { ...MARTES, hasta: '2027-03-31' }),
      }),
    ],
    [
      'In February, class on Tuesdays',
      'Class',
      { fecha: '2027-02-02', repeticion: cada('semana', { ...MARTES, hasta: '2027-02-28' }) },
    ],
    [
      'Plan the January retreat every Tuesday',
      'Plan the January retreat',
      { clase: 'tarea', fecha: HOY, repeticion: cada('semana', MARTES) },
    ],
  ]);
});

describe('lo raro', () => {
  it('vacía, no dice nada', () => {
    expect(entender('es', '')).toEqual({ ...NADA, sinTitulo: true });
  });

  it('si solo se dice cuándo, el título es la frase', () => {
    expect(entender('es', 'mañana a las 5').titulo).toBe('mañana a las 5');
  });

  it('un idioma que no se conoce se lee en español', () => {
    expect(entender('fr', 'Café mañana').fecha).toBe('2026-12-30');
  });

  it('con emojis y con las tildes sueltas, el título sigue entero', () => {
    expect(entender('es', '🎂 Tarta mañana a las 5 🎉')).toMatchObject({
      titulo: '🎂 Tarta 🎉',
      hora: '17:00',
    });
    expect(entender('es', 'Café mañana'.normalize('NFD'))).toMatchObject({
      titulo: 'Café',
      fecha: '2026-12-30',
    });
  });

  it('una muy larga no se atasca', () => {
    const antes = Date.now();
    entender('es', 'de 5 a 7 los lunes y martes con Ana y Luis '.repeat(60));
    entender('en', 'from 5 to 7 every monday and tuesday with Ana and Luis '.repeat(60));
    expect(Date.now() - antes).toBeLessThan(1000);
  });
});
