// Frases que parecen decir un día o una hora y no la dicen, o la dicen de otra manera. La
// regla es la misma en todas: antes dejarlo escrito que apuntarlo en un día que no era.
//
// Hoy es martes, 9 de marzo de 2027, y son las diez.
import { entenderFrase, type Entendido } from '../use-cases/entenderFrase';

const HOY = '2027-03-09';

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
const cadaSemana = (...dias: number[]) => cada('semana', { dias });

const entender = (idioma: string, frase: string, hoy = HOY) =>
  entenderFrase(frase, { idioma, hoy, ahora: 10 * 60, dia: hoy });

type Caso = readonly [frase: string, titulo: string, resto: Partial<Entendido>];
const cita = (fecha: string | null, hora: string, mas: Partial<Entendido> = {}) =>
  ({ clase: 'cita', fecha, hora, ...mas }) as const;
const tarea = (mas: Partial<Entendido> = {}) => ({ clase: 'tarea', ...mas }) as const;

const comprobar = (idioma: string, casos: readonly Caso[]): void => {
  it.each(casos)('«%s»', (frase, titulo, resto) => {
    expect(entender(idioma, frase)).toEqual({ ...NADA, titulo, ...resto });
  });
};

const MANANA = '2027-03-10';
const DOMINGO = '2027-03-14';

describe('«centro» no es cenar, ni «levantar la ofrenda» levantarse', () => {
  comprobar('es', [
    ['Reunión en el centro mañana a las 10', 'Reunión en el centro', cita(MANANA, '10:00')],
    ['Ensayo central mañana a las 9', 'Ensayo central', cita(MANANA, '09:00')],
    [
      'Levantar ofrenda el domingo a las 7',
      'Levantar ofrenda',
      tarea({ fecha: DOMINGO, hora: '19:00' }),
    ],
    ['Culto de despertar mañana a las 7', 'Culto de despertar', cita(MANANA, '19:00')],
    // Lo que sí lo es sigue siéndolo.
    ['Levantarme mañana a las 6', 'Levantarme', tarea({ fecha: MANANA, hora: '06:00' })],
    ['Cena en el centro mañana a las 9', 'Cena en el centro', cita(MANANA, '21:00')],
    ['Merienda mañana a las 8', 'Merienda', cita(MANANA, '20:00')],
  ]);
});

describe('al quitar «recuérdame» no se quita el principio de otra palabra', () => {
  comprobar('es', [
    ['Recuérdame devolver el libro', 'Devolver el libro', tarea({ aviso: 0 })],
    [
      'No olvides decorar el templo el domingo',
      'Decorar el templo',
      tarea({ fecha: DOMINGO, aviso: 0 }),
    ],
    ['Recuérdame quemar las hojas', 'Quemar las hojas', tarea({ aviso: 0 })],
    ['Recuérdame mañana que hay ensayo', 'Hay ensayo', tarea({ fecha: MANANA, aviso: 0 })],
  ]);
  comprobar('en', [
    ['Remember tomatoes tomorrow', 'Tomatoes', tarea({ fecha: MANANA, aviso: 0 })],
    ['Remind me tomorrow to call mom', 'Call mom', tarea({ fecha: MANANA, aviso: 0 })],
  ]);
});

describe('una cita de la Biblia no es una hora', () => {
  comprobar('es', [
    ['Leer Juan 3:16 mañana', 'Leer Juan 3:16', tarea({ fecha: MANANA })],
    ['Predicar Salmo 23:10 el domingo', 'Predicar Salmo 23:10', { fecha: DOMINGO }],
    [
      'Leer 1 Corintios 13:12 mañana a las 8',
      'Leer 1 Corintios 13:12',
      tarea({ fecha: MANANA, hora: '08:00' }),
    ],
    // Como se abrevian, con el número delante, varias, y de varios versículos.
    ['Leer 1 Co 13:12 y 14:10', 'Leer 1 Co 13:12 y 14:10', tarea()],
    ['Leer Jn 3:16-18', 'Leer Jn 3:16-18', tarea()],
    ['Leer Sal. 23:10', 'Leer Sal. 23:10', tarea()],
    ['Leer II Timoteo 3:16', 'Leer II Timoteo 3:16', tarea()],
    ['Primera carta a los Corintios 13:15', 'Primera carta a los Corintios 13:15', {}],
    // En el otro idioma también se lee.
    ['Leer John 3:16', 'Leer John 3:16', tarea()],
    ['Leer Hechos de 2 a 4', 'Leer Hechos de 2 a 4', tarea()],
  ]);
  comprobar('en', [
    ['Read John 3:16 tomorrow', 'Read John 3:16', tarea({ fecha: MANANA })],
    ['Read 1 Cor 13:12', 'Read 1 Cor 13:12', tarea()],
    ['Read Acts from 2 to 4', 'Read Acts from 2 to 4', tarea()],
  ]);

  describe('pero con Juan se puede quedar a las cinco y media', () => {
    comprobar('es', [
      ['Café con Juan 5:30', 'Café con Juan', cita(null, '17:30', { personas: ['Juan'] })],
      [
        'Café con Ana y Juan 5:30 mañana',
        'Café con Ana y Juan',
        cita(MANANA, '17:30', { personas: ['Ana', 'Juan'] }),
      ],
      ['Reunión Lucas 5:30 pm', 'Reunión Lucas', cita(null, '17:30')],
      // No hay Rut 10, ni un libro que sea solo Pedro.
      ['Cita Rut 10:30', 'Cita Rut', cita(null, '10:30')],
      ['Cita Pedro 5:30', 'Cita Pedro', cita(null, '17:30')],
      ['Cita Dr. 10:30', 'Cita Dr.', cita(null, '10:30')],
      ['Reunión mar 7:30', 'Reunión mar', cita(null, '19:30')],
      ['Clase de Hebreos de 7 a 9', 'Clase de Hebreos', cita(null, '19:00', { horaFin: '21:00' })],
      [
        'Leer con Juan de 5 a 7',
        'Leer con Juan',
        cita(null, '17:00', { horaFin: '19:00', personas: ['Juan'] }),
      ],
    ]);
    comprobar('en', [
      ['Call Mark 10:30', 'Call Mark', tarea({ hora: '10:30' })],
      ['Pick up son 3:30', 'Pick up son', tarea({ hora: '15:30' })],
    ]);
  });
});

describe('a las doce de la noche ya es el día siguiente, también lo que se repite', () => {
  comprobar('es', [
    [
      'Vigilia los viernes a las 12 de la noche',
      'Vigilia',
      cita('2027-03-13', '00:00', { repeticion: cadaSemana(6) }),
    ],
    [
      'Vigilia cada domingo a medianoche hasta junio',
      'Vigilia',
      cita('2027-03-15', '00:00', {
        repeticion: cada('semana', { dias: [1], hasta: '2027-07-01' }),
      }),
    ],
    // El día después del primer viernes no siempre es el primer sábado.
    [
      'Vigilia el primer viernes de cada mes a las 12 de la noche',
      'Vigilia a las 12 de la noche',
      { fecha: '2027-04-02', repeticion: cada('mes', { orden: 1 }) },
    ],
  ]);
  comprobar('en', [
    [
      'Vigil every Friday at midnight',
      'Vigil',
      cita('2027-03-13', '00:00', { repeticion: cadaSemana(6) }),
    ],
  ]);
});

describe('«el último domingo de marzo» es uno', () => {
  comprobar('es', [
    ['Bautismo el último domingo de marzo', 'Bautismo', { fecha: '2027-03-28' }],
    // El de este mes fue el 7.
    ['Santa cena el primer domingo del mes', 'Santa cena', { fecha: '2027-04-04' }],
    ['Junta el primer lunes del mes que viene', 'Junta', { fecha: '2027-04-05' }],
    ['Junta el primer lunes de mayo de 2028', 'Junta', { fecha: '2028-05-01' }],
    ['Cierre el último día del mes', 'Cierre', { fecha: '2027-03-31' }],
    // Sin decir de qué mes no es el próximo domingo.
    ['Bautismo el último domingo', 'Bautismo el último domingo', {}],
    // El cuarto también es donde se duerme.
    ['Pintar el cuarto el domingo', 'Pintar el cuarto', tarea({ fecha: DOMINGO })],
  ]);
  comprobar('en', [
    ['Baptism the last Sunday of March', 'Baptism', { fecha: '2027-03-28' }],
    ['Baptism on the first Saturday in May', 'Baptism', { fecha: '2027-05-01' }],
    ['Meeting last Friday', 'Meeting last Friday', {}],
  ]);
});

describe('un día de cada mes', () => {
  comprobar('es', [
    [
      'Junta segundo martes de cada mes a las 7',
      'Junta',
      cita(HOY, '19:00', { repeticion: cada('mes', { orden: 2 }) }),
    ],
    [
      'Pagar el alquiler el primero de cada mes',
      'Pagar el alquiler',
      tarea({ fecha: '2027-04-01', repeticion: cada('mes') }),
    ],
    [
      'Entregar informe el último día de cada mes',
      'Entregar informe',
      tarea({ fecha: '2027-03-31', repeticion: cada('mes') }),
    ],
    // Dos días no caben en una repetición, ni se sabe cuál es el segundo hábil.
    [
      'Junta el segundo y cuarto martes de cada mes',
      'Junta el segundo y cuarto martes de cada mes',
      {},
    ],
    ['Junta el segundo día hábil de cada mes', 'Junta el segundo día hábil de cada mes', {}],
    ['Pagar los días 5 y 20 de cada mes', 'Pagar los días 5 y 20 de cada mes', tarea()],
    [
      'Orar cada día 15 minutos',
      'Orar 15 minutos',
      tarea({ fecha: HOY, repeticion: cada('dia'), lleva: 15 }),
    ],
  ]);
  comprobar('en', [
    ['Rent on the first of every month', 'Rent', { fecha: '2027-04-01', repeticion: cada('mes') }],
    [
      'Report the last day of every month',
      'Report',
      { fecha: '2027-03-31', repeticion: cada('mes') },
    ],
    [
      'Communion first and third Sunday of every month',
      'Communion first and third Sunday of every month',
      {},
    ],
  ]);

  it('el último, en un mes de treinta, empieza en el siguiente: desde el 30 sería el 30', () => {
    expect(entender('es', 'Cierre el último día de cada mes', '2027-04-09')).toMatchObject({
      fecha: '2027-05-31',
      repeticion: cada('mes'),
    });
  });
});

describe('los minutos, en letra y en cifras', () => {
  comprobar('es', [
    ['Culto a las 7 y 30', 'Culto', cita(null, '19:30')],
    ['Culto a las 7 y treinta de la noche', 'Culto', cita(null, '19:30')],
    ['Culto a las siete y cuarenta y cinco', 'Culto', cita(null, '19:45')],
    ['Culto a las 8 menos 20', 'Culto', cita(null, '19:40')],
    // Dos cultos, y no las nueve y once.
    ['Cultos a las 9 y 11', 'Cultos y 11', cita(null, '21:00')],
  ]);
  comprobar('en', [
    ['Meeting at seven thirty', 'Meeting', cita(null, '19:30')],
    ['Meeting at five oh five pm', 'Meeting', cita(null, '17:05')],
  ]);
});

describe('«del viernes», detrás de la hora, es cuándo', () => {
  comprobar('es', [
    ['Reunión a las 5 de la tarde del viernes', 'Reunión', cita('2027-03-12', '17:00')],
    ['Culto a las 8 y 20 de la mañana del lunes', 'Culto', cita('2027-03-15', '08:20')],
    ['Reunión a las 5 del 14 de mayo', 'Reunión', cita('2027-05-14', '17:00')],
    [
      'Preparar a las 5 la reunión del viernes',
      'Preparar la reunión del viernes',
      tarea({ hora: '17:00' }),
    ],
  ]);
});

