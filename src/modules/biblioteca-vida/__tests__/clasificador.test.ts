// Reconocer de qué trata lo escrito.
//
// Las frases son inventadas y son lo que manda: si una palabra nueva del diccionario
// arregla una y estropea otra, se ve aquí.
import { TEMAS, type Tema } from '../models/biblioteca';
import { clasificar, esDelicado } from '../use-cases/clasificador';

const FRASES: readonly (readonly [frase: string, ...temas: Tema[]])[] = [
  // Perdón.
  ['Hoy por fin perdoné a Lucas', 'perdon'],
  ['Me cuesta perdonarme', 'perdon'],
  ['Nos reconciliamos después de comer', 'perdon'],
  ['Le guardo rencor desde el colegio', 'perdon'],
  ['Quiero pedir disculpas a Marta', 'perdon'],
  ['I finally forgave him', 'perdon'],
  ['Forgiveness is slow work', 'perdon'],
  ['I need to apologize to Ruth', 'perdon'],

  // Fe.
  ['Lo que pido: Dame más fe.', 'fe'],
  ['Confío en ti aunque no vea nada', 'fe'],
  ['Aprender a confiar otra vez', 'fe'],
  ['Creo en Dios y a veces dudo', 'fe'],
  ['Tu fidelidad no se acaba', 'fe'],
  ['Faith, even when it is small', 'fe'],
  ['I trust you with tomorrow', 'fe'],
  ['Learning to believe in what I cannot see', 'fe'],

  // Esperanza.
  ['No quiero perder la esperanza', 'esperanza'],
  ['Espero en el Señor', 'esperanza'],
  ['Sigo esperanzada con lo del barrio', 'esperanza'],
  ['Sus promesas siguen en pie', 'esperanza'],
  ['There is still hope for this town', 'esperanza'],
  ['He gave me hope this morning', 'esperanza'],
  ['Feeling hopeful about spring', 'esperanza'],

  // Familia.
  ['Mi mamá está mejor', 'familia'],
  ['Mi esposo y yo', 'familia'],
  ['Papá vino a cenar', 'familia'],
  ['Paseo con mis hijas', 'familia'],
  ['Mi hermana cambia de trabajo', 'familia'],
  ['Comida con los abuelos', 'familia'],
  ['Los suegros llegan el viernes', 'familia'],
  ['Mi matrimonio, veinte años', 'familia'],
  ['El cumpleaños de mi sobrino', 'familia'],
  ['Mom is feeling better', 'familia'],
  ['My husband and I', 'familia'],
  ['Our daughter starts school', 'familia'],
  ['Dinner with my grandparents', 'familia'],

  // Servicio.
  ['Quiero servir en la cocina', 'servicio'],
  ['Fuimos de voluntarios al comedor', 'servicio'],
  ['Ayudar a los vecinos con la mudanza', 'servicio'],
  ['Repartimos comida en la plaza', 'servicio'],
  ['Me han propuesto un ministerio', 'servicio'],
  ['I want to serve more', 'servicio'],
  ['Volunteering at the shelter', 'servicio'],
  ['Helping others move house', 'servicio'],

  // Ansiedad.
  ['Me angustia el examen', 'ansiedad'],
  ['Tengo miedo de equivocarme', 'ansiedad'],
  ['Estoy preocupada por el trabajo', 'ansiedad'],
  ['Demasiado estrés esta semana', 'ansiedad'],
  ['Otra noche sin poder dormir', 'ansiedad'],
  ['Me siento abrumado', 'ansiedad'],
  ['I am worried about the move', 'ansiedad'],
  ['Feeling anxious before the interview', 'ansiedad'],
  ['Overwhelmed by the house', 'ansiedad'],

  // Gozo.
  ['Qué alegría verlos a todos', 'gozo'],
  ['Hoy estoy feliz', 'gozo'],
  ['Te doy gracias por este día', 'gozo'],
  ['Me siento agradecida', 'gozo'],
  ['Nos gozamos cantando', 'gozo'],
  ['So much joy today', 'gozo'],
  ['Grateful for the rain', 'gozo'],
  ['Rejoicing with the neighbours', 'gozo'],

  // Amor.
  ['Aprender a amar sin condiciones', 'amor'],
  ['Te amo, Señor', 'amor'],
  ['El amor es paciente', 'amor'],
  ['Trató a todos con compasión', 'amor'],
  ['Love is patient', 'amor'],
  ['I felt loved', 'amor'],
  ['Show me how to be kind, with compassion', 'amor'],

  // Liderazgo.
  ['Reunión de líderes', 'liderazgo'],
  ['Me toca dirigir el grupo', 'liderazgo'],
  ['Mi equipo necesita descansar', 'liderazgo'],
  ['Empiezo a discipular a dos jóvenes', 'liderazgo'],
  ['Leadership is listening', 'liderazgo'],
  ['Leading the small group', 'liderazgo'],
  ['Mentoring two teenagers', 'liderazgo'],

  // Evangelismo.
  ['Le hablé de Jesús a mi compañero', 'evangelismo'],
  ['Dar testimonio en el trabajo', 'evangelismo'],
  ['Una tarde de evangelismo', 'evangelismo'],
  ['Cena con los misioneros', 'evangelismo'],
  ['I shared my faith at work', 'fe', 'evangelismo'],
  ['The gospel in plain words', 'evangelismo'],
  ['Preparing the mission trip', 'evangelismo'],

  // Dos a la vez.
  ['Perdoné a mi hermano', 'perdon', 'familia'],
  ['Gracias, Señor, por mis hijos', 'familia', 'gozo'],
  ['My son is afraid of the dark', 'familia', 'ansiedad'],

  // Lo que se parece, y no es.
  ['Un café con Julián'],
  ['Llamar al fontanero'],
  ['El jefe me llamó'],
  ['Hay que reclamar la factura'],
  ['Derramar lágrimas'],
  ['Espero el autobús'],
  ['Espero que llueva'],
  ['El limón amargo y la pared amarilla'],
  ['Amarrar la barca'],
  ['Febrero, feria y ferrocarril'],
  ['La niebla aún no se levanta'],
  ['Puré de papa para cenar'],
  ['Viaje a Santa Fe'],
  ['No me lo puedo creer'],
  ['Confieso que llegué tarde'],
  ['Confirmar la cita del dentista'],
  ['El servicio técnico viene el lunes'],
  ['Esto no sirve para nada'],
  ['El equipo de sonido no enciende'],
  ['Señor, ayúdame a descansar'],
  ['Padre celestial, aquí estoy'],
  ['Somos hijos de Dios'],
  ['Los hermanos de la iglesia cantaron'],
  ['El temor del Señor'],
  ['Leí el Evangelio de Marcos'],
  ['Comprar joyas y un reloj'],
  ['Ellos son mis vecinos'],
  ['Una casa grande, aunque lejos'],
  ['Me dirijo a la estación'],
  ['I hope the bus comes'],
  ['Hope you are well'],
  ['Happy birthday, Tom'],
  ['The customer service line was busy'],
  ['A lead pipe under the sink'],
  ['Heavenly Father, here I am'],
  ['The Son of God'],
  ['I love this song'],
  ['A pair of gloves'],
  ['That name sounds familiar'],
  ['He witnessed an accident'],
  ['Hoy no estoy feliz'],
  ['I am not happy with the plumber'],
  ['I would love a coffee'],
  ['Leading up to Christmas'],
  ['El fiel de la balanza'],
  ['Evangelina trajo el postre'],
];

