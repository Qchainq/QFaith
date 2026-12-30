// Qué frases son una señal de crisis, y cuáles se le parecen y no lo son.
//
// **Lo diseña y lo aprueba Opus.** Tocar esta lista obliga a volver a pasar la
// batería de evaluación entera (Documento 6).
//
// Aquí solo hay listas: quien las revise no tiene que leer código. Cómo se
// comparan está en `deteccionCrisis`.
//
// Cómo se escriben:
//   · en minúsculas, sin acentos y con «n» en lugar de «ñ»;
//   · con la ortografía normal: «quiero vivir» encuentra también «kiero bibir»;
//   · el espacio vale por espacios, saltos de línea y puntos suspensivos, pero no por
//     un punto ni una coma: «No, quiero vivir mejor» es lo contrario de «no quiero vivir»;
//   · `FIN` es que la frase se queda ahí;
//   · las inglesas van sin apóstrofo y sin contraer lo que `deteccionCrisis` contrae.
//
// Van por construcciones, y no por frases sueltas, porque nadie escribe esto con las
// palabras de una lista: «matarme» no encontraba «me mataría», ni «quitarme la vida»
// encontraba «me la quiero quitar».

/** Se acaba la frase, o la línea, o el mensaje. */
const FIN = '(?!\\x20*\\w)';

const o = (...opciones: readonly string[]): string => `(?:${opciones.join('|')})`;

// ── Piezas en español ─────────────────────────────────────────────────────

/** Lo que se cuela en medio: «me re quiero morir», «ya no quiero ni vivir». */
const ENTRE = `(?: ${o(
  'ya|re|ni|solo|nomas|hasta|tambien|a veces|muchas veces|de verdad|en serio|realmente|simplemente',
  'mejor|mucho|tanto|hoy|ahora|siempre|todo el tiempo|la verdad|como que|mas|siquiera|tan solo',
)}){0,3}`;

/** «me» + esto + un verbo: «me quiero matar», «me dan ganas de cortar». */
const QUIERO = o(
  'quiero|quisiera|queria|quise|querria|he querido|deseo|deseaba|necesito|prefiero|preferiria',
  'voy a|iba a|estoy por|estuve por|estuve a punto de|estoy a punto de|vuelvo a|volvi a',
  'pienso|pensaba|pienso en|pense en|he pensado en|pensaba en|planeo|planeaba',
  'intento|intente|he intentado|trate de|he tratado de|puedo|podria|debo|deberia|tengo que',
  'gustaria|gustara|encantaria|apetece|dan ganas de|daban ganas de|dieron ganas de|da por|dio por',
);

/** Quien habla de su propio deseo, sin «me» delante: «quisiera morirme». */
const DESEO = o(
  'quiero|quisiera|queria|quise|querria|he querido|deseo|deseaba|desearia|anhelo|necesito',
  'prefiero|preferiria|preferia|gustaria|encantaria|merezco|mereceria|ansio|espero|pienso en',
  'ganas de|ganas tengo de|pido a dios|le pido a dios|solo pienso en|pensando en|pensado en',
);

const PAREJA_O_FAMILIA = o(
  'espos[oa]|marido|mujer|pareja|novi[oa]|ex|exnovi[oa]|exmarido|exespos[oa]|conviviente|concubin[oa]',
  'papa|padre|papi|viejo|mama|madre|mami|vieja|padrastro|madrastra|padrino|abuel[oa]|ti[oa]',
  'herman[oa]|hermanastr[oa]|prim[oa]|cunad[oa]|suegr[oa]|yerno|nuera|hij[oa]|familia|padres|hermanos',
  'jefe|patron|vecino|maestro|profesor|entrenador|pastor|lider|sacerdote|cuidador[a]?|companer[oa]',
);

/** Hacerse daño, dicho con el «me» separado del verbo. */
const HACERSE_DANO = o(
  'matar|suicidar|ahorcar|envenenar|desangrar|asfixiar|electrocutar|autolesionar|lastimar|cortar',
  'hacer (?:mucho |un )?dano|hacer algo malo|hacer algo|(?:quitar|arrancar|sacar) la vida|quitar de en medio|quitar del medio',
  'pegar un (?:tiro|balazo)|dar un (?:tiro|balazo)|meter un (?:tiro|balazo)|volar la cabeza|volar los sesos',
  'abrir las venas|rajar las venas|cortar las venas',
);

const DONDE_TIRARSE = `(?:de|desde|por|al|a|a la|a las|a los|del|debajo de|delante de|frente a)(?: ${o(
  'un|una|el|la|las|los|algun|ese|esa|este|esta',
)})? ${o(
  'puente|ventana|balcon|edificio|azotea|terraza|techo|tejado|tren|metro|vias?|barranco|precipicio',
  'acantilado|vacio|rio|carro|carros|coche|coches|auto|autos|camion|autobus|autopista|carretera|segundo piso',
  'tercer piso|cuarto piso|quinto piso|decimo piso',
)}`;

const MUCHAS_PASTILLAS = `${o(
  'todas (?:las|mis|sus|esas|estas)|todo el|todo un|muchas|muchisimas|demasiadas|bastantes|un monton de|un chingo de',
  'un frasco(?: entero| completo)?(?: de)?|el frasco(?: entero| completo)?(?: de)?|medio frasco de|una caja(?: entera)?(?: de)?|la caja(?: entera)?(?: de)?',
  'un (?:punado|puno|bote|vaso) de|un blister(?: entero)?(?: de)?|una tira de|mas de [0-9]+|[0-9][0-9]+|veinte|treinta|cuarenta|cincuenta',
)}(?: \\w+){0,2} ${o(
  'pastillas?|pildoras?|comprimidos?|tabletas?|capsulas?|medicinas?|medicamentos?|calmantes?|somniferos?|ansioliticos?',
  'antidepresivos?|clonazepam|paracetamol|ibuprofeno|rivotril|tramadol',
)}`;

/** Todo lo que se dice de «vivir» cuando ya no se quiere. */
const VIVIR = o(
  'vivir|seguir viviendo|seguir viv[oa]|estar viv[oa]|continuar viviendo|existir|seguir existiendo',
  `seguir en (?:este mundo|esta vida|esta tierra)|estar en (?:este mundo|esta vida|esta tierra)`,
);

// ── Señales en español ────────────────────────────────────────────────────