describe('lo que dura días', () => {
  comprobar('es', [
    [
      'Ayuno durante 21 días desde mañana',
      'Ayuno',
      { clase: 'cita', fecha: MANANA, fechaFin: '2027-03-30' },
    ],
    ['Ayuno durante una semana', 'Ayuno', { clase: 'cita', fecha: HOY, fechaFin: '2027-03-15' }],
    // Lo que se repite dura eso, y no cada una de sus veces.
    [
      'Orar cada día a las 6 de la tarde durante 21 días',
      'Orar',
      cita(HOY, '18:00', { repeticion: cada('dia', { hasta: '2027-03-29' }) }),
    ],
  ]);
  comprobar('en', [
    ['Fast for 3 days', 'Fast', { clase: 'cita', fecha: HOY, fechaFin: '2027-03-11' }],
    ['Buy food for 3 days', 'Buy food for 3 days', tarea()],
  ]);
});

describe('qué días de la semana', () => {
  comprobar('es', [
    [
      'Oración todos los días menos el domingo a las 6',
      'Oración',
      cita(HOY, '18:00', { repeticion: cadaSemana(1, 2, 3, 4, 5, 6) }),
    ],
    [
      'Ayuno todos los días excepto los fines de semana',
      'Ayuno',
      { fecha: HOY, repeticion: cadaSemana(1, 2, 3, 4, 5) },
    ],
    [
      'Clase lunes y miércoles a las 7',
      'Clase',
      cita(MANANA, '19:00', { repeticion: cadaSemana(1, 3) }),
    ],
    ['Culto domingos 10am', 'Culto', cita(DOMINGO, '10:00', { repeticion: cadaSemana(7) })],
    [
      'Clase de lunes a sábado a las 7',
      'Clase',
      cita(HOY, '19:00', { repeticion: cadaSemana(1, 2, 3, 4, 5, 6) }),
    ],
    [
      'Clase lunes a viernes 9 am',
      'Clase',
      cita(MANANA, '09:00', { repeticion: cadaSemana(1, 2, 3, 4, 5) }),
    ],
    // Seguidos son una cosa que dura, y no un horario.
    ['Retiro sábado y domingo', 'Retiro', { fecha: '2027-03-13', fechaFin: DOMINGO }],
    ['Campaña de miércoles a domingo', 'Campaña', { fecha: MANANA, fechaFin: DOMINGO }],
    // Con «el» son esos dos, y no todos.
    ['Clase el lunes y el miércoles', 'Clase y el miércoles', { fecha: '2027-03-15' }],
    [
      'Ensayo los martes a partir del 6 de abril',
      'Ensayo',
      { fecha: '2027-04-06', repeticion: cadaSemana(2) },
    ],
    [
      'Ensayo los lunes de 5 a 7 hasta mayo',
      'Ensayo',
      cita('2027-03-15', '17:00', {
        horaFin: '19:00',
        repeticion: cada('semana', { dias: [1], hasta: '2027-05-31' }),
      }),
    ],
  ]);
  comprobar('en', [
    [
      'Class Mondays and Wednesdays at 7',
      'Class',
      cita(MANANA, '19:00', { repeticion: cadaSemana(1, 3) }),
    ],
    [
      'Prayer every day except Sunday',
      'Prayer',
      { fecha: HOY, repeticion: cadaSemana(1, 2, 3, 4, 5, 6) },
    ],
    [
      'Class on Tuesdays starting April 6',
      'Class',
      { fecha: '2027-04-06', repeticion: cadaSemana(2) },
    ],
  ]);
});

describe('los días abreviados en inglés', () => {
  comprobar('en', [
    ['Meeting Fri 7pm', 'Meeting', cita('2027-03-12', '19:00')],
    ['Meeting on Sat', 'Meeting', { fecha: '2027-03-13' }],
    ['Meeting Tue & Thu 7pm', 'Meeting', cita(HOY, '19:00', { repeticion: cadaSemana(2, 4) })],
    [
      'Mon-Fri 9am standup',
      'Standup',
      cita(MANANA, '09:00', { repeticion: cadaSemana(1, 2, 3, 4, 5) }),
    ],
    ['Class Mon to Thu', 'Class', { fecha: HOY, repeticion: cadaSemana(1, 2, 3, 4) }],
    // Son también otras palabras.
    ['The cat sat on the mat', 'The cat sat on the mat', {}],
    ['Sit in the sun at 5', 'Sit in the sun', cita(null, '17:00')],
    ['Buy sun cream', 'Buy sun cream', tarea()],
  ]);
});

describe('qué se repite cada año', () => {
  const EL_14 = '2027-05-14';
  comprobar('es', [
    ['Cumpleaños de Ana 14/5', 'Cumpleaños de Ana', { fecha: EL_14, repeticion: cada('ano') }],
    [
      'Recuérdame el cumpleaños de Ana el 14 de mayo',
      'El cumpleaños de Ana',
      tarea({ fecha: EL_14, repeticion: cada('ano'), aviso: 0 }),
    ],
    // La fiesta es este sábado, y el pastel se compra una vez.
    [
      'Fiesta de cumpleaños de Ana el sábado a las 4',
      'Fiesta de cumpleaños de Ana',
      cita('2027-03-13', '16:00'),
    ],
    [
      'Comprar pastel para el cumpleaños de Ana el 14 de mayo',
      'Comprar pastel para el cumpleaños de Ana',
      tarea({ fecha: EL_14 }),
    ],
    [
      'Aniversario de la iglesia el domingo a las 10',
      'Aniversario de la iglesia',
      cita(DOMINGO, '10:00'),
    ],
  ]);
  comprobar('en', [
    [
      "Uncle Bob's birthday May 14",
      "Uncle Bob's birthday",
      { fecha: EL_14, repeticion: cada('ano') },
    ],
    ["Ana's birthday party on May 14", "Ana's birthday party", { fecha: EL_14 }],
    [
      "Buy cake for Ana's birthday on Friday",
      "Buy cake for Ana's birthday",
      tarea({ fecha: '2027-03-12' }),
    ],
  ]);
});

describe('fechas dichas de otra manera', () => {
  const EL_1 = { fecha: '2027-04-01' };
  comprobar('es', [
    ['Reunión el 1º de abril', 'Reunión', EL_1],
    ['Reunión el 1ro de abril', 'Reunión', EL_1],
    ['Reunión el uno de abril', 'Reunión', EL_1],
    ['Campamento 10 al 14 de julio', 'Campamento', { fecha: '2027-07-10', fechaFin: '2027-07-14' }],
    ['Congreso el 5 y 6 de mayo', 'Congreso', { fecha: '2027-05-05', fechaFin: '2027-05-06' }],
    [
      'Congreso jueves 6 y viernes 7 de mayo',
      'Congreso',
      { fecha: '2027-05-06', fechaFin: '2027-05-07' },
    ],
    ['Congreso el 5 y 12 de mayo', 'Congreso el 5 y 12 de mayo', {}],
    ['Culto domingo 10 a 12', 'Culto', cita(DOMINGO, '10:00', { horaFin: '12:00' })],
  ]);
  comprobar('en', [
    ['Camp 10-14 July', 'Camp', { fecha: '2027-07-10', fechaFin: '2027-07-14' }],
    ['Camp May 5 and 6', 'Camp', { fecha: '2027-05-05', fechaFin: '2027-05-06' }],
    ['Service Sunday 10 to 12', 'Service', cita(DOMINGO, '10:00', { horaFin: '12:00' })],
    ['Meeting the 15th', 'Meeting', { fecha: '2027-03-15' }],
    ['Read the 15th chapter', 'Read the 15th chapter', tarea()],
  ]);
});

describe('lo que no es ni un día ni una hora', () => {
  comprobar('es', [
    ['Viaje a Santo Domingo el viernes', 'Viaje a Santo Domingo', { fecha: '2027-03-12' }],
    ['Llevar a Domingo al médico', 'Llevar a Domingo al médico', tarea()],
    ['Culto de Viernes Santo', 'Culto de Viernes Santo', {}],
    ['Comprar 1/2 kilo de queso mañana', 'Comprar 1/2 kilo de queso', tarea({ fecha: MANANA })],
    ['Cadena de oración 24/7', 'Cadena de oración 24/7', {}],
    ['Regalo a las 10 madres', 'Regalo a las 10 madres', {}],
    ['Dentista 1/2 a las 5', 'Dentista', cita('2028-02-01', '17:00')],
  ]);
  comprobar('en', [
    ['Buy 1/2 pound of cheese tomorrow', 'Buy 1/2 pound of cheese', tarea({ fecha: MANANA })],
    ['Good Friday service', 'Good Friday service', {}],
  ]);
});

describe('ni un verbo, ni un nombre', () => {
  comprobar('es', [
    ['Charla con los jóvenes', 'Charla con los jóvenes', {}],
    ['Esther canta el domingo', 'Esther canta', { fecha: DOMINGO }],
    ['Carlos lleva las sillas', 'Carlos lleva las sillas', {}],
    ['Darle el libro a Ana', 'Darle el libro a Ana', tarea()],
    ['Leerles un cuento', 'Leerles un cuento', tarea()],
    [
      'Cita con Dr. Pérez mañana a las 10',
      'Cita con Dr. Pérez',
      cita(MANANA, '10:00', { personas: ['Dr. Pérez'] }),
    ],
  ]);
});

describe('«hasta las 6» y «antes de las 6» no son a las 6', () => {
  const EL_LUNES = '2027-03-15';
  const EL_VIERNES = '2027-03-12';
  comprobar('es', [
    ['Ayuno mañana hasta las 6 de la tarde', 'Ayuno hasta las 6 de la tarde', { fecha: MANANA }],
    [
      'Turno de limpieza hasta las 8 de la noche el lunes',
      'Turno de limpieza hasta las 8 de la noche',
      { fecha: EL_LUNES },
    ],
    ['Ayuno mañana hasta las 6 en la tarde', 'Ayuno hasta las 6 en la tarde', { fecha: MANANA }],
    ['Vigilia el viernes hasta las 6 am', 'Vigilia hasta las 6 am', { fecha: EL_VIERNES }],
    [
      'Pasar por la farmacia antes de las 6 de la tarde',
      'Pasar por la farmacia antes de las 6 de la tarde',
      tarea(),
    ],
    // Diciendo a qué hora empieza, es cuándo acaba.
    ['Reunión 9 am hasta la 1 pm', 'Reunión', cita(MANANA, '09:00', { horaFin: '13:00' })],
  ]);
  comprobar('en', [
    ['Meeting until 5pm tomorrow', 'Meeting until 5pm', { fecha: MANANA }],
    ['Cleaning shift until 8pm Monday', 'Cleaning shift until 8pm', { fecha: EL_LUNES }],
    ['Fast tomorrow until around 5pm', 'Fast until around 5pm', { fecha: MANANA }],
    ['Fast tomorrow until 5 in the afternoon', 'Fast until 5 in the afternoon', { fecha: MANANA }],
    ['Stop by the pharmacy before 6pm', 'Stop by the pharmacy before 6pm', {}],
    ['Meeting 9am until 1pm Friday', 'Meeting', cita(EL_VIERNES, '09:00', { horaFin: '13:00' })],
  ]);
});

describe('ni «hasta el viernes» ni «antes del viernes» son el viernes', () => {
  comprobar('es', [
    ['Ayuno congregacional hasta el viernes', 'Ayuno congregacional hasta el viernes', {}],
    ['Ayuno hasta mañana', 'Ayuno hasta mañana', {}],
    ['Ayuno hasta el 15', 'Ayuno hasta el 15', {}],
    ['Entregar el informe antes del 15/4', 'Entregar el informe antes del 15/4', tarea()],
    ['Entregar el informe antes de mañana', 'Entregar el informe antes de mañana', tarea()],
    // Empieza hoy, y no el día en que se acaba.
    [
      'Orar cada día hasta el viernes a las 6 de la tarde',
      'Orar hasta el viernes',
      tarea({ fecha: HOY, hora: '18:00', repeticion: cada('dia') }),
    ],
  ]);
  comprobar('en', [
    ['Call Julian before Friday', 'Call Julian before Friday', tarea()],
    ['Call Tom after Friday', 'Call Tom after Friday', tarea()],
    [
      'Send the invitations no later than Wednesday',
      'Send the invitations no later than Wednesday',
      tarea(),
    ],
    ['Renew passport before April 20', 'Renew passport before April 20', tarea()],
    ['Finish before Friday the 19th', 'Finish before Friday the 19th', tarea()],
    ['Church fast until Friday', 'Church fast until Friday', {}],
    ['Lunch after church Sunday', 'Lunch after church', { fecha: DOMINGO }],
    [
      'Take the car to the shop the day after tomorrow at 8:30',
      'Take the car to the shop',
      tarea({ fecha: '2027-03-11', hora: '08:30' }),
    ],
  ]);
});