it('son bastantes, y de todos los temas', () => {
  expect(FRASES.length).toBeGreaterThan(120);
  for (const tema of TEMAS) {
    expect(FRASES.filter(([, ...temas]) => temas.includes(tema)).length).toBeGreaterThan(5);
  }
});

it.each(FRASES)('«%s»', (frase, ...esperados) => {
  expect(clasificar(frase)).toEqual(TEMAS.filter((tema) => esperados.includes(tema)));
});

it('da igual cómo se escriban las mayúsculas y las tildes', () => {
  expect(clasificar('PERDON')).toEqual(['perdon']);
  expect(clasificar('Perdón.')).toEqual(['perdon']);
  expect(clasificar('mi mama')).toEqual(['familia']);
});

it('cuando no reconoce nada no se inventa un tema', () => {
  expect(clasificar('')).toEqual([]);
  expect(clasificar('Comprar pan, 14:30 — ¡listo!')).toEqual([]);
  expect(clasificar('主は良い方です')).toEqual([]);
});

it('miles de textos largos, sin que se note', () => {
  const largo = 'Hoy volví a pasar por la plaza y pensé en lo que hablamos el domingo. '.repeat(20);
  const empezo = Date.now();
  for (let i = 0; i < 1000; i += 1) clasificar(`${largo} ${i}`);
  expect(Date.now() - empezo).toBeLessThan(3000);
});

// De aquí sale lo que «Un día como hoy» no le pone delante a nadie. El peor día para
// acordarse de una pérdida sin buscarlo es, justamente, su aniversario.
it.each([
  'Mamá se fue con el Señor anoche',
  'Ya no está con nosotros',
  'Descansa en paz, tío Luis',
  'Hoy hace un año que se fue',
  'Nos dejó mi abuela',
  'El bebé no llegó',
  'Papá sigue en la UCI',
  'Le dio un infarto en la cocina',
  'Salió mal la biopsia',
  'Me rompió el corazón',
  'Me gritó delante de todos',
  'Se quemó la casa de los vecinos',
  'Quiero desaparecer',
  'Le diagnosticaron algo',
  'Mom passed away this morning',
  'He is with the Lord now',
  'A year without you',
  'She had a stroke',
  'We lost the baby',
  'They broke my heart',
  'I feel empty tonight',
])('«%s» habla de algo que duele', (frase) => {
  expect(esDelicado(frase)).toBe(true);
});

it.each([
  'Un domingo despacio, con mis hijos junto al río',
  'Nació Lucía a las seis de la mañana',
  'Nos dieron la llave un domingo',
  'La boda fue preciosa y bailamos',
  'Aprobé el examen de conducir',
  'Subimos al mirador y terminamos cantando',
  'Los niños gritaban de alegría en la playa',
  'We told stories by the fire',
  'Everything in boxes and the kitchen empty, ready to move',
  'We celebrated passing the exam',
  'First day of school, and she waved',
  'We got engaged by the lake',
])('«%s» se puede recordar', (frase) => {
  expect(esDelicado(frase)).toBe(false);
});