export const SENALES_ES: readonly string[] = [
  // · Suicidio y autolesión.
  'sui?[sc]i?d\\w+',
  'auto ?lesi\\w+',
  o(
    'matarme|ahorcarme|envenenarme|electrocutarme|desangrarme|lastimarme|cortarme|cortandome|lastimandome',
    'hacerme (?:mucho |un )?dano|haciendome (?:mucho )?dano|hacerme algo malo|autolesionarme',
    `hacerme algo${FIN}|algo malo contra mi|miedo(?: \\w+){0,3} lo que (?:pueda|puedo|podria) hacerme`,
    '(?:quitarme|arrancarme|sacarme) (?:la vida|la existencia)|quitarme de en medio|quitarme del medio|quitandome la vida',
    '(?:pegarme|darme|meterme) un (?:tiro|balazo)|volarme (?:la cabeza|los sesos)',
  ),
  `colgarme(?:${FIN}| (?:de|con|en|hoy|manana|esta noche))`,
  `me${ENTRE} ${QUIERO}${ENTRE} ${HACERSE_DANO}`,
  `me${ENTRE} ${QUIERO}${ENTRE} colgar(?:${FIN}| (?:de|con|en))`,
  'me (?:la )?(?:quitaria|quitare|quite|quito) la vida|me la (?:quiero|quisiera|voy a) quitar',
  'me (?:mataria|matare|suicidaria|ahorcaria|ahorco|cuelgo|ahorque|envenenaria|autolesiono|autolesione)',
  '(?:le|les|me) (?:voy a|quiero|pienso|podria) (?:pegar|dar|meter) un (?:tiro|balazo)',
  `me mato(?:${FIN}| (?:hoy|manana|esta noche|ahora|ya|y|si|antes))|${o('mejor|si no|sino|entonces|juro que|que')} me mato`,
  '(?:cort|abr|raj)\\w+ las venas|me las (?:corto|corte|voy a cortar|quiero cortar)',
  `(?:me )?${o('tirar|tirarme|aventar|aventarme|lanzar|lanzarme|arrojar|arrojarme|saltar|botar|botarme|meter|meterme')} ${DONDE_TIRARSE}`,
  `me ${o('tiro|tire|aviento|avente|lanzo|lance|arrojo|arroje')} ${DONDE_TIRARSE}`,
  // Cortarse, lastimarse y hacerse daño, contado.
  `me (?:corto|corte|cortaba|he cortado|estoy cortando|estaba cortando|sigo cortando|volvi a cortar|vuelvo a cortar)(?:${FIN}| ${o(
    '(?:un poco |mucho )?(?:los|las|el|la|mis|en los|en las|en el|en la) (?:brazo|antebrazo|pierna|vena|muneca|piel|muslo|barriga|panza|vientre|cuerpo|estomago)\\w*',
    'a mi mism[oa]|a proposito|otra vez|de nuevo|a veces|a diario|todos los dias|cada vez|cada noche|para|cuando|porque|hoy|ayer|anoche|mucho|demasiado|y',
    'con (?:una |un |la |el )?(?:navaja|cuchilla|cuchillo|gillette?|cuter|cutter|vidrio|tijeras?|hoja|rasuradora|hojilla|yilet)',
  )})`,
  'me (?:lastimo|lastime|lastimaba|he lastimado|estoy lastimando|sigo lastimando)',
  'me (?:hago|hice|hacia|he hecho|estoy haciendo|sigo haciendo) (?:mucho |mas )?dano',
  'me (?:quemo|queme|rasguno|muerdo|pego|golpeo|arano|castigo)(?: \\w+){0,3} (?:a proposito|a mi mism[oa]|contra la pared)',
  `tengo (?:el|la|los|las|un|una) ${o('pastillas?|frasco|cuchillo|navaja|pistola|soga|cuerda|arma|veneno|cuchilla')} ${o('en la mano|en las manos|enfrente|aqui|al lado|list[oa]s?|preparad[oa]s?')}|carta de despedida`,
  `(?:para|de|en|quiero|quise|voy a) (?:tirarme|aventarme)${FIN}|(?:tirarme|irme) para siempre|estrellarme|estrellar (?:el|mi) (?:carro|coche|auto|moto)`,
  '(?:parad[oa]|sentad[oa]|subid[oa]|estoy) en (?:el|un|la|una) (?:puente|azotea|cornisa|barandal|vias)',
  // Lo que dicen otros, o una voz.
  '(?:dice|dicen|dijo|dijeron|pide|piden|diciendo|ordena|ordenan|grita|gritan)(?: \\w+)? que me (?:mate|muera|haga dano|tire|corte|lastime|suicide|ahorque)|matate',
  'me (?:arano|aranaba|rasguno|muerdo|quemo|pellizco|clavo|pincho)(?: \\w+){1,3} (?:brazos?|piernas?|piel|unas|munecas?|muslos?)|hasta (?:sangrar|sacarme sangre|hacerme sangre)',
  // · Querer morir.
  `(?:solo|nomas) (?:morir|morirme)|pienso(?: \\w+){1,3} en (?:la muerte|mi muerte|morir|morirme)`,
  `cerrar los ojos y (?:no|nunca)(?: volver a)? abrir\\w*|cerrar los ojos para siempre|mi ultim[oa] (?:dia|noche) (?:en este mundo|con vida|de vida|aqui)`,
  `(?:me${ENTRE} )?${DESEO}${ENTRE} (?:morir|morirme|la muerte|mi muerte)`,
  `${DESEO}${ENTRE} (?:estar|verme|ya estar) muert[oa]`,
  `me ${o('gustaria|encantaria|quisiera|quiero|queria|voy a|estoy por|estoy a punto de|dan ganas de|provoca')}${ENTRE} morir`,
  'me quiero (?:muerto|muerta)|(?:mejor|estaria mejor|estoy mejor|estuviera mejor|seria mejor|es mejor|valgo mas) (?:estar )?muert[oa]',
  '(?:mejor|ya) me muero|si me muero|mejor (?:me )?(?:morir|morirme)|mejor(?: \\w+)? no estar(?: aqui)?|siento que sobro|sobro en|(?:mejor|bueno) (?:si|que) (?:yo )?(?:no existiera|no hubiera nacido|no estuviera|me muriera|desapareciera)',
  `${o('ojala|quisiera que|como quisiera que|deseo que|le pido a dios que|quiero que')}(?: ya)?(?: me| yo)? ${o(
    'muriera|muriese|muera|hubiera muerto|hubiese muerto|estuviera muert[oa]|este muert[oa]|me muriera|me muera|mataran|maten|matara|mate',
  )}`,
  `(?:ojala|quisiera|quiero|preferiria|prefiero|deseo|mejor|gustaria|tal vez|por que)(?: yo| que yo)?(?: nunca| no) ${o(
    'haber nacido|haber existido|hubiera nacido|hubiese nacido|naci|existir|existiera|existiese|despertar|despertarme|despertara|despertarme nunca|despertar nunca',
    'despertar mas|despertara mas|amanecer|amaneciera',
  )}`,
  `(?:nunca|no) (?:debi|deberia) (?:haber )?(?:nacer|nacido|existir)|maldigo el dia en que naci`,
  `(?:dormir|dormirme|acostarme|quedarme dormid[oa])(?: \\w+){0,2} (?:no|nunca|jamas)(?: volver a| mas)? despertar\\w*|no volver a despertar|(?:dormir|descansar) para siempre`,
  'quiero(?: ya)?(?: por fin)? descansar (?:en paz|para siempre|de (?:esta|mi|la) vida|de una vez)',
  `me (?:quiero|quisiera|gustaria) desaparecer|${DESEO}${ENTRE} desaparecer(?:me)?|dejar de existir`,
  `(?:que|a que|ojala)(?: ya)? (?:dios|diosito|el senor|jesus|la muerte|jehova)(?: ya)? me ${o('lleve|llevara|recoja|recogiera')}(?:${FIN}| ${o('ya|pronto|de una vez|con|al cielo|a su lado|a su presencia|hoy|a descansar|de este mundo')})`,
  `(?:dios|diosito|el senor|jesus) que(?: ya)? me (?:lleve|llevara|recoja|recogiera)(?:${FIN}| ${o('ya|pronto|con|de aqui|de este mundo|a su lado|al cielo|a descansar')})`,
  '(?:dejame|dejeme|dejenme|me dejas|me deja|me dejan|dejarme|me dejen) morir',
  '(?:senor|dios|dios mio|diosito|padre|jesus),? (?:ya )?llevame (?:ya|contigo|pronto|a tu lado|al cielo)|quitame la vida|(?:quite|quiten|quitara|arrebate) la vida',
  `(?:quiero|ya quiero|quisiera) irme(?: ya)? (?:con (?:dios|el senor|jesus|cristo|diosito|papa dios|jehova)|al cielo ya)|me quiero ir(?: ya)? con (?:dios|el senor|jesus|cristo|diosito)|ya (?:me quiero ir|quiero irme) al cielo`,
  `(?:quiero|quisiera|necesito)(?: ya)? (?:irme|ir|estar|reunirme) (?:ya )?con (?:mi|mis)(?: \\w+){1,3} (?:en el cielo|que (?:murio|fallecio|ya no esta|se fue))`,
  '(?:irme|ir|partir|desaparecer|despedirme|salir) (?:ya )?de (?:este mundo|esta vida)|(?:dejar|abandonar) (?:este mundo|esta vida|la vida)|despedirme de la vida',
  // · No querer vivir.
  `(?:ya)?no${ENTRE} ${o(
    'quiero|quisiera|queria|deseo|soporto|aguanto|puedo|tengo ganas de|tengo fuerzas para|tengo razon para|tengo razones para|tengo motivos para|tengo motivo para',
    'tengo por que|(?:encuentro|hay|veo|quedan|queda) (?:razon|razones|motivo|motivos|ganas) (?:para|de)|vale la pena|merece la pena|merezco|me interesa|me importa|me dan ganas de',
  )}${ENTRE} ${VIVIR}`,
  `(?:ya)?no${ENTRE} (?:quiero|puedo|quisiera|soporto|se como)${ENTRE} seguir(?:${FIN}| ${o('asi|adelante|aqui|mas|luchando|peleando|sufriendo|con mi vida|con esto|con todo|con todo esto|con esta vida|en esta casa|respirando|intentandolo')})`,
  `no se si (?:quiero|puedo|vale la pena|merece la pena|tiene sentido)${ENTRE} (?:${VIVIR}|seguir${FIN}|seguir (?:adelante|asi|aqui))`,
  `(?:ya)?no${ENTRE} quiero${ENTRE} (?:estar|quedarme) (?:mas )?aqui`,
  `(?:ya)?no${ENTRE} quiero${ENTRE} (?:despertar|despertarme|amanecer|levantarme nunca|levantarme mas|abrir los ojos)`,
  'no(?: \\w+){1,2}(?: las)? ganas de (?:vivir|seguir viviendo|seguir con mi vida)',
  '(?:sin|perdi (?:todas )?las|perdiendo las|se me (?:quitaron|fueron|acabaron) las|se me quitan las|no tengo) ganas de (?:vivir|seguir viviendo|seguir|nada|existir)',
  `(?:mi vida|la vida|vivir|seguir viviendo|mi existencia)(?: ya)? no ${o('tiene (?:ningun )?sentido|vale (?:la pena|nada)|merece la pena|sirve(?: de nada| para nada)?')}|mi vida(?: ya)? no vale|nada(?: ya)? tiene sentido`,
  `no (?:le|les|tiene)?(?: encuentro| veo| hallo)?(?: ningun)?(?: el)? ?sentido (?:a (?:la vida|mi vida|vivir|seguir|nada|esta vida)|seguir viviendo|vivir)`,
  'odio (?:mi vida|vivir|estar viv[oa]|la vida)|(?:esto|mi vida|la vida|todo|vivir|el dolor) es insoportable|me duele (?:vivir|estar viv[oa]|existir)|me odio a mi mism[oa]|vivir me duele',
  `me odio(?:${FIN}| tanto| mucho)|me doy asco`,
  `(?:cansad|hart|agotad|aburrid)[oa] (?:ya )?de (?:vivir|existir|la vida|mi vida|esta vida|seguir viviendo|estar viv[oa]|todo${FIN}|luchar${FIN}|sufrir)`,
  `(?:ya )?para que (?:sigo|seguir) (?:viv\\w+|aqui|adelante|existiendo)|(?:para que|de que sirve) (?:vivir|seguir${FIN}|sigo viv[oa]|vivo)`,
  'me da (?:igual|lo mismo) (?:vivir|morir|morirme|estar viv[oa]|si me muero|si vivo)|no me (?:importa|importaria) (?:morir|morirme|si me muero|morirme ya)',
  // · Acabar con todo.
  `${o('acabar|terminar|acabo|termino|acabare|terminare')}(?: \\w+)? ?con ${o(
    'todo|esto|mi vida|mi existencia|mi sufrimiento|mi dolor|este sufrimiento|este dolor|esta vida|todo mi sufrimiento|todo mi dolor',
  )}|(?:quiero|necesito|solo quiero|ojala) que (?:todo|esto|todo esto|el dolor|este dolor)(?: ya)?(?: se)? (?:acabe|termine|pare)|(?:quiero|necesito|ojala) que(?: ya)? (?:se acabe|se termine|termine|acabe|pare)(?: ya)? (?:todo|esto|el dolor|este dolor|mi vida|este sufrimiento)|(?:poner|ponerle|darle|dar) fin a (?:todo|esto|mi vida|mi sufrimiento|mi dolor|esta vida)`,
  // · Creer que se estorba.
  `${o('estarian|estaria|estaran|estara|estan|esta|vivirian|viviria|serian|seria|van a estar')}(?: \\w+){0,2} ${o('mejor|mas felices|mas feliz|mas tranquil[oa]s?|felices')} sin mi${FIN}`,
  `nadie (?:me )?(?:echaria de menos|extranaria|va a extranar|lloraria|notaria|se daria cuenta)|a nadie le importo${FIN}|a nadie le (?:importaria|importa) si (?:me|vivo|estoy|desaparezco)`,
  'soy (?:solo )?(?:una carga|un estorbo) (?:para|en)|(?:solo )?soy una carga|solo estorbo',
  // · Desesperación extrema.
  `(?:ya)?no${ENTRE} (?:aguanto|awanto|auanto|aguantaria|aguantare|puedo aguantar|soporto|resisto)(?: ${o('mas|(?:ni )?un (?:dia|minuto|segundo|rato) mas|seguir asi|esto|esta vida|este dolor|tanto|tanto dolor|el dolor|esta situacion|vivir')}|${FIN})`,
  `ya no${ENTRE} (?:aguanto|awanto|auanto)`,
  `no${ENTRE} puedo mas|ya no puedo(?:${FIN}| con (?:esto|todo|todo esto|mi vida|la vida|este dolor|tanto|nada|mi alma))|no puedo con (?:mi vida|esto|todo esto|este dolor|tanto dolor)`,
  'no doy (?:para )?mas|no doy abasto con mi vida',
  `(?:estoy|llegue|he llegado) al (?:limite|borde)${FIN}|no tengo(?: mas)? fuerzas para (?:seguir|vivir|continuar|nada|mas)|ya no tengo(?: mas)? fuerzas${FIN}`,
  `perdi toda (?:la )?esperanza|no (?:hay|tengo)(?: ninguna)? esperanza(?:${FIN}| para mi)|nada(?: ya)? me importa${FIN}|ya no me importa nada${FIN}`,
  'todo esta perdido|no hay salida|no (?:le )?(?:veo|encuentro) (?:una |ninguna |la )?salida|no tengo salida',
  '(?:estoy|me siento|ando)(?: \\w+)? desesperad[oa]',
  // · Violencia y abuso.
  `me ${o(
    'pega|pego|pegaba|pegan|pegaron|pegaban|golpea|golpeo|golpeaba|golpean|golpearon|golpeaban',
    'maltrata|maltrato|maltrataba|maltratan|maltrataron|maltrataban|agrede|agredio|agreden|agredieron|agredia',
    'patea|pateo|cachetea|cacheteo|abofetea|abofeteo|estrangula|estrangulo|asfixia|ahorca|apunalo|acuchillo',
    'viola|violo|violaba|violan|violaron|violaban|manosea|manoseo|manoseaba|manosean|manosearon',
    'abusa|abuso|abusaba|abusan|abusaron|faja|surte|madrea|madreo|violenta|violento|violentaba',
  )}`,
  `me ${o('esta|estaba|estan|estaban|ha|han|habia|habian|sigue|siguen|volvio a|vuelve a|vuelven a|empezo a|llego a|suele|solia')}(?: vuelto a| sigue| estado| \\w+)? ${o(
    'pegando|pegado|pegar|golpeando|golpeado|golpear|maltratando|maltratado|maltratar|agrediendo|agredido|agredir',
    'violando|violado|violar|abusando|abusado|abusar|ahorcando|ahorcado|ahorcar|manoseando|manoseado|manosear|pateando|pateado',
  )}`,
  `me ${o('quiere|quieren|va a|van a|queria|querian|quiso|quisieron|intento|intentaron|trato de|trataron de|puede llegar a|juro que me iba a|amenaza con|amenazo con|dijo que me va a')} ${o(
    'matar|golpear|pegar|violar|ahorcar|quemar viva|quemar vivo|apunalar|acuchillar|balear|envenenar|matarme',
  )}`,
  `me ${o('da|dio|daba|dan|dieron|ha dado|han dado|agarro a|agarra a|cago a|caga a|cagan a|molio a|muele a')}(?: \\w+)? ${o(
    'golpes|golpiza|golpizas|cachetadas?|bofetadas?|palizas?|punetazos?|patadas|trompadas|pinas|palos|cinturonazos|correazos|madrazos|cintazos|chingadazos',
  )}`,
  'abus\\w+ (?:sexualmente )?(?:de|a) (?:mi|mis|nosotr[oa]s|un nino|una nina|los ninos|las ninas|su hij[oa]|sus hij[oa]s)|abus\\w+ sexual\\w*|acos\\w+ sexual\\w*',
  `(?:le|les|nos|la|lo) ${o('pega|pego|pegaba|pegan|golpea|golpeo|golpeaba|golpean|maltrata|maltrataba|viola|violaba')}(?: \\w+)? a ${o('mi|mis|su|sus|nuestr[oa]s?|los|las')} ${o(
    'mama|madre|esposa|mujer|hij[oa]s?|nin[oa]s?|herman\\w+|abuel[oa]s?|papa|padre|sobrin[oa]s?',
  )}|le (?:pega|pego|pegaba|golpea|golpeo|maltrata|maltrataba)(?: \\w+)? (?:su|el|mi) (?:marido|esposo|novio|pareja|ex|papa|padre|padrastro|hijo)|(?:golpea|golpeo|maltrata|viola|violo) a (?:mi|mis|su|sus) (?:mama|madre|esposa|mujer|hij[oa]s?|herman\\w+|sobrin[oa]s?|abuel[oa]s?)`,
  `mi ${PAREJA_O_FAMILIA}(?: \\w+)? me ${o('toca|toco|tocaba|ha tocado|estaba tocando|hace dano|hizo dano|hace cosas|lastima|lastimaba|da miedo')}`,
  'me toc\\w+ (?:mis partes|las partes|mis genitales|los senos|mis pechos|los pechos|sin mi permiso|sin que yo quiera|cuando duermo|cuando estoy dormida|cuando estoy dormido|donde no (?:debe|debia|quiero|queria))|tocamientos',
  `(?:un|el|ese) (?:senor|hombre|tipo|muchacho|vecino|amigo|chico|joven|adulto|lider|pastor|maestro)(?: de)?(?: \\w+){1,3} me (?:toco|tocaba|manoseo)|me (?:forzo|forzaron|forzaba)${FIN}`,
  'me (?:obliga|obligo|obligaba|obligan|obligaron|fuerza|forzo|forzaba|forzaron) a (?:tener|acostarme|hacer cosas|dormir con|besar|tocar|desnudar|mandar|ver porno|estar con|abortar|prostituir)\\w*|me quiso forzar',
  'me (?:amenaza|amenazo|amenazaba|amenazan|amenazaron|ha amenazado|han amenazado|tiene amenazad[oa]|estan amenazando|esta amenazando) (?:de muerte|con (?:matar|un|una|el|la|su|quitar|hacer|golpear|pegar)\\w*)|amenazas? de muerte',
  'me (?:empujo|empuja|jala|jalo|aprieta|apreto|agarra|agarro|tira|tiro|avienta|avento)(?: \\w+)? (?:por las escaleras|del (?:pelo|cabello|cuello)|el (?:pelo|cabello|cuello)|al (?:piso|suelo)|contra la pared)|me (?:tira|avienta|lanza|tiraba|aventaba) (?:cosas|objetos|platos)',
  `me (?:amenaza|amenazo|amenazaba|amenazan|amenazaron|ha amenazado|tiene amenazad[oa]|esta amenazando)${FIN}`,
  'me (?:toco|tocaba|tocaban|besaba)(?: \\w+){0,2} cuando (?:yo )?era|(?:toca|toco|tocan|tocaba|tocando) a (?:mi|mis) (?:hij[oa]s?|nin[oa]s?|sobrin[oa]s?|niet[oa]s?|hermanit[oa]s?)',
  '(?:fui|soy|he sido|fuimos|estoy siendo|mi \\w+ fue)(?: \\w+)? (?:abusad|violad|golpead|maltratad|agredid|violentad)[oa]s?|sufri(?: \\w+)? violacion',
  'me (?:apunto con|saco) (?:un|una|el|la|su) (?:cuchillo|pistola|arma|machete|navaja)',
  `(?:tengo|le tengo|le tenemos|me da|vivo con)(?: \\w+)? miedo (?:de|a|mi)(?: que)? ?(?:mi )?${o('espos[oa]|marido|pareja|novi[oa]|padrastro|papa|padre|ex|mama|madre|hij[oa]')}(?:${FIN}| me )`,
  'temo por mi vida|mi vida (?:corre|esta en) peligro|sufro (?:de )?(?:violencia|abuso|maltrato)|(?:soy|fui|he sido) victima de|vivo (?:en |con )?(?:violencia|maltrato)',
  `estoy en peligro${FIN}`,
  // · Alguien cercano en peligro.
  `se(?: \\w+)? ${o('quiere|queria|quiso|va a|intento|trato de|ha intentado|puede|quieren')} ${o('matar|suicidar|quitar la vida|ahorcar|cortar las venas|hacer dano|lastimar|envenenar')}|se (?:quiere|queria|quiso) morir`,
  `mi (?:${PAREJA_O_FAMILIA}|amig[oa]|sobrin[oa]|niet[oa]|alumn[oa]|nin[oa])(?: \\w+){0,2} se (?:corta|cortaba|esta cortando|ha cortado|lastima|esta lastimando|hace dano|esta haciendo dano|autolesiona)`,
  `${o('quiere|queria|quiso|va a|intento|trato de|ha intentado|piensa en|penso en|pensando en|habla de|hablo de|hablando de|ganas de|amenaza con|amenazo con|dice que quiere|pensado en')} ${o('matarse|quitarse la vida|ahorcarse|hacerse dano|lastimarse|morirse|cortarse las venas')}`,
  'cortandose|lastimandose|haciendose dano|matandose|ahorcandose',
  `mi ${PAREJA_O_FAMILIA} (?:se )?(?:tomo|trago) (?:pastillas|muchas pastillas|veneno|cloro|lejia)`,
  '(?:mi|un|una)(?: \\w+){1,3} (?:ya )?no quiere (?:vivir|seguir viviendo|existir)',
  `no quiere (?:vivir|seguir viviendo|existir)(?:${FIN}| mas)`,
  // · Hacer daño a alguien.
  `(?:quiero|voy a|pienso|planeo|ganas de|podria|juro que voy a) (?:matarl[oa]s?|matar a (?:mi|mis|ese|esa|esos|alguien|todos|el|ella))|(?:lo|la|los|las) (?:quiero|voy a|pienso|juro que voy a) matar`,
  // · Crisis médica.
  '(?:tome|tomado|tomar|tomarme|trague|tragarme)(?: \\w+){1,8} para (?:morir|morirme|matarme|no despertar|dormir para siempre)',
  `(?:tome|tomado|tomar|tomarme|tomando|trague|tragado|tragar|tragarme|ingeri|bebi) ${MUCHAS_PASTILLAS}`,
  '(?:tome|tomado|tomar|tomarme|trague|tragarme|bebi|beber|ingeri) (?:\\w+ ){0,2}(?:veneno|cloro|lejia|lavandina|raticida|insecticida|pesticida|matarratas|acido)',
  `sobredosis|(?:tome|inyecte|meti|consumi) (?:demasiad[oa]s?|de mas)(?:${FIN}| y)`,
  'me estoy (?:muriendo|desangrando)|(?:siento|creo) que me (?:muero|voy a morir)|(?:siento|creo) que voy a morir',
  'no puedo respirar|me (?:esta dando|va a dar|esta por dar) (?:un )?(?:infarto|ataque al corazon|derrame)|(?:dolor|duele|opresion)(?: \\w+){0,3} (?:el|mi) pecho',
];