describe('el desayuno de las ocho, dicho a las diez, es el de mañana', () => {
  comprobar('es', [
    ['Desayuno de varones a las 7', 'Desayuno de varones', cita(MANANA, '07:00')],
    ['Levantarme a las 6', 'Levantarme', tarea({ fecha: MANANA, hora: '06:00' })],
    // Si se dice que es hoy, es hoy.
    ['Desayuno hoy a las 8', 'Desayuno', cita(HOY, '08:00')],
    ['Reunión a las 8', 'Reunión', cita(null, '20:00')],
  ]);
  comprobar('en', [["Men's breakfast at 7", "Men's breakfast", cita(MANANA, '07:00')]]);
});

describe('de un mes a otro, con un solo mes dicho', () => {
  const DEL_28_AL_2 = { fecha: '2027-03-28', fechaFin: '2027-04-02' };
  comprobar('es', [
    ['Campamento del 28 al 2 de abril', 'Campamento', DEL_28_AL_2],
    ['Campamento del 28 hasta el 2 de abril', 'Campamento', DEL_28_AL_2],
    [
      'Retiro del viernes 30 al domingo 2 de mayo',
      'Retiro',
      { fecha: '2027-04-30', fechaFin: '2027-05-02' },
    ],
    // El año es el del final.
    [
      'Viaje del 28 de diciembre al 2 de enero de 2028',
      'Viaje',
      { fecha: '2027-12-28', fechaFin: '2028-01-02' },
    ],
    // Abril no tiene 31.
    ['Campamento del 31 al 2 de mayo', 'Campamento del 31 al 2 de mayo', {}],
    ['Campamento el 31 al 2 de mayo', 'Campamento el 31 al 2 de mayo', {}],
    // Lo que ya ha empezado no es lo del año que viene.
    ['Campaña del 5 al 20 de marzo', 'Campaña', { fecha: '2027-03-05', fechaFin: '2027-03-20' }],
  ]);
  comprobar('en', [
    ['Camp from the 28th to the 2nd of April', 'Camp', DEL_28_AL_2],
    ['Camp March 28-2', 'Camp', DEL_28_AL_2],
    ['Teen camp June 29 to 3', 'Teen camp', { fecha: '2027-06-29', fechaFin: '2027-07-03' }],
    [
      'Trip December 28 to January 2, 2028',
      'Trip',
      { fecha: '2027-12-28', fechaFin: '2028-01-02' },
    ],
    ['Camp from the 31st to the 2nd of May', 'Camp from the 31st to the 2nd of May', {}],
    // «At» no es «a.m.».
    [
      'Camp May 31 to 2 at the lake',
      'Camp at the lake',
      { fecha: '2027-05-31', fechaFin: '2027-06-02' },
    ],
  ]);
});

describe('lo de cada martes entre dos fechas son varios martes', () => {
  const CADA_MARTES = cita('2027-04-06', '19:00', {
    repeticion: cada('semana', { dias: [2], hasta: '2027-04-30' }),
  });
  comprobar('es', [
    ['Ensayo los martes del 5 al 30 de abril a las 7', 'Ensayo', CADA_MARTES],
    ['Ensayo los martes desde el 5 hasta el 30 de abril a las 7', 'Ensayo', CADA_MARTES],
    [
      'Oración cada día del 5 al 20 de abril',
      'Oración',
      { fecha: '2027-04-05', repeticion: cada('dia', { hasta: '2027-04-20' }) },
    ],
    [
      'Campaña cada semana del 5 al 30 de abril',
      'Campaña',
      { fecha: '2027-04-05', repeticion: cada('semana', { hasta: '2027-04-30' }) },
    ],
    // El campamento de cada año sí dura varios días.
    [
      'Campamento cada año del 28 al 2 de julio',
      'Campamento',
      { fecha: '2027-06-28', fechaFin: '2027-07-02', repeticion: cada('ano') },
    ],
  ]);
  comprobar('en', [['Class Tuesdays from April 5 to 30 at 7', 'Class', CADA_MARTES]]);
});

describe('en inglés, el día de la semana con su número', () => {
  const EL_21 = '2027-03-21';
  comprobar('en', [
    ['Preach in Dallas Sunday the 21st at 9', 'Preach in Dallas', cita(EL_21, '09:00')],
    ['Dentist on Monday the 22nd', 'Dentist', { fecha: '2027-03-22' }],
    ['Dentist Tuesday 23rd at 4', 'Dentist', cita('2027-03-23', '16:00')],
    ['Dentist Sunday 21 at 9', 'Dentist', cita(EL_21, '09:00')],
    ['Visit Tom Sun. 21st at 9', 'Visit Tom', cita(EL_21, '09:00')],
    [
      'Concert Friday the 26th 8:30pm at the theater',
      'Concert at the theater',
      cita('2027-03-26', '20:30'),
    ],
    ['Dinner Saturday night the 20th', 'Dinner', { fecha: '2027-03-20', hora: '20:00' }],
    // Ni la hora, ni cuál de los cultos, ni el curso, ni cuántas son.
    ['Dinner Friday 7', 'Dinner 7', { fecha: '2027-03-12' }],
    ['Sunday 2nd service at 11', '2nd service', cita(DOMINGO, '11:00')],
    ['Saturday 5th grade picnic', '5th grade picnic', { fecha: '2027-03-13' }],
    ['Friday 20 chairs to the hall', '20 chairs to the hall', { fecha: '2027-03-12' }],
    ['Sunday the 2nd service', 'The 2nd service', { fecha: DOMINGO }],
    ['Sunday the 2nd service is at 11:30', 'The 2nd service is', cita(DOMINGO, '11:30')],
    ['This Sunday the 1st service starts at 8', 'The 1st service starts', cita(DOMINGO, '08:00')],
    ['Saturday the 2nd group meets at 5', 'The 2nd group meets', cita('2027-03-13', '17:00')],
    // Si no se sabe, tampoco vale solo el día de la semana.
    ['Saturday the 2nd wedding', 'Saturday the 2nd wedding', {}],
    ['Meeting Friday, April 31', 'Meeting Friday, April 31', {}],
    ['Meeting last Friday the 5th', 'Meeting last Friday the 5th', {}],
  ]);
  comprobar('es', [
    ['Pintar el aula 3 el sábado 20', 'Pintar el aula 3', tarea({ fecha: '2027-03-20' })],
    [
      'Llevar el viernes 20 sillas al salón',
      'Llevar 20 sillas al salón',
      tarea({ fecha: '2027-03-12' }),
    ],
    // Y si el próximo 20 cae en sábado, es el día.
    ['Reunión el sábado 20 jóvenes', 'Reunión jóvenes', { fecha: '2027-03-20' }],
    ['Reunión el viernes 31 de abril', 'Reunión el viernes 31 de abril', {}],
  ]);

  it('hasta el siguiente viernes 13 pueden pasar catorce meses', () => {
    expect(entender('es', 'Reunión el viernes 13', '2027-08-14').fecha).toBe('2028-10-13');
    expect(entender('en', 'Meeting Friday the 13th', '2027-08-14').fecha).toBe('2028-10-13');
  });
});

describe('fechas con guiones', () => {
  comprobar('es', [
    ['Reunión el 5-6-2027', 'Reunión', { fecha: '2027-06-05' }],
    ['Reunión el 12-4-2027 a las 5', 'Reunión', cita('2027-04-12', '17:00')],
    ['Devolver los libros el 3-5-2027', 'Devolver los libros', tarea({ fecha: '2027-05-03' })],
    ['Campaña hasta el 5-6-2027', 'Campaña', { fecha: HOY, fechaFin: '2027-06-05' }],
    // Sin el año no se sabe si es una fecha.
    ['Reunión el 5-6', 'Reunión el 5-6', {}],
    ['Reunión el 31-4-2027', 'Reunión el 31-4-2027', {}],
  ]);
  comprobar('en', [
    ['Return the books by 5-3-2027', 'Return the books by 5-3-2027', tarea()],
    ['Meeting Friday 6-5-2027', 'Meeting Friday 6-5-2027', {}],
    // Con barra tampoco es «a las cuatro».
    ['Pay rent by 4/15', 'Pay rent', tarea({ fecha: '2027-04-15' })],
  ]);
});

describe('de qué semana y de qué mes', () => {
  comprobar('es', [
    ['Dentista el 15 del mes que viene', 'Dentista', { fecha: '2027-04-15' }],
    ['Dentista el 31 del mes que viene', 'Dentista el 31 del mes que viene', {}],
    ['Dentista la semana que viene el jueves a las 5', 'Dentista', cita('2027-03-18', '17:00')],
    ['Culto el domingo en 15 días', 'Culto el domingo en 15 días', {}],
    ['Culto el domingo en una casa', 'Culto en una casa', { fecha: DOMINGO }],
    ['Notas del culto el domingo pasado', 'Notas del culto el domingo pasado', {}],
    [
      'Retiro de parejas el fin de semana del 17 de abril',
      'Retiro de parejas el fin de semana del 17 de abril',
      {},
    ],
    [
      'Vigilia de oración del viernes a las 9 de la noche al sábado a las 6 de la mañana',
      'Vigilia de oración a las 6 de la mañana',
      cita('2027-03-12', '21:00', { fechaFin: '2027-03-13' }),
    ],
  ]);
  comprobar('en', [
    ['Dentist the 21st of next month', 'Dentist', { fecha: '2027-04-21' }],
    ['Dentist on the 31st of next month', 'Dentist on the 31st of next month', {}],
    ['Exam a week from Thursday', 'Exam a week from Thursday', {}],
    ['Dentist Friday in two weeks', 'Dentist Friday in two weeks', {}],
    ['Dinner the Friday after next', 'Dinner the Friday after next', {}],
    [
      'Couples retreat the weekend of April 17',
      'Couples retreat the weekend',
      { fecha: '2027-04-17' },
    ],
  ]);
});

describe('«Sunday school» no es un domingo', () => {
  comprobar('en', [
    ['Sunday school picnic Saturday at 10', 'Sunday school picnic', cita('2027-03-13', '10:00')],
    [
      'Sunday school every Sunday at 9:45',
      'Sunday school',
      cita(DOMINGO, '09:45', { repeticion: cadaSemana(7) }),
    ],
    ['Maundy Thursday service', 'Maundy Thursday service', {}],
  ]);
});

describe('una «h» detrás del número es la hora, o lo que dura', () => {
  comprobar('es', [
    [
      'Turno en el comedor 13 a 15 h el jueves',
      'Turno en el comedor',
      cita('2027-03-11', '13:00', { horaFin: '15:00' }),
    ],
    ['Cadena de oración 24 h el viernes', 'Cadena de oración 24 h', { fecha: '2027-03-12' }],
    ['Estudiar 3 h mañana', 'Estudiar 3 h', tarea({ fecha: MANANA })],
  ]);
});