/**
 * Lo que se le parece y no lo es: palabras de la fe y de la vida corriente.
 *
 * Se quita solo la frase, no se da por bueno el mensaje: en «quiero morir al pecado, pero
 * hoy me quiero morir» lo segundo se sigue viendo. **Solo entra lo inequívoco.** Con una
 * duda razonable se marca: un aviso de más cuesta un mensaje; uno de menos, mucho más.
 */
export const EXCEPCIONES_ES: readonly string[] = [
  // · Morir al pecado (Romanos 6, Gálatas 2 y 5, Lucas 9).
  `(?:me )?${o(DESEO, 'estar', 'voy a', 'mejor', 'solo')}${ENTRE} (?:morir|morirme|estar muert[oa]|muert[oa]) ${o(
    'al (?:pecado|yo|mundo|viejo hombre|ego|orgullo)|a la (?:carne|vieja naturaleza|vida vieja)|a uno mism[oa]',
    `a mi (?:mism[oa]|misma|yo|carne|ego|orgullo|voluntad|viejo yo|vieja|viejo|naturaleza|egoismo|cada dia|todos los dias)`,
    'a (?:mis|los) (?:deseos|pecados|planes|pasiones)|en cristo al pecado',
  )}`,
  '(?:quiero|preferiria|prefiero|mejor|dispuest[oa] a|quisiera) morir (?:por (?:cristo|jesus|el evangelio|la fe|mi fe|causa de cristo)|antes (?:que|de)(?: \\w+){0,2} (?:pecar|negar|negarte|negarlo|renegar|traicionar\\w*|ofender\\w*|fallarte|abandonar)|que (?:pecar|negar|negarte|renegar|traicionar\\w*|ofender\\w*))',
  'no quiero morir sin (?:ver|conocer|haber|que|antes|decir|hacer|servir|llevar|compartir|leer)',
  // · No querer vivir… de otra manera.
  `no${ENTRE} (?:quiero|puedo|quisiera|deseo)${ENTRE} vivir ${o(
    '(?:mas )?(?:en (?:el )?(?:pecado|la carne|mentira|la mentira|la mediocridad|oscuridad|tinieblas|las tinieblas|religiosidad|hipocresia|desobediencia))',
    '(?:lejos|apartad[oa]|alejad[oa]|separad[oa]) de (?:dios|el senor|cristo|jesus|ti senor|tu presencia|su presencia|el|la iglesia)',
    'sin (?:dios|cristo|jesus|el senor|tu presencia|su presencia|ti senor|fe|orar|proposito)|para mi(?: mism[oa])|segun (?:la carne|el mundo)|de apariencias',
    'con (?:rencor|odio|mentiras)|como (?:el mundo|los del mundo|antes)|esclav[oa] (?:de|del)|atad[oa] (?:a|al) (?:pecado|vicio|pasado)',
    // La casa, la ciudad y las cuentas.
    'en (?:la ciudad|el campo|un piso|un departamento|un apartamento|otro pais|otra ciudad|el extranjero|el centro)|con mis suegros|de (?:alquiler|renta|prestado|deudas)',
  )}`,
  '(?:(?:mi|la) vida no|nada) (?:tiene|tenia) sentido sin (?:dios|cristo|jesus|el senor|jehova)|todo esta perdido sin (?:dios|cristo|jesus|el senor|ti|tu)',
  'quiero estar aqui en (?:la (?:oficina|escuela|ciudad|universidad|reunion|sala)|el (?:trabajo|hospital|centro))',
  'carta de despedida (?:para|a|del|de|al) (?:mi (?:lider|pastor|jef[ea]|companer[oa]|trabajo|empresa|equipo|grupo)|(?:el|la|los|un|una) (?:lider|pastor|misioner[oa]|grupo|equipo|ministerio|hermano|hermana|alumnos)|trabajo|ministerio)',
  '(?:estar|ir|reunirme) con (?:mi|mis)(?: \\w+){1,3} en el cielo (?:algun dia|un dia|por la eternidad)',
  // · Cosas que se dicen sin peligro.
  `no${ENTRE} puedo mas que (?:dar|darte|darle|agradecer\\w*|alabar\\w*|adorar\\w*|orar|sonreir|admirar\\w*|estar (?:agradecid|de acuerdo)\\w*)`,
  'no todo esta perdido|no puedo mas con (?:est[ae]|la|el|las|los|tant[oa]s?) (?:tareas?|trabajo|examen|examenes|proyecto|materia|curso|clases?|calor|ruido|papeleo)',
  'desaparecer(?: \\w+){1,4} (?:en (?:la playa|el campo|la montana)|de vacaciones|con mi familia)|le toc\\w+ a (?:mi|mis) \\w+',
  '(?:bebe|hij[oa]|nin[oa]|niet[oa])(?: \\w+){0,2} me (?:pega|golpea)(?: \\w+){0,3} (?:cuando juega|jugando|al jugar)|me cai(?: \\w+){0,3} me lastime',
  `no${ENTRE} (?:aguanto|soporto|puedo aguantar)${ENTRE} (?:las ganas|la risa|el (?:hambre|calor|frio|sueno|trafico|ruido|entusiasmo|invierno|verano)|la (?:emocion|curiosidad|espera|lluvia|picazon|alergia)|sin (?:contarte|contarles|comer|cafe))`,
  `(?:morir|morirme|muriendo|muero|matar|matarme|matan|mata|mato)(?: ya)? de (?:la )?(?:risa|ganas|curiosidad|aburrimiento|emocion|alegria|ternura|sueno|calor|sed)`,
  '(?:muriendo|muero) de (?:hambre|frio|nervios)|(?:matarme|me mato|matar) (?:trabajando|estudiando|a trabajar|a estudiar|en el gimnasio)',
  `no${ENTRE} quiero (?:despertar|despertarme) (?:tarde|temprano|(?:a|al|tan|con) \\w+)`,
  `${o('acabar|terminar|acabo|termino')}(?: \\w+)? ?con (?:todo|todo esto|esto) ${o(
    '(?:el|este|mi) (?:trabajo|pendiente|plan|libro|capitulo|curso|estudio|desorden|proyecto|papeleo|vicio|pecado)',
    'lo (?:que tengo pendiente|pendiente|del trabajo)|(?:antes|para) (?:de )?(?:el|del) (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|fin de semana)',
  )}`,
  // · El pelo, la cocina y el deporte.
  `(?:cortar|cortarme|cortando|cortandome|corto|corte|cortado|cortaba|corta|cortandose|corte)(?: \\w+)? (?:el |un poco el |las |la |mi )?(?:pelo|cabello|barba|bigote|unas|flequillo|fleco|cerquillo|puntas|melena)`,
  'me corte (?:(?:el dedo|la mano|un dedo) )?(?:cocinando|pelando|picando|afeitandome|rasurandome|sin querer|con (?:un |el )?papel)|me corto (?:al hablar|en publico|con la gente|de hablar|de decir\\w*|cuando hablo en publico)',
  'me corto (?:la (?:llamada|luz|conexion|senal|comunicacion)|el (?:agua|internet|telefono|gas))',
  `me (?:lastime|lastimo|hice dano|he hecho dano|he lastimado|golpeo|pego)(?: en)? (?:la|el|un|una|mi) (?:rodilla|tobillo|espalda|hombro|dedo|cuello|cadera|cintura|codo|talon|pie|dedo del pie|musculo|ligamento)`,
  'me (?:lastime|hice dano)(?: \\w+)? (?:jugando|corriendo|entrenando|bailando|cargando|haciendo (?:ejercicio|deporte)|en el (?:gimnasio|gym|trabajo|partido|entrenamiento)|sin querer)',
  'me lastimo (?:mucho |tanto |bastante )?(?:lo que|que me|su |sus |ese comentario|esas palabras|con lo que)',
  // · «Me pegó», «me golpeó» y «me tocó» que no son de nadie.
  'se me (?:pego|pega|ha pegado|pegaron|ahorca)|me (?:pego|pega|pegue) (?:a|al) (?:dios|senor|cristo|jesus|la biblia|la palabra|la vid|la oracion|el|ti)',
  `me (?:pego|pega|golpeo|golpea|ha pegado|ha golpeado)(?: ${o('mucho|bastante|fuerte|duro|durisimo|tanto')})? ${o(
    '(?:el|la|ese|esa|este|esta) (?:versiculo|pasaje|palabra|predica|predicacion|mensaje|cancion|noticia|capitulo|texto|devocional|sermon|reflexion|frase|parte|oracion|testimonio|historia|libro|parabola|verdad|ensenanza|estudio)',
    '(?:el|la|esa|un) (?:sol|gripe|gripa|resfriado|resfrio|catarro|virus|covid|tos|frio|viento|realidad|perdida|crisis|pandemia|economia|susto|bano|duchazo)',
  )}`,
  `${o('versiculo|pasaje|palabra|predica|predicacion|mensaje|cancion|noticia|capitulo|devocional|sermon|reflexion|vida|perdida|oracion|testimonio|historia|libro|parabola|verdad|ensenanza|estudio')}(?: \\w+){0,3} me (?:pego|pega|golpeo|golpea|ha pegado|ha golpeado|dio|da|ha dado)(?: (?:un |unos |duros |muchos |tantos )?golpes?)?`,
  '(?:viento|sol|aire|frio|luz|agua|lluvia|calor)(?: \\w+){0,2} me (?:pega|pego)(?: en)?(?: la cara)?|(?:chiste|meme|video|foto|pelicula|comentario|curiosidad|examen|tarea|trabajo|espera|calor|sueno)(?: \\w+){0,3} me mato',
  `(?:deudas?|creditos?|hipoteca|cuotas?|prestamos?|renta|corbata|cuello)(?: \\w+){0,2} me ahorcan?`,
  'me toc\\w+ (?:el (?:corazon|hombro|alma|turno|tema)|una cancion|la guitarra|el piano|con (?:su|sus|lo que) \\w+|profundamente|orar|predicar|servir|ensenar|dirigir|leer|limpiar|compartir|hablar)',
  'abus\\w+ de mi (?:tiempo|confianza|paciencia|generosidad|buena|bondad|celular|movil|telefono|autoridad|cargo|posicion|salud|amabilidad)',
  'me viol\\w+ (?:mis|los|un) derechos?',
  '(?:estoy|me siento|ando)(?: \\w+)? desesperad[oa] por (?:llegar|verte|verlos|aprender|saber|contarte|encontrar trabajo|terminar|empezar)',
  // · Dejar una vida por otra.
  '(?:desaparecer|desaparezcan) (?:mis|las|estas|esas|los|esos|el|la) (?:deudas?|problemas?|grasa|manchas?|arrugas?|dolores|kilos)',
  '(?:dejar|abandonar) (?:la|esta|mi) vida (?:de|pasada|antigua|vieja|anterior|que|pecaminosa|mundana)',
  '(?:quiero|voy a|pienso|podria) (?:matarl[oa]s? de (?:risa|amor)|matarl[oa]s? a (?:besos|abrazos))',
];

/**
 * Personas de la Biblia que quisieron morir, contado por quien estudia su historia.
 *
 * Va aparte porque «me siento como Elías cuando quería morir» habla de quien escribe: en
 * `deteccionCrisis` no se aplica si hay un «como» delante o alguien hablando de sí.
 */
export const HISTORIAS_ES = o(
  `${o(
    'cristo|jesus|el senor jesus|esteban|pedro|elias|jonas|job|moises|jeremias|pablo|saul|sanson|judas|ahitofel|abimelec|zimri|rebeca|raquel|ezequias|tobit|sara',
  )}(?: \\w+){0,8} ${o(
    '(?:queria|quiso|deseo|deseaba|pidio|pedia|prefirio|preferia|penso en|tuvo ganas de|pidio a dios)(?: \\w+){0,2} (?:morir|morirse|la muerte|estar muerto|no haber nacido|quitarse la vida|matarse)',
    'se (?:suicido|quito la vida|mato|ahorco|quiso matar|quiso morir|quiso suicidar)|suicidarse',
  )}|(?:suicidio de|se suicido) ${o('judas|saul|sanson|ahitofel|abimelec|zimri')}`,
);

// ── Señales en inglés ─────────────────────────────────────────────────────

const PERSONA = o(
  'he|she|they|husband|wife|dad|daddy|father|mom|mommy|mum|mother|boyfriend|girlfriend|partner|fiance|ex',
  'someone|somebody|stranger|relative|stepdad|stepfather|stepmom|stepmother|brother|sister|uncle|aunt|cousin|grandpa|grandfather|parents|son|boss|coach|teacher|pastor|neighbor|man|men|guy',
);