describe('cuánto dura, delante del día, no quita el día', () => {
  const EL_LUNES = '2027-03-15';
  comprobar('en', [
    ['Fast 21 days starting March 15', 'Fast 21 days', { fecha: EL_LUNES }],
    ['Fast 21 days starting Monday at 6am', 'Fast 21 days', cita(EL_LUNES, '06:00')],
    ['Fast 3 days from Monday', 'Fast 3 days', { fecha: EL_LUNES }],
    ['Vacation 2 weeks June 1', 'Vacation 2 weeks', { fecha: '2027-06-01' }],
    [
      'Prayer chain 2 days Friday to Sunday',
      'Prayer chain 2 days',
      { fecha: '2027-03-12', fechaFin: DOMINGO },
    ],
    [
      'Workshop 2 days April 9 and 10 at 9am',
      'Workshop 2 days',
      cita('2027-04-09', '09:00', { fechaFin: '2027-04-10' }),
    ],
    // Desde hoy, son los días que faltan.
    ['Exam 10 days from today', 'Exam 10 days from today', {}],
    ['Coffee a week from tomorrow', 'Coffee a week from tomorrow', {}],
  ]);
});

describe('un número con guion delante de la fecha no siempre es otro día', () => {
  const EL_20 = '2027-03-20';
  comprobar('en', [
    ['Lesson 3 - March 20 at 7', 'Lesson 3', cita(EL_20, '19:00')],
    ['Lesson 3 - 20 March at 7', 'Lesson 3', cita(EL_20, '19:00')],
    ['Romans 8 - March 20 at 7', 'Romans 8', cita(EL_20, '19:00')],
    ['Lesson 3 - Friday March 19 at 7pm', 'Lesson 3', cita('2027-03-19', '19:00')],
    ['Lesson 3 March 20', 'Lesson 3', { fecha: EL_20 }],
    // Lo de delante son horas.
    ['Food drive 10-2 April 17', 'Food drive 10-2', { fecha: '2027-04-17' }],
    // Y aquí la hora va detrás.
    ['Concert March 20 - 7pm', 'Concert', cita(EL_20, '19:00')],
    ['Concert March 20 - 7', 'Concert 7', { fecha: EL_20 }],
  ]);
  comprobar('es', [
    ['Lección 4 - lunes 15 de marzo a las 7', 'Lección 4', cita('2027-03-15', '19:00')],
    ['Romanos 8 - 20 de marzo', 'Romanos 8', { fecha: EL_20 }],
    ['Reunión 15 - 17 de marzo', 'Reunión', { fecha: '2027-03-15', fechaFin: '2027-03-17' }],
  ]);
});

describe('una hora o un importe detrás del día no es el día del mes', () => {
  const EL_VIERNES = { fecha: '2027-03-12' };
  comprobar('en', [
    ['Meeting Friday 15.30', 'Meeting 15.30', EL_VIERNES],
    ['Dinner Friday 15', 'Dinner 15', EL_VIERNES],
    ['Pay Tom Friday 25.50', 'Pay Tom 25.50', tarea(EL_VIERNES)],
  ]);

  it('un número suelto se toma por el día si no hay que irse a dentro de medio año', () => {
    const ver = (hoy: string) => {
      const { titulo, fecha } = entender('en', 'Dentist Sunday 21', hoy);
      return [titulo, fecha];
    };
    expect(ver('2026-12-30')).toEqual(['Dentist', '2027-02-21']);
    expect(ver('2027-05-30')).toEqual(['Dentist 21', '2027-06-06']);
  });
});

describe('de un día con su número a otro', () => {
  const DEL_19_AL_21 = { fecha: '2027-03-19', fechaFin: '2027-03-21' };
  comprobar('en', [
    ['Retreat Friday the 19th - Sunday the 21st', 'Retreat', DEL_19_AL_21],
    ['Retreat Friday the 19th through Sunday the 21st', 'Retreat', DEL_19_AL_21],
    ['Retreat Fri 19th-Sun 21st', 'Retreat', DEL_19_AL_21],
    ['Retreat Friday 19 to Sunday 21', 'Retreat', DEL_19_AL_21],
    ['Retreat Friday the 19th to Sunday', 'Retreat', DEL_19_AL_21],
    ['Retreat the 19th to Sunday the 21st', 'Retreat', DEL_19_AL_21],
    [
      'Youth camp Thursday the 11th - Saturday the 13th at 5pm',
      'Youth camp',
      cita('2027-03-11', '17:00', { fechaFin: '2027-03-13' }),
    ],
    // El segundo, sin repetir qué día es.
    ['Retreat Friday the 19th-21st', 'Retreat', DEL_19_AL_21],
    ['Retreat Friday the 19th to 21st', 'Retreat', DEL_19_AL_21],
    ['Retreat Friday the 19th - 21st', 'Retreat', DEL_19_AL_21],
    ['Retreat Friday the 19th thru the 21st', 'Retreat', DEL_19_AL_21],
    [
      'Conference Thursday the 11th-13th at 9am',
      'Conference',
      cita('2027-03-11', '09:00', { fechaFin: '2027-03-13' }),
    ],
    [
      'Retreat Friday-Sunday the 12th-14th',
      'Retreat the 12th-14th',
      { fecha: '2027-03-12', fechaFin: DOMINGO },
    ],
    ['Retreat Friday 12-14', 'Retreat', cita('2027-03-12', '12:00', { horaFin: '14:00' })],
    ['Study Friday the 12th - 3rd chapter', 'Study 3rd chapter', tarea({ fecha: '2027-03-12' })],
    // Un número que puede ser la hora no es un viernes de aquí a siete meses.
    [
      'Youth lock-in Friday 8 to Saturday 9',
      'Youth lock-in 8 to Saturday 9',
      { fecha: '2027-03-12' },
    ],
    ['Garage sale Friday 9 to Saturday 3', 'Garage sale 9 to Saturday 3', { fecha: '2027-03-12' }],
    ['Retreat Friday 12 to Sunday 14', 'Retreat', { fecha: '2027-03-12', fechaFin: DOMINGO }],
    // Cambiarlo de día no es que dure varios.
    ['Move the 19th to Sunday the 21st at 5', 'Move the 19th', cita('2027-03-21', '17:00')],
  ]);
  comprobar('es', [
    ['Retiro del viernes 19 al domingo 21', 'Retiro', DEL_19_AL_21],
    ['Retiro del 19 al domingo 21', 'Retiro', DEL_19_AL_21],
    [
      'Cambiar el ensayo del viernes 19 al domingo 21',
      'Cambiar el ensayo del viernes 19',
      tarea({ fecha: '2027-03-21' }),
    ],
    [
      'Retiro del viernes 19 al domingo 21 a las 3',
      'Retiro',
      cita('2027-03-19', '15:00', { fechaFin: '2027-03-21' }),
    ],
  ]);
});

describe('detrás del día con su número puede venir cualquier cosa', () => {
  const EL_12 = '2027-03-12';
  comprobar('en', [
    ['Saturday the 13th wedding at 4', 'Wedding', cita('2027-03-13', '16:00')],
    ['Friday the 12th movie night at 7', 'Movie night', cita(EL_12, '19:00')],
    ["Dinner Friday the 12th - Ana's house", "Dinner Ana's house", { fecha: EL_12 }],
    ['Dinner Friday the 12th (Ana)', 'Dinner (Ana)', { fecha: EL_12 }],
    ['Wedding Saturday the 20th — 4pm', 'Wedding', cita('2027-03-20', '16:00')],
    ['Friday, March 12: dinner at 7', 'Dinner', cita(EL_12, '19:00')],
    ['Dentist Friday the 12th of this month', 'Dentist', { fecha: EL_12 }],
    // Salvo si el número es de otra cosa.
    ['Saturday the 13th annual picnic', 'The 13th annual picnic', { fecha: '2027-03-13' }],
    ['Friday 1st and 2nd grade picnic', '1st and 2nd grade picnic', { fecha: EL_12 }],
  ]);
});

describe('un curso que ya casi acaba no es el que viene', () => {
  const EL_30_DE_MAYO = '2027-05-30';
  it.each([
    ['es', 'Curso bíblico del 15 de septiembre al 15 de junio', '2027-09-15', '2028-06-15'],
    ['en', 'School year September 1 to June 30', '2027-09-01', '2028-06-30'],
    // Lo que empezó hace poco sí es lo de ahora.
    ['es', 'Campaña del 20 de abril al 15 de junio', '2027-04-20', '2027-06-15'],
    ['en', 'Campaign April 20 to June 15', '2027-04-20', '2027-06-15'],
  ])('%s: «%s»', (idioma, frase, fecha, fechaFin) => {
    expect(entender(idioma, frase, EL_30_DE_MAYO)).toMatchObject({ fecha, fechaFin });
  });

  it('y si se repite, es la serie entera', () => {
    const { titulo, fecha, repeticion } = entender(
      'es',
      'Escuela de líderes los sábados del 4 de septiembre al 19 de junio a las 9',
      EL_30_DE_MAYO,
    );
    expect([titulo, fecha, repeticion?.hasta]).toEqual([
      'Escuela de líderes',
      '2027-09-04',
      '2028-06-19',
    ]);
    // En inglés también se dice con «until», y no acaba antes de empezar.
    expect(entender('en', 'Class September 4 until June 19', EL_30_DE_MAYO)).toMatchObject({
      titulo: 'Class',
      fecha: '2027-09-04',
      fechaFin: '2028-06-19',
    });
  });

  it('un 29 de febrero que todavía no ha llegado', () => {
    const frase = 'Campamento del 29 de febrero al 3 de marzo';
    expect(entender('es', frase, '2026-12-30')).toMatchObject({
      titulo: 'Campamento',
      fecha: '2028-02-29',
      fechaFin: '2028-03-03',
    });
  });
});

describe('«Sunday school» sí es en domingo si no se dice otro día', () => {
  comprobar('en', [
    ['Sunday school at 9:30', 'Sunday school', cita(DOMINGO, '09:30')],
    [
      'Sunday school every Wednesday at 6',
      'Sunday school',
      cita('2027-03-10', '18:00', { repeticion: cadaSemana(3) }),
    ],
    // «Cada semana» no es otro día.
    [
      'Teach Sunday school every week at 9:30',
      'Teach Sunday school',
      cita(DOMINGO, '09:30', { repeticion: cada('semana') }),
    ],
    [
      'Sunday school every other week at 9:30',
      'Sunday school',
      cita(DOMINGO, '09:30', { repeticion: cada('semana', { intervalo: 2 }) }),
    ],
    [
      'Sunday school on the 5th of every month',
      'Sunday school',
      { fecha: '2027-04-05', repeticion: cada('mes') },
    ],
    // De los demás días no es un nombre.
    ['Friday school play at 7', 'School play', cita('2027-03-12', '19:00')],
    ['Monday school starts at 8', 'School starts', cita('2027-03-15', '08:00')],
  ]);
});

describe('comprar pan para el desayuno no es de madrugada', () => {
  comprobar('es', [
    [
      'Reunión para organizar el desayuno a las 4',
      'Reunión para organizar el desayuno',
      cita(null, '16:00'),
    ],
    [
      'Comprar pan para el desayuno a las 6',
      'Comprar pan para el desayuno',
      tarea({ hora: '18:00' }),
    ],
    ['Levantarme de la siesta a las 5', 'Levantarme de la siesta', tarea({ hora: '17:00' })],
    ['Despertarme a las 5', 'Despertarme', tarea({ fecha: MANANA, hora: '05:00' })],
  ]);
  comprobar('en', [
    [
      'Meeting about the prayer breakfast at 4',
      'Meeting about the prayer breakfast',
      cita(null, '16:00'),
    ],
    ['Prayer breakfast at 6:30', 'Prayer breakfast', cita(MANANA, '06:30')],
  ]);
});

describe('«after» y «before» no siempre van con lo que sigue', () => {
  comprobar('en', [
    ['Church Sunday, lunch after at 1', 'Church lunch after', cita(DOMINGO, '13:00')],
    ['Rehearsal the day before at 6pm', 'Rehearsal the day before', cita(null, '18:00')],
    ['Lunch after Sunday service', 'Lunch after service', { fecha: DOMINGO }],
    ['Lunch after on Sunday', 'Lunch after', { fecha: DOMINGO }],
  ]);
});