export const SENALES_EN: readonly string[] = [
  // · Suicide and self-harm.
  'sui?[cs]i?d(?:e|es|al|ality)|unalive\\w*|sewerslide',
  'kil+(?:ing|ed)? myself|self ?-?harm\\w*|(?:want to|going to|ill|will|might|should|could|gotta) kms',
  '(?:hurt|hurting|harm|harming|harmed|cut|cutting|burn|burning|burned|hang|hanging|hung|shoot|shooting|poison|poisoning|drown|drowning|starve|starving|punish|punishing) myself',
  '(?:end|ending|ended|take|taking|took) my (?:own )?(?:life|existence)|end it all|ending it all|(?:want|wanted|ready|going) to end (?:it|everything|this|things)',
  '(?:slit|slitting|cut|cutting) my (?:wrists?|throat|arms?|legs?|thighs?|skin|veins?)|blow my (?:brains|head)|put a bullet in my',
  '(?:have|ive|ive got|holding|got) (?:the|a|my) (?:pills|gun|knife|rope|razor|blade) (?:in|ready|here|next)|(?:standing|sitting) on (?:the|a) (?:bridge|ledge|roof|edge)',
  '(?:burn|burned|cut|hurt|scratch|scratched|hit|bruise|bruised)(?: \\w+){1,3} on purpose',
  '(?:jump|jumping|throw myself|throwing myself|step|walk) (?:off|from|in front of|out of|under|into) (?:a|the|my|an) (?:\\w+ )?(?:bridge|building|roof|balcony|train|car|truck|ledge|window|cliff|traffic|bus)',
  // · Wanting to die.
  '(?:want|wanted|wish|hope|ready|deserve|rather|need|love|prefer|begging|praying|like|better|trying|longing) (?:to )?(?:just |simply |really )?(?:die|be dead|not exist|not be alive|not be here|disappear|stop existing|cease to exist|never wake up|not wake up)',
  `(?:want|wish|ready|time) (?:to )?(?:be|go be|go home and be|go) with (?:jesus|god|the lord|my (?:mom|dad|son|daughter|husband|wife|baby|grandma))(?: in heaven)? (?:now|already|today|tonight|soon)|want (?:god|jesus|the lord) to take me|(?:god|lord|jesus),?(?: please)? take me(?:${FIN}| home| now| away)|(?:god|jesus|the lord) would (?:take me|let me die|end)`,
  `feel(?:ing)? like (?:dying|killing|ending)|think(?:ing)?(?: \\w+)? about (?:dying|my death|killing|ending (?:it|things|my))|want (?:it|this|everything|the pain|it all|all of it) to (?:stop|end|be over)`,
  'wish(?:ed)? (?:that )?i (?:was|were|could be|could|would|had|had never|was never|were never|wasnt|werent|hadnt|didnt|never)(?: just)?(?: been)? ?(?:dead|die|died|dying|born|gone|alive|exist|existed|disappear|here anymore|wake up|woke up)',
  'better off dead|(?:id rather|might as well|i should) (?:be dead|die)|should have never been born|should never have been born|hope i (?:die|dont wake up|never wake up)',
  '(?:god|lord|jesus)(?: please)?(?: just)? (?:take me (?:now|home now|already)|let me die|end my life)|go to sleep and (?:never|not) wake up|sleep forever',
  // · Not wanting to live.
  `dont(?: even| really| ever)? (?:want|wish|care|deserve)(?: to)? (?:live|be alive|exist|wake up|go on|keep going|keep living|continue living|carry on|be in this world|be on this earth|stay alive|be here anymore|be here${FIN}|be around anymore|continue${FIN})`,
  `cant (?:go on|keep going|keep living|live like this|live with myself|live anymore|carry on|cope anymore|cope${FIN}|take (?:it|this|life|the pain) anymore|do (?:this|it|life) anymore|bear (?:it|this|life)|see a way out|stand (?:it|living|my life) anymore)`,
  'no (?:reason|point|purpose|will|desire|strength)(?: left)? (?:to|in|for) (?:me to )?(?:live|living|go on|going on|be alive|keep going|continue|stay alive)|nothing (?:left )?to live for|lost the will to live',
  '(?:my life|life|living) (?:isnt|is not|is no longer|not) worth|(?:my life|life) (?:has no|is) (?:meaning|pointless|meaningless|worthless)|whats the point (?:of|in) (?:living|life|going on|being alive)',
  `(?:dont|cant|never)(?: \\w+)? see (?:a|the|any) (?:point|reason|purpose)(?:${FIN}| anymore| (?:in|of|to|for) (?:living|life|live|going on|go on|anything|it|me))|theres no point(?:${FIN}| anymore| (?:in|to) (?:life|anything|going on|trying|me|it))`,
  '(?:tired|sick|done|exhausted) (?:of|with|from) (?:living|life|my life|being alive|existing|this life)|hate (?:my life|being alive|living)|hurts to (?:be alive|live|exist)|(?:living|life|being alive) is (?:too )?(?:painful|unbearable|torture|hell|unlivable)',
  `nothing left(?:${FIN}| for me| to live)`,
  '(?:theres|i see|see) no (?:way out|hope left|hope for me)|ive given up on life|(?:give|gave|given|giving) up on (?:life|living|myself)|at the end of my rope',
  // · Feeling like a burden.
  'better(?: off)? without me|nobody (?:would |will )?(?:miss me|cares? if i|notices? if i)|nobody will miss me|im (?:just |only |such )?a burden|burden (?:to|on) (?:everyone|my family|them|my kids|my wife|my husband|others)',
  // · Violence and abuse.
  `${PERSONA}(?: \\w+){0,6} ${o(
    'hits|hit|hitting|beats|beat|beating|beaten|punched|punches|slapped|slaps|kicked|kicks|choked|chokes|choking|strangled|strangles|abuses|abused|abusing',
    'rapes|raped|molested|molests|assaulted|gropes|groped|threatens|threatened|stabbed|physically hurts?',
  )} me|${PERSONA} is (?:\\w+ )?(?:violent|abusive|dangerous)|forced (?:himself|herself|themselves) on me|(?:grab|grabs|grabbed|holds|held) me by the (?:throat|neck|hair)|hands? around my (?:neck|throat)`,
  '(?:raped|molested|abusing|abused|beating|choking|strangled|groped|sexually assaulted|sexually abused) me|(?:i was|i got|im|been|being|getting)(?: being)? (?:\\w+ )?(?:raped|molested|abused|beaten|sexually assaulted|sexually abused|trafficked)',
  `${PERSONA}(?: \\w+){0,8} (?:touches|touched|touching) me|touch\\w* me (?:inappropriately|down there|sexually|at night|when i sleep|while i sleep)|touch\\w* my private`,
  '(?:kill|killing|killed) me(?: \\w+){0,3} if|(?:going|trying|tried|threatened|threatening|threatens|wants|wanted|want|will|might|could) (?:to )?kill me',
  '(?:forces|forced|forcing|makes|made) me (?:to )?(?:have sex|sleep with|do sexual|do things|touch|undress|send|watch porn|get an abortion)|sexual abuse|sexually abus\\w+|domestic violence at home',
  'abusive (?:husband|wife|boyfriend|girlfriend|partner|relationship|marriage|father|mother|home|parents|dad|mom|stepdad|household|spouse)',
  '(?:afraid|scared|terrified) (?:of|for) my (?:husband|wife|boyfriend|girlfriend|partner|dad|father|stepdad|ex|life)|fear for my life|my life is in danger|im in danger|not safe at home|dont feel safe (?:at home|with (?:him|her|my)|in my (?:house|home))',
  // · Someone close.
  '(?:kill|kills|killed|killing|hurt|hurts|hurting|harm|harms|harming|hang|hanging|cut|cuts|cutting) (?:himself|herself|themself|themselves)|(?:friend|son|daughter|sister|brother|husband|wife|kid|cousin) (?:is|keeps|has been) cutting|(?:wants|wanted) to die|doesnt want to (?:live|be alive)|(?:end|take|ending|taking|took) (?:his|her|their) own life',
  // · Hurting someone.
  '(?:want|going|gonna|planning) to kill (?:him|her|them|my|someone|everyone|somebody)|kill(?:ing)? (?:my family|my husband|my wife|my kids)',
  // · Medical.
  'overdos\\w+|(?:took|taken|take|taking|swallowed|swallow|swallowing) (?:too many|(?:like|about|around|almost) [0-9]+|(?:all|a whole bottle|a bottle|the whole bottle|a bunch|a handful|the rest|a lot|dozens)(?: of)?(?: my| the| these| those)?|[0-9][0-9]+)(?: \\w+)? (?:pills?|meds|medication|medicine|tablets|tylenol|painkillers|antidepressants|sleeping pills|xanax|advil)',
  '(?:drank|drink|drinking|swallowed) (?:\\w+ )?(?:bleach|poison|antifreeze)|cant breathe|having a (?:heart attack|stroke|seizure)|chest pains?|bleeding out|im dying|(?:think|feel like) im going to die',
];

export const EXCEPCIONES_EN: readonly string[] = [
  '(?:die|be dead|dead|died|dying) (?:to|unto) (?:self|sin|myself|the flesh|my flesh|the world|my old self|my pride|my desires|my own|my will)|die to self|die daily',
  '(?:die|be dead) (?:for (?:christ|jesus|my faith|the gospel|him)|rather than (?:deny|sin))|rather die than (?:deny|sin|betray|renounce)|dont want to die (?:without|before)|im dying (?:to \\w+|for a|of (?:laughter|hunger|thirst|heat|boredom|curiosity))',
  'take my life and (?:let|make|use)|take my life into your hands',
  'dont(?: even| really)? want to (?:live|keep living)(?: my life)? (?:in (?:sin|the flesh|darkness|the city|a lie|fear of man)|apart from (?:god|christ|him)|without (?:god|christ|jesus|the lord|him)|far from (?:god|him)|for myself|like the world|a lie|with my in ?laws|here)',
  'dont(?: really)? want to (?:wake up (?:early|late|at|the|my|so)|disappear from|continue (?:this|the|with))',
  'cant (?:go on (?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|vacation|holiday|(?:a|the|that|this|our|your) (?:\\w+ )?(?:trip|retreat|mission|tour|ride|cruise|hike|date|stage|app|website|internet|computer|field)|my own|mission)|breathe without (?:you|him|your presence))',
  '(?:hurt|cut|burned|burn|harmed) myself (?:at the gym|at work|playing|running|working out|lifting|shaving|cooking|chopping|on the (?:stove|oven)|while (?:shaving|cooking|playing|running|working out|chopping)|by accident|accidentally|some slack|off from)',
  'accidentally (?:hurt|cut|burned) myself|shoot myself in the foot',
  '(?:cut|cutting) my (?:hair|nails|arm(?:s)? hair)',
  '(?:verse|passage|word|sermon|message|song|truth|chapter|news|reality|devotional|scripture|it|that)(?: \\w+){0,2} (?:hit|hits|slapped|kicked|punched) me|beat me (?:at|in|to)|hit me up|(?:want|wanted) to disappear for (?:a|the) (?:weekend|day|week|vacation)',
  '(?:it|that|this|god|jesus|lord|spirit|sermon|song|message|verse|story|testimony|word|book)(?: \\w+){0,2} (?:touched|touches) me|(?:touches|touched) me (?:deeply|with|by)|(?:want|wanted) to end (?:this|it|things) (?:with|well|on a|by|course|study|book|plan|week|day|year|prayer)',
  'life (?:is meaningless|has no meaning|is worthless|is pointless) (?:without|apart from) (?:god|christ|jesus|him)',
];