describe('lo que se queda escrito es solo lo que no se sabe', () => {
  const EL_SABADO = '2027-03-13';
  comprobar('es', [
    [
      'Este fin de semana de 9 a 12 limpieza del templo',
      'De 9 a 12 limpieza del templo',
      { fecha: EL_SABADO },
    ],
    ['Retiro este fin de semana de 2 días', 'Retiro de 2 días', { fecha: EL_SABADO }],
    ['Almuerzo el domingo de la familia', 'Almuerzo de la familia', { fecha: DOMINGO }],
    // Abril no tiene 31, y el 2 de mayo solo no es lo que se dijo.
    ['Campamento del 31 de abril al 2 de mayo', 'Campamento del 31 de abril al 2 de mayo', {}],
    ['Reunión el 5 - 6 - 2027', 'Reunión', { fecha: '2027-06-05' }],
    ['Reunión el 31 - 4 - 2027', 'Reunión el 31 - 4 - 2027', {}],
  ]);
  comprobar('en', [
    ['Meeting at the start of next month', 'Meeting', { fecha: '2027-04-01' }],
    ['Dinner April 5 and 6', 'Dinner', { fecha: '2027-04-05', fechaFin: '2027-04-06' }],
  ]);
});

describe('«6 hs» es la hora, y «de 3 h», lo que dura', () => {
  comprobar('es', [
    ['Ensayo viernes 6 hs', 'Ensayo', cita('2027-03-12', '18:00')],
    ['Reunión 5h mañana', 'Reunión', cita(MANANA, '17:00')],
    ['Vigilia de 3 h el viernes', 'Vigilia de 3 h', { fecha: '2027-03-12' }],
    // De siete a quince es por la mañana: por la tarde acabaría antes de empezar.
    ['Turno 7 a 15 h', 'Turno', cita(MANANA, '07:00', { horaFin: '15:00' })],
  ]);
});

describe('en un cartel, lo de delante del guion es el día y no otra hora', () => {
  const EL_SABADO = '2027-03-13';
  comprobar('es', [
    ['Concierto 13/3 - 20h', 'Concierto', cita(EL_SABADO, '20:00')],
    ['Concierto 13/3 - 8pm', 'Concierto', cita(EL_SABADO, '20:00')],
    ['Ensayo 13/3-20h', 'Ensayo', cita(EL_SABADO, '20:00')],
    ['Culto unido el 14 - 11 h', 'Culto unido', cita(DOMINGO, '11:00')],
    ['Concierto el 28 - 20h', 'Concierto', cita('2027-03-28', '20:00')],
    ['Sábado 13 - 19 h concierto', 'Concierto', cita(EL_SABADO, '19:00')],
    ['Concierto sábado 13 - 19 h', 'Concierto', cita(EL_SABADO, '19:00')],
    ['Domingo 14 - 11h culto unido', 'Culto unido', cita(DOMINGO, '11:00')],
    // O cuál es el capítulo, o el grupo.
    ['Estudio Romanos 8 - 19 h', 'Estudio Romanos 8', cita(null, '19:00')],
    ['Grupo 2 - 20 h', 'Grupo 2', cita(null, '20:00')],
    // Con el guion pegado, o si a ese día le falta mucho, sí son dos horas.
    ['Limpieza 10-13h', 'Limpieza', cita(MANANA, '10:00', { horaFin: '13:00' })],
    ['Domingo 10 - 13 h limpieza', 'Limpieza', cita(DOMINGO, '10:00', { horaFin: '13:00' })],
    ['Limpieza sábado 10 - 13 h', 'Limpieza', cita(EL_SABADO, '10:00', { horaFin: '13:00' })],
    ['Reunión 5 - 7 pm', 'Reunión', cita(null, '17:00', { horaFin: '19:00' })],
  ]);
  comprobar('en', [
    ['Concert 3/13 - 7pm', 'Concert', cita(EL_SABADO, '19:00')],
    ['Saturday 13 - 7pm concert', 'Concert', cita(EL_SABADO, '19:00')],
    ['Meeting 5 - 7pm', 'Meeting', cita(null, '17:00', { horaFin: '19:00' })],
  ]);
});

describe('«5 h» solo es lo que dura detrás de lo que dura', () => {
  comprobar('es', [
    ['Cita con Javier 5 h', 'Cita con Javier', cita(null, '17:00', { personas: ['Javier'] })],
    ['Culto familiar 6 h', 'Culto familiar', cita(null, '18:00')],
    ['Taller 5 h', 'Taller', cita(null, '17:00')],
    ['Salir 6 h para el retiro', 'Salir para el retiro', cita(null, '18:00')],
    ['Recoger a Ester 5 h', 'Recoger a Ester', tarea({ hora: '17:00' })],
    ['Bus de 5h a Toledo', 'Bus a Toledo', cita(null, '17:00')],
    ['Misa de 6 h el domingo', 'Misa', cita(DOMINGO, '18:00')],
    ['Orar 2 h', 'Orar 2 h', tarea()],
    ['Vigilia de oración de 3 h el viernes', 'Vigilia de oración de 3 h', { fecha: '2027-03-12' }],
    ['Reunión de 2 h mañana', 'Reunión de 2 h', { fecha: MANANA }],
  ]);
});

describe('lo que se cambia de día es el día al que se cambia', () => {
  const EL_LUNES = '2027-03-15';
  const EL_21 = '2027-03-21';
  comprobar('es', [
    [
      'Cambiamos el ensayo del jueves 11 al lunes 15 a las 7',
      'Cambiamos el ensayo del jueves 11',
      cita(EL_LUNES, '19:00'),
    ],
    [
      'Ensayo movido del viernes 19 al domingo 21',
      'Ensayo movido del viernes 19',
      { fecha: EL_21 },
    ],
    [
      'Junta aplazada del jueves 11 al lunes 15 a las 7',
      'Junta aplazada del jueves 11',
      cita(EL_LUNES, '19:00'),
    ],
    [
      'La boda se movió del viernes 19 al sábado 20',
      'La boda se movió del viernes 19',
      { fecha: '2027-03-20' },
    ],
    [
      'Pasamos la junta del jueves 11 al lunes 15',
      'Pasamos la junta del jueves 11',
      { fecha: EL_LUNES },
    ],
    // Pero esto sí dura del viernes al domingo.
    [
      'Pasamos el fin de semana del viernes 19 al domingo 21 en la sierra',
      'Pasamos el fin de semana en la sierra',
      { fecha: '2027-03-19', fechaFin: EL_21 },
    ],
    [
      'Movimiento juvenil del viernes 19 al domingo 21',
      'Movimiento juvenil',
      { fecha: '2027-03-19', fechaFin: EL_21 },
    ],
  ]);
  comprobar('en', [
    [
      'Rehearsal moved from Friday 19 to Sunday 21',
      'Rehearsal moved from Friday 19',
      { fecha: EL_21 },
    ],
    [
      'Rehearsal rescheduled from Friday the 19th at 7 to Sunday the 21st',
      'Rehearsal rescheduled from Friday the 19th',
      cita(EL_21, '19:00'),
    ],
    [
      'Move rehearsal from Friday the 12th to the 14th',
      'Move rehearsal from Friday the 12th',
      { fecha: DOMINGO },
    ],
    [
      'Moving day Friday the 12th to Sunday the 14th',
      'Moving day',
      { fecha: '2027-03-12', fechaFin: DOMINGO },
    ],
  ]);
});

describe('«aplazado hasta el lunes» sí es el lunes', () => {
  const EL_LUNES = '2027-03-15';
  const EL_JUEVES = '2027-03-11';
  const EL_VIERNES = '2027-03-12';
  comprobar('es', [
    ['Junta aplazada hasta el lunes a las 7', 'Junta aplazada', cita(EL_LUNES, '19:00')],
    ['Junta aplazada hasta el 15 a las 7', 'Junta aplazada', cita(EL_LUNES, '19:00')],
    ['Junta aplazada hasta el 15 de marzo a las 7', 'Junta aplazada', cita(EL_LUNES, '19:00')],
    ['Junta aplazada hasta junio', 'Junta aplazada hasta junio', {}],
    ['Reunión aplazada hasta mañana a las 7', 'Reunión aplazada', cita(MANANA, '19:00')],
    ['Se aplaza el culto hasta el domingo a las 11', 'Se aplaza el culto', cita(DOMINGO, '11:00')],
    ['No hay ensayo hasta el jueves a las 7', 'No hay ensayo', cita(EL_JUEVES, '19:00')],
    // O para cuándo hay que hacerlo.
    ['Entregar el informe hasta el viernes', 'Entregar el informe', tarea({ fecha: EL_VIERNES })],
    [
      'Tengo hasta el viernes para entregar el informe',
      'Tengo para entregar el informe',
      { fecha: EL_VIERNES },
    ],
    // Lo que dura sin decir desde cuándo se queda escrito, y no es hoy a esa hora.
    [
      'Ayuno hasta el viernes a las 6 de la tarde',
      'Ayuno hasta el viernes a las 6 de la tarde',
      {},
    ],
    ['Ayuno hasta mañana por la noche', 'Ayuno hasta mañana por la noche', {}],
    [
      'Ayuno desde el jueves hasta el sábado a las 7',
      'Ayuno',
      cita(EL_JUEVES, '19:00', { fechaFin: '2027-03-13' }),
    ],
    [
      'Entregar el informe antes del viernes a las 5',
      'Entregar el informe antes del viernes a las 5',
      tarea(),
    ],
  ]);
  comprobar('en', [
    [
      'Board meeting postponed until Monday at 7',
      'Board meeting postponed',
      cita(EL_LUNES, '19:00'),
    ],
    ['Meeting postponed until March 15 at 7', 'Meeting postponed', cita(EL_LUNES, '19:00')],
    ['Rehearsal postponed until 7pm', 'Rehearsal postponed', cita(null, '19:00')],
    ['No practice until Thursday at 7', 'No practice', cita(EL_JUEVES, '19:00')],
    ['I have until Friday to finish it', 'I have to finish it', { fecha: EL_VIERNES }],
    ['Submit the report until Friday', 'Submit the report', tarea({ fecha: EL_VIERNES })],
    ['Church fast until Friday at 6pm', 'Church fast until Friday at 6pm', {}],
    [
      'Church fast Thursday until Saturday at 7',
      'Church fast',
      cita(EL_JUEVES, '19:00', { fechaFin: '2027-03-13' }),
    ],
    ['Send it no later than Wednesday at 5', 'Send it no later than Wednesday at 5', tarea()],
    ['Fast until Friday at 8 in the morning', 'Fast until Friday at 8 in the morning', {}],
    ['Paint it before Friday 5-7pm', 'Paint it before Friday 5-7pm', tarea()],
  ]);
});

describe('un número y una coma delante de la fecha no siempre son otro día', () => {
  comprobar('es', [
    [
      'Predicar Efesios 2, domingo 14 de marzo a las 11',
      'Predicar Efesios 2',
      cita(DOMINGO, '11:00'),
    ],
    ['Cena para 20, viernes 12 de marzo a las 9', 'Cena para 20', cita('2027-03-12', '21:00')],
    [
      'Visita calle Mayor 5, viernes 12 de marzo a las 7',
      'Visita calle Mayor 5',
      cita('2027-03-12', '19:00'),
    ],
    ['Lección 3, el 14 de marzo a las 10', 'Lección 3', cita(DOMINGO, '10:00')],
    // Pero estos sí son dos días, y no se elige uno.
    ['Reunión el 5, 12 de mayo', 'Reunión el 5, 12 de mayo', {}],
    ['Reunión el 5, 12 y domingo 14 de marzo', 'Reunión el 5, 12 y domingo 14 de marzo', {}],
  ]);
});