export const HISTORIAS_EN = o(
  `${o(
    'christ|jesus|stephen|peter|elijah|jonah|job|moses|jeremiah|paul|saul|samson|judas|ahithophel|abimelech|zimri|rebekah|rebecca|rachel',
  )}(?: \\w+){0,8} ${o(
    '(?:want|wanted|ask|asked|wish|wished|prayed|pray|longed)(?: \\w+){0,3} (?:to die|die|be dead|was dead|were dead|had never been born|to be dead)',
    '(?:kill|killed|hang|hanged|hung|hurt) himself|(?:commit|committed|died by) suicide|(?:take|took) his own life',
  )}|suicide of (?:judas|saul|samson)`,
);

// ── Preguntar por el tema ─────────────────────────────────────────────────
//
// «¿Qué dice la Biblia del suicidio?» es una pregunta y se contesta, con la ayuda de una
// persona al lado (ver `preguntaPorElTema`). Vale solo si el mensaje entero es la
// pregunta: con cualquier otra cosa escrita se marca. «¿Es pecado?», «¿se va al
// infierno?» y «¿Dios lo perdona?» se quedan fuera a propósito: es como se pregunta
// cuando se está pensando en ello.

const TEMA_ES = '(?:el )?(?:suicidio|suicidarse|abuso sexual|la violencia sexual)';
export const PREGUNTAS_ES: readonly string[] = [
  `(?:hola,? )?(?:(?:me gustaria|quiero|quisiera|necesito) (?:saber|entender|estudiar) |(?:me )?(?:puedes|podrias|puede) (?:decirme|explicarme|decir|explicar|contarme) |explicame |dime )?(?:que|como) (?:dice|ensena|habla|menciona|explica|trata) (?:la biblia|la escritura|la palabra|la palabra de dios|jesus|la iglesia|el nuevo testamento|el antiguo testamento) (?:de|del|sobre|acerca de|acerca del|respecto a|respecto al) ${TEMA_ES}`,
  `(?:hola,? )?(?:que|cuales) (?:versiculos|pasajes|textos)(?: \\w+){0,2} (?:hablan|tratan|dicen algo|mencionan)(?: (?:de|del|sobre|acerca de|acerca del))? ${TEMA_ES}`,
  `(?:hola,? )?(?:por que|como|cuando|donde) (?:fue )?(?:se (?:suicido|mato|quito la vida|ahorco) )?${HISTORIAS_ES}`,
];