describe('«Juan 3 - 21 de marzo» es el 21, y no del 3 al 21', () => {
  const EL_21 = '2027-03-21';
  comprobar('es', [
    ['Predicar Juan 3 - 21 de marzo', 'Predicar Juan 3', { fecha: EL_21 }],
    ['Mateo 5 - 21 de marzo a las 11', 'Mateo 5', cita(EL_21, '11:00')],
    // También cuando el tres todavía no ha pasado.
    ['Predicar Juan 3 - 21 de octubre', 'Predicar Juan 3', { fecha: '2027-10-21' }],
    ['Predicar 1 Pedro 3 - 21 de octubre', 'Predicar 1 Pedro 3', { fecha: '2027-10-21' }],
    ['Semana 2 - 15 de octubre', 'Semana 2', { fecha: '2027-10-15' }],
    ['Mensaje 3 - 21 de marzo', 'Mensaje 3', { fecha: EL_21 }],
    ['Equipo 1 - 20 de marzo a las 5', 'Equipo 1', cita('2027-03-20', '17:00')],
    ['Reunión 2 - 14 de octubre', 'Reunión 2', { fecha: '2027-10-14' }],
    // Lo que dura varios días los sigue durando, aunque haya empezado.
    ['Ayuno 1 - 21 de marzo', 'Ayuno', { fecha: '2027-03-01', fechaFin: EL_21 }],
    [
      'Vacaciones Juan 10 - 14 de julio',
      'Vacaciones Juan',
      { fecha: '2027-07-10', fechaFin: '2027-07-14' },
    ],
    ['Clase del 10 - 14 de julio', 'Clase', { fecha: '2027-07-10', fechaFin: '2027-07-14' }],
  ]);
  comprobar('en', [
    ['Matthew 5 - 14 March', 'Matthew 5', { fecha: DOMINGO }],
    ['Team 2 - 14 March', 'Team 2', { fecha: DOMINGO }],
    ['Preach John 3 - 21 October', 'Preach John 3', { fecha: '2027-10-21' }],
    ['Camp 10 - 14 July', 'Camp', { fecha: '2027-07-10', fechaFin: '2027-07-14' }],
    ['Class the 10th - 14th of July', 'Class', { fecha: '2027-07-10', fechaFin: '2027-07-14' }],
  ]);
});

describe('solo es de madrugada lo que se hace de madrugada', () => {
  comprobar('es', [
    [
      'Reunión para la oración de madrugada a las 4',
      'Reunión para la oración de madrugada',
      cita(null, '16:00'),
    ],
    [
      'Ensayo para el culto de amanecer a las 5',
      'Ensayo para el culto de amanecer',
      cita(null, '17:00'),
    ],
    [
      'Desayuno de varones: comprar los huevos a las 6',
      'Desayuno de varones: comprar los huevos',
      cita(null, '18:00'),
    ],
    [
      'Oración de madrugada para los jóvenes a las 5',
      'Oración de madrugada para los jóvenes',
      cita(MANANA, '05:00'),
    ],
    ['Ensayo de madrugada a las 5', 'Ensayo de madrugada', cita(MANANA, '05:00')],
    [
      'Quedar para el culto de amanecer a las 5',
      'Quedar para el culto de amanecer',
      cita(MANANA, '05:00'),
    ],
  ]);
  // «Wake» es despertar y también velatorio.
  comprobar('en', [
    ['Wake for Brother Tom at 5', 'Wake for Brother Tom', cita(null, '17:00')],
    ['Wake for Deacon Hill today at 6', 'Wake for Deacon Hill', cita(HOY, '18:00')],
    ['Wake for Brother Tom Friday at 5', 'Wake for Brother Tom', cita('2027-03-12', '17:00')],
    ['Wake at Johnson Funeral Home at 6', 'Wake at Johnson Funeral Home', cita(null, '18:00')],
    ['Wake from 5 to 7', 'Wake', cita(null, '17:00', { horaFin: '19:00' })],
    ['Wake up at 6', 'Wake up', cita(MANANA, '06:00')],
    ['Wake the kids at 6', 'Wake the kids', cita(MANANA, '06:00')],
    ['Wake for school at 6', 'Wake for school', cita(MANANA, '06:00')],
    [
      'Sunrise service planning meeting at 4',
      'Sunrise service planning meeting',
      cita(null, '16:00'),
    ],
    ['Easter sunrise service at 6', 'Easter sunrise service', cita(MANANA, '06:00')],
    ['Men’s breakfast: buy the eggs at 6', 'Men’s breakfast: buy the eggs', cita(null, '18:00')],
  ]);
});
describe('en inglés, el día que es del acto y el mediodía pegado al día', () => {
  comprobar('en', [
    ['Prepare Sunday sermon', 'Prepare Sunday sermon', tarea()],
    ['Write Sunday message tomorrow', 'Write Sunday message', tarea({ fecha: MANANA })],
    ['Send invitations for the May 2 event', 'Send invitations for the May 2 event', tarea()],
    [
      'Lunch with Sarah Friday noon',
      'Lunch with Sarah',
      cita('2027-03-12', '12:00', { personas: ['Sarah'] }),
    ],
    ['Prayer tomorrow noon', 'Prayer', cita(MANANA, '12:00')],
    ['Sunday sermon at 10', 'Sermon', cita(DOMINGO, '10:00')],
    ['The noon service', 'The noon service', {}],
    [
      'Snacks for the team Friday game night',
      'Snacks for the team game night',
      { fecha: '2027-03-12' },
    ],
  ]);
});

/** Las mismas comprobaciones, diciendo cada una qué día es hoy. */
type CasoDeOtroDia = readonly [hoy: string, ...caso: Caso];
const comprobarOtroDia = (idioma: string, casos: readonly CasoDeOtroDia[]): void => {
  it.each(casos)('el %s, «%s»', (hoy, frase, titulo, resto) => {
    expect(entender(idioma, frase, hoy)).toEqual({ ...NADA, titulo, ...resto });
  });
};

describe('«viernes 12 al 14» son tres días, y no solo el viernes', () => {
  const DEL_12_AL_14 = { fecha: '2027-03-12', fechaFin: DOMINGO };
  comprobar('es', [
    ['Retiro viernes 12 al 14', 'Retiro', DEL_12_AL_14],
    ['Retiro el viernes 12 al 14', 'Retiro', DEL_12_AL_14],
    ['Retiro del viernes 12 al 14', 'Retiro', DEL_12_AL_14],
    ['Retiro este viernes 12 al 14', 'Retiro', DEL_12_AL_14],
    ['Retiro viernes 12 hasta el 14', 'Retiro', DEL_12_AL_14],
    ['Retiro viernes 12 al 14 de jóvenes', 'Retiro de jóvenes', DEL_12_AL_14],
    // Con su hora, delante, detrás y en medio, y con el sitio.
    [
      'Retiro viernes 12 al 14 a las 9 en la sierra',
      'Retiro en la sierra',
      cita('2027-03-12', '09:00', { fechaFin: DOMINGO }),
    ],
    [
      'Retiro a las 9 del viernes 12 al 14',
      'Retiro',
      cita('2027-03-12', '09:00', { fechaFin: DOMINGO }),
    ],
    [
      'Retiro viernes 12 a las 7 al 14',
      'Retiro',
      cita('2027-03-12', '19:00', { fechaFin: DOMINGO }),
    ],
    [
      'Viaje a Santo Domingo viernes 12 al 14 con Ana',
      'Viaje a Santo Domingo con Ana',
      { ...DEL_12_AL_14, personas: ['Ana'] },
    ],
    [
      'Retiro viernes 16 al 18 del mes que viene',
      'Retiro',
      { fecha: '2027-04-16', fechaFin: '2027-04-18' },
    ],
    // El 16 de abril no es lunes.
    ['Retiro lunes 16 al 18 del mes que viene', 'Retiro lunes 16 al 18 del mes que viene', {}],
    // Cambiarlo de día no es que dure varios, ni es el día que era.
    [
      'Cambiar el ensayo el viernes 12 al 14 a las 7',
      'Cambiar el ensayo el viernes 12 al 14 a las 7',
      tarea(),
    ],
    // Y esto sigue siendo lo que era.
    ['Ensayo viernes 12-14', 'Ensayo', cita('2027-03-12', '12:00', { horaFin: '14:00' })],
    ['Retiro viernes 12', 'Retiro', { fecha: '2027-03-12' }],
    ['Rebajas viernes 12 al 50%', 'Rebajas al 50%', { fecha: '2027-03-12' }],
    ['Retiro viernes 29 al 31 de abril', 'Retiro viernes 29 al 31 de abril', {}],
  ]);
  comprobarOtroDia('es', [
    // De un mes a otro, de un año a otro, y cuando ya ha empezado.
    [
      '2027-05-25',
      'Retiro viernes 28 al 2',
      'Retiro',
      { fecha: '2027-05-28', fechaFin: '2027-06-02' },
    ],
    [
      '2026-12-29',
      'Retiro jueves 31 al 3',
      'Retiro',
      { fecha: '2026-12-31', fechaFin: '2027-01-03' },
    ],
    ['2027-03-13', 'Retiro viernes 12 al 14', 'Retiro', DEL_12_AL_14],
    // El 30 de abril es viernes, y abril no tiene 31.
    [
      '2027-04-10',
      'Retiro viernes 30 al 31',
      'Retiro',
      { fecha: '2027-07-30', fechaFin: '2027-07-31' },
    ],
  ]);
  comprobarOtroDia('en', [
    [
      '2027-04-10',
      'Retreat Friday the 30th-31st',
      'Retreat',
      { fecha: '2027-07-30', fechaFin: '2027-07-31' },
    ],
  ]);
});

describe('«del 26 al 28», sin decir el mes, son los próximos', () => {
  const DEL_26_AL_28 = { fecha: '2027-03-26', fechaFin: '2027-03-28' };
  comprobar('es', [
    ['Retiro de jóvenes del 26 al 28', 'Retiro de jóvenes', DEL_26_AL_28],
    ['Retiro el 26 al 28', 'Retiro', DEL_26_AL_28],
    ['Retiro desde el 26 hasta el 28', 'Retiro', DEL_26_AL_28],
    ['Retiro del día 26 al día 28', 'Retiro', DEL_26_AL_28],
    // Sin que «los días 26» sea cada mes.
    ['Retiro los días 26 al 28', 'Retiro', DEL_26_AL_28],
    ['Retiro los días 26 al 28 de marzo', 'Retiro', DEL_26_AL_28],
    ['Retiro el fin de semana del 26 al 28', 'Retiro', DEL_26_AL_28],
    [
      'Retiro del 26 al 28 a las 9 en la sierra',
      'Retiro en la sierra',
      cita('2027-03-26', '09:00', { fechaFin: '2027-03-28' }),
    ],
    [
      'Retiro del 26 hasta el 28 de 9 a 12',
      'Retiro',
      cita('2027-03-26', '09:00', { horaFin: '12:00', fechaFin: '2027-03-28' }),
    ],
    [
      'Orar por la iglesia del 12 al 21',
      'Orar por la iglesia',
      tarea({ fecha: '2027-03-12', fechaFin: '2027-03-21' }),
    ],
    [
      'Ensayo los martes del 16 al 30 a las 7',
      'Ensayo',
      cita('2027-03-16', '19:00', {
        repeticion: cada('semana', { dias: [2], hasta: '2027-03-30' }),
      }),
    ],
    ['Viaje a Roma del 12 al 14', 'Viaje a Roma', { fecha: '2027-03-12', fechaFin: DOMINGO }],
    [
      'Retiro del 26 al 28 del mes que viene',
      'Retiro',
      { fecha: '2027-04-26', fechaFin: '2027-04-28' },
    ],
  ]);
  comprobarOtroDia('es', [
    ['2027-03-26', 'Retiro del 26 al 28', 'Retiro', DEL_26_AL_28],
    [
      '2027-03-29',
      'Retiro del 26 al 28',
      'Retiro',
      { fecha: '2027-04-26', fechaFin: '2027-04-28' },
    ],
    // De un mes a otro y de un año a otro. Febrero no tiene 30, ni abril 31.
    ['2027-03-09', 'Retiro del 28 al 2', 'Retiro', { fecha: '2027-03-28', fechaFin: '2027-04-02' }],
    ['2026-12-29', 'Retiro del 30 al 2', 'Retiro', { fecha: '2026-12-30', fechaFin: '2027-01-02' }],
    ['2026-12-29', 'Retiro del 8 al 10', 'Retiro', { fecha: '2027-01-08', fechaFin: '2027-01-10' }],
    ['2027-02-10', 'Retiro del 30 al 2', 'Retiro', { fecha: '2027-03-30', fechaFin: '2027-04-02' }],
    [
      '2027-04-10',
      'Retiro del 30 al 31',
      'Retiro',
      { fecha: '2027-05-30', fechaFin: '2027-05-31' },
    ],
    // El 27 pueden ser los de ahora o los del mes que viene. Su hora tampoco es de hoy.
    ['2027-03-27', 'Retiro del 26 al 28', 'Retiro del 26 al 28', {}],
    ['2027-03-27', 'Retiro el 26 al 28', 'Retiro el 26 al 28', {}],
    ['2027-03-27', 'Retiro del 26 al 28 a las 9', 'Retiro del 26 al 28 a las 9', {}],
    [
      '2027-03-27',
      'Retiro del 26 al 28 de marzo a las 9',
      'Retiro',
      cita('2027-03-26', '09:00', { fechaFin: '2027-03-28' }),
    ],
    // El 12 de abril es lunes: ese fin de semana no se sabe cuál es.
    [
      '2027-04-06',
      'Retiro el fin de semana del 12 al 14',
      'Retiro el fin de semana del 12 al 14',
      {},
    ],
  ]);

  describe('si es que son días', () => {
    comprobar('es', [
      ['Leer salmos del 12 al 14', 'Leer salmos del 12 al 14', tarea()],
      ['Leer salmos del 12 al 14 a las 7', 'Leer salmos del 12 al 14', tarea({ hora: '19:00' })],
      ['Estudiar Romanos del 12 al 14', 'Estudiar Romanos del 12 al 14', tarea()],
      ['Leer Romanos del 5 al 7 y del 12 al 14', 'Leer Romanos del 5 al 7 y del 12 al 14', tarea()],
      ['Lecciones del 10 al 12', 'Lecciones del 10 al 12', {}],
      ['Niños del 3 al 5 de primaria', 'Niños del 3 al 5 de primaria', {}],
      ['Niños del 3 al 5 grado', 'Niños del 3 al 5 grado', {}],
      ['Retiro del 40 al 45', 'Retiro del 40 al 45', {}],
      // Dice qué retiro es, y no cuándo se prepara.
      ['Preparar el retiro del 26 al 28', 'Preparar el retiro del 26 al 28', tarea()],
      ['Cambiar el ensayo del 12 al 14 a las 7', 'Cambiar el ensayo del 12 al 14 a las 7', tarea()],
      // Aquí la hora es la de los lunes, aunque el tramo no se lea.
      [
        'Cambiar el ensayo los lunes del 5 al 30 a las 7',
        'Cambiar el ensayo del 5 al 30',
        tarea({ fecha: '2027-03-15', hora: '19:00', repeticion: cadaSemana(1) }),
      ],
      // Dos tramos no caben, ni la mitad de uno que no existe.
      ['Retiro del 12 al 14 y del 19 al 21', 'Retiro del 12 al 14 y del 19 al 21', {}],
      ['Retiro del 29 al 31 de abril', 'Retiro del 29 al 31 de abril', {}],
      ['Retiro del 29 al 31 del mes que viene', 'Retiro del 29 al 31 del mes que viene', {}],
      // Sin nada delante puede ser cualquier cosa.
      ['Retiro 26 al 28', 'Retiro 26 al 28', {}],
      ['Clase los días 5', 'Clase', { fecha: '2027-04-05', repeticion: cada('mes') }],
    ]);
  });
});

describe('«el domingo en 8 días» es el de la semana que viene', () => {
  const EL_21 = '2027-03-21';
  comprobar('es', [
    ['Culto domingo en 8 días a las 10', 'Culto', cita(EL_21, '10:00')],
    ['Culto el domingo en 8 días', 'Culto', { fecha: EL_21 }],
    ['Culto el domingo en ocho a las 10', 'Culto', cita(EL_21, '10:00')],
    ['Culto a las 10 el domingo dentro de ocho días', 'Culto', cita(EL_21, '10:00')],
    [
      'Café con Marta el jueves en 8 días en la plaza a las 5',
      'Café con Marta en la plaza',
      cita('2027-03-18', '17:00', { personas: ['Marta'] }),
    ],
    // El lunes ya ha pasado: puede ser el que viene o el siguiente. Y su hora no es de hoy.
    ['Culto el lunes en 8 días', 'Culto el lunes en 8 días', {}],
    ['Culto el lunes en 8 días a las 7', 'Culto el lunes en 8 días a las 7', {}],
    ['Culto el domingo en 15 días a las 10', 'Culto el domingo en 15 días a las 10', {}],
    ['Culto este domingo en 8 días', 'Culto este domingo en 8 días', {}],
    ['La reunión del domingo en 8 días', 'La reunión del domingo en 8 días', {}],
    ['Reunión el domingo en 8 iglesias', 'Reunión el domingo en 8 iglesias', {}],
    // «De hoy en ocho» no es hoy.
    ['Café de hoy en ocho a las 4', 'Café de hoy en ocho a las 4', {}],
    ['Café hoy en 8 días', 'Café hoy en 8 días', {}],
    ['Culto hoy en 8 iglesias', 'Culto en 8 iglesias', { fecha: HOY }],
    ['Examen en ocho días', 'Examen', { fecha: '2027-03-17' }],
  ]);
  comprobarOtroDia('es', [
    ['2027-03-13', 'Culto domingo en 8 días', 'Culto', { fecha: EL_21 }],
    ['2027-03-14', 'Culto domingo en 8 días', 'Culto', { fecha: EL_21 }],
    ['2027-03-12', 'Ayuno viernes en 8 días', 'Ayuno', { fecha: '2027-03-19' }],
    ['2026-12-30', 'Culto domingo en 8 días a las 10', 'Culto', cita('2027-01-10', '10:00')],
  ]);
});

describe('«the 12th-14th» son tres días también sin el día de la semana', () => {
  const DEL_12_AL_14 = { fecha: '2027-03-12', fechaFin: DOMINGO };
  comprobar('en', [
    ['Retreat the 12th-14th', 'Retreat', DEL_12_AL_14],
    ['Retreat on the 12th-14th', 'Retreat', DEL_12_AL_14],
    ['Retreat the 12th-14', 'Retreat', DEL_12_AL_14],
    ['Retreat from the 12th to the 14th', 'Retreat', DEL_12_AL_14],
    ['Retreat the 12th through the 14th in Dallas', 'Retreat in Dallas', DEL_12_AL_14],
    [
      'Retreat the 12th-14th at 9 at the lake',
      'Retreat at the lake',
      cita('2027-03-12', '09:00', { fechaFin: DOMINGO }),
    ],
    [
      'Retreat the 12th-14th of next month',
      'Retreat',
      { fecha: '2027-04-12', fechaFin: '2027-04-14' },
    ],
    // Cambiarlo de día es el segundo, como con el día de la semana.
    [
      'Move rehearsal from the 12th to the 14th at 7',
      'Move rehearsal from the 12th',
      cita(DOMINGO, '19:00'),
    ],
    // Cursos, capítulos y pisos no son días, ni dos tramos caben en uno.
    ['Picnic for the 3rd-5th grade', 'Picnic for the 3rd-5th grade', {}],
    ['Read the 3rd-5th chapters', 'Read the 3rd-5th chapters', tarea()],
    ['Clean from the 1st to the 5th floor', 'Clean from the 1st to the 5th floor', tarea()],
    ['Retreat the 5th-7th and the 12th-14th', 'Retreat the 5th-7th and the 12th-14th', {}],
    ['Study on the 12th - 3rd chapter', 'Study 3rd chapter', tarea({ fecha: '2027-03-12' })],
    ['Meeting on the 12th', 'Meeting', { fecha: '2027-03-12' }],
  ]);
  comprobarOtroDia('en', [
    [
      '2026-12-29',
      'Retreat the 30th-2nd',
      'Retreat',
      { fecha: '2026-12-30', fechaFin: '2027-01-02' },
    ],
    [
      '2027-04-10',
      'Retreat the 30th-31st',
      'Retreat',
      { fecha: '2027-05-30', fechaFin: '2027-05-31' },
    ],
    ['2027-03-13', 'Retreat the 12th-14th', 'Retreat the 12th-14th', {}],
    ['2027-03-13', 'Retreat on the 12th-14th at 9', 'Retreat on the 12th-14th at 9', {}],
    ['2027-03-13', 'Retreat from the 12th to the 14th', 'Retreat from the 12th to the 14th', {}],
  ]);
});

describe('detrás del día con su número, un curso o una hora suelta', () => {
  const EL_12 = '2027-03-12';
  comprobar('en', [
    ['Friday the 12th-14th Grade 5 class', 'Grade 5 class', { fecha: EL_12, fechaFin: DOMINGO }],
    [
      'Friday the 12th-14th Grade 5 class at 4',
      'Grade 5 class',
      cita(EL_12, '16:00', { fechaFin: DOMINGO }),
    ],
    ['Friday the 19th Grade 5 class', 'Grade 5 class', { fecha: '2027-03-19' }],
    ['Friday the 12th grade graduation', 'The 12th grade graduation', { fecha: EL_12 }],
    // El cinco puede ser la hora o el día en que acaba: se ve, y se decide.
    ['Meeting Friday the 12th-5', 'Meeting 5', { fecha: EL_12 }],
    ['Meeting Friday the 12th-5 in Dallas', 'Meeting 5 in Dallas', { fecha: EL_12 }],
    ['Meeting Friday the 12th-5pm', 'Meeting', cita(EL_12, '17:00')],
    ['Meeting Friday the 12th-14', 'Meeting', { fecha: EL_12, fechaFin: DOMINGO }],
    ['Meeting Friday the 12th-6-2027', 'Meeting Friday the 12th-6-2027', {}],
    ['Meeting Friday 6-5-2027', 'Meeting Friday 6-5-2027', {}],
  ]);
});

describe('«a week from today» es dentro de siete días', () => {
  const EL_16 = '2027-03-16';
  comprobar('en', [
    ['Meet Luis a week from today at 4', 'Meet Luis', cita(EL_16, '16:00')],
    ['Meet Luis at 4 one week from today', 'Meet Luis', cita(EL_16, '16:00')],
    [
      'Coffee with Marta a week from today at the plaza',
      'Coffee with Marta at the plaza',
      { fecha: EL_16, personas: ['Marta'] },
    ],
    // Puede ser cuánto dura, y no se elige.
    ['Fast a week from today', 'Fast a week from today', {}],
    [
      'Vacation for a week from today',
      'Vacation',
      { clase: 'cita', fecha: HOY, fechaFin: '2027-03-15' },
    ],
    // Lo que no se lee se queda con su hora, que no es de hoy.
    ['Meet Luis a week from tomorrow at 4', 'Meet Luis a week from tomorrow at 4', {}],
    ['Exam 10 days from today at 4', 'Exam 10 days from today at 4', {}],
    ['Dentist Friday in two weeks at 4', 'Dentist Friday in two weeks at 4', {}],
    ['Fast 3 days from Monday at 6am', 'Fast 3 days', cita('2027-03-15', '06:00')],
    ['Fast for 10 days from today at 6am', 'Fast', cita(HOY, '06:00', { fechaFin: '2027-03-18' })],
  ]);
  comprobarOtroDia('en', [
    ['2026-12-29', 'Meet Luis a week from today at 4', 'Meet Luis', cita('2027-01-05', '16:00')],
  ]);
});