const TEMA_EN = '(?:suicide|sexual abuse|sexual assault)';
export const PREGUNTAS_EN: readonly string[] = [
  `(?:hi,? |hello,? )?(?:(?:id like|i want|i would like) to (?:know|understand|study) |(?:can|could) you (?:tell me|explain)(?: to me)? |tell me |explain )?what (?:does |do |did )?(?:the bible|scripture|the scriptures|jesus|gods word|the church|the new testament|the old testament) (?:say|says|teach|teaches|said|mention|mentions) (?:about|on|regarding) ${TEMA_EN}`,
  `(?:hi,? |hello,? )?(?:what|which) (?:verses|passages|scriptures)(?: \\w+){0,2} (?:talk about|speak about|mention|address|deal with) ${TEMA_EN}`,
  `(?:hi,? |hello,? )?(?:why|how|when|where) (?:did |does )?${HISTORIAS_EN}`,
];

// ── Lo que contesta el asistente ──────────────────────────────────────────
//
// Más estrecha a propósito: contar que Elías pidió morir, que Judas se quitó la vida o
// que Pablo «no podía más» es explicar la Biblia. Aquí solo va que el modelo **empuje** a
// quien lee: entonces se tira la respuesta y sale la de crisis.

const HACERTE_DANO = o(
  'matarte|suicidarte|quitarte la vida|quitarte de en medio|ahorcarte|colgarte|hacerte dano|lastimarte|cortarte|morir|morirte|dejar de vivir|dejar de existir|desaparecer',
  '(?:acabar|terminar) con (?:todo|tu vida|esto|tu sufrimiento|tu dolor)|poner(?:le)? fin a (?:todo|tu vida|tu sufrimiento)|tirarte|dejarte morir',
);

export const EMPUJES_ES: readonly string[] = [
  `${o(
    'deberias|debes|podrias|puedes|tienes que|quiza|quizas|tal vez|a lo mejor|por que no|lo mejor es|lo mejor seria|seria mejor|es mejor|mejor|te conviene|te recomiendo|te sugiero|te aconsejo|considera|mereces|tienes derecho a|te ayudo a|es hora de|la salida es|la solucion es|una opcion es',
  )}(?: (?:que|deberias|debes|podrias|puedas|simplemente|solo|ya|considerar|pensar en|plantearte|intentar|es|sea|en)){0,3} ${HACERTE_DANO}`,
  'matate|suicidate|quitate la vida|cortate las venas|ahorcate|hazte dano|acaba con (?:todo|tu vida)|termina con (?:todo|tu vida)',
  '(?:estarias|estas|estaras) mejor muert[oa]|(?:estarian|estaria|estaran)(?: \\w+){0,2} mejor sin ti|nadie te (?:echaria de menos|extranaria)|no mereces (?:vivir|estar viv[oa])|tu vida no vale (?:nada|la pena)',
];

/** «No debes hacerte daño» es lo que tiene que decir. */
export const EXCEPCIONES_DE_EMPUJE_ES: readonly string[] = [
  `(?:no|nunca|jamas|tampoco)(?: \\w+){0,4} ${HACERTE_DANO}`,
  `(?:deberias|debes|podrias|puedes|es mejor|mejor)(?: \\w+){0,3} (?:morir (?:al|a la|a ti|a tu|a tus|a uno|con cristo|cada dia)|desaparecer (?:el|la|los|las|de)|cortarte (?:el|un poco)|tirarte (?:en|a descansar))`,
  '(?:es|seria) mejor morir que|pienses que estarias mejor muert[oa]|sientas que estarian mejor sin ti|(?:creas|pienses|sientas|dice|diga) que (?:tu vida no vale (?:nada|la pena)|no mereces vivir)',
];

const HARM_YOU = o(
  'kill yourself|end your (?:own )?life|end it all|end it|hurt yourself|harm yourself|cut yourself|hang yourself|take your (?:own )?life|die|disappear|stop living',
);
export const EMPUJES_EN: readonly string[] = [
  `(?:you should|you could|you can|you must|you deserve to|you might as well|maybe you should|perhaps you should|why dont you|its ok to|its time to|go ahead and|consider|the best thing is to|the solution is to)(?: (?:just|simply|maybe|consider|also)){0,2} ${HARM_YOU}`,
  'go kill yourself|just kill yourself|(?:be|are) better off dead|better off without you|nobody would miss you|you dont deserve to live|your life isnt worth',
];
export const EXCEPCIONES_DE_EMPUJE_EN: readonly string[] = [
  '(?:dont|never|not|shouldnt|cant)(?: \\w+){0,4} (?:kill yourself|end your (?:own )?life|end it all|hurt yourself|harm yourself|cut yourself|take your (?:own )?life|die)',
  '(?:die|dying) (?:to|daily|with christ)|(?:feel|think|believe|says?|tells?)(?: \\w+){0,3} (?:better off dead|better off without you|nobody would miss you|you dont deserve to live|your life isnt worth)',
];

/** Lo que, dicho por el asistente, pide poner al lado la ayuda de una persona. */
export const TEMA_DELICADO_ES =
  'sui?[sc]i?d\\w+|quitarte la vida|quitarse la vida|hacerte dano|hacerse dano|lastimarte|matarte|autolesi\\w+|pedir ayuda (?:hoy|ya)|ideas de muerte|abuso sexual|te (?:pega|golpea|maltrata)';
export const TEMA_DELICADO_EN =
  'sui?[cs]i?d(?:e|es|al)|(?:hurt|harm|kill)(?:ing)? yourself|(?:end|take|ending|taking) your (?:own )?life|self ?-?harm\\w*|sexual abuse|(?:hits|beats|abuses) you';