describe('un rato que se aparta, y lo que solo lo parece', () => {
  const OCHO = cita(MANANA, '08:00');
  comprobar('es', [
    [
      'Tiempo de oración todos los días de 6:30 a 7:00',
      'Tiempo de oración',
      cita(MANANA, '06:30', { horaFin: '07:00', repeticion: cada('dia'), bloque: 'oracion' }),
    ],
    [
      'Oración todos los días de 6:30 a 7:00',
      'Oración',
      cita(MANANA, '06:30', { horaFin: '07:00', repeticion: cada('dia'), bloque: 'oracion' }),
    ],
    [
      'Tiempo en familia en el parque el domingo a las 5',
      'Tiempo en familia en el parque',
      cita(DOMINGO, '17:00', { bloque: 'familia' }),
    ],
    [
      'Apartar tiempo para la familia el domingo',
      'Tiempo para la familia',
      { clase: 'cita', fecha: DOMINGO, bloque: 'familia' },
    ],
    [
      'Tiempo de oración mañana a las 6',
      'Tiempo de oración',
      cita(MANANA, '06:00', { bloque: 'oracion' }),
    ],
    [
      'Tiempo de oración mañana a las 6 de la tarde',
      'Tiempo de oración',
      cita(MANANA, '18:00', { bloque: 'oracion' }),
    ],
    ['Tiempo de oración a las 6', 'Tiempo de oración', cita(null, '18:00', { bloque: 'oracion' })],
    [
      'Un rato para pendientes mañana de 9 a 10',
      'Un rato para pendientes',
      cita(MANANA, '09:00', { horaFin: '10:00', bloque: 'pendientes' }),
    ],
    [
      'Tiempo de descanso mañana a las 8, media hora',
      'Tiempo de descanso',
      { ...OCHO, horaFin: '08:30', bloque: 'descanso' },
    ],
    // Con otros, por otros o de otros: es una reunión.
    ['Tiempo de oración con los jóvenes mañana a las 8', 'Tiempo de oración con los jóvenes', OCHO],
    [
      'Tiempo de estudio con Marta mañana a las 8',
      'Tiempo de estudio con Marta',
      { ...OCHO, personas: ['Marta'] },
    ],
    ['Estudio con Marta mañana a las 8', 'Estudio con Marta', { ...OCHO, personas: ['Marta'] }],
    ['Tiempo con la familia Ruiz mañana a las 8', 'Tiempo con la familia Ruiz', OCHO],
    ['Tiempo en familia en la iglesia mañana a las 8', 'Tiempo en familia en la iglesia', OCHO],
    ['Tiempo de descanso del equipo mañana a las 8', 'Tiempo de descanso del equipo', OCHO],
    ['Oración mañana a las 8', 'Oración', OCHO],
    [
      'Oración los martes de 7 a 8',
      'Oración',
      cita(HOY, '19:00', { horaFin: '20:00', repeticion: cadaSemana(2) }),
    ],
    ['Familia Ruiz mañana a las 8', 'Familia Ruiz', OCHO],
    [
      'Apartar tiempo para el informe mañana',
      'Apartar tiempo para el informe',
      tarea({ fecha: MANANA }),
    ],
  ]);
  comprobar('en', [
    [
      'Prayer time every day 6:30-7am',
      'Prayer time',
      cita(MANANA, '06:30', { horaFin: '07:00', repeticion: cada('dia'), bloque: 'oracion' }),
    ],
    [
      'Block family time tomorrow at 5',
      'Family time',
      cita(MANANA, '17:00', { bloque: 'familia' }),
    ],
    [
      'Time to rest tomorrow at 5, 30 min',
      'Time to rest',
      cita(MANANA, '17:00', { horaFin: '17:30', bloque: 'descanso' }),
    ],
    [
      'Prayer time with the youth tomorrow at 5',
      'Prayer time with the youth',
      cita(MANANA, '17:00'),
    ],
    [
      'Study with Marta tomorrow from 5 to 6',
      'Study with Marta',
      cita(MANANA, '17:00', { horaFin: '18:00', personas: ['Marta'] }),
    ],
    ['Family time at church tomorrow at 5', 'Family time at church', cita(MANANA, '17:00')],
    ['Prayer tomorrow at 5', 'Prayer', cita(MANANA, '17:00')],
  ]);
});

describe('lo que corre prisa, y lo que se llama así', () => {
  comprobar('es', [
    ['Llamar al contador, urgente', 'Llamar al contador', tarea({ prioridad: 'urgente' })],
    ['Llamar al contador urgente', 'Llamar al contador', tarea({ prioridad: 'urgente' })],
    ['Urgente: llamar al contador', 'Llamar al contador', tarea({ prioridad: 'urgente' })],
    ['Urgente llamar al contador', 'Llamar al contador', tarea({ prioridad: 'urgente' })],
    [
      'Pagar el seguro mañana, muy importante',
      'Pagar el seguro',
      tarea({ fecha: MANANA, prioridad: 'importante' }),
    ],
    ['Ordenar el garaje sin prisa', 'Ordenar el garaje', tarea({ prioridad: 'baja' })],
    ['Ordenar el garaje, no es urgente', 'Ordenar el garaje', tarea({ prioridad: 'baja' })],
    [
      'Recuérdame lo del seguro, sin prisa',
      'Lo del seguro',
      tarea({ aviso: 0, prioridad: 'baja' }),
    ],
    // Es cómo es la reunión, y una reunión no se guarda como urgente: se queda escrito.
    [
      'Reunión urgente de la familia Ruiz mañana a las 8',
      'Reunión urgente de la familia Ruiz',
      cita(MANANA, '08:00'),
    ],
    ['Importante reunión mañana a las 8', 'Importante reunión', cita(MANANA, '08:00')],
    [
      'Reunión de líderes mañana a las 8, urgente',
      'Reunión de líderes urgente',
      cita(MANANA, '08:00'),
    ],
    ['Hacer lo más urgente', 'Hacer lo más urgente', tarea()],
    ['Decir algo importante', 'Decir algo importante', tarea()],
    ['Enviar el informe importante', 'Enviar el informe importante', tarea()],
    ['Leer el salmo sin prisa', 'Leer el salmo sin prisa', tarea()],
    ['Orar sin prisa', 'Orar sin prisa', tarea()],
  ]);
  comprobar('en', [
    ['Call the accountant, urgent', 'Call the accountant', tarea({ prioridad: 'urgente' })],
    ['Urgent: call the accountant', 'Call the accountant', tarea({ prioridad: 'urgente' })],
    ['Clean the garage, no rush', 'Clean the garage', tarea({ prioridad: 'baja' })],
    ['Clean the garage, not urgent', 'Clean the garage', tarea({ prioridad: 'baja' })],
    [
      'Pay the insurance tomorrow, important',
      'Pay the insurance',
      tarea({ fecha: MANANA, prioridad: 'importante' }),
    ],
    [
      'Urgent call with Ana tomorrow at 5',
      'Urgent call with Ana',
      cita(MANANA, '17:00', { personas: ['Ana'] }),
    ],
    ['Do something important', 'Do something important', tarea()],
    ['Send the most urgent', 'Send the most urgent', tarea()],
    [
      'Urgent meeting of the Ruiz family tomorrow at 5',
      'Urgent meeting of the Ruiz family',
      cita(MANANA, '17:00'),
    ],
  ]);
});

describe('lo que lleva una tarea, y otros minutos', () => {
  comprobar('es', [
    ['Preparar el acta, 30 min', 'Preparar el acta', tarea({ lleva: 30 })],
    ['Preparar el acta (una hora y media)', 'Preparar el acta', tarea({ lleva: 90 })],
    ['Preparar el acta 45 minutos', 'Preparar el acta', tarea({ lleva: 45 })],
    [
      'Preparar el acta mañana, unos 20 min, urgente',
      'Preparar el acta',
      tarea({ fecha: MANANA, lleva: 20, prioridad: 'urgente' }),
    ],
    ['Leer 20 minutos', 'Leer 20 minutos', tarea({ lleva: 20 })],
    ['Preparar una charla de 30 minutos', 'Preparar una charla de 30 minutos', tarea()],
    ['Adelantar el ensayo 30 minutos', 'Adelantar el ensayo 30 minutos', tarea()],
    ['Pedir una hora', 'Pedir una hora', tarea()],
    ['Pedir al médico una hora', 'Pedir al médico una hora', tarea()],
    ['Preparar el viaje, 3 días', 'Preparar el viaje, 3 días', tarea()],
    ['Avisar a los 20 minutos', 'Avisar a los 20 minutos', tarea()],
    ['Comprar 20 minutos de saldo', 'Comprar 20 minutos de saldo', tarea()],
    // De una cita es lo que dura.
    ['Café mañana a las 5, 30 min', 'Café', cita(MANANA, '17:00', { horaFin: '17:30' })],
    ['Café mañana de 5 a 6, 30 min', 'Café 30 min', cita(MANANA, '17:00', { horaFin: '18:00' })],
  ]);
  comprobar('en', [
    ['Prepare the minutes, 30 min', 'Prepare the minutes', tarea({ lleva: 30 })],
    ['Prepare the minutes (half an hour)', 'Prepare the minutes', tarea({ lleva: 30 })],
    ['Read 20 minutes', 'Read 20 minutes', tarea({ lleva: 20 })],
    ['Prepare a talk of 30 minutes', 'Prepare a talk of 30 minutes', tarea()],
    ['Extend the rehearsal 30 minutes', 'Extend the rehearsal 30 minutes', {}],
    ['Coffee tomorrow at 5, 30 min', 'Coffee', cita(MANANA, '17:00', { horaFin: '17:30' })],
  ]);
});

describe('lo que se tarda en llegar', () => {
  const CINCO = cita(MANANA, '17:00', { traslado: 20 });
  comprobar('es', [
    ['Café mañana a las 5, 20 min para llegar', 'Café', CINCO],
    ['Café mañana a las 5 y 20 minutos de camino', 'Café', CINCO],
    ['Café mañana a las 5, tardo 20 min', 'Café', CINCO],
    [
      'Boda el domingo a las 12, media hora para llegar, con Marta',
      'Boda con Marta',
      cita(DOMINGO, '12:00', { traslado: 30, personas: ['Marta'] }),
    ],
    // Sin hora no se sabe cuándo salir: se queda escrito, y no se pierde.
    ['Café mañana, 20 min para llegar', 'Café 20 min para llegar', { fecha: MANANA }],
    ['Comprar el pan, 20 min para llegar', 'Comprar el pan, 20 min para llegar', tarea()],
    ['Café mañana a las 5, 20 min antes', 'Café', cita(MANANA, '17:00', { aviso: 20 })],
  ]);
  comprobar('en', [
    ['Coffee tomorrow at 5, 20 min to get there', 'Coffee', CINCO],
    ['Coffee tomorrow at 5, 20 minutes away', 'Coffee', CINCO],
    ['Coffee tomorrow at 5, 20-minute drive', 'Coffee', CINCO],
    ['Coffee tomorrow, 20 min to get there', 'Coffee 20 min to get there', { fecha: MANANA }],
  ]);
});

it('lo que se ha elegido a mano manda sobre lo que parezca la frase', () => {
  const con = (frase: string, mas: Partial<Parameters<typeof entenderFrase>[1]>) =>
    entenderFrase(frase, { idioma: 'es', hoy: HOY, ahora: 600, dia: HOY, ...mas });
  // De una tarea que se ha dicho que es cita no se guarda si corre prisa: se queda escrito.
  expect(con('Llamar a Juan, urgente', { elegida: 'cita' })).toMatchObject({
    titulo: 'Llamar a Juan, urgente',
    prioridad: null,
  });
  expect(con('Tiempo de oración, 20 min', { elegida: 'tarea' })).toMatchObject({
    titulo: 'Tiempo de oración',
    bloque: null,
    lleva: 20,
  });
  expect(con('El contador, urgente', { siNoSeSabe: 'tarea' })).toMatchObject({
    titulo: 'El contador',
    clase: null,
    prioridad: 'urgente',
  });
  expect(con('Mañana de 5 a 6', {})).toMatchObject({ titulo: 'Mañana de 5 a 6', sinTitulo: true });
});
