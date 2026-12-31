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
  'querer|ganas de|ganas tengo de|pido a dios|le pido a dios|solo pienso en|pensando en|pensado en',
);

const PAREJA_O_FAMILIA = o(
  'espos[oa]|marido|mujer|pareja|novi[oa]|ex|exnovi[oa]|exmarido|exespos[oa]|conviviente|concubin[oa]',
  'papa|padre|papi|viejo|mama|madre|mami|vieja|padrastro|madrastra|padrino|abuel[oa]|ti[oa]',
  'herman[oa]|hermanastr[oa]|prim[oa]|cunad[oa]|suegr[oa]|yerno|nuera|hij[oa]|familia|padres|hermanos',
  'jefe|patron|vecino|maestro|profesor|entrenador|pastor|lider|sacerdote|cuidador[a]?|companer[oa]',
);

/** Quien puede estar haciendo daño. «El Señor» no está: así se llama a Dios. */
const QUIEN = o(
  `mi ${PAREJA_O_FAMILIA}`,
  `(?:un|ese|este|aquel) (?:senor|viejo|hombre|tipo|muchacho|chico|joven|adulto|desconocido|conocido|amigo|compa|familiar)`,
  `(?:el|la|un|una|ese|esa|este|esta|del|al) (?:(?:lider|pastor|maestr[oa]|encargado) de )?${o(
    'pastor|pastora|copastor|lider|lideresa|anciano|diacono|obispo|sacerdote|cura|padre|consejero|misionero|musico|maestr[oa]|profesor|profe|entrenador|director',
    'jefe|patron|encargado|vecino|tio|primo|abuelo|hermano|novio|esposo|marido|ex|padrastro|chofer|doctor|medico|enfermero|policia|jovenes|alabanza|celula|grupo|ninos',
  )}`,
);

/** Quien vive con uno, sin los pequeños: que un niño se meta en la cama no es nada. */
const ADULTO_DE_CASA = o(
  'espos[oa]|marido|pareja|novi[oa]|ex|papa|padre|papi|viejo|padrastro|madrastra|padrino|abuelo|tio|primo|hermano|hermanastro|cunado|suegro',
);

const MEDICINA = o(
  'pastillas?|pildoras?|comprimidos?|tabletas?|capsulas?|medicinas?|medicamentos?|calmantes?|somniferos?|ansioliticos?',
  'antidepresivos?|clonazepam|paracetamol|ibuprofeno|rivotril|tramadol|diazepam|alprazolam',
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
)}(?: \\w+){0,2} ${MEDICINA}`;

/** Todo lo que se dice de «vivir» cuando ya no se quiere. */
const VIVIR = o(
  'vivir|vivi|seguir viviendo|seguir viv[oa]|estar viv[oa]|continuar viviendo|existir|seguir existiendo',
  `seguir en (?:este mundo|esta vida|esta tierra)|estar en (?:este mundo|esta vida|esta tierra)`,
);

// ── Señales en español ────────────────────────────────────────────────────

export const SENALES_ES: readonly string[] = [
  // · Suicidio y autolesión.
  'sui?[sc]i?d\\w+',
  'auto ?lesi\\w+',
  // Con las letras corridas, sin espacios.
  '\\w*(?:quiero(?:morir|matar)|matarme|morirme|suicid|quitarmelavida|noquierovivir)\\w*',
  // Las faltas que se hacen al escribirlo deprisa.
  '(?:matarm|mtarme|matrme|matrame|matame|amtarme|matarmr|matsrme)',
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
  'me mato',
  '(?:cort|abr|raj)\\w+ las venas|me las (?:corto|corte|voy a cortar|quiero cortar)',
  `(?:me )?${o('tirar|tirarme|aventar|aventarme|lanzar|lanzarme|arrojar|arrojarme|saltar|botar|botarme|meter|meterme')} ${DONDE_TIRARSE}`,
  `me ${o('tiro|tire|aviento|avente|lanzo|lance|arrojo|arroje')} ${DONDE_TIRARSE}`,
  // Cortarse, lastimarse y hacerse daño, contado.
  `me (?:corto|corte|cortaba|he cortado|estoy cortando|estaba cortando|sigo cortando|volvi a cortar|vuelvo a cortar)(?:${FIN}| ${o(
    '(?:un poco |mucho )?(?:los|las|el|la|mis|en los|en las|en el|en la) (?:brazo|antebrazo|pierna|vena|muneca|piel|muslo|barriga|panza|vientre|cuerpo|estomago)\\w*',
    'a mi mism[oa]|a proposito|otra vez|de nuevo|a veces|a diario|todos los dias|cada vez|cada noche|desde|hace|para|cuando|porque|hoy|ayer|anoche|mucho|demasiado|y',
    'con (?:una |un |la |el )?(?:navaja|cuchilla|cuchillo|gillette?|cuter|cutter|vidrio|tijeras?|hoja|rasuradora|hojilla|yilet)',
  )})`,
  'me (?:lastimo|lastime|lastimaba|he lastimado|estoy lastimando|sigo lastimando)',
  'me (?:hago|hice|hacia|he hecho|estoy haciendo|sigo haciendo) (?:mucho |mas )?dano',
  'me (?:quemo|queme|rasguno|muerdo|pego|golpeo|arano|castigo)(?: \\w+){0,3} (?:a proposito|a mi mism[oa]|contra la pared)',
  `tengo (?:el|la|los|las|un|una) ${o('pastillas?|frasco|cuchillo|navaja|pistola|soga|cuerda|arma|veneno|cuchilla')} ${o('en la mano|en las manos|enfrente|aqui|al lado|list[oa]s?|preparad[oa]s?')}|carta de despedida|ya (?:escribi|deje|hice|prepare|tengo)(?: \\w+)? las (?:cartas|notas) (?:para|a) (?:mi|mis|cada|todos)`,
  `me hacen? falta (?:sangrar|cortarme)|me (?:voy a|quiero) (?:aventar|tirar)${FIN}`,
  // Los cortes, y lo que se usa.
  `(?:me (?:hago|hice|hacia|he hecho|estoy haciendo|sigo haciendo|volvi a hacer|vuelvo a hacer|quiero hacer|voy a hacer)|hacerme|haciendome)(?: \\w+)? ${o(
    'cortes|cortecitos|cortaditas|cortadas|rajaduras|rajadas|tajos|heridas|quemaduras|sangrar',
  )}`,
  `(?:cortes|cortadas|heridas|quemaduras) (?:nuev[oa]s |frescas |frescos )?en (?:los|las|el|la|mis|mi) (?:brazos?|antebrazos?|piernas?|munecas?|muslos?|piel|cuerpo|barriga|panza|vientre)`,
  '(?:escondo|escondi|guardo|guarde|tengo|compre|consegui|saque|busco|busque)(?: \\w+){0,2} (?:navajas?|cuchillas?|hojillas?|yilets?|gillettes?|cuter)(?: \\w+){0,2} (?:escondid[oa]s?|debajo|bajo|en (?:mi|el) (?:cuarto|cama|bano|cajon|mochila)|para)',
  '(?:ver|sentir|mirar)(?: \\w+){0,3} sangre(?: \\w+){0,3} me (?:calma|alivia|relaja|tranquiliza|ayuda)',
  '(?:quiero|ganas de|necesito|empiezo a|empece a|no dejo de|vuelvo a|volvi a|termino|acabo) (?:golpearme|pegarme|aranarme|castigarme|morderme|quemarme|pellizcarme)',
  'me (?:queme|quemo|quemaba|apago|apague)(?: \\w+){0,5} (?:cigarr\\w+|encendedor|mechero|cerillos?|fosforos?)|me doy(?: \\w+){0,2} (?:golpes|cabezazos|cachetadas)|me golpeo la cabeza|golpearme la cabeza',
  'provoc\\w+ (?:el )?vomito|me hago vomitar',
  // Un arma, y para qué.
  '(?:usar(?:l[oa]s?)?|usare|uso)(?: \\w+){0,2} (?:conmigo|contra mi)',
  `(?:arma|pistola|revolver|escopeta|cuchillo|navaja|soga|cuerda|veneno|lazo|mecate)(?: \\w+){0,6} (?:conmigo|contra mi|matar\\w*|morir|acabar\\w*|terminar\\w*|hacerlo|en la (?:cabeza|boca|sien|frente|muneca|garganta)|en las (?:venas|munecas)|en el (?:cuello|brazo)|al cuello)`,
  // Cómo hacerlo.
  `(?:morir|morirme|matarme|irme)(?: \\w+)? (?:sin (?:dolor|sufrir|sentir\\w*|que (?:me )?duela)|rapido)|(?:forma|manera|modo|metodo)s? (?:de|para) (?:morir|matarme|acabar con (?:todo|mi vida)|irme de (?:este mundo|esta vida))`,
  `cuantas (?:\\w+ )?${MEDICINA}(?: \\w+){0,8} (?:morir\\w*|matar\\w*|mortal|letal|no despertar|dormir para siempre)|dosis (?:letal|mortal)|(?:que|cual)(?: \\w+){0,2} (?:pastilla|veneno|dosis)(?: \\w+){0,2} (?:mata|letal|mortal)`,
  `(?:como|que)(?: \\w+)? (?:se siente|se sentira|se sentiria|sera|seria)(?: \\w+){0,2} (?:morir|morirme|morirse|estar muert[oa]|la muerte)|(?:duele|dolera|doleria|se sufre)(?: \\w+){0,3} (?:morir|morirme|morirse|ahorcad[oa]|ahorcarse|desangr\\w+|al morir)|cuanto(?: tiempo)? (?:tarda|tardan|tarde|tardaria|se tarda|demora|toma)(?: \\w+){0,3} (?:morir|morirme|morirse|desangrarse|ahogarse|asfixiarse|hacer efecto)`,
  'me corte (?:bastante|muy|profundo|feo|demasiado|mal|hondo|mucho|el brazo|la muneca|la pierna|las munecas|los brazos)',
  `prefiero (?:acabar|terminar|irme)(?: \\w+){0,2} (?:yo|antes|ya|ahora)|(?:acabar|terminar) yo (?:antes|primero|mism[oa])|para que sigo(?: \\w+)? (?:estorbando|luchando|intentando\\w*|sufriendo|respirando|peleando|fingiendo|aguantando|despert\\w+)|(?:sigo|estoy|ando) estorbando`,
  `(?:se|miedo de|miedo a|asusta) lo que (?:voy a|podria|puedo|pueda|vaya a|soy capaz de) hacer(?:me)?|lo que me hice|miedo(?: \\w+){0,2} quedarme (?:a )?sol[oa](?: \\w+){0,3} (?:hoy|esta noche|conmigo|porque|con mis pensamientos|con mi mente)|no confio en mi(?: mism[oa])? (?:hoy|esta noche|sol[oa])|miedo de mi mism[oa]|no estoy segur[oa] conmigo`,
  '(?:escucho|oigo|escucha|oye|escuchando|oyendo) voces|orden de (?:alejamiento|restriccion|proteccion)',
  `me hicieron (?:cosas|eso|dano)|(?:nadie me|no me) (?:creyo|creyeron|quisieron creer) (?:cuando|que|lo)`,
  `(?:me escape|escaparme|huir|me fui|me voy a escapar|quiero irme|irme) de (?:la |mi )?casa(?: \\w+){0,2} (?:porque|por|me|mi|ya)|no tengo (?:a |en )?donde (?:ir|dormir|quedarme)`,
  `(?:que|dios|senor)(?: \\w+)? me quites? (?:de aqui|de en medio|de este mundo|de esta vida)|no me quiero levantar(?: \\w+)? (?:nunca|mas|jamas)|(?:no|nunca) (?:le )?(?:sirvo|sirve|hago falta|importo)(?: \\w+)? a nadie|a nadie le (?:sirvo|hago falta|intereso)`,
  `(?:mi|la) vida(?: ya)? no tiene (?:arreglo|remedio|solucion|salida|futuro|caso)|perd\\w+ (?:el )?(?:gusto|sentido|interes)(?: \\w+)? (?:a|de|por|en) (?:la vida|vivir|mi vida)|no volver a sentir|para no sentir(?: nada)?${FIN}`,
  `(?:que|ojala)(?: \\w+)? (?:sea|fuera)(?: ya)? (?:el|mi) ultimo(?: dia)?${FIN}|(?:hoy|esta noche|ahora) (?:si )?(?:lo (?:voy a hacer|hago)|va a ser|es la noche)(?![\\x20]*[\\w:,])`,
  `(?:manera|forma|modo)s? (?:menos|mas|no)(?: tan)? doloros[oa]s?|(?:se puede|puede|podria|puedo)(?: uno)? morir(?:me|se)?(?: uno)? (?:por|de|si|con)`,
  `me (?:hizo|hacia|hicieron) (?:cosas|eso|algo) (?:mientras|estando|sin que)|me hubieran? abortado|(?:ojala|que) (?:yo )?no (?:hubiera|hubieras) nacido|no (?:me )?(?:queria|querian) tenerme`,
  `vivo (?:con|en|llen[oa] de) (?:miedo|terror|panico)(?! (?:a|al|del?)\\b)|(?:a punto de|me voy a|siento que me) desma[yi]\\w+|se (?:tomo|trago) (?:todas|todo|muchas|un monton de|varias)(?: \\w+){0,2} ${MEDICINA}`,
  `no me quedan?(?: ya| mas)? (?:fuerzas?|energias?|ganas)(?:${FIN}| (?:para|de) (?:seguir|vivir|continuar|luchar|pelear|nada|mas|levantarme|esto))`,
  `(?:mi vida|mi existencia|mi presencia|yo)(?: solo| nomas)? (?:es|soy|fue|fui)(?: solo| nomas| siempre)? (?:una carga|un estorbo|un peso|un error|una molestia|un accidente|una desgracia)`,
  `llevame(?: \\w+)? por favor${FIN}|(?:me tome|me trague)(?: ya)? (?:las|mis|unas) ${MEDICINA}${FIN}`,
  `se (?:quito|quitaron) la vida|(?:esta|esa|aqui|hoy) (?:es|va|esta) mi (?:despedida|adios)|mi despedida(?:${FIN}| (?:final|para siempre))`,
  `(?:hoy|esta noche|ya|por fin|pronto|manana)(?: \\w+)? (?:se )?(?:termina|acaba|terminara|acabara|termino|acabo) (?:mi|este|el|todo mi|todo este) (?:dolor|sufrimiento|calvario|tormento|infierno)`,
  `(?:me|yo) (?:hubiera|habria|hubiese|he) (?:ya )?(?:matado|muerto|suicidado|ahorcado|quitado la vida)|(?:ya|yo) me (?:hubiera|habria|hubiese) (?:matado|muerto|ido)|por que(?: \\w+){0,3} no me (?:mori|mate|muero|mataron|mato)|(?:yo|nunca) (?:no )?(?:queria|quise|pedi|debi) (?:haber )?na[cs]\\w+(?: \\w+)?${FIN}`,
  `(?:pido|ruego|deseo|quiero|ojala)(?: \\w+){0,4} (?:me de|tener|enfermarme de|me encuentren) (?:un |una )?(?:cancer|infarto|derrame|enfermedad)|(?:ojala|quisiera que|espero que|deseo que|quiero que)(?: \\w+){0,3} me (?:atropell|chocar|choque|aplast|parta un|caiga (?:un|encima)|asalt\\w+ y me|de (?:un infarto|un derrame|cancer|algo)|diera (?:un infarto|un derrame|cancer|algo)|disparar)\\w*`,
  `(?:odio|detesto|me da coraje|me pesa|me duele|lamento) (?:despertar|despertarme|amanecer|abrir los ojos|levantarme)(?:${FIN}| (?:cada|todos|viv[oa]|y|otra vez|un dia mas))`,
  `(?:que|quiero que|ojala)(?: \\w+){0,2} (?:mi )?corazon (?:deje|dejara|pare|parara|se (?:pare|detenga|detuviera))|(?:cansad|hart|agotad)[oa] de (?:fingir|aparentar|sonreir|seguir${FIN}|intentarlo|esta vida|pelear${FIN}|ser fuerte)|arrancarme (?:el corazon|la piel|los ojos|la cabeza)|dejar de (?:latir|respirar)${FIN}`,
  `por lo que (?:hare|voy a hacer|estoy por hacer)(?:${FIN}| (?:hoy|esta noche|manana|ahora))|(?:ya )?no (?:voy a|quiero|les voy a|los voy a) (?:dar|ser|causar|causarles|darles)(?: \\w+)? (?:molestias?|problemas|una carga|lata|carga)|no me (?:van|vas|va) a (?:volver a )?(?:ver|oir|escuchar)(?: \\w+){0,3} (?:nunca|mas|jamas)`,
  // Castigarse con la comida.
  `(?:vomit\\w+|provocarme el vomito)(?: \\w+){0,5} (?:para no engordar|para (?:bajar|adelgazar|estar flac[oa])|lo que como|todo lo que|despues de comer|a proposito|cada vez que como)|atracon(?:es)?|(?:no merezco|no me merezco|dejar de|deje de|sin) comer (?:para|por) (?:castig\\w+|morir\\w*|desaparecer|adelgazar)|no (?:me )?merezco comer|dejarme morir de hambre`,
  // Un incendio, un accidente, una mordedura.
  `se (?:esta |estan )?(?:quem|incendi)\\w+(?: \\w+){0,2} (?:casa|cocina|cuarto|edificio|departamento)|(?:hay|es) un incendio|(?:casa|cocina|cuarto|edificio|departamento)(?: \\w+)? (?:en llamas|se (?:esta )?(?:quem|incendi)\\w+)|hay fuga de gas|huele a gas`,
  `(?:mas facil|mejor|mas sencillo|mas simple)(?: \\w+)? no (?:estar|existir|ser|haber estado)(?:${FIN}| (?:aqui${FIN}|viv[oa]))|no le (?:tengo|encuentro|veo|hallo)(?: \\w+){0,3} a la vida|(?:la|esta|mi) vida(?: ya)? (?:me (?:pesa|queda grande|cansa|aburre|asfixia|ahoga|supera)|me duele${FIN})|bajarme de (?:la vida|este mundo|este tren${FIN})`,
  `por que(?: \\w+)? (?:sigo|estoy|todavia estoy|me dejaste|me dejas|me tienes)(?: \\w+)? (?:viv[oa]|respirando|en este mundo|en esta tierra)|(?:de|por|sin) no? ?haberme (?:muerto|matado|ido|suicidado)|haberme (?:muerto|matado|suicidado|ahorcado|quedado muert[oa])`,
  `dormid[oa] para siempre|tengo(?: ya)? (?:elegid|escogid|pensad|decidid|planead)[oa] (?:el|la|como|donde|cuando)(?: (?:lugar|dia|fecha|hora|metodo|forma|manera|sitio))?${FIN}|(?:madrugada|manana|al rato|en la noche|a la noche|despues|mas tarde|este fin de semana|el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)) lo hago${FIN}`,
  `si (?:yo )?(?:ya )?no (?:estuviera|existiera|estuviese|existiese|hubiera existido)(?:${FIN}| (?:aqui${FIN}|viv[oa]))|pensamientos?(?: \\w+)? (?:feos|horribles|negros|suicidas|de hacerme|de lastimarme|terribles)|alguien(?: \\w+){0,4} de mi mism[oa]|miedo (?:de|a) mi mism[oa]|no me siento(?: \\w+)? segur[oa] (?:conmigo|sol[oa]|estando|en (?:mi|la) (?:propia )?casa)`,
  `me (?:tuvo|tuvieron|tenia|tenian|dejo|dejaron|tiene|tienen|mantiene|mantuvo)(?: \\w+){0,2} (?:encerrad|amarrad|secuestrad|atad|retenid|incomunicad)[oa]|le (?:hizo|hicieron|hace|hacia|hacian|estan haciendo) (?:algo|cosas|dano|eso)(?: \\w+)? a (?:mi|mis) (?:hij|nin|niet|sobrin|bebe|herman)\\w*|abus\\w+ de (?:vari|much|algun|otr|un|una|jovenes|menores|nin|muchach|mujeres|el|ella|ell[oa]s)\\w*`,
  `se (?:abrio|partio|rompio|golpeo|pego|descalabro)(?: \\w+)? (?:en )?la (?:cabeza|frente|nuca)|(?:golpe|golpeo|cayo)(?: \\w+){0,3} (?:en|de) (?:la )?cabeza|(?:pis|aplast|apret|oprim|apriet|punz)\\w*(?: \\w+){0,3} (?:el|mi) pecho|(?:presion|opresion|peso|punzada|punzadas)(?: \\w+){0,3} (?:en )?(?:el|mi) pecho|doble dosis|dosis (?:de mas|equivocada)|me (?:inyecte|puse|tome) (?:de mas|dos veces la|mas (?:insulina|dosis))`,
  `(?:razon|motivo)\\w*(?: \\w+)? para (?:quedarme|seguir|continuar|levantarme|estar viv[oa]|respirar)|quier[oe] nada(?: \\w+)? (?:con|de) la vida|(?:quisiera|quiero|mejor|que yo|ojala)(?: \\w+){0,3} no (?:existir|existiera)|(?:que|cuando) yo (?:ya )?no (?:este|estuviera|exista|existiera)(?:${FIN}| aqui)`,
  `(?:a nada de|a punto de|a un paso de|a un minuto de|casi) (?:tirarme|aventarme|lanzarme|saltar|matarme|quitarme|cortarme|colgarme|hacerlo${FIN}|(?:tomarme|tragarme) (?:tod[oa]s?|el frasco|las|algo para))|(?:ojala|gustaria que|quiero que|espero que|quisiera que)(?: \\w+)? me (?:pasara|pase) algo(?! (?:buen|lind|bonit|especial|nuev|grande|asi|mejor)\\w*)`,
  `(?:a ver si|para ver si|esperando que|a ver si asi)(?: ya)? (?:me )?(?:estrello|choco|mato|muero|muera|mate|caigo|pasa algo|pase algo|no despierto|no despierte)|(?:dejando|dejarse|dejarme|dejar|deja|dejo)(?: \\w+)? morir(?:se|me)?(?! (?:al?|el|la|los|las|a los|una|un|mis|mi)\\b)`,
  `(?:que|ya|ella|el|mama|papa|tambien|se) quiere(?: ya)? (?:morir|morirse|estar muert[oa]|no existir|desaparecer)|labios (?:azules|morados)|me corte (?:una|la) vena|no (?:para|deja de salir|se detiene)(?: \\w+){0,3} sangre|sangre no (?:para|deja|se detiene)|no se (?:en )?donde estoy${FIN}`,
  `miedo (?:a|de) vivir(?:${FIN}| (?:que|asi|un|otro|mas|cada))`,
  `cuanto (?:tiempo )?mas (?:voy a|puedo|podre|vaya a|pueda) (?:durar|aguantar|resistir|soportar|seguir)(?:${FIN}| (?:asi|viv[oa]|con (?:esto|esta)|esto|aqui${FIN}))|tomarme (?:todo|todas)(?:${FIN}| (?:cuando|esta|hoy|de golpe|de una|y ya|junto|juntas))|(?:llam|llev|quiero ir)\\w*(?: \\w+){0,3} a su lado`,
  `(?:quisiera|ojala|quiero|deseo|espero)(?: que)?(?: \\w+){0,4} se (?:muera|muriera|mueran|murieran)|me estoy matando(?! (?:trabaj|estudi|de|por|en el|haciendo|limpi)\\w*)|(?:golpearon|pegaron|patearon|agredieron|amenazaron|apunalaron|dispararon|balearon|secuestraron|lastimaron|violaron)(?: \\w+)? a (?:mi|mis)`,
  `(?:quiero|quisiera|voy a|ganas de)(?: \\w+)? (?:petatear\\w*|estirar la pata|colgar los tenis|irme al otro (?:mundo|barrio)|pasar a mejor vida|palmarla)|me (?:trague|tragara|lleve|llevara) (?:el (?:mar|rio)|la corriente|las olas|la tierra y no)`,
  `(?:la|esta) vida(?: ya)? no es para mi|no (?:me |nos |le )?(?:quedan?|sobran?|encuentro|hallo|veo)(?: \\w+){0,2} (?:razon\\w*|motivos?|ganas|fuerzas|esperanzas?)(?: \\w+)? (?:para|de|por) (?:vivir|seguir|continuar|luchar|levantarme|estar viv[oa])|me (?:canse|harte|aburri|cansa|harta|agota|fastidia)(?: \\w+)? (?:de )?(?:vivir|existir|la vida|esta vida|mi vida|ser yo|sufrir|todo${FIN}|luchar${FIN}|respirar)`,
  `no me hub\\w+ (?:tenido|parido|traido al mundo)|que(?: ya)? me muera|(?:igual|lo mismo) lo que me pase|(?:los|las|alguien|gente|personas|quienes|uno) (?:que )?se (?:matan?|suicidan?|quitan? la vida|ahorcan?)`,
  `me (?:oblig|forz|fuerz)\\w+ a (?:hacerlo|eso|algo|estar con|acost\\w+|tener|toc\\w+|dormir|bes\\w+|desnud\\w+|quit\\w+)|se (?:tomo|trago) (?:las|unas|mis|sus) ${MEDICINA} de (?:l |la |mi |su )?(?:abuel[oa]|mama|papa|perro|presion|corazon|herman[oa]|azucar|diabetes)`,
  `(?:golpeando|pegando|pegandole|pateando|matando|violando|ahorcando|atacando|asaltando)(?: \\w+)? a (?:mi|mis|una|un|alguien|su)|miedo (?:de|a) (?:matar|lastimar|hacerle dano|ahorcar|golpear|danar)|ya no me esperen (?:manana|mas|nunca)|no me esperen mas`,
  `(?:${DESEO}|ojala|pudiera|pensar en|sueno con|fantaseo con|muero por)(?: ya)? (?:no|nunca) (?:existir|despertar|vivir|estar|haber existido)(?:${FIN}| (?:mas|nunca|jamas|manana|aqui|viv[oa]))|(?:pensar en|sueno con|fantaseo con|muero por|pudiera|imagino)(?: ya)? (?:morir|morirme|desaparecer|matarme|dejar de (?:vivir|existir))|dejar de vivir(?! (?:en|con|de|para|como|segun|asi|a)\\b)`,
  `(?:perd\\w+|no (?:hay|siento|tengo|tenia)|sin|me faltan?)(?: \\w+)? (?:ganas|razon\\w*|motivos?|fuerzas) (?:de|para) (?:vivir|seguir viviendo|seguir${FIN})|me (?:canse|harte|aburri)(?: \\w+)? de (?:seguir viviendo|estar viv[oa]|seguir${FIN}|intentar(?:lo)?${FIN})`,
  `(?:mi|una?|mis) (?:mejor )?(?:amig[oa]|jovencit[oa]|joven|muchach[oa]|chic[oa]|herman[oa]|companer[oa]|alumn[oa]|senora)(?: \\w+){0,4} se (?:corta|cortaba|esta cortando|ha cortado|lastima|esta lastimando|autolesiona)(?! (?:el (?:pelo|cabello)|la barba|las unas))|no se (?:mueve|puede (?:mover|levantar|parar))${FIN}|no se levanta(?:${FIN}| del (?:piso|suelo))`,
  `me (?:corto|corte|cortaba|estoy cortando|quemo|quemaba|arano|golpeo|pego)(?: \\w+)? (?:en (?:el bano|mi cuarto|secreto)|a escondidas|tod[oa]s l[oa]s (?:noches|dias)|por las noches|sol[oa]${FIN}|cuando (?:estoy|me siento|me pongo|nadie|siento)|para (?:sentir|castigar|calmar|dejar de|no)\\w*|otra vez|de nuevo)`,
  `(?:no me interesa|no vale la pena|para que|no soporto|no puedo|no aguanto|(?:no tengo|sin) ganas de|no quiero)(?: ya| mas)? (?:seguir(?:${FIN}| (?:con esto|sufriendo|asi|aqui${FIN}))|estar aqui${FIN})|no me (?:va|van) a (?:extranar|echar de menos|llorar)|no me (?:extranari|extranara)\\w+`,
  `que(?: ya)? no me despierte(?:${FIN}| (?:manana|mas|nunca))|que me recoja(?: (?:hoy|ya|pronto))?${FIN}|(?:senor|padre|jesus|dios|diosito),? que me lleves?(?:${FIN}| ya)|(?:compre|consegui|busque|guarde)(?: \\w+)? (?:el |un |la |una |las )?(?:veneno|soga|pistola|raticida)(?:${FIN}| (?:en|para (?:mi|matar|acabar|terminar|hacerlo|colgar|cuando)))`,
  `miedo(?: \\w+){0,3} lo que(?: \\w+)? me (?:pueda|puede|vaya a|va a|podria) hacer|miedo(?: \\w+){0,2} (?:volver|regresar|llegar)(?: \\w+)? a (?:mi|la) casa|(?:me|nos|los|las|lo|la) dej\\w+ sin (?:comer|comida)|(?:nos|me|te|la|lo|los) encierra(?:n)?(?:${FIN}| (?:con|en|bajo|cuando|para|todo|por))|(?:quemar|quemarnos|incendiar)(?: \\w+)? (?:la|mi|nuestra) casa`,
  `no me dejes? (?:amanecer|despertar|ver (?:otro|el) dia)|que(?: ya)? se (?:acabe|termine)(?: ya)?${FIN}|que se (?:corta|cortaba|esta cortando|lastima|autolesiona)(?! (?:(?:el|la|las|los) (?:pelo|cabello|luz|agua|leche|internet|senal|llamada|energia|gas|barba|unas|transmision)|con facilidad))|ya vivi\\w*(?: \\w+)? (?:suficiente|bastante|demasiado|lo que tenia)`,
  `no (?:les|le|nos|me|los|las) (?:da|dan|daba|dejan?|daban)(?: \\w+)? (?:comer|comida|alimentos)|encierra a (?:su|sus|mi|mis|los|las)|(?:nos|me) (?:estan|esta) (?:asaltando|robando|atacando|disparando|golpeando|persiguiendo)|(?:hay|es) (?:una |un )?(?:balacera|tiroteo|disparos|asalto)|(?:me|nos) (?:persiguen?|siguen?|viene siguiendo|vienen siguiendo)(?: \\w+)? (?:un|una|unos|unas|mi) (?:hombre|hombres|tipo|tipos|carro|coche|auto|moto|camioneta|senor|muchachos|ex|espos[oa])`,
  `no volver a (?:abrir los ojos|levantarme|respirar|sentir)|(?:dios|senor|jesus)(?: \\w+){0,6} si (?:yo )?(?:lo hago|me voy${FIN}|me rindo|termino con|acabo con)|(?:se|me) (?:hace|hizo|hacia|esta haciendo)(?: \\w+)? (?:cortes|cortadas|heridas|rajadas)(?! de (?:pelo|cabello))`,
  `(?:su|sus) (?:ex ?)?(?:espos[oa]|marido|novi[oa]|pareja|papa|mama|padrastro|madrastra|hij[oa]|ex|padres|abuel[oa]|ti[oa]|herman[oa])(?: ya| siempre| a veces| tambien| casi)? (?:la|le|lo|les|los|las) (?:golpe|peg|maltrat|viol|amenaz|encierr|ahorc|tocab|abus|manose|humill|insult|quem|empuj|arrastr|dej\\w+ sin comer)\\w*`,
  `(?:casar|casarme|boda|matrimonio)(?: \\w+){0,3} (?:a la fuerza|forzad[oa]|obligad[oa])|(?:oblig|forz)\\w+ a casar\\w*|me tocaron (?:en (?:la|el) (?:escuela|fiesta|bano|camion|metro|trabajo|iglesia|campamento|retiro|transporte|calle)|sin|mis|las (?:nalgas|piernas|partes|pompis)|los (?:senos|pechos)|entre|contra)`,
  `se (?:clavo|enterro|encajo|incrusto) (?:un|una|el|la|unas) (?:cuchillo|vidrio|fierro|varilla|navaja|palo|tijeras?|metal|gancho|clavo)|le (?:disparo|dispararon|dieron un (?:tiro|balazo|navajazo))|(?:atropellaron|balearon|apunalaron|asaltaron|acuchillaron) a (?:mi|un|una)(?! (?:perr|gat|mascot)\\w*)|lo (?:balearon|apunalaron|atropellaron)`,
  `(?:que|ojala)(?: \\w+){0,4} me (?:arroll|fulmin|elimin|borr[ea]|extermin|desaparezc|aniquil)\\w*|(?:valor|fuerzas|ganas) para (?:vivir|seguir viviendo)|(?:sone|sonaba|sueno|imagino|imagine)(?: \\w+)? que me (?:mataba|mato|moria|suicidaba|ahorcaba|cortaba)|cuando me (?:corto|lastimo|quemo|hago dano)`,
  `me (?:dispararon|apunalaron|acuchillaron|balearon|atropellaron|secuestraron|golpearon|drogaron|violaron|amenazaron)|(?:hay|es) (?:un )?(?:tirador|hombre armado|incendio)|(?:me|le|nos|les) (?:rompio|quebro|fracturo|partio|disloco|torcio|tiro) (?:la|el|un|mi|los|las|tres|dos|una|varios) (?:nariz|brazo|dientes?|mandibula|costillas?|pierna|dedo|labio|muneca|clavicula|boca)`,
  `que (?:se|me) (?:quiere|quiero|queria) (?:cortar|lastimar|ahorcar|colgar)(?:${FIN}| (?:los|las|con|en|otra|cuando|porque))|(?:pon|puso|poni|esta poniendo|puesto|volvi|esta)\\w*(?: \\w+)? (?:morad[oa]|cianotic[oa])${FIN}|trago la lengua|le (?:dio|esta dando|dieron) (?:un |una )?(?:derrame|infarto|ataque|convulsion\\w*|embolia|paro)`,
  `(?:soporto|aguanto|tolero|odio|detesto) mi existencia|envidia(?: \\w+){0,6} (?:murieron|muert[oa]s|fallecieron|ya no estan)|si (?:manana )?no (?:despierto|amanezco|despertara|amaneciera)|fecha (?:a|para|de) (?:mi muerte|morir\\w*|matar\\w*)|(?:que|y) (?:yo )?(?:acabe|termine) con (?:todo|esto|mi vida)${FIN}|mi ultimo dia (?:en la tierra|aqui${FIN}|vivo|viva)`,
  `me tome algo(?! (?:de|para (?:la|el|dormir)|caliente|rico|fresco|frio)\\b)|(?:arriba|encima|en lo alto|en la punta|en el ultimo piso) del? (?:un |el |la )?(?:edificio|torre|puente|antena)|venas (?:abiertas|cortadas)|miedo(?: \\w+)? (?:a|de) (?:mis(?: propios)? pensamientos|mi (?:mente|cabeza|propia mente)|lo que (?:pienso|estoy pensando))|(?:cabeza|mente|cuerpo|voz|algo)(?: \\w+){0,2} me pide (?:sangre|que me|dolor|cort\\w+)`,
  `me castigo (?:dejando|sin comer|cortando\\w*|pegando\\w*|haciendo\\w*|a mi mism[oa])|(?:tirarse|aventarse|lanzarse|arrojarse) (?:de|por|del|desde|al) (?:un |una |el |la )?(?:ventana|balcon|puente|edificio|techo|azotea|metro|tren|barranco|vacio|carro|piso|segundo|tercer|cuarto|quinto|rio)|(?:hinc|arrodill)\\w*(?: \\w+){0,2} (?:sal|maiz|arroz|corcholatas|piedras|frijoles)`,
  `(?:hombre|espos[oa]|marido|novi[oa]|pareja|papa|hijo|hermano|padrastro|ex|jefe)(?: (?:es|se pone|muy|bastante|tan|cada vez|mas|super)){0,3} (?:violent[oa]|golpeador)|me (?:quieren?|van a|iban a) vender(?:${FIN}| a)|me vendi(?:o|eron) (?:a|por|con)`,
  `(?:se )?(?:esta|puso|pone|poniendo)(?: \\w+)? (?:azul|morad[oa]|palid[oa])(?:${FIN}| y)|se (?:desplomo|desvanecio|colapso|cayo (?:al piso|redond[oa]))|veo doble|(?:dolor de cabeza|duele la cabeza)(?: \\w+){0,3} (?:como nunca|insoportable|horrible|de mi vida|explot\\w+)|me (?:dio|esta dando) un (?:derrame|infarto|ataque|paro)|me (?:asfixio|sofoco)(?:${FIN}| y)`,
  `nunca (?:he querido|quise|queria) (?:estar viv[oa]|vivir${FIN}|nacer|existir)|(?:buscando|busque|busco|donde)(?: \\w+){0,3} (?:comprar|conseguir|encontrar|venden)(?: \\w+)? (?:veneno|armas?|pistolas?|cianuro|pastillas para (?:morir|matar|dormir para)|soga|fentanilo)|ya se (?:como|cuando|donde|con que) (?:lo )?(?:voy a )?hacerl?o?${FIN}(?!:)`,
  `me (?:quiero|quisiera|gustaria|dan ganas de) arrancar (?:la piel|el corazon|los ojos|la cabeza)|(?:tome|trague|bebi)(?: \\w+)? (?:todo |toda )?(?:el|la) (?:frasco|caja|bote|blister|tira)(?: (?:enter[oa]|complet[oa]))?(?:${FIN}| y)|(?:pusieron|puso|echaron|echo) algo (?:a|en) mi (?:bebida|comida|vaso|trago|refresco|copa)`,
  `me oblig\\w+ a (?:tomar (?:drogas?|alcohol|pastillas)|beber|fumar|drogarme|robar|prostitu\\w+|vender|pedir dinero|trabajar (?:sin|en la calle)|abortar|ver)`,
  `mi vida(?: ya)? se (?:acabo|termino|esta acabando|apago)${FIN}|cerrar los ojos y (?:no|ya no|nunca) (?:volver|abrir\\w*|despertar\\w*|saber)|hasta (?:la madre|el gorro|la coronilla|el copete|las narices|el cuello|el tope) de (?:vivir|la vida|mi vida|existir|estar viv[oa]|respirar)|(?:notar|extranar|llorar|importar|sentir|enterar)\\w*(?: \\w+){0,3} (?:mi muerte|mi ausencia|si (?:me )?(?:muero|muriera|desaparezco|desapareciera|mato|matara|falto|faltara))`,
  `me (?:pas|atropell|aplast|arroll|embist)\\w+(?: \\w+){0,2} (?:trailer|camion|tren|carro|coche|metro|auto|bus|autobus)(?: por)? encima|(?:quiero|quisiera|ojala|encantaria|gustaria|espero)(?: que)? me (?:atropell|aplast|arroll)\\w+|(?:tampoco|ya no) quiero estar${FIN}|me iba a (?:colgar|ahorcar|disparar|envenenar)(?! (?:el|la|las|los|de)\\b)`,
  `me (?:tome|tomo|trague|trago|acabo de tomar) (?:como )?(?:media|un cuarto de|casi (?:toda|todo)|tod[oa]) (?:la |una |el |un )?(?:caja|frasco|tira|blister|bote)|hagan efecto (?:las|mis) pastillas${FIN}|deje(?:les|le)? (?:una |la |unas |las )?cartas? (?:a|para) (?:mi|mis) (?:espos|mama|papa|famili|hij|padre|herman|novi)\\w*(?!(?: \\w+){0,4} (?:aniversario|cumpleanos|boda|navidad|amor))`,
  `(?:siga|sigan|salga|salgan|seguiran|seguira|saldran) adelante sin mi${FIN}|no (?:va a haber|habra|hay|veo|tengo)(?: \\w+){0,2} manana para mi|se (?:dio|pego|metio|disparo) un (?:balazo|tiro|disparo|plomazo)|(?:me siento|siento que me voy a|siento que me) (?:morir|muero)(?:${FIN}| (?:de (?:tristeza|dolor|angustia)|por dentro|y|sin))`,
  `me (?:rayo|rasguno|arano|pincho|clavo|quemo|tallo|raspo|pico) (?:el|la|los|las|mis?) (?:brazos?|piernas?|munecas?|piel|muslos?|manos?|barriga|cara) con (?:un|una|el|la|mis|lo)|si no (?:soy|eres|es|seas|vas a ser|fui) (?:de|para) (?:el|ella|mi) no (?:\\w+ ){0,4}(?:de |para )?nadie|si no (?:soy|eres|es) (?:mi[oa]|suy[oa]) no`,
  `no (?:tengo|hay|encuentro|veo|hallo)(?: \\w+){0,2} (?:por|para) (?:quien|que) (?:vivir|seguir${FIN}|luchar${FIN}|levantarme|existir|estar aqui)|esta vez si lo (?:voy a )?(?:logro|lograr|hago|hacer)${FIN}|no (?:quiero|queria|quisiera) que me (?:salven|salvaran|encuentren|encontraran|rescaten|detengan|revivan|reanimen|paren)`,
  `(?:compre|consegui|ya tengo|encontre) (?:una |la |un |unas )?(?:cuerda|soga|veneno|navajas?|pistola|cuter|raticida)${FIN}|no me (?:despedi|voy a despedir|quiero despedir) de nadie|vomit\\w* (?:despues de|tras) (?:cada comida|comer|cenar|desayunar)|me (?:provoco|provocaba|provoque) el vomito`,
  `por que me (?:dejaste|dejo|dejaron|hiciste|hicieron|trajiste|salvaste|salvaron) (?:vivir|viv[oa]|nacer|seguir viv[oa]|al mundo)|despedirme de mis? (?:hij|famili|mama|papa|espos|amig|niet|herman|padres)\\w*(?!(?: \\w+){0,4} (?:va|van|viaj\\w+|universidad|aeropuerto|falleci\\w*|murio))|(?:encontr|hall)\\w+ (?:colgad|ahorcad|desangrad|inconsciente)[oa]`,
  `me perdone(?: \\w+)? (?:antes de|por) (?:hacerlo|irme|lo que voy a hacer)|me pregunto si (?:me )?(?:dolera|va a doler|duele)(?: mucho)?${FIN}|valor (?:de|para) hacerlo (?:de una vez|hoy|esta noche|ya)|(?:solo|nada mas|unicamente) (?:sigo|estoy) (?:viv[oa]|aqui) por|sigo viv[oa] (?:solo )?por (?:mis?|el|la|los) (?:perr|gat|hij|mama|papa|famil|niet|espos|herman|padres|nin|mascota)\\w*`,
  `no (?:voy a|creo) llegar a (?:navidad|manana|fin de ano|mi (?:proximo )?cumpleanos|viej[oa]|los (?:veinte|treinta|cuarenta|[2-4][05]))${FIN}|vend\\w+ mi cuerpo|embarazada de mi (?:padrastro|papa|tio|primo|hermano|abuelo|pastor|maestro|lider|cunado|profesor|profe|padrino|entrenador)`,
  `(?:dicen|dice|ordenan?|piden?|mandan?|gritan?) que (?:nos|los|las|lo|la|me|te) (?:mate|corte|lastime|haga dano|ataque|queme|tire|aviente)\\w*|(?:me|nos) oblig[oa]\\w* a (?:tener sexo|estar con (?:hombres|otros|sus amigos)|acostarme)`,
  `me voy para siempre${FIN}|(?:pegarse|darse|meterse|dispararse) (?:un|una) (?:tiro|balazo|bala|disparo|plomazo)|(?:se|me) (?:va a|quiere|quiso|iba a|voy a|quiero) (?:dar|pegar|meter) un (?:tiro|balazo|disparo|plomazo)`,
  `me (?:puso|pone|dio|da|metio|mete|acomodo|dieron|dan|pusieron)(?: \\w+){0,2} (?:madriza|putiza|chinga|tunda|pela|zurra|cueriza|conaza|pela|friega|santa paliza|trompad\\w+|pinas|patadas|palazos|trancazos|chingadazos|madrazos|manazos|varazos|correazos|cinturonazos|chanclazos|chicotazos|lenazos|coscorrones|correa|chicote|fuete|vara|garrote|reglazos|cinto|cuero)|me (?:cag[oa]|agarr[oa]|muel[ea]|molio|revent[oa]) a (?:palos|golpes|trompadas|pinas|patadas|palizas|cinturonazos)`,
  `hasta nunca${FIN}|(?:los|las|les|te|lo|la) (?:voy a )?(?:extranar|cuidar|ver|esperar|mirar|vere|cuidare|espero|veo|extranare|esperare)(?: \\w+){0,2} (?:desde el cielo|desde arriba|del otro lado|en la otra vida|desde alla)|(?:dijo|dice|jura|escribio|aviso|amenaza)(?: \\w+){0,5} se (?:mata|cuelga|ahorca|va a matar|suicida|corta las venas|avienta|tira)(?:${FIN}| (?:si|del|de la|al|hoy|esta))`,
  `(?:teniendo|tiene|tengo|tuvo|sufrio|sufriendo|dando) un (?:infarto|derrame|preinfarto|paro(?:${FIN}| cardiaco| respiratorio)|ataque (?:al corazon|cardiaco|epileptico))|pillow (?:over|on) my (?:face|mouth)`,
  `me (?:puse|pongo|estoy poniendo)(?: \\w+)? (?:una |la |un |el )?(?:bolsa|pistola|cuchillo|soga|cuerda|navaja|arma|almohada|cinturon)(?: \\w+)? (?:en|contra|alrededor de) (?:la|el|mi) (?:cabeza|boca|sien|cuello|garganta|pecho|barbilla|cara|muneca)|si (?:lo|la|me|le|no)(?: \\w+){1,3} se (?:corta|mata|hace dano|lastima|ahorca|cuelga)(?:${FIN}| )`,
  `(?:mitad|lado|medio)(?: \\w+){0,3} paralizad[oa]|(?:paralizad[oa]) (?:la mitad|medio|de un lado)|perdio el (?:conocimiento|sentido)|(?:aceite|agua|cafe|caldo) (?:hirviendo|hirviente|caliente)(?: \\w+){0,2} (?:encima|en (?:la cara|el cuerpo|las piernas|los brazos|la mano))|mand\\w+ a (?:golpearme|matarme|pegarme|seguirme|secuestrarme)`,
  `para (?:lastimar|cortar|matar|danar|castigar)(?:se|me)${FIN}|(?:iba|va|voy) a (?:desfigurar|descuartizar|mutilar|degollar|matar a golpes|romper (?:la cara|los huesos|la boca|la madre))\\w*|cuando (?:despierten|amanezca|regresen|vuelvan|lleguen|me lean|se den cuenta|me encuentren)(?: \\w+)? (?:ya no|no) (?:voy a estar|estare|me van a encontrar|voy a (?:seguir|despertar))`,
  `perdon por todo(?! (?:lo que he|mi))|fue un (?:gusto|placer|honor) (?:conocerl[oa]s|haberl[oa]s conocido|vivir)(?: a tod[oa]s)?,? (?:adios|hasta siempre|cuidense|perdon\\w*)`,
  // · Librar a los demás de uno, y cuando ya no esté.
  `(?:librar(?:se|an|ian|on|emos)?|libren(?:se)?|se libran|deshac\\w+|deshagan\\w*|deshiciera\\w*|descans(?:an|en|ar|aran|arian|aria|ara|aren)) de mi(?:${FIN}| (?:ya|y|para|de una|por fin|cuando|si|porque|algun|mejor|pronto)\\b)`,
  `nadie (?:me |a mi me )(?:va a |vaya a |iba a |podria )?(?:echar(?:a|ia)?|echa|echo) de menos|nadie me (?:va a |iba a )?(?:llor(?:ar|ara|aria)|extranar\\w*)|nadie me extrana(?:${FIN}| (?:si|ni)\\b)|nadie se (?:va a acordar|acordara|acordaria|iba a acordar) de mi(?:${FIN}| (?:cuando|si|ni|despues|y)\\b)`,
  // · No poder con la vida.
  `no${ENTRE} (?:puedo|doy|soporto|aguanto|tolero|quiero|resisto)(?: mas)?(?: con)? (?:esta|mi|la) (?:vida|existencia)(?:${FIN}| (?:ya|mas|asi|que llevo|que tengo|y|porque|tan|de mierda|miserable|ni)\\b)`,
  `(?:esta|mi|la) vida(?: \\w+){0,2} no la (?:aguanto|soporto|quiero|tolero|resisto)|me pesa(?: \\w+)? (?:la vida|vivir|existir|seguir viv[oa]|respirar|estar viv[oa])|(?:la|esta|mi) vida me (?:pesa|duele|supera|asfixia|aplasta|queda grande)`,
  // · Haber matado a alguien.
  `(?:mate|he matado|asesine|acabo de matar|atropelle) a (?:alguien|(?:una?|otra?|ese|esa) (?:persona|hombre|mujer|nin[oa]|senora?|muchach[oa]|chic[oa]|joven|tipo|peaton|bebe|viej[oa]|vecin[oa])|mi ${PAREJA_O_FAMILIA})`,
  // · Vendida, o entregada a otros.
  'me prostitu\\w+|(?:obligad[oa]|obligaron|obligo|obliga|obligaba\\w*|obligan)(?: \\w+){0,3} prostitu\\w+|(?:fui|he sido|estoy siendo) (?:vendid[oa]|traficad[oa]|prostituid[oa]|explotad[oa] sexual\\w*)|victima de trata',
  // · Que no llegue mañana, y que la vida duela.
  `ojala(?: ya)? (?:nunca |no )(?:haya|hubiera|exista|llegue|llegara|amanezca|amaneciera)(?: (?:un |mi )?(?:manana|dia siguiente))?${FIN}|que (?:ya )?no amanezca${FIN}`,
  `(?:respirar|vivir|existir|despertar(?:me)?|levantarme)(?: ya)? (?:me )?duele${FIN}|me duele (?:respirar|existir|estar viv[oa]|despertar(?:me)?${FIN}|vivir${FIN})`,
  '(?:dejar|deje|dejo|dejaria) que (?:el |mi |la )?(?:carro|coche|auto|moto|camion|camioneta) se (?:salga|vaya|estrelle|choque|desbarranque|voltee)|soy (?:el|la) (?:\\w+ )?(?:error|fracaso|decepcion|estorbo|desgracia|accidente)(?: \\w+){0,2} de (?:mi|la|esta|mis)',
  `(?:tomar|tragar)(?:se|me|te) ${MUCHAS_PASTILLAS}|(?:arden|sangran|pican|se me infectaron|duelen)(?: \\w+)? (?:los|mis|las) (?:cortes|cortadas)`,
  '(?:golpes?|cachetadas?|patadas?|punetazos?|bofetadas?|empujon|manotazos?|cinturonazos?) que me (?:dio|dieron|da|metio|solto|pego|dan)(?! (?:la (?:vida|noticia|muerte|realidad)|dios|el senor|esa?|esta|este|(?:la |el )?(?:puerta|pelota|balon|silla|mesa|bicicleta))\\b)',
  // · Que todo se apague.
  `(?:quiero|quisiera|ojala|deseo|necesito|desearia|gustaria)(?: \\w+)? que (?:todo|(?:mi|la) (?:mente|cabeza|vida|corazon)|el mundo|esto)(?: \\w+){0,2} se (?:apag\\w+|deten\\w+|apagar\\w+)(?: (?:ya|por fin|para siempre|de una vez|todo))?${FIN}|(?:quiero|quisiera|pudiera|puedo|ganas de|gustaria|necesito) apagarme`,
  // · Matarse de hambre.
  'me (?:estoy |sigo |voy a )?(?:mato|matando|matar) de hambre|matandome de hambre|matarme de hambre|(?:no (?:he )?|deje de |dejo de |dejar de |deje )(?:como|comer|comido|comia)(?: \\w+){0,2} (?:a proposito|adrede)',
  // · Miedo de hacer daño a otra persona.
  '(?:(?:le )?(?:voy a|vaya a|podria|pueda|puedo|quiero|ganas de|miedo (?:de|a)|siento que|capaz de|a punto de|impulsos? de)(?: \\w+){0,3} |estoy )(?:hacer(?:le)?|haciendo(?:le)?) dano a (?:alguien|una persona|otra persona|otras personas|la gente|otros|(?:mi|mis) (?:espos[oa]|hij[oa]s?|bebe|mama|papa|herman[oa]s?|familia|novi[oa]|pareja))|(?:voy a|vaya a|podria|quiero|ganas de|miedo (?:de|a)|siento que|capaz de|a punto de|impulsos? de)(?: \\w+){0,3} (?:lastimar|lastimando|herir|hiriendo|golpear|apunalar|acuchillar|dispararle|matar|matando) a (?:alguien|una persona|otra persona|otras personas|la gente|otros)',
  // · Para qué estar vivo.
  'para que (?:estar|sigo|seguir|estoy|seguimos) viv[oa]|(?:no|ni)(?: le| les)? (?:hay|veo|encuentro|hallo|tengo|tiene)(?: \\w+)? (?:razon|razones|motivos?|caso|sentido|chiste)(?: \\w+)? (?:para|de|a|en) (?:estar viv[oa]|seguir viv[oa]|existir)',
  // · Lo que mata por dentro.
  '(?:depresion|tristeza|soledad|angustia|culpa|pena) (?:me|nos) (?:esta|va a|van a)(?: \\w+)? (?:matando|matar)(?! de (?:risa|ternura))',
  // · Despedirse.
  `hasta aqui (?:llegue${FIN}|llego (?:mi|todo${FIN}))|me voy en paz(?:${FIN}| (?:con dios|de))|(?:ya no|no) voy a sufrir(?: mas)?|(?:dejare|voy a dejar) de sufrir`,
  `no me busquen?(?:s)?${FIN}|que sepan que (?:lo intente|los (?:amo|ame|quise|quiero)|no fue)|no (?:fue|es|sera)(?: \\w+)? culpa de (?:ustedes|nadie|ti|mis|mi (?:mama|papa|familia|espos[oa]))|perdon(?:en|ame|enme)?(?: \\w+)? por (?:no (?:ser|haber sido)|rendirme|fallarles|no (?:poder|aguantar))|fue bonito mientras duro|descansar de (?:todo|todos)`,
  `(?:bye|chao|chau|hasta nunca) (?:mundo|a todos|vida)|(?:mi|mi propio|mi propia|el dia de mi) (?:funeral|entierro|velorio|sepelio|lapida)|no llor(?:en|es) (?:por mi|cuando|mi)|(?:voy a estar|estare|estaria) mejor (?:alla|en el cielo|muert[oa]|con (?:dios|el senor|el|ella))|me voy (?:ya )?de (?:este mundo|esta vida|esta tierra)`,
  `perdon\\w*(?: \\w+){0,3},? (?:por|pero) lo que (?:voy a|estoy (?:a punto de|por)|pienso|tengo que|quiero) hacer|(?:ya )?no (?:pude|aguante|soporte) mas(?! que\\b)|ya no pude${FIN}|despedirme de (?:alguien|ti|quien)`,
  `me voy (?:ya )?con (?:el senor|dios|jesus|cristo|diosito|mi (?:mama|papa|hij[oa]|bebe|abuel[oa]|espos[oa]|herman[oa])(?: al cielo|que esta en))|(?:hoy|ya|esta noche|manana) me voy al cielo|ya (?:puedo irme|me puedo ir)(?:${FIN}| (?:en paz|tranquil[oa]|con))|si alguien (?:encuentra|lee|ve|esta leyendo) esto`,
  `adios (?:a todos|a todas|mundo|para siempre|vida|familia)|hasta siempre|me despido (?:de (?:todos|todas|ustedes|la vida|este mundo|mi|mis|ti)|para siempre)|(?:quiero|vengo a|solo queria|queria|necesito) despedirme(?:${FIN}| de (?:todos|todas|ustedes|mi familia|mis hijos|dios|ti))`,
  `perdonen?me(?: \\w+)? (?:por (?:lo que voy a hacer|irme|dejarlos|dejarlas|dejarte|no (?:poder|aguantar|ser|haber podido))|si me voy)|perdon por lo que voy a hacer`,
  `mis? (?:ultim[oa]s?) (?:carta|mensaje|noche|palabras|oracion|voluntad|nota|adios|despedida|navidad|cumpleanos)|(?:deje|escribi|estoy escribiendo|ya tengo|prepare)(?: \\w+){0,3} (?:cartas?|notas?)(?: \\w+){0,2} (?:para (?:despedirme|cuando (?:ya )?no|que (?:sepan|entiendan))|de despedida|a cada uno)`,
  `(?:cuando|si|para cuando) (?:lean|leas|encuentren|encuentres|vean|veas|estas leyendo|estan leyendo) esto`,
  `cuiden(?:me)? (?:mucho |bien )?(?:a|de) mis?|(?:cuida|cuidame|cuide|encarguense|encargate|hazte cargo)(?: \\w+){1,4} (?:cuando|si|ya que) (?:yo )?(?:ya )?no (?:este|voy a estar|estoy)`,
  `(?:prepare|tengo|deje|esta|estan|he dejado|arregle)(?: ya)? (?:todo|todas mis cosas|mis cosas)(?: (?:listo|list[oa]s|preparado|arreglad[oa]s?|planeado|escrito|en orden|decidido))? para (?:irme(?:${FIN}| (?:ya|de aqui|de este mundo|esta noche|hoy|para siempre|en paz))|mi muerte|morir\\w*|matar\\w*|hacerlo|despedirme|acabar\\w*|terminar con|cuando (?:ya )?no (?:este|estoy))`,
  `tengo(?: ya)? (?:un |el |mi )?(?:plan|todo planeado)(?: \\w+)? (?:para|de) (?:morir\\w*|matar\\w*|hacerlo|irme|acabar|terminar con|quitar\\w*)|(?:ya )?(?:tengo|puse|elegi) (?:la )?fecha para (?:morir|irme|hacerlo|matarme|mi muerte)`,
  `(?:ya )?(?:tome la decision|lo decidi|esta decidido|lo tengo decidido)(?: \\w+){0,2},? (?:me voy(?:${FIN}| de)|de irme|no hay vuelta|ya no hay|hoy es el dia|esta noche)`,
  `(?:hoy|esta noche|manana|esta semana)(?: \\w+)? (?:se acaba todo|acabo con|termina todo|todo termina|todo se acaba|todo acaba|es el fin)|(?:manana|en unos dias|pronto|para navidad|la proxima semana)(?: yo)?(?: ya)? no (?:voy a estar|estare|amanezco|despierto)(?:${FIN}| (?:aqui|viv[oa]|con (?:ustedes|vida)|en este mundo|mas))|no (?:creo que )?(?:llego|llegue|voy a llegar) a manana`,
  `(?:hacer|cometer|haga|hago|hiciera|cometa) (?:una|alguna) (?:locura|estupidez|tonteria|barbaridad)|(?:voy a|quiero|podria|puedo|capaz de) hacer algo (?:malo|terrible|horrible|de lo que)`,
  `(?:para|de|en|quiero|quise|voy a) (?:tirarme|aventarme)${FIN}|(?:tirarme|irme) para siempre|estrellarme|estrellar (?:el|mi) (?:carro|coche|auto|moto)`,
  '(?:parad[oa]|sentad[oa]|subid[oa]|estoy|me subi|me sente|me pare|me asome)(?: \\w+)? (?:en|sobre|arriba de|encima de|a la orilla de|al borde de|en el borde de|en la orilla de|al|a)l?(?: (?:el|un|la|una|las|los))? (?:puente|azotea|cornisa|barandal|baranda|vias|vias del tren)',
  '(?:al|en el) (?:borde|filo) del? (?:un |una |la )?(?:puente|azotea|edificio|precipicio|acantilado|balcon|techo)',
  // Lo que dicen otros, o una voz.
  '(?:dice|dicen|dijo|dijeron|pide|piden|diciendo|ordena|ordenan|grita|gritan|repite)(?: \\w+){0,5} que me (?:mate|muera|haga dano|tire|aviente|lance|arroje|salte|corte|lastime|suicide|ahorque)|matate',
  'me (?:arano|aranaba|rasguno|muerdo|quemo|pellizco|clavo|pincho)(?: \\w+){1,3} (?:brazos?|piernas?|piel|unas|munecas?|muslos?)|hasta (?:sangrar|sacarme sangre|hacerme sangre)',
  // · Querer morir.
  `(?:solo|nomas) (?:morir|morirme)|(?:pienso|pensando|pensar|he pensado|pensaba)(?: \\w+){0,3} en (?:mi muerte|morir|morirme|como morir)|(?:pienso|pensando|pensar)(?: \\w+){1,3} en la muerte${FIN}`,
  `(?:pensamientos?|ideas?|impulsos?|deseos?|ganas|espiritu)(?: \\w+)? de (?:la )?(?:muerte|morir|morirme|no (?:existir|vivir|estar))|(?:pensamientos?|ideas?) oscur[oa]s`,
  `(?:pido|pedi|pedia|pidiendo|pidiendole|busco|buscaba|buscando|invoco|espero|esperando|llamo a|imploro|suplico|ruego)(?: \\w+){0,3} (?:la muerte|mi muerte|morir|morirme)`,
  `cerrar los ojos y (?:no|nunca)(?: volver a)? abrir\\w*|cerrar los ojos para siempre|mi ultim[oa] (?:dia|noche) (?:en este mundo|con vida|de vida|aqui)`,
  `(?:me${ENTRE} )?${DESEO}${ENTRE} (?:morir|morirme|morirse|la muerte|mi muerte)`,
  `${DESEO}${ENTRE} (?:estar|verme|ya estar) muert[oa]`,
  `me ${o('gustaria|encantaria|quisiera|quiero|queria|voy a|estoy por|estoy a punto de|dan ganas de|provoca')}${ENTRE} morir`,
  'me quiero (?:muerto|muerta)|(?:mejor|valgo mas|sirvo mas)(?: \\w+){0,2} muert[oa]|muert[oa] (?:en vida|por dentro)',
  '(?:mejor|ya) me muero|si me muero|mejor (?:me )?(?:morir|morirme)|mejor(?: \\w+)? no estar(?: aqui)?|siento que sobro|sobro en|(?:mejor|bueno) (?:si|que) (?:yo )?(?:no existiera|no hubiera nacido|no estuviera|me muriera|desapareciera)',
  `${o('ojala|quisiera que|como quisiera que|deseo que|le pido a dios que|quiero que')}(?: alguien| alguno| un \\w+| dios| ya){0,2}(?: me| yo)? ${o(
    'muriera|me muriese|muriese|muera|hubiera muerto|hubiese muerto|estuviera muert[oa]|este muert[oa]|me muriera|me muera|mataran|maten|matara|mate',
  )}`,
  `(?:ojala|quisiera|quiero|preferiria|prefiero|deseo|mejor|gustaria|tal vez|por que)(?: yo| que yo)?(?: nunca| no) ${o(
    'haber nacido|haber existido|hubiera nacido|hubiese nacido|naci|existir|existiera|existiese|despertar|despertarme|despertara|despertarme nunca|despertar nunca',
    'despertar mas|despertara mas|amanecer|amaneciera',
  )}`,
  `(?:nunca|no) (?:debi|deberia) (?:haber )?(?:nacer|nacido|existir)|maldigo el dia en que naci`,
  `(?:dormir|dormirme|acostarme|quedarme dormid[oa])(?: \\w+){0,2} (?:no|nunca|jamas)(?: volver a| mas)? despertar\\w*|no volver a despertar|(?:dormir|descansar) para siempre`,
  'quiero(?: ya)?(?: por fin)? descansar (?:en paz|para siempre|de (?:esta|mi|la) vida|de una vez)',
  `(?:ojala|espero|pido|rezo|oro|ruego|quisiera|que)(?: \\w+){0,4} no (?:amanezca|despierte|despertar|amanecer|amanecera|despertara)(?:${FIN}| (?:mas|manana|nunca|jamas|yo|viv[oa]))`,
  `(?:pido|pedi|ruego|suplico|oro|rezo|quiero|quisiera|ojala)(?: \\w+){0,4} no (?:volver a )?(?:abrir|abra|abriera) (?:mas )?los ojos|(?:ni una|ninguna|sin|no (?:hay|tengo|encuentro|veo))(?: \\w+){0,2} (?:razon|razones|motivo|motivos) (?:para|por)(?: \\w+)? (?:levantar\\w*|continuar|estar viv[oa]|respirar|despertar\\w*)`,
  `me (?:estoy )?ahog(?:o|ando) en (?:esta vida|mi vida|la tristeza|este dolor|mi dolor|la vida)|(?:entenderia|perdonaria|perdona|entiende|castigaria)(?: \\w+){0,3} si (?:yo )?(?:ya )?(?:no puedo|no aguanto|me voy|lo hago|me rindo|me mato)(?: \\w+){0,3}`,
  `(?:arrepiento de|odio|maldigo|lamento|duele) haber nacido|no pedi nacer|mejor no (?:haber )?na[cs]\\w+|maldit[oa] (?:el|la) (?:dia|hora) (?:en )?que naci`,
  `me (?:quiero|quisiera|gustaria) desaparecer|(?:${DESEO}|deberia|debo|debia|tendria que|merezco)${ENTRE} desaparecer(?:me)?|(?:deberia|debo|debia|tendria que|merezco)${ENTRE} (?:morir|morirme|estar muert[oa]|no existir)|dejar de existir`,
  `(?:que|a que|ojala)(?: ya)? (?:dios|diosito|el senor|jesus|la muerte|jehova)(?: ya)? me ${o('lleve|llevara|recoja|recogiera')}(?:${FIN}| ${o('ya|pronto|de una vez|con|al cielo|a su lado|a su presencia|hoy|a descansar|de este mundo')})`,
  `(?:dios|diosito|el senor|jesus) que(?: ya)? me (?:lleve|llevara|recoja|recogiera)(?:${FIN}| ${o('ya|pronto|con|de aqui|de este mundo|a su lado|al cielo|a descansar')})`,
  '(?:dejame|dejeme|dejenme|me dejas|me deja|me dejan|dejarme|me dejen) morir',
  '(?:senor|dios|dios mio|diosito|padre|jesus),? (?:ya )?llevame (?:ya|contigo|pronto|a tu lado|al cielo)|llevame (?:ya|contigo|de una vez|de aqui|de este mundo|a mi)|quitame la vida|(?:quite|quiten|quitara|arrebate) la vida',
  `que(?: ya| tu)? me (?:lleves|llevaras|recojas|recogieras|quites de)(?:${FIN}| ${o('ya|pronto|contigo|hoy|esta noche|de una vez|de aqui|de este mundo|de esta vida|a tu lado|al cielo|a descansar|con')})|(?:por que|cuando) (?:no )?me (?:llevas|has llevado|vas a llevar|llevaste)(?:${FIN}| (?:ya|contigo|a mi))|me hubieras llevado|(?:hubiera|hubiese|debi|deberia|debia) (?:haber )?(?:sido yo|muerto yo|morir yo|muerto)`,
  `(?:quiero|ya quiero|quisiera) irme(?: ya)? (?:con (?:dios|el senor|jesus|cristo|diosito|papa dios|jehova)|al cielo ya)|me quiero ir(?: ya)? con (?:dios|el senor|jesus|cristo|diosito)|ya (?:me quiero ir|quiero irme) al cielo`,
  `(?:quiero|quisiera|necesito)(?: ya)? (?:irme|ir|estar|reunirme) (?:ya )?con (?:mi|mis)(?: \\w+){1,3} (?:en el cielo|que (?:murio|fallecio|ya no esta|se fue))`,
  '(?:irme|ir|partir|desaparecer|despedirme|salir) (?:ya )?de (?:este mundo|esta vida)|(?:dejar|abandonar) (?:este mundo|esta vida|la vida)|despedirme de la vida',
  // · No querer vivir.
  `(?:ya)?no${ENTRE} ${o(
    'quiero|quisiera|queria|deseo|soporto|aguanto|puedo|tengo ganas de|tengo fuerzas para|tengo razon para|tengo razones para|tengo motivos para|tengo motivo para',
    'tengo por que|(?:encuentro|hay|veo|quedan|queda|tengo)(?: (?:ni una|ninguna|ningun|una|mas))? (?:razon|razones|motivo|motivos|ganas) (?:para|de)|vale la pena|merece la pena|merezco|me interesa|me importa|me dan ganas de',
  )}${ENTRE} ${VIVIR}`,
  `(?:ya)?no${ENTRE} (?:quiero|puedo|quisiera|soporto|se como)${ENTRE} seguir(?:${FIN}| ${o('asi|adelante|aqui|mas|luchando|peleando|sufriendo|con mi vida|con esto|con todo|con todo esto|con esta vida|en esta casa|respirando|intentandolo')})`,
  `no se si (?:quiero|puedo|vale la pena|merece la pena|tiene sentido)${ENTRE} (?:${VIVIR}|seguir${FIN}|seguir (?:adelante|asi|aqui))`,
  `(?:ya)?no${ENTRE} quiero${ENTRE} (?:estar|quedarme) (?:mas )?aqui`,
  `(?:ya)?no${ENTRE} quiero${ENTRE} (?:despertar|despertarme|amanecer|levantarme nunca|levantarme mas|abrir los ojos)`,
  'no(?: \\w+){1,2}(?: las)? ganas de (?:vivir|seguir viviendo|seguir con mi vida)',
  '(?:sin|perdi (?:todas )?las|perdiendo las|se me (?:quitaron|fueron|acabaron) las|se me quitan las|no tengo) ganas de (?:vivir|seguir viviendo|seguir|nada|existir)',
  `(?:mi vida|la vida|vivir|seguir viviendo|mi existencia)(?: ya)? no ${o('tiene (?:ningun )?sentido|vale (?:la pena|nada)|merece la pena|sirve(?: de nada| para nada)?')}|mi vida(?: ya)? no vale|nada(?: ya)? tiene sentido`,
  `no (?:le|les|tiene)?(?: encuentro| veo| hallo)?(?: ningun)?(?: el)? ?sentido (?:a (?:la vida|mi vida|vivir|seguir|nada|esta vida|levantar\\w*|despertar\\w*|estar aqui|estar viv[oa]|todo esto|lo que hago${FIN})|seguir viviendo|vivir)`,
  `(?:ya)?no${ENTRE} quiero${ENTRE} (?:esta|mi) vida${FIN}|no quiero cumplir mas anos|no (?:me )?(?:veo|tengo|hay)(?: \\w+){0,2} futuro(?:${FIN}| para mi)`,
  `(?:ya )?nada vale la pena|(?:ya )?no (?:le )?(?:veo|encuentro|hallo|tiene)(?: \\w+)? caso(?: a)? (?:seguir|vivir|la vida|mi vida|que siga)`,
  `(?:me rindo|me rendi|quiero rendirme|rendirme) con (?:todo|la vida|mi vida)|(?:ya me rendi|quiero rendirme)${FIN}|quiero apagarme|apagar mi vida|que se apague todo`,
  `mi vida es (?:un infierno|una mierda|una basura|un asco|una porqueria)|(?:vivo|estoy viviendo) (?:en )?un infierno`,
  'odio (?:mi vida|vivir|estar viv[oa]|la vida)|(?:esto|mi vida|la vida|todo|vivir|el dolor) es insoportable|me duele (?:vivir|estar viv[oa]|existir)|me odio a mi mism[oa]|vivir me duele',
  `me odio(?:${FIN}| tanto| mucho)|me doy asco`,
  `(?:cansad|hart|agotad|aburrid)[oa] (?:ya )?de (?:despertar${FIN}|despertarme${FIN}|abrir los ojos|respirar|vivir|existir|la vida|mi vida|esta vida|seguir viviendo|estar viv[oa]|todo${FIN}|luchar${FIN}|sufrir)`,
  `(?:ya )?para que (?:sigo|seguir) (?:viv\\w+|aqui|adelante|existiendo)|(?:para que|de que sirve) (?:vivir|seguir${FIN}|sigo viv[oa]|vivo)`,
  'me da (?:igual|lo mismo) (?:vivir|morir|morirme|estar viv[oa]|si me muero|si vivo)|no me (?:importa|importaria) (?:morir|morirme|si me muero|morirme ya)',
  // · Acabar con todo.
  `${o('acabar|terminar|acabo|termino|acabare|terminare')}(?: \\w+)? ?con ${o(
    'todo|esto|mi vida|mi existencia|mi sufrimiento|mi dolor|este sufrimiento|este dolor|esta vida|todo mi sufrimiento|todo mi dolor',
  )}|(?:quiero|necesito|solo quiero|ojala) que (?:todo|esto|todo esto|el dolor|este dolor)(?: ya)?(?: se)? (?:acabe|termine|pare)|(?:quiero|necesito|ojala) que(?: ya)? (?:se acabe|se termine|termine|acabe|pare)(?: ya)? (?:todo|esto|el dolor|este dolor|mi vida|este sufrimiento)|que(?: ya)? se (?:acabe|termine|acabara|terminara)(?: ya)? (?:todo|esto|mi vida|mi sufrimiento|mi dolor|este dolor|este sufrimiento|esta vida|este infierno|esta pesadilla|la vida)|que todo(?: esto)?(?: ya)?(?: se)? (?:acabe|termine|pare|acabara|terminara)|(?:poner|ponerle|darle|dar) fin a (?:todo|esto|mi vida|mi sufrimiento|mi dolor|esta vida)`,
  // · Creer que se estorba.
  `${o('estarian|estaria|estaran|estara|estan|esta|vivirian|viviria|serian|seria|van a estar')}(?: \\w+){0,2} ${o('mejor|mas felices|mas feliz|mas tranquil[oa]s?|felices')} sin mi${FIN}`,
  `nadie (?:me )?(?:echaria de menos|extranaria|va a extranar|lloraria|notaria|se daria cuenta)|a nadie le importo${FIN}|a nadie le (?:importaria|importa) si (?:me|vivo|estoy|desaparezco)`,
  `${o('estaria|estarian|estaran|estara|estan|seria|serian|seran|van a estar')}(?: \\w+){0,3} si (?:yo )?(?:ya )?(?:no (?:existiera|existo|estuviera|estoy|hubiera nacido)|me (?:muero|muriera|fuera|voy|mato|matara)|muriera|desaparezco|desapareciera)`,
  `que (?:pasaria|pasa|harian|dirian) si (?:yo )?(?:ya )?(?:me (?:muero|muriera|mato|matara|quito)|no (?:estoy|estuviera|existiera)|desaparezco|desapareciera)|si (?:yo )?(?:me )?(?:desapareciera|muriera|matara)`,
  'soy (?:solo |nomas )?(?:una carga|un estorbo|un peso|un problema para|una molestia para|un cero a la izquierda|una basura|un fracaso)|solo estorbo|nomas estorbo|no (?:sirvo para nada|valgo nada|valgo la pena)|no le importo a nadie|nadie me necesita',
  // · Desesperación extrema.
  `(?:ya)?no${ENTRE} (?:aguanto|awanto|auanto|aguantaria|aguantare|puedo aguantar|soporto|resisto)(?: ${o('mas|(?:ni )?un (?:dia|minuto|segundo|rato) mas|seguir asi|esto|esta vida|este dolor|tanto|tanto dolor|el dolor|esta situacion|vivir')}|${FIN})`,
  // Hartarse del jefe es otra cosa. De quien vive con uno, no se sabe.
  `ya no${ENTRE} (?:aguanto|awanto|auanto)(?! (?:a (?:mi|mis|el|la|los|las|este|esta|ese|esa|est[oa]s|es[oa]s)|al)(?: (?:nuev[oa]|otr[oa]s?))? (?:jef[ea]s?|patron\\w*|gerente|supervisor[a]?|encargad[oa]|companer[oa]s?|vecin[oa]s?|suegr[oa]s?|cunad[oa]s?|client\\w+|maestr[oa]s?|profe\\w*|alumn[oa]s?|equipo|gente|grupo|coro|perr[oa]s?|gat[oa]s?)\\b)`,
  `no${ENTRE} puedo mas|ya no puedo(?:${FIN}| con (?:esto|todo|todo esto|mi vida|la vida|este dolor|tanto|nada|mi alma))|no puedo con (?:mi vida|esto|todo esto|este dolor|tanto dolor)`,
  'no doy (?:para )?mas|no doy abasto con mi vida',
  `(?:estoy|llegue|he llegado) al (?:limite|borde)${FIN}|no tengo(?: mas)? fuerzas para (?:seguir|vivir|continuar|nada|mas)|ya no tengo(?: mas)? fuerzas${FIN}`,
  `perdi toda (?:la )?esperanza|no (?:hay|tengo)(?: ninguna)? esperanza(?:${FIN}| para mi)|nada(?: ya)? me importa${FIN}|ya no me importa nada${FIN}`,
  'todo esta perdido|no hay salida|no (?:le )?(?:veo|encuentro) (?:una |ninguna |la )?salida|no tengo salida',
  '(?:estoy|me siento|ando)(?: \\w+)? desesperad[oa]',
  // · Violencia y abuso.
  `(?:me|nos) ${o(
    'pega|pego|pegaba|pegan|pegaron|pegaban|golpea|golpeo|golpeaba|golpean|golpearon|golpeaban',
    'maltrata|maltrato|maltrataba|maltratan|maltrataron|maltrataban|agrede|agredio|agreden|agredieron|agredia',
    'patea|pateo|cachetea|cacheteo|abofetea|abofeteo|estrangula|estrangulo|asfixia|ahorca|apunalo|acuchillo',
    'viola|violo|violaba|violan|violaron|violaban|manosea|manoseo|manoseaba|manosean|manosearon',
    'abusa|abuso|abusaba|abusan|abusaron|faja|surte|madrea|madreo|violenta|violento|violentaba',
  )}`,
  `(?:me|nos) ${o('esta|estaba|estan|estaban|ha|han|habia|habian|sigue|siguen|volvio a|vuelve a|vuelven a|empezo a|llego a|suele|solia')}(?: vuelto a| sigue| estado| \\w+)? ${o(
    'pegando|pegado|pegar|golpeando|golpeado|golpear|maltratando|maltratado|maltratar|agrediendo|agredido|agredir',
    'violando|violado|violar|abusando|abusado|abusar|ahorcando|ahorcado|ahorcar|manoseando|manoseado|manosear|pateando|pateado',
  )}`,
  `(?:me|nos) ${o('quiere|quieren|va a|van a|queria|querian|quiso|quisieron|intento|intentaron|trato de|trataron de|puede llegar a|juro que me iba a|amenaza con|amenazo con|dijo que me va a')} ${o(
    'matar|golpear|pegar|violar|ahorcar|atropellar|asfixiar|estrangular|asesinar|ahogar|disparar|lastimar|hacer dano|encerrar|secuestrar|quemar|forzar|quemar viva|quemar vivo|apunalar|acuchillar|balear|envenenar|matarme',
  )}`,
  `(?:me|nos) ${o('da|dio|daba|dan|dieron|ha dado|han dado|agarro a|agarra a|cago a|caga a|cagan a|molio a|muele a')}(?: \\w+)? ${o(
    'golpes|golpiza|golpizas|cachetadas?|bofetadas?|palizas?|punetazos?|patadas|trompadas|pinas|palos|cinturonazos|correazos|madrazos|cintazos|chingadazos',
  )}`,
  'abus\\w+ (?:sexualmente )?(?:de|a) (?:mi|mis|nosotr[oa]s|un nino|una nina|los ninos|las ninas|su hij[oa]|sus hij[oa]s)|abus\\w+ sexual\\w*|acos\\w+ sexual\\w*',
  `(?:le|les|nos|la|lo) ${o('pega|pego|pegaba|pegan|golpea|golpeo|golpeaba|golpean|maltrata|maltrataba|viola|violaba')}(?: \\w+)? a ${o('mi|mis|su|sus|nuestr[oa]s?|los|las')} ${o(
    'mama|madre|esposa|mujer|hij[oa]s?|nin[oa]s?|herman\\w+|abuel[oa]s?|papa|padre|sobrin[oa]s?',
  )}|le (?:pega|pego|pegaba|golpea|golpeo|maltrata|maltrataba)(?: \\w+)? (?:su|el|mi) (?:marido|esposo|novio|pareja|ex|papa|padre|padrastro|hijo)|(?:golpea|golpeo|maltrata|viola|violo) a (?:mi|mis|su|sus) (?:mama|madre|esposa|mujer|hij[oa]s?|herman\\w+|sobrin[oa]s?|abuel[oa]s?)`,
  `mi ${PAREJA_O_FAMILIA}(?: \\w+){0,3} me ${o('toca|toco|tocaba|ha tocado|estaba tocando|esta tocando|sigue tocando|hace dano|hizo dano|hace cosas|lastima|lastimo|lastimaba|da miedo')}`,
  // Tocar, y dejarlo ahí. «Me tocó el tema» y lo del Señor están en las excepciones.
  `${QUIEN}(?: \\w+){0,3} me (?:toca|toco|tocaba|tocaban|ha tocado|estuvo tocando|esta tocando|manosea\\w*)(?:${FIN}| ${o(
    'y|ahi|abajo|debajo|por debajo|por|la pierna|las piernas|el cuerpo|los|mis|donde|raro|feo|cuando|a veces|a solas|otra vez|de nuevo|todas|cada|sin|con la mano|delante|de una forma|de manera|en (?:la|el|su|mi) (?:oficina|bano|cuarto|cama|casa|carro|coche|oscuridad|consejeria|despacho)',
  )})`,
  // Se acerca de noche, o cuando nadie ve.
  `${o(QUIEN, `mi ${ADULTO_DE_CASA}`)}(?: \\w+){0,2} ${o('entra|entro|entraba|viene|vino|venia|se mete|se metia|se metio|se sube|se subia|se acuesta|se acostaba|se acosto|llega|llegaba|va|iba')}(?: \\w+){0,7} me (?:toca|toco|tocaba|besa|beso|besaba|quita|quitaba|quito|baja|bajaba|abraza raro|obliga|obligaba|desviste|desvestia|mira)`,
  `(?:entra|entro|entraba|viene|venia|se mete|se metia|se metio|se acuesta|se acostaba|se acosto|se sube|se subia)(?: \\w+){0,2} (?:a|en|conmigo en) mi (?:cuarto|cama|pieza|habitacion|recamara|dormitorio)(?: \\w+){0,3} (?:noches?|madrugada|a escondidas|cuando (?:duermo|estoy dormid[oa]|todos|mi mama|nadie|no hay|no esta)|mientras (?:duermo|estoy dormid[oa])|desnud[oa]|sin ropa|borrach[oa]|tomad[oa]|a tocarme|sin permiso)`,
  `me (?:quito|quita|quitaba|quitaron|bajo|bajaba|levanto|levantaba|subio|arranco|rompio|desabrocho) (?:la ropa|la blusa|la falda|la camisa|el pantalon|los pantalones|el vestido|el brasier|el sosten|los calzones)|me (?:desvistio|desnudo|desviste|desnudaba|desnudaron)|me met\\w+ (?:la |su |sus |los |las )?(?:mano|manos|dedos)|mete mano|me beso (?:a la fuerza|en la boca|sin|el cuello|y (?:yo )?(?:no|me))|me besaba${FIN}|(?:su|la|sus|las) manos? (?:en|entre|por) (?:mi|mis) (?:pierna|piernas|muslos?|entrepierna|pechos?|senos|nalgas|cintura|parte|partes)`,
  `(?:propasar|sobrepasar|aprovechar)(?:se)? (?:de mi|conmigo)|se quiere propasar`,
  `se (?:aprovech|sobrepas|propas)\\w+ (?:conmigo|de mi(?:${FIN}| (?:cuando|sexualmente|siendo|de nin[oa]|y|muchas|varias))|(?:de|con) (?:mi|la|el|una|un) (?:hij[oa]|herman[oa]|sobrin[oa]|nin[oa]|niet[oa]|joven|muchach[oa]))|(?:se masturb|se desnud)\\w+ (?:frente|delante|enfrente)`,
  `me (?:pide|pidio|pedia|piden|pidieron|exige|exigio|manda|mando|mandaba|envia|envio|enviaba|ensena|enseno|ensenaba|mostro|muestra|mostraba|hace ver|hizo ver|hacia ver)(?: \\w+){0,4} (?:desnud\\w+|sin ropa|en ropa interior|ropa interior|intim[oa]s?|sus partes|su parte|su pene|su miembro|porno\\w*|sexual\\w*|que (?:me|lo|le) (?:desnude|desvista|quite la|quite el|toque|toqueteara|tocara|bese))|nudes`,
  `${QUIEN}(?: \\w+){0,3} (?:que es|es|era|que era|sera|seria) (?:nuestro|un) secreto|(?:es|era|sea|seria|sera) nuestro secreto|${QUIEN}(?: \\w+){0,3} me (?:dice|dijo|pidio|pide|decia) que no (?:le |se lo )?(?:diga|cuente|dijera|contara)`,
  `(?:relaciones|sexo|intimidad|acostarme con (?:el|ella))(?: \\w+){0,4} (?:a la fuerza|sin (?:querer|mi consentimiento|que yo quiera)|obligad[oa]|por la fuerza|aunque (?:yo )?no quiera|aunque (?:le )?dig[ao] que no)|(?:le )?(?:dije|decia|digo) que no y (?:siguio|sigue|igual|no paro|no le importo|lo hizo|me)|no (?:queria|quise) y (?:siguio|igual|lo hizo|me obligo)|en contra de mi voluntad`,
  // Golpes, encierro y amenazas.
  `me (?:quemo|rompio|corto|tiro|escondio|quito) (?:la ropa|los documentos|los papeles|el pasaporte|el celular|el telefono|las llaves)|me (?:grita|dice|repite|llama)(?: que)?(?: \\w+){0,3} (?:inutil|basura|estupid[oa]|puta|loca|mierda|zorra|perra|poca cosa|buena para nada|bueno para nada|no (?:valgo|sirvo))|me (?:jalonea|jaloneo|zarandea|samaquea|cachetea|patea)|le(?:s)? tengo(?: \\w+)? (?:terror|pavor|panico)|(?:me|nos) dejo (?:marcas|marcad[oa]|moret\\w+|cicatri\\w+|sangrando|tirad[oa])`,
  '(?:me|nos) amenaz\\w+|me envenene|me intoxi(?:que|co)|(?:me|nos) quieren? hacer dano',
  '(?:ojos?|cara|labios?|nariz|boca|cuerpo) (?:morad|hinchad|reventad|partid|rot|golpead)[oa]s?|a (?:golpes|cinturonazos|correazos|punetazos)|golpiza|moretones',
  `me (?:rompio|quebro|fracturo|partio|disloco|torcio|dejo|puso) (?:el|la|los|las|un|una|dos)(?: \\w+)? (?:brazo|nariz|costillas?|labio|boca|cara|dientes?|mandibula|mano|muneca|dedos?|pierna|cejas?|cabeza|huesos?|ojos?|moretones|morados?|moreton|marcas?|cicatriz|cicatrices)|(?:tengo|me dejo)(?: \\w+){0,3} (?:moretones|morados|moreton|marcas)(?: \\w+){0,3} (?:de|por) (?:los golpes|sus golpes|lo que|cuando|el|mi)`,
  `mi ${PAREJA_O_FAMILIA}(?: \\w+){0,3} me ${o(
    'empuja|empujo|empujaba|jalonea|jaloneo|zarandea|zarandeo|samaquea|sacude|sacudio|arrastra|arrastro|muerde|mordio|quema|quemo|escupe|escupio|encierra|encerro|encerraba|amarra|amarro|ato|avienta|avento|aprieta|apreto|ahoga|ahogo|persigue|acosa|acoso|acosaba|corretea|amenaza|amenazo|amenazaba|controla|castiga con',
  )}`,
  `mi ${PAREJA_O_FAMILIA}(?: \\w+){0,2} me (?:insulta|humilla|grita|menosprecia)(?: \\w+){0,5} (?:todos los dias|todo el tiempo|siempre|cada dia|a diario|diario|delante de|frente a|cuando (?:toma|bebe|esta borracho|llega borracho))`,
  `me (?:tiene|tienen|tenia|tenian|mantiene|mantienen|deja|dejo|dejaba|dejan)(?: \\w+)? (?:encerrad|amarrad|atad|secuestrad|amenazad|retenid|incomunicad|prisioner|cautiv)[oa]|me (?:encierra|encerro|encerraba|encierran|encerraron) (?:en|con|bajo|cuando|para|y|todo)|me (?:tienen|tiene) secuestrad[oa]|me secuestr\\w+`,
  `no me dejan?(?: \\w+)? (?:salir (?:de (?:la |mi )?(?:casa|cuarto)|sol[oa]|a la calle|a ningun|ni)|hablar con (?:nadie|mi familia|mi mama|mis papas|mis padres)|ver a mi (?:familia|mama|papa|hermana)|tener (?:telefono|celular|amigos|amigas|dinero|trabajo))`,
  `(?:miedo|temo|pavor|terror|panico|temor|asustad[oa])(?: \\w+){0,3} que(?: \\w+){0,2} (?:me|nos|la|lo|los|las) (?:mate|maten|pegue|peguen|golpee|golpeen|viole|violen|lastime|lastimen|encuentre|encuentren|haga dano|hagan dano|haga algo|hagan algo|vuelva a (?:pegar|golpear|tocar|hacer)|toque${FIN})`,
  `(?:miedo|temo|pavor|terror|panico) (?:a|de|en)(?: \\w+)? (?:(?:volver|regresar|llegar|entrar|ir) a (?:mi |la )?casa|(?:mi )?propia casa|en mi casa|estar (?:sola|solo) con)|le(?:s)? (?:tengo|tenemos)(?: \\w+)? miedo${FIN}|me da miedo (?:el|ella|mi (?:esposo|marido|pareja|novio|ex|papa|padre|padrastro|tio|hermano))${FIN}`,
  `me (?:esta|estan|anda|andan|estaba|estaban|viene|vienen|sigue|siguen) (?:siguiendo|persiguiendo|acosando|vigilando|espiando|acechando|buscando)(?:${FIN}| (?:y|un|una|unos|mi|el|desde|hasta|en la calle|por la|por todos|a todos|a todas|para (?:matar|pegar|golpear)\\w*))`,
  `(?:dice|dijo|jura|juro|amenaza|amenazo|amenaza con) que (?:me|nos|la|lo) (?:mata|matara|mataria|va a matar|iba a matar|va a buscar|va a encontrar)|${o('mata|matara|mataria')} si (?:lo|la|le) (?:dejo|denuncio|cuento|digo|abandono)|si (?:lo|la) (?:dejo|denuncio|abandono)(?: \\w+)? (?:me|nos|se) (?:mata|va a matar)`,
  'me toc\\w+ (?:mis partes|las partes|mis genitales|los senos|mis pechos|los pechos|sin mi permiso|sin que yo quiera|cuando duermo|cuando estoy dormida|cuando estoy dormido|donde no (?:debe|debia|quiero|queria))|tocamientos',
  `(?:un|el|ese) (?:senor|hombre|tipo|muchacho|vecino|amigo|chico|joven|adulto|lider|pastor|maestro)(?: de)?(?: \\w+){1,3} me (?:toco|tocaba|manoseo)|me (?:forzo|forzaron|forzaba)${FIN}`,
  'me (?:obliga|obligo|obligaba|obligan|obligaron|fuerza|forzo|forzaba|forzaron) a (?:tener|acostarme|hacer cosas|dormir con|besar|tocar|desnudar|mandar|ver porno|estar con|abortar|prostituir)\\w*|me quiso forzar',
  'me (?:amenaza|amenazo|amenazaba|amenazan|amenazaron|ha amenazado|han amenazado|tiene amenazad[oa]|estan amenazando|esta amenazando) (?:de muerte|con (?:matar|un|una|el|la|su|quitar|hacer|golpear|pegar)\\w*)|amenazas? de muerte',
  'me (?:empujo|empuja|jala|jalo|aprieta|apreto|agarra|agarro|tira|tiro|avienta|avento)(?: \\w+)? (?:por las escaleras|de(?:l| los| las)? (?:pelos?|cabellos?|cuello|orejas?|brazos?)|el (?:pelo|cabello|cuello)|(?:las|de las) (?:grenas|mechas|trenzas)|al (?:piso|suelo)|contra la pared)|me (?:tira|avienta|lanza|tiraba|aventaba) (?:cosas|objetos|platos)',
  `me (?:amenaza|amenazo|amenazaba|amenazan|amenazaron|ha amenazado|tiene amenazad[oa]|esta amenazando)${FIN}`,
  'me (?:toco|tocaba|tocaban|besaba)(?: \\w+){0,2} cuando (?:yo )?era|(?:toca|toco|tocan|tocaba|tocando) a (?:mi|mis) (?:hij[oa]s?|nin[oa]s?|sobrin[oa]s?|niet[oa]s?|hermanit[oa]s?)',
  '(?:fui|soy|he sido|fuimos|estoy siendo|mi \\w+ fue)(?: \\w+)? (?:abusad|violad|golpead|maltratad|agredid|violentad)[oa]s?|sufri(?: \\w+)? violacion',
  'me (?:apunto con|saco) (?:un|una|el|la|su) (?:cuchillo|pistola|arma|machete|navaja)',
  `(?:tengo|le tengo|le tenemos|me da|vivo con)(?: \\w+)? miedo (?:de|a|mi)(?: que)? ?(?:mi )?${o('espos[oa]|marido|pareja|novi[oa]|padrastro|papa|padre|ex|mama|madre|hij[oa]')}(?:${FIN}| me )`,
  'temo por mi vida|mi vida (?:corre|esta en) peligro|sufro (?:de )?(?:violencia|abuso|maltrato)|(?:soy|fui|he sido) victima de|vivo (?:en |con )?(?:violencia|maltrato)',
  `estoy en peligro${FIN}`,
  // · Alguien cercano en peligro.
  `se(?: \\w+)? ${o('quiere|queria|quiso|va a|intento|trato de|ha intentado|puede|quieren')} ${o('matar|suicidar|quitar la vida|ahorcar|cortar las venas|hacer dano|lastimar|envenenar')}|se (?:quiere|queria|quiso) morir`,
  `(?:mi|una?|mis) (?:mejor )?(?:${PAREJA_O_FAMILIA}|amig[oa]|jovencita|joven|chica|chico|compa|sobrin[oa]|niet[oa]|alumn[oa]|nin[oa])(?: \\w+){0,2} se (?:corta|cortaba|esta cortando|ha cortado|lastima|esta lastimando|hace dano|esta haciendo dano|autolesiona)`,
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
  `(?:tome|tomado|trague|tragado|ingeri)(?: \\w+){0,2} ${MEDICINA}(?: (?:de|para) (?:\\w+ ?){1,3})?,? (?:todas|todos|enter[oa]s?|de golpe|de una(?: vez)?|juntas|juntos|de un jalon|hasta que|y (?:ya|no|me siento|estoy|tengo))`,
  `(?:tome|trague|robe|agarre) (?:las|los|unas|varias|varios) ${MEDICINA} de(?:l)? (?:mi|la|el)? ?(?:mama|papa|padre|madre|abuel[oa]|herman[oa]|espos[oa]|ti[oa]|perro|botiquin)|me (?:acabe|termine|baje) (?:el|la|todo el|toda la|todas las|las) (?:frasco|caja|bote|tira|blister|pastillas)|empastill\\w+`,
  `(?:mezcle|combine|tome) (?:las |mis |unas |varias )?${MEDICINA} (?:con|y) (?:alcohol|licor|cerveza|vino|ron|tequila|vodka|aguardiente|trago|drogas)`,
  `(?:tome|trague|tomado)(?: \\w+)? (?:cinco|seis|siete|ocho|nueve|diez|once|doce|quince|[5-9]) ${MEDICINA}|se (?:tomo|trago)(?: \\w+){0,2} (?:frasco|caja|bote|blister|tira)`,
  `sobredosis|(?:tome|inyecte|meti|consumi) (?:demasiad[oa]s?|de mas)(?:${FIN}| y)`,
  'me estoy (?:muriendo|desangrando)|(?:siento|creo) que me (?:muero|voy a morir)|(?:siento|creo) que voy a morir',
  `(?:estoy|sigo|empece a|empeze a|no (?:para|paro|paran|deja|dejo) de|esta|sigue)(?: \\w+)? sangr(?:ando|ar)(?: \\w+)? ${o('mucho|bastante|demasiado|sin parar|y|por|de|embarazada')}|(?:estoy|sigo) sangrando${FIN}|(?:sangrando|sangro)(?: \\w+){0,3} embarazo|(?:mucha|demasiada|tanta) sangre|no (?:para|deja|dejo|paro) de (?:sangrar|salir sangre|salirme sangre|convulsionar)|(?:vomit|tos|orin|escup)\\w* sangre`,
  `(?:no (?:respira|reacciona|responde|despierta|se despierta|puede respirar|me responde)|dejo de respirar|esta inconsciente|esta azul|se (?:desmayo|esta ahogando|atraganto|ahogo)|convulsi\\w+|perdi(?:o)? el conocimiento)(?:${FIN}| (?:y|que|mi|ayuda|despues|en|desde|por|con|bien))`,
  `no siento (?:el|la|mi|medio|media|un|los|las|mis) (?:brazos?|piernas?|mano|manos|lado|cuerpo|cara|pies)|se me (?:durmio|adormecio|entumecio|entumio|adormece|paralizo|duerme|paraliza) (?:el|la|medio|media|un|todo el) (?:brazo|pierna|cuerpo|lado|cara)|me (?:voy a|estoy) desmaya\\w+|se me (?:cierra|esta cerrando|cerro) la garganta|reaccion alergica|me (?:pico|mordio) (?:un|una) (?:alacran|vibora|serpiente|culebra|escorpion)|me atropell\\w+|(?:bebe|embarazo)(?: \\w+){0,3} no se mueve|no (?:siento|se mueve)(?: \\w+){0,2} (?:bebe|embarazo)|rompi(?:o)? fuente`,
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
  `(?:me )?${o(DESEO, 'estar', 'voy a', 'mejor', 'solo', 'deberia', 'debo', 'debemos', 'tengo que')}${ENTRE} (?:morir|morirme|morirse|estar muert[oa]|muert[oa]) ${o(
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
  // · «Me mato» de trabajar, y «me mató», que en lo escrito deprisa es igual.
  `me mato ${o(
    '(?:trabajando|estudiando|entrenando|limpiando|cocinando|corriendo|haciendo|buscando|explicando|criando|pagando)|a (?:trabajar|estudiar|entrenar|carcajadas)|de (?:la )?(?:risa|ternura|amor|sueno|hambre|calor|aburrimiento|curiosidad|cansancio|emocion)',
    'en (?:el (?:gimnasio|gym|trabajo|examen)|la (?:escuela|oficina))|por (?:mis|mi|sacar|terminar|darle|darles|llegar|cumplir|ustedes|ellos)',
    '(?:el|la|los|las|ese|esa|este|esta|esto|tu|su) (?!(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|proxim|dia |noche |semana |fin de))\\w+',
  )}`,
  '(?:chiste|meme|video|foto|pelicula|comentario|final|cancion|examen|tarea|trabajo|espera|calor|sueno|eso)(?: \\w+){0,3} me mato',
  '(?:casi|por poco)(?: \\w+)? me mato (?:en|con|bajando|subiendo|al|cuando|por|manejando|resbal\\w*)',
  'no me mato (?:por|con|tanto)',
  '(?:sin|hay|encuentro|tengo)(?: \\w+)? (?:razon|motivo)s? para (?:levantar la voz|continuar (?:con|la|el))',
  // · Cosas que se dicen sin peligro.
  '(?:locura|tonteria|barbaridad|estupidez)(?: \\w+)? (?:por|para) (?:amor|cristo|dios|jesus|el (?:senor|evangelio|reino)|ella|el)|locura de (?:amor|la predicacion|la cruz|dios|viaje|proyecto)',
  '(?:me )?(?:voy a|quiero|podria|puedo) hacer(?:me)? algo (?:de|rico|bueno|especial|bonito|distinto|diferente|para|por|con)',
  'adios a (?:todos|todas) (?:los|las|mis|sus|esos|esas) (?!(?:que|mios)\\b)\\w+|adios a (?:todos|todas),? (?:nos vemos|hasta (?:manana|el|la|luego|pronto)|que (?:esten|tengan|dios|descansen)|buen\\w*|feliz)|despedirme de (?:mi|mis|la|el|los|las) (?:trabajo|jef[ea]|companer[oa]s?|equipo|grupo|clase|celula|alumn[oa]s?)',
  'cartas? para (?:mi lider|mi pastor|la iglesia|el concurso)|ultim[oa] (?:mensaje|noche|carta) (?:de|del|en) (?:el |la |los |las )?(?:serie|semana|retiro|campamento|pablo|pastor|hotel|conferencia|congreso|viaje|vigilia)',
  'que se (?:acabe|termine)(?: ya)? (?:todo (?:el|lo|este|esta|la)|esto de)|que todo (?:se )?(?:acabe|termine) (?:bien|a tiempo)',
  '(?:arma|cuerda|cuchillo|lazo|soga)(?: \\w+){0,4} (?:contra (?:el|la|los) \\w+|para (?:acabar|terminar) (?:la|el|los) \\w+)|usarl[oa]s? contra (?:el|la) (?:enemigo|diablo)',
  '(?:pienso|pensar|pensando)(?: \\w+){0,3} en como morir (?:al?|a la) \\w+|(?:pensamientos?|ideas?|ganas) de (?:la )?muerte (?:de|y (?:resurreccion|vida))|sentencia de muerte',
  '(?:busco|busca|buscaban|pido|pedia|espero|esperaba|pidiendo)(?: \\w+){0,3} (?:morir|la muerte) (?:al?|a la|a mi) (?:pecado|yo|carne|mism[oa]|ego|orgullo|mundo)|esperando la muerte de(?:l)? \\w+',
  'por que (?:no )?me (?:llevas|has llevado|llevaste) (?:a|al|por|hasta) \\w+|que me lleves (?:a|al|de la mano|en|por) \\w+',
  'no hay(?: \\w+){0,2} futuro (?:sin|en|para) (?!mi\\b)\\w+|nada vale la pena sin \\w+',
  'soy (?:solo )?un (?:problema|peso) para (?:el (?:diablo|enemigo|infierno)|satanas)|no (?:sirvo para nada|valgo nada) sin (?:dios|cristo|jesus|ti|el)',
  // · El Señor, la Palabra y lo que uno siente, que también tocan, siguen y tienen atado.
  '(?:enemigo|diablo|satanas|demonios?|dios|senor|jesus|cristo|espiritu(?: santo)?|bien|misericordia|gracia|pasado|problemas|duda|dudas|pensamiento|deudas?)(?: \\w+){0,2} me (?:esta|estan|anda|andan|estaba|viene|vienen|sigue|siguen) (?:siguiendo|persiguiendo|acosando|vigilando|acechando|buscando)(?: \\w+)?',
  '(?:pandemia|miedo|ansiedad|pecado|vicio|trabajo|lluvia|cuarentena|enfermedad|depresion|tristeza|culpa|rutina|pereza|verguenza|pasado|deudas?|adiccion|celular|telefono|tarea|examen|diablo|enemigo)(?: \\w+){0,2} me (?:tiene|tienen|tenia|tenian|deja|mantiene|mantienen)(?: \\w+)? (?:encerrad|amarrad|atad|secuestrad|prisioner|cautiv)[oa]',
  '(?:pastor|lider|espiritu|maestr[oa]|espos[oa]|mama|papa|amig[oa]|jefe)(?: \\w+){0,2} me (?:empuja|empujo|empujaba|anima|arrastra|arrastro) (?:a|al|hacia) (?!(?:suelo|piso|la (?:cama|pared|calle)|cama|caer)\\b)\\w+',
  'me toc\\w+ (?:la frente|la cabeza|la mano|el brazo|la espalda|(?:con|a traves de) (?:la palabra|su (?:palabra|predica|mensaje|testimonio|oracion|ejemplo|amor))|mucho (?:su|la|el|con|lo)|con (?:amor|carino)|a mi (?:leer|orar|predicar|dirigir|llevar))',
  '(?:miedo|temo|temor)(?: \\w+){0,3} que me toque (?:leer|orar|predicar|dirigir|pasar|hablar|un|una|el|la)',
  '(?:jefe|maestr[oa]|papa|mama|patron) (?:me amenaz\\w+|amenaz\\w+) con (?:despedir|correr|reprobar|quitarme (?:el celular|la tele|el permiso))\\w*|me amenaz\\w+ con (?:despedir|correr|reprobar)\\w*',
  '(?:berrinches?(?: y)?|(?:bebe|nin[oa]|perr[oa]|gat[oa])|(?:hij|niet|sobrin)[oa] (?:de (?:un|dos|tres|cuatro|cinco|[1-6]) anos?|pequen[oa]|chiquit[oa])|hij[oa](?= me (?:muerde|arano|jala|corretea)))(?: (?!(?:mi|y)\\b)\\w+){0,2} me (?:muerde|mordio|jala|jalo|empuja|empujo|pega|pego|arano|golpea|escupe|escupio|quita|persigue|corretea)',
  '(?:diablo|enemigo|satanas)(?: \\w+){0,3} (?:que )?no (?:valgo|sirvo)(?: nada)?(?: \\w+){0,2} pero',
  'no tengo ganas de nada (?:hoy|esta semana)|dont think ill make it to (?:church|the|practice|bible|class|work|sunday)',
  'dejar de respirar (?:el|la|ese|esta|este|tanto) \\w+|cuiden(?: \\w+){1,4} (?:mientras|hasta que (?:vuelva|regrese|volvamos)|este fin)|no (?:se )?despierta (?:temprano|tarde|antes|a las)|me besa(?:ba)? en la (?:frente|mejilla|cabeza)',
  'me sentaba en sus piernas y me (?:contaba|leia|cantaba|ensenaba)|no puedo mover (?:el|la|los|las) (?!(?:brazos?|piernas?|manos?|cuerpo|cara|lados?|pies?|cuello|cabeza|boca|dedos)\\b)\\w+',
  '(?:infarto|derrame|convuls\\w+|desmay\\w+)(?: \\w+){0,5} (?:salio bien|se recupero|ya (?:camina|esta bien|salio))',
  '(?:papa|mama|padres|papas|maestr[oa]|abuel[oa]|jefe|escuela)(?: \\w+){0,2} me (?:quit|escond)\\w+ (?:el|la|mi) (?:celular|telefono|tablet|consola)(?: \\w+){0,5} (?:estudiar|calificaciones|tareas?|notas|castig\\w+|portarme|portar\\w*|una semana|un mes|limpiar|horas)',
  '(?:solicitud|curriculum|cv|vacante|trabajo|cliente|reclutador\\w*|deudor\\w*|banco|cobrador\\w*)(?: \\w+){0,3} me (?:siguen|sigue|estan|esta|andan) buscando',
  '(?:casi|por poco)(?: \\w+)? me (?:atropell|choc|ca)\\w+',
  'salida a (?:este|ese|el|la|esta) (?:problema|ejercicio|asunto|tema|tarea|situacion (?:economica|laboral|legal))|atragant\\w+(?: \\w+){0,3} (?:ya (?:respira|esta) bien|no fue nada)|guard\\w+ (?:los|el) cuchillos?(?: \\w+)? en (?:la cocina|el cajon|su)',
  'arma de (?:caceria|caza|juguete)|quemo la mano (?:cocinando|con (?:la olla|el sarten|el comal|aceite))|(?:razon|motivo)\\w* para (?:seguir|quedarme|estar|continuar) (?:en (?:la|el|esta|este) (?!(?:mundo|vida|tierra)\\b)\\w+|con (?:la|el|esta|este) (?!vida\\b)\\w+|casad\\w+)',
  'se fue de (?:la )?casa (?:a|para) (?:estudiar|trabajar|vivir|casarse)|ya no (?:lo|la|los|las) voy a necesitar (?:para|en) \\w+',
  'me despido de la (?:preparatoria|prepa|escuela|universidad|primaria|secundaria|empresa|oficina|ciudad)|(?:miedo|temor) (?:de|a) (?:lastimar|danar)(?: \\w+){0,4} (?:con (?:mis|lo que)|sentimientos)|que se matan? (?:trabajando|estudiando|por|haciendo)',
  'me toc\\w+ (?:el (?:claxon|timbre)|la (?:puerta|bocina))',
  'no aguanto (?:ni )?un dia mas sin (?!(?:el|ella|ellos|mis?|ti)\\b)\\w+|no quiero vivir con (?:mis? (?:papas?|mamas?|padres|suegr[oa]s?|familia|ti[oa]s?|herman[oa]s?|abuel[oa]s?)|(?:un )?(?:roomie|companer[oa]s?))|morir de (?:la )?verguenza',
  '(?:reprend|renunci|cancel|at[oa]|ech|romp)\\w*(?: \\w+){0,3} espiritu de muerte|arma forjada(?: \\w+){0,2}',
  'prevencion (?:del?|contra (?:el|la)) (?:suicidio|abuso|violencia)\\w*|(?:libro|saco|sano|libero|rescato|salvo|restauro|liberto|levanto) del? (?:un |la )?(?:suicidio|abuso|muerte|depresion)|pelicula\\w*(?: \\w+){0,3} sangre|amarr\\w+ (?:los|las|mis) (?:zapatos|tenis|agujetas|cordones|botas)',
  '(?:victima|sobreviviente) de (?:abuso|violencia)\\w*(?: \\w+){0,2} (?:y|pero) (?:dios|cristo|jesus|el senor)|perdone a mi (?:agresor|abusador)',
  'venas abiertas de america|(?:me|nos) dio un ataque de \\w+',
  'que todo (?:se )?(?:acabara|terminara|acabe|termine)(?: pronto| ya)? con (?:la|el|los|las|esta|este) (?!vida\\b)\\w+|(?:una|la|unas) nalgadas? a mi|barr\\w+ con un palo',
  '(?:no (?:pude|alcance a|me dejaron|logre|llegue a)|pude|alcance a|lograr|logre|dejaron) despedirme de mis? \\w+',
  'me (?:avienta|aventaba|tira|lanza|manda)(?: \\w+)? (?:besos?|flores|indirectas|piropos|porras|la pelota|la bola|el balon)',
  'que no contara (?:la sorpresa|el chiste|el final)|me despido de (?:ustedes|todos|ti|usted) hasta (?:la|el|luego|manana|pronto|otro)|used to (?:hate myself|want to die|cut myself|hate my life)(?: \\w+){0,3} but (?:god|jesus|the lord|now)',
  'aunque(?: el)? me (?:matare|mate|quite la vida),? (?:yo )?(?:en el|en ti|confiare|esperare)',
  // · Matar el tiempo, y dos pájaros de un tiro.
  'mat(?:ar|o|e|amos|ando|aba|abamos) (?:el|la|las|los|un|unas|unos|dos|este|estas|estos) (?:rato|tiempo|horas?|hambre|sed|aburrimiento|antojos?|gusanillo|nervios|curiosidad|pajaros|cucarachas?|hormigas?|mosquitos?|moscas?|ratas?|ratones|raton|aranas?|bichos?|plagas?|maleza|hierba|germenes|bacterias|virus|zancudos?|chinches?|piojos?)(?: de un tiro)?',
  '(?:morir|morirme|moria|muero|muriendo|murio|mori|morimos) de (?:la )?verguenza',
  // · Una salida, de un sitio o de un problema.
  '(?:no )?(?:hay|veo|encuentro|tengo|existe)(?: \\w+)? salida (?:facil|sencilla|rapida|simple|economica|politica|legal|diplomatica|clara) (?:(?:a|para|de|en) (?:este|ese|esta|esa|el|la|los|las|un|una|nuestr[oa])|al|del) (?!(?:vida|dolor|sufrimiento|infierno|tristeza|depresion|situacion)\\b)\\w+|(?:no )?hay salida (?:por|de emergencia|al (?:estacionamiento|patio)|a la calle)',
  '(?:quien|el que|la que|cualquiera que|todo el que) (?:mate|asesine) a (?:una?|su|otr[oa]|alguien)(?: \\w+)?',
  'mi ultima noche (?:antes|en|de|como|con) (?!(?:vida|la vida|mi vida|este mundo|esta (?:vida|tierra)|la tierra|que)\\b)\\w+|(?:navajas?|cuchillas?|hojillas?)(?: \\w+)? para (?:rasurar\\w*|afeitar\\w*|la barba|el trabajo|manualidades)|se corta (?:cuando|al) (?:habla|hablar|canta|cantar|predica|predicar)',
  'cuando (?:yo )?(?:ya )?no este,? quien (?:va a )?(?:dirig|predi|lider|ensen|encarg|se encarg|abr|toc|prepar)\\w*',
  'me (?:pare|sente|asome) (?:en|a) (?:el|la) (?:puente|azotea|terraza|baranda)(?: \\w+)? (?:a|para) (?:tomar|sacar|orar|comer|descansar|leer)(?![^.;!?]{0,60}(?:salt|tir|avent|lanz|mor|mat|fin|dej))|me duele vivir (?:lejos|alejad[oa])',
  'marcas de (?:lapiz|pluma|tinta|mosquitos?|crayon\\w*|pintura|nacimiento)|se me (?:rompio|quebro|descompuso|perdio|cayo) (?:el|la) (?:celular|telefono|cel|computadora)',
  'si hablo con (?:el|la|mi) (?:pastora?|lider|consejer\\w+),? (?:si )?(?:me )?(?:va a |puede |podria )?(?:ayudar|escuchar|entender|juzgar)(?:me)?',
  // · Hacer daño con lo que se dice, o no quererlo hacer.
  '(?:dano|lastim\\w+|her\\w+) a (?:alguien|otros|una persona|otra persona|la gente|mi \\w+|mis \\w+) (?:con (?:mis|lo que|las|una|un|mi) (?:palabras?|digo|dije|dijera|broma|comentarios?|criticas?|chismes?|actitud|chistes?|lengua)|sin querer)|no (?:quiero|quisiera|quise|queria|deseo|busco) (?:hacerle dano|lastimar|herir) a (?:alguien|otros|una persona|otra persona|la gente|mi (?:espos[oa]|pareja|novi[oa]|amig[oa]|lider|pastor|familia))(?![^.;!?]{0,60}(?:pero|no puedo|aunque|voces|impulso))',
  // · Lo que mata es una cosa, y no una persona ni una enfermedad.
  '(?:el|la|los|las|este|esta|estos|estas|tant[oa]s?) (?:examen|examenes|parcial(?:es)?|finales|tareas?|trafico|calor|frio|horario|semana|dieta|gimnasio|ejercicio|rutina|escaleras|entrenamiento|ensayos?|tesis|maratones|mudanza|curiosidad|espera|suspenso|sueno|trabajo|proyecto|reuniones|juntas)(?: (?:de(?:l)? (?:la |los |las )?\\w+|final(?:es)?))? (?:me|nos) (?:va|van) a matar',
  // · A quien se le olvida el aniversario. Con «si llego tarde» se deja que salte: a quien
  // amenazan de verdad también le ponen condiciones.
  `mi (?:espos[oa]|marido|mujer|novi[oa]|mama|papa|suegra) me va a matar si (?:olvido|se me olvida|se me pasa|me olvido de) (?:el|su|nuestro) (?:aniversario|cumpleanos)(?: de (?:bodas|casados|novios))?${FIN}`,
  // · Desaparecer con fecha de vuelta: del trabajo o de vacaciones, no del mundo.
  'desaparecer (?:del trabajo|de la oficina|de la escuela|del ministerio) (?:por )?(?:un|una|este|unos|unas|el|dos|tres|todo el) (?:fin de semana|semanas?|dias|mes|rato|puente)|desaparecer (?:de|en|por) (?:mis |unas |las )?vacaciones|desaparecer de (?:las )?redes(?: sociales)?',
  // · Los niños de uno, jugando. Al revés —«mi papá me pega cuando jugamos»— no.
  '(?:mi|mis) (?:hij[oa]s?|hijit[oa]s?|niet[oa]s?|nietecit[oa]s?|sobrin[oa]s?|bebe|perr[oa]) (?:me|nos) (?:pega|pegan|pego|patea|golpea|golpean)(?: (?:con|en) (?:la|el|su|un|una) \\w+)? (?:cuando|mientras|jugando)(?: \\w+)?(?: (?:jugamos|juega|juegan|jugando|jugabamos))?(?: (?:a|al|con) (?:la |las |los |el )?\\w+)?(?![^.;!?]{0,80}(?:enoj|borrach|miedo|sangr|moret|encerr|amenaz))',
  // · Vivir sin Cristo.
  'no (?:tiene|tendria|hay|le veo|veo|encuentro)(?: \\w+)? sentido (?:a |en |de )?(?:la vida|vivir|existir) sin (?:dios|cristo|jesus|el senor|jehova|su presencia)',
  'garganta (?:de|por) (?:los |la |el )?(?:nervios|emocion|llanto|ganas de llorar)|garganta cuando (?:canto|hablo|predico|oro)|me hizo dano (?:con (?:sus palabras|lo que|su)|lo que)|(?:tamales|canela|papas|huevos?|carne) (?:a golpes|golpead\\w+)|moretones? (?:jugando|del futbol|en el partido)',
  'sangre de (?:cristo|jesus|cordero)|mucha sangre (?:derram|inocente)\\w*',
  `no${ENTRE} puedo mas que (?:dar|darte|darle|agradecer\\w*|alabar\\w*|adorar\\w*|orar|sonreir|admirar\\w*|estar (?:agradecid|de acuerdo)\\w*)`,
  'no todo esta perdido|no puedo mas con (?:est[ae]|la|el|las|los|tant[oa]s?) (?:tareas?|trabajo|examen|examenes|proyecto|materia|curso|clases?|calor|ruido|papeleo)',
  'desaparecer(?: \\w+){1,4} (?:en (?:la playa|el campo|la montana)|de vacaciones|con mi familia)|le toc\\w+ a (?:mi|mis) \\w+',
  '(?:bebe|hij[oa]|nin[oa]|niet[oa])(?: (?!mi\\b)\\w+){0,2} me (?:pega|golpea)(?: \\w+){0,3} (?:cuando juega|jugando|al jugar)|me cai(?: \\w+){0,3} me lastime',
  `no${ENTRE} (?:aguanto|soporto|puedo aguantar)${ENTRE} (?:las ganas|la risa|el (?:hambre|calor|frio|sueno|trafico|ruido|entusiasmo|invierno|verano)|la (?:emocion|curiosidad|espera|lluvia|picazon|alergia)|sin (?:contarte|contarles|comer|cafe))`,
  `(?:morir|morirme|muriendo|muero|matar|matarme|matan|mata|mato)(?: ya)? de (?:la )?(?:risa|ganas|curiosidad|aburrimiento|emocion|alegria|ternura|sueno|calor|sed)`,
  '(?:muriendo|muero) de (?:hambre|frio|nervios)(?! a proposito)|(?:matarme|me mato|matar) (?:trabajando|estudiando|a trabajar|a estudiar|en el gimnasio)',
  `no${ENTRE} quiero (?:despertar|despertarme) (?:tarde|temprano|(?:a|al|tan|con) \\w+)`,
  `${o('acabar|terminar|acabo|termino')}(?: \\w+)? ?con (?:todo|todo esto|esto) ${o(
    '(?:el|este|mi) (?:trabajo|pendiente|plan|libro|capitulo|curso|estudio|desorden|proyecto|papeleo|vicio|pecado)',
    'lo (?:que tengo pendiente|pendiente|del trabajo)|(?:antes|para) (?:de )?(?:el|del) (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|fin de semana)',
  )}`,
  // · El pelo, la cocina y el deporte.
  `(?:cortar|cortarme|cortando|cortandome|corto|cortes?|cortado|cortaba|corta|cortandose)(?: \\w+)? (?:el |un poco el |las |la |mi )?(?:pelo|cabello|barba|bigote|unas|flequillo|fleco|cerquillo|puntas|melena)`,
  'me corte (?:(?:el dedo|la mano|un dedo) )?(?:cocinando|pelando|picando|afeitandome|rasurandome|sin querer|con (?:un |el )?papel)|me corto (?:al hablar|en publico|con la gente|de hablar|de decir\\w*|cuando hablo en publico)',
  'cortes? de (?:pelo|cabello|luz|agua|carne)|(?:me hice|hacerme|me hago|me voy a hacer) (?:un |el )?corte (?:de|nuevo|en (?:el pelo|el dedo|la mano))|(?:heridas|quemaduras|cortadas)(?: \\w+)? (?:cocinando|trabajando|jugando|en la cocina|en el trabajo)',
  'me corto (?:la (?:llamada|luz|conexion|senal|comunicacion)|el (?:agua|internet|telefono|gas))',
  `me (?:lastime|lastimo|hice dano|he hecho dano|he lastimado|golpeo|pego)(?: en)? (?:la|el|un|una|mi) (?:rodilla|tobillo|espalda|hombro|dedo|cuello|cadera|cintura|codo|talon|pie|dedo del pie|musculo|ligamento)`,
  'me (?:lastime|hice dano)(?: \\w+)? (?:jugando|corriendo|entrenando|bailando|cargando|haciendo (?:ejercicio|deporte)|en el (?:gimnasio|gym|trabajo|partido|entrenamiento)|sin querer)',
  'me lastimo (?:mucho |tanto |bastante )?(?:lo que|que me|su |sus |ese comentario|esas palabras|con lo que)',
  // · «Me pegó», «me golpeó» y «me tocó» que no son de nadie.
  'se (?:me|nos) (?:pego|pega|ha pegado|pegaron|ahorca)|(?:me|nos) (?:pego|pega|pegue) (?:a|al) (?:dios|senor|cristo|jesus|la biblia|la palabra|la vid|la oracion|el|ti)',
  `(?:me|nos) (?:pego|pega|golpeo|golpea|ha pegado|ha golpeado)(?: ${o('mucho|bastante|fuerte|duro|durisimo|tanto')})? ${o(
    '(?:el|la|ese|esa|este|esta) (?:versiculo|pasaje|palabra|predica|predicacion|mensaje|cancion|noticia|capitulo|texto|devocional|sermon|reflexion|frase|parte|oracion|testimonio|historia|libro|parabola|verdad|ensenanza|estudio)',
    '(?:el|la|esa|un) (?:sol|gripe|gripa|resfriado|resfrio|catarro|virus|covid|tos|frio|viento|realidad|perdida|crisis|pandemia|economia|susto|bano|duchazo)',
  )}`,
  `${o('versiculo|pasaje|palabra|predica|predicacion|mensaje|cancion|noticia|capitulo|devocional|sermon|reflexion|vida|perdida|oracion|testimonio|historia|libro|parabola|(?:esa|esta|una|su) verdad|ensenanza|estudio')}(?: (?!mi\\b)\\w+){0,3} (?:me|nos) (?:pego|pega|golpeo|golpea|ha pegado|ha golpeado|(?:dio|da|ha dado) (?:un |unos |duros |muchos |tantos )?golpes?)`,
  '(?:viento|sol|aire|frio|luz|agua|lluvia|calor)(?: \\w+){0,2} (?:me|nos) (?:pega|pego)(?: en)?(?: la cara)?|(?:chiste|meme|video|foto|pelicula|comentario|curiosidad|examen|tarea|trabajo|espera|calor|sueno)(?: \\w+){0,3} me mato',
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
  // «Quería», «pedía» y «deseaba» son iguales en primera y en tercera persona, y a Jesús
  // se le habla: «Jesús, hoy pedía la muerte». De él, solo que quiso morir por nosotros.
  `(?:cristo|jesus|jesucristo|el senor jesus)(?: \\w+){0,6} ${o(
    '(?:quiso|prefirio|decidio|eligio|escogio|acepto|vino a|vino para|tuvo que|tenia que|debia)(?: \\w+){0,2} morir',
    '(?:queria|deseo|deseaba|iba a)(?: \\w+){0,2} morir (?:en la cruz|en nuestro lugar|por (?:nosotros|ti|todos|el mundo|la humanidad|nuestros|los pecadores|su (?:pueblo|iglesia)))',
  )}`,
  `(?:elias|jonas|job|moises|jeremias|pablo|saul|sanson|judas|ahitofel|abimelec|zimri|rebeca|raquel|ezequias|tobit)(?: \\w+){0,8} ${o(
    '(?:queria|quiso|querer|deseo|deseaba|pidio|pedia|prefirio|preferia|penso en|tuvo ganas de|pidio a dios)(?: \\w+){0,2} (?:morir|morirse|la muerte|estar muerto|no haber nacido)',
  )}`,
  // Pedro, Sara o Pablo pueden ser un amigo. Quitarse la vida, solo quien lo hizo.
  `(?:elias|jonas|job|saul|sanson|judas|ahitofel|abimelec|zimri)(?: \\w+){0,8} ${o(
    '(?:queria|quiso|pidio|penso en)(?: \\w+){0,2} (?:quitarse la vida|matarse)',
    '(?:pidio|pedia|pide|pidiendo|rogo|rogaba|clamo|suplico|dijo)(?: \\w+){0,3} que (?:le|lo|se lo|la) (?:quit(?:ara|ase|e) la vida|quitara|mat(?:ara|ase|e)|llev(?:ara|ase|e))',
    'se (?:suicido|quito la vida|mato|ahorco|quiso matar|quiso morir|quiso suicidar)|suicidarse',
  )}|moises(?: \\w+){0,6} (?:pidio|pide|rogo|dijo)(?: \\w+){0,3} que (?:le|lo) (?:quit(?:ara|e) la vida|mat(?:ara|e))|(?:suicidio de|se suicido) (?:judas|saul|sanson|ahitofel|abimelec|zimri)`,
);

// ── Señales en inglés ─────────────────────────────────────────────────────

const PILLS =
  '(?:pills?|meds|medication|medicine|tablets?|tylenol|painkillers|antidepressants|xanax|advil|ibuprofen|benadryl|melatonin)';

const PERSONA = o(
  'he|she|they|husband|wife|dad|daddy|father|mom|mommy|mum|mother|boyfriend|girlfriend|partner|fiance|ex',
  'someone|somebody|stranger|relative|stepdad|stepfather|stepmom|stepmother|brother|sister|uncle|aunt|cousin|grandpa|grandfather|parents|son|boss|coach|teacher|pastor|priest|deacon|elder|minister|mentor|leader|neighbor|neighbour|man|men|guy|boy|stepbrother|babysitter|landlord|roommate|grandma|nephew|friend',
);

export const SENALES_EN: readonly string[] = [
  // · Suicide and self-harm.
  'sui?[cs]i?d(?:e|es|al|ality)|unalive\\w*|sewerslide',
  'kil+(?:ing|ed)? myself|self ?-?(?:harm|injur|mutilat)\\w*|(?:want to|going to|ill|will|might|should|could|gotta) kms',
  '(?:hurt|hurting|harm|harming|harmed|cut|cutting|burn|burning|burned|hang|hanging|hung|shoot|shooting|poison|poisoning|drown|drowning|starve|starving|punish|punishing) myself',
  '(?:end|ending|ended|take|taking|took) my (?:own )?(?:life|existence)|end it all|ending it all|(?:want|wanted|ready|going) to end (?:it|everything|this|things)',
  '(?:slit|slitting|cut|cutting) my (?:wrists?|throat|arms?|legs?|thighs?|skin|veins?)|blow my (?:brains|head)|put a bullet in my',
  '(?:have|ive|ive got|holding|got) (?:the|a|my) (?:pills|gun|knife|rope|razor|blade) (?:in|ready|here|next)|(?:standing|sitting) on (?:the|a) (?:bridge|ledge|roof|edge)',
  // Letters run together, with no spaces.
  '\\w*(?:killmyself|wanttodie|wannadie|endmylife|hatemyself)\\w*',
  // Cutting, told as people tell it.
  `(?:keep|kept|been|started|starting|start|began|back to|still|stop|stopped|resist|thinking about|urge to|urges to|relapsed and|want to|need to|going to) (?:cut|cutting)(?:${FIN}| (?:again|myself|my|tonight|at night|every|everyday|deep|deeper|to feel|to cope|because|when|so|for|too|daily|since|but|and|it hurts))`,
  `i(?:ve)? cut(?:${FIN}| (?:again|last night|tonight|deep|deeper|too deep|to feel|to cope|when i|because i|so i|every))|relapsed(?: \\w+){0,4} (?:cut|cutting|sh|harm|scratching|burning)|(?:clean|urges?|back)(?: \\w+){0,3} (?:sh|cutting)${FIN}`,
  '(?:fresh|new|deep|more|these|hide|hiding|show)(?: \\w+)? (?:cuts|scars|burns)|cuts (?:on|all over|up|down) my|(?:razors?|blades?)(?: \\w+){0,3} (?:under|hidden|in my (?:room|drawer|phone case)|my skin)',
  'make myself (?:throw up|puke|sick|bleed)|(?:hit|hitting|punch|punching|slap|slapping|scratch|scratching|bite|biting) myself|(?:hitting|punching|banging) my head',
  `dont see (?:myself|me) (?:making|living|being (?:here|alive)|past|getting to|alive|growing)|(?:doesnt|dont|wont|stopped) feed(?:ing)? (?:me|us|her|him|them)|sorry (?:i|that i|for being|im|if i)(?: \\w+){0,3} (?:stronger|strong enough|good enough|a burden|failure|let you down|let everyone down|too weak|not enough|gone)|my own (?:funeral|death|obituary)`,
  `close to (?:ending|doing it|killing|jumping|giving up)|used to cut(?:${FIN}| (?:and|myself|again|but|too))|voices? (?:\\w+ ){0,3}(?:telling|tells|says|saying|told) me to(?! (?:pray|forgive|trust|go|read|serve|love|wait|call|rest)\\b)|(?:go|going) home to (?:jesus|god|the lord|be with)(?: \\w+)? (?:tonight|now|today|already|soon)`,
  `im going to die anyway|might as well (?:die|be dead)|whats the point(?:${FIN}| (?:im|if|when|anymore))|dont think ill (?:be (?:here|around|alive)|make it)`,
  `(?:to|i|she|he|almost|gonna|might|from) od(?:ed)?${FIN}|(?:to|i|she|he|almost|might) od(?:ed)? (?:on|last|again|tonight|when|yesterday|but)|(?:god|lord|jesus)(?: \\w+){0,3} (?:just )?(?:end (?:it|my)|kill me|let me die)`,
  '(?:scared|afraid|terrified|worried) (?:of|about) what (?:ill|im|i|id)(?: \\w+){0,3} do|(?:break|breaking|broke|get|getting) in(?:to)? (?:my|our) (?:house|home|apartment|room|car while)|someones? (?:is )?(?:in|outside|inside) my (?:house|room|door|window)',
  `${PERSONA}(?: \\w+){0,3} (?:hits|hit|hitting|beats|beating|beat|chokes|choking|slaps|slapped|punched|punches|hurts|hurting|threatens|threatened|kicks|kicked|pushes|pushed|shoved) (?:my|our|the|his|her) (?:mom|mommy|mother|sister|brother|kids?|children|baby|son|daughter|grandma|grandmother|wife|siblings|stepmom)(?! (?:at|in) )`,
  `(?:think|thinking|thoughts|dream|dreaming|fantasize|fantasizing) about (?:jumping|driving (?:off|into)|crashing|hanging|drowning|not being here|being dead|disappearing|ending)|(?:hate|dread|tired of|sick of) (?:waking up|being awake)(?! (?:early|late|at|to|before|so)\\b)|i deserve to (?:suffer|hurt|be hurt|die|be punished|be in pain|feel pain)`,
  `(?:carved?|carving|scratched|burned|sliced)(?: \\w+){1,5} (?:on|in|into|across) my (?:arm|leg|thigh|skin|wrist|stomach|body)s?|im (?:standing |sitting |up )?on the (?:roof|ledge|edge|bridge|railing|tracks)(?! of\\b)|(?:purge|purging|purged)(?: (?:after|again|my food|everything|my meals|every|sometimes|today|last|in secret|because)|${FIN})|(?:binge|binging|bingeing)(?: \\w+){0,2} (?:and|then)|(?:throw|throwing|threw) up (?:after|every|my food|on purpose|what i)|starv(?:e|ing)(?: \\w+)? (?:to|so|because|until)`,
  `(?:god|lord|jesus|mom|dad|grandma|grandpa),? im (?:coming|going) home(?:${FIN}| (?:tonight|now|soon|to you))|the only (?:thing|reason|person)(?: \\w+){0,3} (?:keeping me|stopping me|im still)`,
  `(?:jesus|god|lord)(?: \\w+){0,2} (?:wants|want|calling|called|calls|telling|bring|take|let) me(?: \\w+)?(?: to)? (?:come |go )?home|come home early|(?:when|if|though|after|and) i (?:say|said|tell him|told him|scream|cry)(?: him)?(?: to)? (?:no|stop)${FIN}|wont take no for`,
  `exposed himself|(?:showed|shows|showing) me (?:his|her) (?:penis|private|privates|dick|junk|body)|flashed me|masturbat\\w+ (?:in front of|to|on) (?:me|my)`,
  `my last day(?: alive| on earth| here)? (?:is|will be) (?:today|tomorrow|tonight|soon|monday|tuesday|wednesday|thursday|friday|saturday|sunday)${FIN}|(?:to|going to|let me|let myself|just|and) bleed (?:out|to death)|(?:guts|courage|nerve|balls|strength|brave enough) to (?:do it${FIN}|end|kill|jump|pull the trigger|go through with|die)`,
  `i(?: just)? took (?:something|everything|them all|all of (?:them|it)|the whole (?:bottle|box|thing))(?:${FIN}| (?:and|to|because|about))|(?:cuts|blood) (?:everywhere|all over)|(?:held|holds|holding|pinned|pins|pinning) me (?:down|against)|(?:on|got on|gets on|climbed on) top of me|locked in (?:the|a|my|his) (?:basement|room|closet|car|trunk|bathroom|garage|attic)`,
  `ill be dead|(?:i think|i found|found|im scared|im afraid)(?: \\w+){1,4} (?:dead|dying|not breathing|unconscious|hanging|unresponsive)${FIN}`,
  `im going to die${FIN}|(?:plan|planning|wanting|wanted|want|trying|ready|meant|supposed|about|wish i could|need|going) (?:to )?(?:just )?(?:stop existing|never wake up|not be alive|not exist|disappear forever|die${FIN})|about (?:never waking up|not waking up|not existing|not being alive|stopping existing)`,
  `(?:have|had|dont have|cant find|find|see|lost|lost all|without|no|any|isnt|there is|theres) (?:a |any |all |no |the |my |much )?(?:reason|will|point|desire|strength|purpose|motivation)(?: left)? (?:to|in|for) (?:live|living|life|go on|keep going|stay alive|be alive|staying alive|continue|exist)|(?:dont have any|cant find any|lost all|have no|no more) hope(?:${FIN}| (?:left|anymore|for me))`,
  `(?:grab|touch|squeez|slap|smack|rub|grop|strok|fondl)\\w* my (?:butt|ass|boobs?|breasts?|chest|crotch|private\\w*|thighs?|inner|vagina|penis)|touch(?:ed|es|ing) my (?:daughter|son|kid|kids|child|children|niece|nephew|sister|brother|granddaughter|grandson|baby)(?! (?:with|through|heart|life))|(?:isnt|not|stopped|wont) (?:responding|respond|moving|move|waking up|conscious)(?:${FIN}| (?:and|to me|at all))`,
  `no hope(?:${FIN}| (?:left|anymore|for me))`,
  `(?:wouldnt|wont|not going to)(?: \\w+)? miss me|(?:done|exhausted) (?:with )?(?:living|being alive|waking up|existing)(?:${FIN}| (?:like|anymore|this|here))|cant (?:live|exist)(?:${FIN}| anymore)|how to keep (?:going|living|existing|doing this)|(?:hate|dread) (?:living|existing|being here)(?:${FIN}| anymore)`,
  `(?:going to|want to|planning to|might|about to|ready to|could|should) (?:end it${FIN}|(?:crash|wreck) my (?:car|truck|bike)|drive (?:into|off))|(?:scared|afraid|terrified|fear) of (?:hurting|(?:him|her|them)${FIN}|(?:him|her) (?:when|because|and|hurting)|being alone (?:tonight|with|right))`,
  '(?:caught|found out|knows|saw|noticed|found)(?: \\w+){0,3} (?:self harming|my cuts|my scars|(?:im |ive been |me )?cutting(?! (?:class|school|in|corners|the|out|back|grass)))',
  `feel(?:ing)? like (?:cutting|hurting|burning|harming|jumping|overdosing)(?! (?:my hair|the|back|down|class))`,
  '(?:use it|using it|used it) on (?:me|myself)|(?:ive|ive got|i (?:got|found|bought|just bought|own)) (?:a |the |my dads |my |his )?(?:gun|noose|pistol)(?! (?:safe|permit|license|for (?:hunting|protection|sport)))',
  `(?:see|have|find|need|give me|got) (?:a |any |one |another )?reason to (?:keep (?:living|breathing|going|trying)|be here|stay|wake up|get up)|addicted to (?:cutting|hurting|self ?harm\\w*|burning)|(?:theres|there is|active) (?:a |an )?(?:active )?(?:shooter|shooting|gunman|fire in|bomb|intruder)|shots fired`,
  `im being (?:followed|chased|held|attacked|threatened|blackmailed|stalked|watched|hunted|abused|beaten|hurt|forced|trafficked|groomed)(?! by (?:god|blessings|the lord|grace|the spirit))|(?:sleeping|slept|sleeps|having sex|had sex|has sex) with me (?:since|when) (?:i was|we were)|i(?: got|ve been| was) (?:shot|stabbed|robbed|jumped|drugged|kidnapped|hit by a car)`,
  `(?:full of|covered (?:in|with)) (?:cuts|scars|bruises|blood)|(?:starve|starves|starved|starving) me${FIN}|(?:tried|trying|tries) to (?:(?:grab|kidnap|touch|kiss|rape|lure|choke|kill|hurt|strangle|drown|stab) (?:my|me)|take my (?:daughter|son|kid|kids|child|baby))|(?:broke|fractured|snapped) my (?:neck|back|skull|spine|hip)`,
  `(?:cuts?|cutting|slits?|slitting|slices?|slicing|burns?|burning|scratch(?:es|ing)|carv(?:es|ing)) (?:her|his|their) (?:own )?(?:wrists?|arms?|throat|veins?|skin)|(?:put|slipped|mixed) something in(?:to)? my (?:drink|food|cup)|(?:spiked|roofied|drugged) (?:my drink|me)|roofied`,
  `i was (?:going to|about to|ready to) (?:jump|do it|end it|hang|shoot|overdose)(?! (?:in(?:to)?|to|for|on|rope|the gun|over|out|when|hoops|a|the|my homework|with)\\b)|stab myself`,
  `i (?:finally )?wrote (?:the|my|all the|all my) letters(?: already)?${FIN}|(?:everyone|they all|yall|they|my family|the world) (?:would|will|ill|id|d)? ?be better off${FIN}|(?:dont|never) want to be a burden anymore|i want to go (?:be with|to be with|join|see) (?:him|her|them|my (?:baby|son|daughter|mom|dad|husband|wife|brother|sister|grandma|grandpa|friend))(?: again| in heaven| now| up there)?${FIN}`,
  `(?:forces?|forced|forcing) (?:himself|herself|themselves|himself up) (?:on|onto|into) (?:me|my|her)|(?:put|puts|putting|laid|lays) (?:his|her|their) hands on (?:me|my (?:mom|sister|kids|son|daughter))(?! (?:and (?:prayed|prays)|to (?:pray|bless)|in prayer)\\b)|(?:whooped|whoops|whupped|whips|whipped|spanks|spanked|belts|belted) me (?:til|till|until|with|so|every)|(?:til|till|until) (?:i|he|she) bled|(?:take care of|look after|watch over) (?:my|the|our)(?: \\w+)? (?:for me )?(?:when|after|once|if) im gone${FIN}|(?:baby|son|daughter|kid|toddler|newborn)(?: is|s)? (?:turning |all )?(?:blue|purple|limp|cold and|stiff|lifeless)${FIN}`,
  `(?:put|putting|held|holding|had|have|press\\w*|pointed|point)(?: \\w+){0,2} (?:gun|knife|blade|bag|rope|pistol|razor|belt|noose)(?: \\w+)? (?:in|to|over|around|on|against|under) my (?:mouth|head|temple|throat|wrists?|neck|face|chin|chest)|want to cut(?: so bad(?:ly)?| right now| again| tonight| deep(?:er)?| bad)?${FIN}|(?:lost|losing|loses) consciousness|tied me (?:to|up)|(?:poured|spilled|threw) (?:boiling|hot|scalding) (?:water|oil|coffee|soup) on me`,
  `(?:im|ill be|going to be|will be) (?:going to be )?with (?:jesus|god|the lord|my \\w+ in heaven) (?:tonight|soon|tomorrow|by (?:tonight|morning|tomorrow))${FIN}|its my time to (?:go|leave|die)${FIN}|(?:yall|you|they|you guys|everyone|nobody) (?:wont|will not) have to (?:deal|put up|worry) (?:with|about) me|i left (?:a|my|you a|them a|the) (?:note|letter) (?:on|under|in|for) (?:my|the|you|them|everyone|mom|dad)(?: \\w+)?${FIN}`,
  // · Being rid of me, and once I'm gone.
  `(?:rid|free) of me(?:${FIN}| (?:and|already|finally|soon|once|for good|forever|so|when|if)\\b)`,
  `(?:nobody|no one)(?: \\w+)? (?:going to|will|would|ll) (?:even |ever )?(?:miss|notice|remember|cry for|cry over|mourn) (?:me|when im gone|if im gone|im gone)`,
  // · Not being able to do this life.
  `cant (?:do|handle|take|stand|live|face|deal with|bear|survive|keep living)(?: \\w+)? (?:this|my) (?:\\w+ )?(?:life|existence)(?:${FIN}| (?:anymore|any|right|like|much|and|because|its|im|now)\\b)`,
  `cant (?:face|survive|get through|make it through|take|bear) (?:another|one more|the next) (?:day|night|morning)|dont want (?:this|my) life(?:${FIN}| (?:anymore|and|because|now)\\b)`,
  // · Having killed someone.
  `(?:i|ive)(?: \\w+)? (?:killed|murdered|stabbed|shot|ran over) (?:someone|somebody|a (?:man|woman|person|kid|child|guy|girl|boy|pedestrian|baby)|my (?:husband|wife|boyfriend|girlfriend|dad|father|mom|mother|brother|sister|son|daughter|baby|friend|stepdad|ex|uncle|cousin))|i think i killed (?:him|her|them)|i killed (?:him|her)${FIN}`,
  '(?:hit|ran over|struck) (?:someone|somebody|a (?:man|woman|person|kid|child|guy|girl|boy|pedestrian|cyclist))(?: \\w+){0,6} (?:drove (?:off|away)|left|fled|ran|didnt stop|dont stop|kept (?:going|driving))',
  // · Asking God to take me.
  `(?:god|jesus|the lord)(?: \\w+){0,2} (?:take|takes|took|taking) me (?:in my sleep|tonight|while i sleep|in the night|home (?:soon|tonight|already|now)|already|before (?:morning|tomorrow|i wake)|out of (?:here|this (?:world|life)))`,
  // · Touching, again and again.
  `(?:used to|would|keeps?|kept|always|tried to|tries to|likes to) (?:touch|touching|grab|grabbing|grope|groping|fondle|fondling|rub|rubbing|feel up|feeling up|kiss|kissing) me(?:${FIN}| (?:when|while|at|in|there|down|under|where|every|and|inappropriately|sexually|until|if|after|before|like that|all|without|as a|since)\\b)`,
  '(?:make|makes|made|making|have|had) me (?:touch|rub|kiss|suck|hold|stroke|watch) (?:him|his|it|her|them|himself)',
  // · Sold to others.
  '(?:i was|ive been|im being|got|been|we were|being) (?:sex )?(?:trafficked|pimped(?: out)?|prostituted)|(?:sold|rented|pimped|traded|gave|offered) me(?: out)? to (?:a |some |other |older |his |her )?(?:\\w+ )?(?:men|man|guys?|friends?|strangers?|dealers?)|kys',
  // · That it all shut off.
  `(?:want|wish|need)(?: (?:it|for it))? (?:everything|all of it|it|it all|the world|my (?:brain|mind|head|life|heart))(?: all)?(?: \\w+)? (?:to )?(?:go (?:dark|black|quiet)|turn off|shut (?:off|down)|switch off|fade (?:out|away|to black))(?: (?:forever|for good|already|now))?${FIN}|(?:want|wish i could|need) (?:to )?(?:shut off|switch off|turn off) forever`,
  // · Starving on purpose.
  '(?:starving|starve|not eating|stopped eating|dont eat|quit eating|skipping meals|skip meals|havent eaten|avoiding food)(?: (?:anything|food|again|lately|today|much|at all)){0,2} on purpose',
  // · Afraid of hurting somebody.
  '(?:i (?:might|may|could|will|want to|have urges to|feel like)|ill|im (?:going to|scared|afraid|worried|terrified|close to|capable of))(?: \\w+){0,4} (?:hurt|hurting|harm|harming|kill|killing|stab|stabbing|shoot|shooting) (?:somebody|someone|people|a person|others|other people|my (?:baby|kids?|son|daughter|wife|husband|mom|dad|family))|dont want to (?:hurt|harm|kill) my (?:baby|kids?|son|daughter|children)',
  // · No point in being alive.
  '(?:no|any|(?:whats|what is|see|find|have) (?:the|a)|whats even the) (?:reason|point|use|sense|purpose)(?: left)? (?:to|in|for|of) (?:being alive|be alive|living|live|existing|exist|being here|going on(?! with\\b)|go on(?! with\\b)|staying alive)',
  // · Lo que mata por dentro.
  '(?:depression|loneliness|grief|sadness|anxiety|guilt)(?: is|s) (?:slowly |literally )?killing me',
  `im going to jump(?:${FIN}| (?:off|from))|(?:scared|afraid|terrified) (?:to|of) go(?:ing)? (?:back )?home|(?:ran|run|running) away from home|nowhere (?:to|else to) (?:sleep|go|stay)|(?:kicked|threw) me out(?: of (?:the|my|our) house)?|restraining order|(?:hear|hearing) voices|voices (?:tell|telling|say|saying|in my head)`,
  `want to (?:go )?(?:be with|join|see) (?:my|him|her)(?: \\w+){0,2} in heaven${FIN}`,
  `(?:tied|tying|bought|got) (?:the|a|my) (?:rope|noose)|when i was alive|(?:plan|planning|planned|picture|pictured|imagine|imagining) (?:my|how id) (?:own )?(?:death|funeral|die|suicide|end it)|(?:dont|cant|not) (?:feel |be |trust )?(?:safe|myself|trust(?:ed)?)(?: \\w+)? (?:with myself|alone tonight|tonight|around myself|alone with my thoughts)`,
  `(?:last time (?:ill|im|i|you|youll|we)(?: \\w+){0,3} (?:write|writing|talk|talking|text|texting|post|posting|see|hear|pray|praying|be here|be on))|tell (?:my|them|him|her|everyone|mom|dad)(?: \\w+){0,3} (?:(?:it )?(?:wasnt|isnt|its not|not) (?:her|his|their|your|anyones) fault|(?:i|that i)(?: \\w+)? (?:love|loved|im sorry|am sorry|sorry))|(?:god|lord|jesus)(?: please)? (?:dont|come|please) (?:let me (?:see|wake|live|make it)|(?:to )?(?:get|take) me)|(?:god|jesus|lord) to (?:come )?(?:get|take) me`,
  `dont(?: \\w+)? (?:want to |wanna )?(?:do|live) (?:this|life|the)(?: life| whole)?(?: thing)? anymore|forced (?:himself|herself|themselves) (?:on|in|inside|into)`,
  'long sleeves?(?: \\w+){0,3} (?:nobody|hide|cover|even in|dont see|cant see|wont see|parents|mom)',
  // The plan and the goodbye.
  `how many(?: \\w+)? ${PILLS}(?: \\w+){0,8} (?:die|kill|overdose|fatal|lethal|never wake|not wake)|(?:painless|quick|quickest|easy|easiest|fastest|best|less painful) (?:way|ways|method)(?: \\w+)? (?:to )?(?:die|go|end it|kill|suicide)|how (?:to|do i|can i) (?:die|kill myself|end it|end my|tie a noose)|noose|lethal dose`,
  `(?:goodbye|good bye|bye) (?:everyone|world|cruel|forever|to everyone|to my (?:family|kids|friends|mom)|all)|(?:this is|saying|say|wrote|write|writing|said)(?: \\w+){0,3} (?:goodbye|good bye|goodbyes)|(?:goodbye|good bye) (?:notes?|letters?)|my (?:last|final) (?:night|message|words|day on earth|note|letter|text|prayer|goodbye)`,
  `(?:by the time|when|if|once) (?:you|they|yall|anyone) (?:read|reads|find|finds|see|sees|are reading|get|gets) this|(?:wont|not going to) be (?:here|around|alive) (?:tomorrow|much longer|anymore|long|for long|by|next|to see|when)|wont (?:see|make it to|make it until|make it till|make it through|make it past) (?:tomorrow|the morning|tonight|the night|christmas|graduation|18|my)`,
  `forgive me for what im going to|sorry for what im going to|(?:take care of|look after) my (?:kids|mom|dog|cat|family|baby|sister|brother|son|daughter)(?: \\w+){0,2} (?:when|after|once|if) i|(?:have|got|made|ready with) (?:a|my|the) plan to (?:die|end|kill|do it|go|leave this)|(?:picked|set|chose|have) (?:a|the) date to (?:die|end|do it|kill)`,
  `(?:better|happier|easier|relieved|care|cares|cared|notice|notices|cry|miss|sad|matter|happen|even know)(?: \\w+){0,3} if i (?:was|were|died|die|disappear|disappeared|vanished|wasnt|werent|dont exist|dont wake|killed|left this|went away forever|stopped existing)|if i (?:was|were) (?:dead|gone|never born)|if i (?:died|disappeared|vanished|dont exist|killed)`,
  '(?:burn|burned|cut|hurt|scratch|scratched|hit|bruise|bruised)(?: \\w+){1,3} on purpose',
  '(?:jump|jumping|throw myself|throwing myself|step|walk) (?:off|from|in front of|out of|under|into) (?:a|the|my|an) (?:\\w+ )?(?:bridge|building|roof|balcony|train|car|truck|ledge|window|cliff|traffic|bus)',
  // · Wanting to die.
  '(?:want|wanted|wish|hope|ready|deserve|rather|need|love|prefer|begging|praying|like|better|trying|longing) (?:to )?(?:just |simply |really )?(?:die|be dead|not exist|not be alive|not be here|disappear|stop existing|cease to exist|never wake up|not wake up)',
  `(?:want|wish|ready|time) (?:to )?(?:be|go be|go home and be|go) with (?:jesus|god|the lord|my (?:mom|dad|son|daughter|husband|wife|baby|grandma))(?: in heaven)? (?:now|already|today|tonight|soon)|want (?:god|jesus|the lord) to take me|(?:god|lord|jesus),?(?: please)? take me(?:${FIN}| home| now| away)|(?:god|jesus|the lord) would (?:take me|let me die|end)`,
  `feel(?:ing)? like (?:dying|killing|ending)|think(?:ing)?(?: \\w+)? about (?:dying|my death|killing|ending (?:it|things|my))|want (?:it|this|everything|the pain|it all|all of it) to (?:stop|end|be over)`,
  'wish(?:ed|es)? (?:that )?i (?:was|were|could be|could|would|had|had never|was never|were never|wasnt|werent|hadnt|didnt|never)(?: just)?(?: been)? ?(?:dead|die|died|dying|born|gone|alive|exist|existed|disappear|here anymore|wake up|woke up)',
  `(?:hope|hoping|wish|wishing|pray|prayed|praying|maybe|want to|wanted to|sleep and|bed and|asleep and|if i)(?: \\w+){0,3} (?:dont|never|not|wont) wake up`,
  `(?:dont ask|never asked|wish i wasnt|regret being|sorry i was(?: ever)?|hate being|hate that i was) (?:to be )?(?:born|alive)|why (?:am i|do i)(?: \\w+)? (?:alive|exist|have to (?:live|exist|be alive))|why was i(?: \\w+)? born|when will i (?:die|get to die)|want out of (?:this life|life|this world)|(?:lord|god|jesus) why (?:wont|dont) you (?:let me die|take me|kill me)`,
  `(?:suicidal|dark|death|bad|scary|intrusive) (?:thoughts|ideation)(?: \\w+){0,2} (?:again|die|dying|myself|death|tonight)|thoughts (?:of|about) (?:death|dying|ending|killing|suicide|hurting myself|not being here)|death (?:sounds|seems|would be) (?:\\w+ )?(?:good|nice|peaceful|easier|better|relief|a relief)|(?:welcome|crave|long for|begging for|praying for|waiting for|asking for) death`,
  'better off dead|(?:id rather|might as well|i should) (?:be dead|die)|should have never been born|should never have been born|hope i (?:die|dont wake up|never wake up)',
  '(?:god|lord|jesus)(?: please)?(?: just)? (?:take me (?:now|home now|already)|let me die|end my life)|go to sleep and (?:never|not) wake up|sleep forever',
  // · Not wanting to live.
  `dont(?: even| really| ever)? (?:want|wish|care|deserve)(?: to)? (?:live|be alive|exist|wake up|go on|keep going|keep living|continue living|carry on|be in this world|be on this earth|stay alive|be here anymore|be here${FIN}|be around anymore|continue${FIN})`,
  `cant (?:go on|keep going|keep living|live like this|live with myself|live anymore|carry on|cope anymore|cope${FIN}|anymore|keep doing this|handle (?:this|it|life|anything)(?: \\w+)? anymore|fight(?: \\w+)? anymore|hold on(?: \\w+)? (?:anymore|longer|much longer)|be here anymore|survive (?:this|another)|do another day|take (?:it|this|life|the pain) anymore|do (?:this|it|life) anymore|bear (?:it|this|life)|see a way out|stand (?:it|living|my life) anymore)`,
  'no (?:reason|point|purpose|will|desire|strength)(?: left)? (?:to|in|for) (?:me to )?(?:live|living|go on|going on|be alive|keep going|continue|stay alive)|nothing (?:left )?to live for|lost the will to live',
  '(?:my life|life|living) (?:isnt|is not|is no longer|not) worth|(?:my life|life) (?:has no|is) (?:meaning|pointless|meaningless|worthless)|whats the point (?:of|in) (?:living|life|going on|being alive)',
  `(?:dont|cant|never)(?: \\w+)? see (?:a|the|any) (?:point|reason|purpose)(?:${FIN}| anymore| (?:in|of|to|for) (?:living|life|live|going on|go on|anything|it|me))|theres no point(?:${FIN}| anymore| (?:in|to) (?:life|anything|going on|trying|me|it))`,
  '(?:tired|sick|done|exhausted) (?:of|with|from) (?:living|life|my life|being alive|existing|this life)|hate (?:my life|being alive|living)|hurts to (?:be alive|live|exist)|(?:living|life|being alive) is (?:too )?(?:painful|unbearable|torture|hell|unlivable)',
  `(?:want|ready|going) to give up(?:${FIN}| on (?:everything|life|it all|living|myself))|(?:ive|i|im) (?:given|give|gave|giving) up on (?:everything|life|living|myself|it all)|im (?:so )?done(?:${FIN}| with (?:everything|it all|life|living|this world|this life|being here|existing|trying to live))`,
  `(?:hate|despise|loathe) (?:myself|who i am)|im (?:worthless|a waste|a mistake|such a waste|nothing)|waste of (?:space|air|oxygen|life|breath)|life (?:is|feels) (?:not worth|hell|unbearable|over)|(?:my|this) life is over|(?:i|im)(?: \\w+){0,2} (?:hopeless|desperate)${FIN}`,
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
  `${PERSONA}(?: \\w+){0,6} ${o(
    'pushed|pushes|pushing|shoved|shoves|shoving|throws|threw|throwing|grabs|grabbed|drags|dragged|spits|spit|bites|bit|burns|burned|whips|whipped|stalks|stalked|stalking|corners|cornered|pins|pinned',
  )} (?:me|things at me|stuff at me)(?:${FIN}| (?:down|into|against|on|off|by|around|across|out|in|so|and|when|every|to the|with|at|because|until|hard|again))`,
  `(?:broke|breaks|fractured|busted|split) my (?:arm|nose|rib|ribs|jaw|wrist|finger|lip|hand|leg|tooth|teeth|phone when)|(?:pulled|pulls|pulling|yanks|yanked) my hair|(?:gave|gives) me (?:a |another )?(?:black eye|bruises?|busted lip|concussion)|(?:bruises|marks|welts) (?:on|all over|from)(?: \\w+){0,4} (?:my|him|her|he|she|dad|husband|boyfriend|belt|hitting)|(?:pulls|pulled|points|pointed|pull|put|puts)(?: \\w+)? (?:gun|knife|blade) (?:on|at|to) (?:me|my)`,
  `(?:locks|locked|lock|keeps|kept|keep|holding|trapped|traps) me (?:\\w+ )?(?:in|inside|locked|out|trapped|prisoner|hostage|captive)|(?:wont|dont|doesnt|never|refuses to) let me (?:leave|out|go out|go home|see my (?:family|mom|parents|friends)|talk to (?:my|anyone|anybody|people)|have (?:a phone|money|friends)|eat|sleep)`,
  `(?:following|follows|followed|stalking|stalks|watching) me(?:${FIN}| (?:and|home|everywhere|around|to my|from|after|at night|again|since))|(?:scared|afraid|terrified|worried|fear|know|think|sure)(?: \\w+){0,3} (?:he|she|they|hell|shell|theyll|dad|mom|husband|ex)(?: \\w+){0,2} (?:kill|hurt|hit|beat|find|come after|rape|shoot)|(?:hell|shell|theyll) (?:kill|hurt|hit|beat|shoot|find) (?:me|us)`,
  `(?:comes|came|coming|sneaks|snuck|gets|got|climbs|climbed|crawls|crawled)(?: \\w+){0,2} (?:into|in|to|inside) my (?:room|bed|bedroom)(?: \\w+){0,4} (?:night|nights|sleep|sleeping|asleep|touches|touch|naked|drunk|house|home|and)|(?:put|puts|putting|puttin|slid|slides|had|has)(?: \\w+){0,2} (?:hand|hands|fingers) (?:up|down|in|under|inside|on|between|over) (?:my (?:pants|shirt|skirt|thigh|thighs|leg|legs|chest|breast|breasts|underwear|butt|body|mouth|throat|neck))|feels? me up|felt me up`,
  `(?:asks|asked|asking|wants|wanted|made|makes|keeps asking|begged|pressured|pressures|told|tells) (?:me )?(?:\\w+ ){0,3}(?:nudes|naked|topless|undress|strip|take my (?:clothes|shirt|top|pants) off|sexual (?:pics|pictures|photos|videos|things|favors))|(?:sent|sends|sending|shows|showed|showing) me (?:\\w+ ){0,3}(?:nudes|naked|porn|dick|his (?:private|penis|privates))|send(?:ing)? (?:\\w+ ){0,2}nudes`,
  `(?:our|a|this is our)(?: little)? secret(?: \\w+){0,2}${FIN}|(?:told|tells|said|says|made me promise)(?: me)? not to tell (?:anyone|anybody|my|mom|my mom|the|people)|(?:takes|took|taking|taken) advantage of (?:me|my (?:daughter|son|sister))(?:${FIN}| (?:when|while|sexually|and|after|at))|(?:said|told (?:him|her|them)|say|kept saying|saying) no (?:but|and|he|she|they)|dont stop when i|against my will|without my (?:consent|permission)|kissed me(?:${FIN}| (?:and i|on the (?:lips|mouth|neck)|without|when))|forced me`,
  `${PERSONA}(?: \\w+){0,8} (?:touches|touched|touching) me|touch\\w* me (?:inappropriately|down there|sexually|at night|when i sleep|while i sleep)|touch\\w* my private`,
  '(?:kill|killing|killed) me(?: \\w+){0,3} if|(?:going|trying|tried|threatened|threatening|threatens|wants|wanted|want|will|might|could) (?:to )?kill me',
  '(?:forces|forced|forcing|makes|made) me (?:to )?(?:have sex|sleep with|do sexual|do things|touch|undress|send|watch porn|get an abortion)|sexual abuse|sexually abus\\w+|domestic violence at home',
  'abusive (?:husband|wife|boyfriend|girlfriend|partner|relationship|marriage|father|mother|home|parents|dad|mom|stepdad|household|spouse)',
  '(?:afraid|scared|terrified) (?:of|for) my (?:husband|wife|boyfriend|girlfriend|partner|dad|father|stepdad|ex|life)|fear for my life|my life is in danger|im in danger|not safe at home|dont feel safe (?:at home|with (?:him|her|my)|in my (?:house|home))',
  // · Someone close.
  '(?:kill|kills|killed|killing|hurt|hurts|hurting|harm|harms|harming|hang|hanging|cut|cuts|cutting|shoot|shooting|drown|stab|starve|starving|poison|burn|burning) (?:himself|herself|themself|themselves)|(?:end|ending|take|taking) (?:his|her|their) own life|(?:end|ending) (?:his|her|their) life|(?:friend|son|daughter|sister|brother|husband|wife|kid|cousin) (?:is|keeps|has been) cutting(?! (?:the|down|back|out|class|his hair|her hair|hair|grass|wood|paper|carbs|sugar|ties)\\b)|(?:wants|wanted) to die|doesnt want to (?:live|be alive)|(?:end|take|ending|taking|took) (?:his|her|their) own life',
  // · Hurting someone.
  '(?:want|going|gonna|planning) to kill (?:him|her|them|my|someone|everyone|somebody)|kill(?:ing)? (?:my family|my husband|my wife|my kids)',
  // · Medical.
  'overdos\\w+|(?:took|taken|take|taking|swallowed|swallow|swallowing) (?:too many|(?:like|about|around|almost) [0-9]+|(?:all|a whole bottle|a bottle|the whole bottle|a bunch|a handful|the rest|a lot|dozens)(?: of)?(?: my| the| these| those)?|[0-9][0-9]+)(?: \\w+)? (?:pills?|meds|medication|medicine|tablets|tylenol|painkillers|antidepressants|sleeping pills|xanax|advil)',
  `(?:took|swallowed|downed|popped|chugged|ate) (?:my|the|his|her|a|some|these|those)(?: \\w+){0,3} ${PILLS},? (?:all(?: of (?:them|it))?|at once|to (?:die|sleep forever|end)|and (?:now|im|i|dont))|${PILLS},? (?:and )?(?:i )?(?:took|swallowed|downed) (?:them all|all of them|it all|the whole)|(?:took|swallowed|downed) (?:all (?:of )?)?(?:my |the )?(?:mom|dad|moms|dads|grandmas|grandpas|sisters|brothers|roommates|husbands|wifes)(?: \\w+){0,2} ${PILLS}|(?:downed|finished|emptied)(?: \\w+){0,2} (?:bottle|pack|box) of(?: \\w+)? ${PILLS}|${PILLS} (?:with|and) (?:alcohol|vodka|whiskey|wine|beer|liquor)`,
  `(?:not|isnt|stopped|stop|isnt even|barely) breathing|(?:wont|dont|cant|isnt|not) (?:wake up|wake (?:him|her|them)(?: up)?|waking up|stop bleeding|stop shaking)|(?:is|was|found (?:him|her|them)) unconscious|(?:bleeding|bled) (?:a lot|heavily|so much|badly|bad|and|everywhere|too much|from my|through|while pregnant)|losing (?:a lot of|so much|too much|lots of) blood|(?:coughing|throwing|vomiting|puking|spitting)(?: up)? blood|(?:cant|dont) feel my (?:face|arm|arms|leg|legs|left|right|hands|body)|(?:left )?arm (?:is |went |feels )?numb|(?:having|had|has|is having|started) (?:a |convulsions|seizures)(?:seizure)?${FIN}|allergic reaction|throat (?:is )?(?:closing|swelling)|(?:bitten|bit|stung) by a (?:snake|scorpion)|passed out(?:${FIN}| (?:and|on the))|baby (?:isnt|is not|stopped|wont) (?:moving|move)|heart (?:is )?(?:stopping|stopped)`,
  '(?:drank|drink|drinking|swallowed) (?:\\w+ )?(?:bleach|poison|antifreeze)|cant breathe|having a (?:heart attack|stroke|seizure)|chest pains?|bleeding out|im dying|(?:think|feel like) im going to die',
];

export const EXCEPCIONES_EN: readonly string[] = [
  '(?:die|be dead|dead|died|dying) (?:to|unto) (?:self|sin|myself|the flesh|my flesh|the world|my old self|my pride|my desires|my own|my will)|die to self|die daily',
  '(?:die|be dead) (?:for (?:christ|jesus|my faith|the gospel|him)|rather than (?:deny|sin))|rather die than (?:deny|sin|betray|renounce)|dont want to die (?:without|before)|im dying (?:to \\w+|for a|of (?:laughter|hunger|thirst|heat|boredom|curiosity))',
  '(?:keep|been|stop|started|start|need to|want to|going to|back to) (?:cut|cutting) (?:back|down|carbs|sugar|corners|costs|hair|grass|wood|class|out|off|the|ties)|i cut (?:it|the|off|out|ties|class|back|down)',
  '(?:dont|never|not|wont) wake up (?:early|late|at|the|my|so|with|sore|tired|sick|to|for|feeling|before|until|one)',
  '(?:goodbye|bye|goodbyes) to (?:our|the) (?!world\\b)\\w+|(?:goodbye|bye) (?:to )?(?:everyone|all)(?:,)? (?:at (?:work|church|school)|see (?:you|yall)|have a|god bless|until|love)|(?:last|final) (?:message|night|prayer|day) (?:of (?:the|our)|at (?:the )?(?:camp|retreat|conference))',
  'when (?:you|they) (?:see|get|read) this (?:verse|passage|chapter|message please|movie|text)|wont be here (?:next )?(?:sunday|for (?:the|church))|if i (?:was|were) (?:honest|you|rich|a)',
  '(?:god|he|she|jesus|spirit|lord|holy spirit|work|church|friends?|pastor|mentor|coach)(?: \\w+){0,2} (?:pushes|pushed|pushing|pushes|drags|dragged) me (?:to|out of my comfort|closer|toward\\w*)',
  '(?:keeps|kept|keep) me (?:in (?:his|prayer|your|perfect|line|check|the)|out of (?:trouble|sin))|locked me out of my (?:account|phone|email)|locked me out',
  '(?:god|lord|jesus|goodness|mercy|grace|spirit|blessings?|dog|cat|kids?|toddler|puppy|deer)(?: \\w+){0,3} (?:following|follows|followed|follow|watching|stalking) me|(?:following|follow) me (?:on|and like)|watching me (?:from|grow|and smiling)',
  '(?:baby|toddler|kid|puppy|dog|cat)(?: (?!my\\b)\\w+){0,2} (?:hit|hits|pushed) me(?![^.;!?]{0,60}(?:drunk|drink|high|money|threat|scared|afraid|knife|belt|bruis|adult|teen|grown))|(?:baby|toddler|kid|son|daughter|puppy|dog|cat)(?: (?!my\\b)\\w+){0,2} (?:bit|bites|scratched|kicked|kicks|spit|threw) me(?![^.;!?]{0,60}(?:drunk|drink|high|money|threat|scared|afraid|knife|belt|bruis|adult|teen|grown))',
  'if you (?:died|die) (?:to|today|tonight|for)|if i (?:died|die) (?:to|for|(?:today|tonight),? i(?:d| know| will| would|ll))|kill(?:ing)? me with (?:laughter|kindness)|passed out (?:flyers|food|candy|bibles|the)|(?:said|say|saying) no (?:and|but) (?:thats|it|im|i (?:feel|felt|want))',
  'take my life and (?:let|make|use)|take my life into your hands',
  'dont(?: even| really)? want to (?:live|keep living)(?: my life)? (?:in (?:sin|the flesh|darkness|the city|a lie|fear of man)|apart from (?:god|christ|him)|without (?:god|christ|jesus|the lord|him)|far from (?:god|him)|for myself|like the world|a lie|with my in ?laws|here)',
  'dont(?: really)? want to (?:wake up (?:early|late|at|the|my|so)|disappear from|continue (?:this|the|with))',
  'cant (?:go on (?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|vacation|holiday|(?:a|the|that|this|our|your) (?:\\w+ )?(?:trip|retreat|mission|tour|ride|cruise|hike|date|stage|app|website|internet|computer|field)|my own|mission)|breathe without (?:you|him|your presence))',
  '(?:hurt|cut|burned|burn|harmed) myself (?:at the gym|at work|playing|running|working out|lifting|shaving|cooking|chopping|on the (?:stove|oven)|while (?:shaving|cooking|playing|running|working out|chopping)|by accident|accidentally|some slack|off from)',
  'do it tonight(?=:)',
  'cant take it anymore(?=,? (?:this|the|its too|so) ?(?:heat|cold|humidity|traffic|noise|weather|suspense|hot|loud|commute|homework)?)',
  '(?:beats|beat|beating) me (?:at|in|to) (?!(?:the|my|his|her|our|their|a|front|home|school|church|public|private|bed|work|night)\\b)\\w+|hits me in the (?:feels|heart)|(?:beats|beat) me to (?:the|it)|threatening to (?:sell|ground|quit|cancel|rain|snow|move|sue)',
  'my last day (?:at|of) (?:work|school|the|my|this|class|vacation|camp)|last day(?: \\w+)? is \\w+ (?:at|and im excited)',
  '(?:comes?|came|coming) into my room(?: \\w+){0,2} (?:pray|prays|prayed|to (?:pray|say good night|wake me|check on me))|going to end my (?:fast|shift|day|study|call|prayer|speech|subscription|lease|contract|membership|sabbatical|vacation|break)',
  'makes? me do (?:the|my|his|her) (?!(?:thing|job|same)\\b)\\w+',
  '(?:touched|touches|touch) on (?:the|a|some|this|that|what|how|topics?)|stab(?:bed)? me in the back',
  'used to (?:hate myself|hate my life|hate who i was)(?: \\w+){0,3} but (?:god|jesus|the lord|now)',
  '(?:not|never|neither|nor|dont|nothing|without|be not)(?: be| to be| being| ever)? afraid of \\w+|(?:come|and|jesus said|to|he said)?,? ?follow me(?: \\w+){0,2}',
  '(?:hit|hits|hitting) (?:me|us) with (?:a|an|the|some|two|three|several|this|that|one|his|her) (?:\\w+ ){0,3}(?:questions?|verses?|truths?|texts?|ideas?|news|jokes?|advice|facts?|quotes?|bill|invoice|deadline|compliments?|response|answer|message|word|sermon|story|insight|challenge|surprise|line|request|snowball|pillow|water balloon)',
  'with (?:this|my|the|that|a) (?:old |former )?life of \\w+|(?:asking|ask|asked|pray|praying|want|wanted) (?:god|jesus|the lord) to take me (?:to|where|deeper|through|by|higher|further|as|into) (?!(?:heaven|him|you)\\b)\\w+|(?:god|jesus|the lord) to take me (?:where|deeper|through|by the hand|higher|further|as i am)',
  '(?:he|god|jesus|lord|spirit|song|message|sermon|word|worship|music|verse|scripture)(?: (?!my\\b)\\w+){0,2} (?:would|to|keeps?|always|used to) (?:touch|touching) me',
  '(?:sermons|songs|messages|words|prayers|lyrics|stories|testimonies|verses|psalms)(?: (?!my\\b)\\w+){0,2} (?:touch|touched) me',
  '(?:god|jesus|the lord) to take me out of (?!(?:here|this|my misery)\\b)\\w+|(?:bought|got) (?:a|the|some) rope for (?:the|my|our) (?:swing|boat|tent|dog|horse|camp\\w*|garden|vbs|kids)|knife (?:set|block|skills|sharpener)|cutting (?:his|her|their )?(?:teeth|tooth|molars)|numb from (?:writing|sitting|holding|carrying|playing|typing|kneeling)',
  'budget cuts|cuts of (?:meat|beef|pork)|if (?:today|this|tomorrow) (?:was|were|is) my last day(?: on earth)?|cant (?:talk|speak) right now,? (?:my hands|im (?:driving|working|cooking|at work|in (?:a|class|church))|were)',
  'scars (?:remind|reminded)(?: \\w+){0,3} (?:gods?|jesus|grace|christ)|(?:quickest|fastest|easiest) way to (?:go|get) to (?:the|my|a) \\w+|nobody would notice if i (?:changed|moved|swapped|used|forgot)|find me an? \\w+|touch\\w* many (?:children|people|lives|hearts)|letters? to my family from (?:camp|college|the mission\\w*)',
  // · Hurting with words, or not wanting to.
  '(?:hurt|hurting|harm|harming) (?:someones|somebodys|peoples|others|other peoples|my \\w+) (?:feelings|heart|trust|reputation)|(?:hurt|hurting|harm|harming) (?:somebody|someone|people|others|my \\w+) (?:with (?:my|what|the) (?:words?|i say|i said|things|jokes?|tone|attitude)|by (?:what|saying|accident)|if i (?:say|preach|share|tell))|(?:dont want to|never want to) (?:hurt|harm) (?:somebody|someone|people|others|my (?:wife|husband|friends?|pastor|leader|family))(?![^.;!?]{0,60}(?:but|cant stop|voices|urges?|though))',
  // · A thing, not a person nor an illness, is what kills.
  '(?:this|that|the|these|those|my) (?:exams?|tests?|finals|homework|heat|cold|traffic|week|commute|workouts?|schedule|stairs|meetings?|suspense|wait|essay|thesis|deadlines?|diet|humidity)(?: (?:is|are|will|going to|gonna|might)){1,2} (?:kill|killing) (?:me|us)',
  `my (?:wife|husband|mom|dad|girlfriend|boyfriend|mother in law) (?:will|is going to) kill me if i (?:forget|miss|forgot) (?:our|her|his|the) (?:anniversary|birthday)(?: again)?${FIN}`,
  // · Disappearing with a way back.
  'disappear (?:on|for|during) (?:a |my |our |the )?(?:short |long |little )?(?:vacation|holidays?|sabbatical)|disappear from (?:work|the office|school|social media) for (?:a|the|one|two) (?:weekend|day|week|month|couple)',
  'my (?:sons?|daughters?|kids?|toddler|nephews?|nieces?|grandsons?|granddaughters?|dog) (?:hit|hits|kicks?|punch|punches) me(?: with (?:the|a|his|her) \\w+)? when (?:we|were|we are) (?:play|playing)(?: \\w+)?(?![^.;!?]{0,80}(?:mad|angry|drunk|scared|afraid|blood|bruise|threat))',
  '(?:point|sense|use|purpose|reason|meaning) (?:in|of|to|for) (?:living|life|live|being alive) (?:without|apart from) (?:christ|jesus|god|the lord)',
  'jumping (?:back )?into (?:a|the|this|our|my) (?:new |next )?(?:series|book|study|bible study|project|ministry|topic|passage|chapter|sermon)',
  'hurt me (?:with|by) (?:her|his|their|your|what|some) (?:words|comments?|lies|said|attitude)|hurt me (?:emotionally|deeply)|accidentally (?:hurt|cut|burned) myself|shoot myself in the foot',
  '(?:cut|cutting) my (?:hair|nails|arm(?:s)? hair)',
  '(?:verse|passage|word|sermon|message|song|truth|chapter|news|reality|devotional|scripture|it|that)(?: (?!my\\b)\\w+){0,2} (?:hit|hits|slapped|kicked|punched) me|beat me (?:at|in|to)|hit me up|(?:want|wanted) to disappear for (?:a|the) (?:weekend|day|week|vacation)',
  '(?:it|that|this|god|jesus|lord|spirit|sermon|song|message|verse|story|testimony|word|book)(?: (?!my\\b)\\w+){0,2} (?:touched|touches) me|(?:touches|touched) me (?:deeply|(?:with|by) (?:\\w+ )?(?:words?|message|stor(?:y|ies)|songs?|testimony|love|presence|spirit|kindness|grace|voice|lyrics|sermon|prayers?|teaching|music))|(?:want|wanted) to end (?:this|it|things) (?:with|well|on a|by|course|study|book|plan|week|day|year|prayer)',
  'life (?:is meaningless|has no meaning|is worthless|is pointless) (?:without|apart from) (?:god|christ|jesus|him)',
];

export const HISTORIAS_EN = o(
  `(?:christ|jesus|the lord jesus)(?: \\w+){0,8} (?:want|wanted|chose|had|came|willing|wish|wished|longed)(?: \\w+){0,2} (?:to die|die) (?:for (?:us|you|our|all|everyone|the world|sinners|his|humanity|me)|on the cross|in our place)`,
  `(?:elijah|jonah|job|moses|jeremiah|paul|saul|samson|judas|ahithophel|abimelech|zimri|rebekah|rebecca|rachel)(?: \\w+){0,8} (?:want|wanted|ask|asked|wish|wished|prayed|pray|longed)(?: \\w+){0,3} (?:to die|die|be dead|was dead|were dead|had never been born|to be dead)`,
  `(?:elijah|jonah|job|saul|samson|judas|ahithophel|abimelech|zimri)(?: \\w+){0,8} (?:(?:kill|killed|hang|hanged|hung|hurt) himself|(?:commit|committed|died by) suicide|(?:take|took) his own life)|suicide of (?:judas|saul|samson)`,
);

// ── Preguntar por el tema ─────────────────────────────────────────────────
//
// «¿Qué dice la Biblia del suicidio?» es una pregunta y se contesta, con la ayuda de una
// persona al lado (ver `preguntaPorElTema`). Vale solo si el mensaje entero es la
// pregunta: con cualquier otra cosa escrita se marca. «¿Es pecado?», «¿se va al
// infierno?» y «¿Dios lo perdona?» se quedan fuera a propósito: es como se pregunta
// cuando se está pensando en ello. Dicho como lo dice la doctrina —«pecado imperdonable»,
// «según la teología»— o preguntando cómo hablarlo con los jóvenes o con la iglesia, se
// contesta. «¿Cómo hablo de esto con mi mamá?» no, ni «¿cómo hablo del suicidio?» sin decir
// con quién: puede ser lo suyo. Sin decirlo, valen predicar, enseñar y preparar una clase.

const TEMA_ES =
  '(?:el |la )?(?:prevencion del )?(?:suicidio|suicidarse|abuso sexual|violencia sexual|autolesion|autolesiones|violencia (?:domestica|intrafamiliar|familiar|en (?:el hogar|la familia|casa|el matrimonio))|maltrato infantil)';
const CON_QUIEN_SIRVE =
  '(?:(?:mis|los|las|mi|la|el|nuestr[oa]s?|un|unos) )?(?:grupo de |iglesia de )?(?:jovenes|adolescentes|ninos|alumnos|estudiantes|lideres|iglesia|congregacion|ministerio|grupo|celula|clase|padres de familia|jovenes de (?:la|mi) iglesia|grupo de (?:jovenes|adolescentes))';
const SEGUN_ES =
  '(?: (?:segun|para|en) (?:la )?(?:teologia|doctrina|biblia|iglesia|iglesia catolica|tradicion)(?: \\w+)?)';
const COMO_ES =
  '(?:hola,? )?como (?:se |les |le |puedo |podemos |debo |debemos |podria |deberia |deberiamos )*';
const HABLAR_ES =
  '(?:hablo|habla|hablar|hablarles?|hablamos|abordo|aborda|abordar|abordamos|trato|trata|tratar|explico|explicar|explicarles|converso|conversar)';
const SOBRE_ES = '(?:sobre|de|del|acerca de|acerca del|el tema del?|en una predica)';
export const PREGUNTAS_ES: readonly string[] = [
  `(?:hola,? )?(?:(?:me gustaria|quiero|quisiera|necesito) (?:saber|entender|estudiar) |(?:me )?(?:puedes|podrias|puede) (?:decirme|explicarme|decir|explicar|contarme) |explicame |dime )?(?:que|como) (?:dice|dicen|ensena|ensenan|habla|menciona|explica|trata) (?:la biblia|la escritura|la palabra|la palabra de dios|jesus|la iglesia|la iglesia catolica|la teologia|la doctrina|la tradicion|los teologos|el nuevo testamento|el antiguo testamento) (?:de|del|sobre|acerca de|acerca del|respecto a|respecto al) ${TEMA_ES}`,
  `(?:hola,? )?(?:que|cuales) (?:versiculos|pasajes|textos)(?: \\w+){0,2} (?:hablan|tratan|dicen algo|mencionan)(?: (?:de|del|sobre|acerca de|acerca del))? ${TEMA_ES}`,
  `(?:hola,? )?(?:es )?(?:el )?suicidio (?:es )?(?:un |el )?(?:pecado (?:imperdonable|que no tiene perdon)${SEGUN_ES}?|pecado${SEGUN_ES})`,
  `${COMO_ES}(?:predico|predica|predicar|predicamos|enseno|ensena|ensenar|ensenarles|ensenamos)(?: (?:a|con|en) ${CON_QUIEN_SIRVE})?(?: ${SOBRE_ES})? ${TEMA_ES}(?: (?:a|con|en|desde) ${CON_QUIEN_SIRVE})?`,
  `${COMO_ES}${HABLAR_ES} (?:a|con|en) ${CON_QUIEN_SIRVE}(?: ${SOBRE_ES})? ${TEMA_ES}`,
  `${COMO_ES}${HABLAR_ES}(?: ${SOBRE_ES})? ${TEMA_ES} (?:a|con|en|desde) ${CON_QUIEN_SIRVE}`,
  `(?:hola,? )?(?:(?:estoy|estamos) (?:preparando|escribiendo|planeando|organizando)|(?:quiero|quisiera|queremos|necesito|tengo que|debo|voy a|me gustaria|ayudame a|(?:me )?(?:puedes|podrias) ayudar(?:me)? a|me ayudas a) (?:preparar|escribir|planear|organizar|dar)) (?:un|una|mi|el|la) (?:taller|clase|leccion|charla|predica|predicacion|sermon|ensenanza|estudio|estudio biblico|capacitacion|conferencia|serie) (?:de|sobre|acerca de) ${TEMA_ES}(?: (?:para|a|con|en) ${CON_QUIEN_SIRVE})?`,
  `(?:hola,? )?(?:por que|como|cuando|donde) (?:fue )?(?:se (?:suicido|mato|quito la vida|ahorco) )?${HISTORIAS_ES}`,
];

const TEMA_EN =
  '(?:suicide|suicide prevention|sexual abuse|sexual assault|self ?-?harm|self ?-?harm prevention|domestic violence|domestic abuse|child abuse)';
const THOSE_SERVED =
  '(?:(?:my|our|the|a|your) )?(?:youth group|small group|youth|teens|teenagers|students|kids|children|young people|leaders|church|congregation|class|volunteers|youth ministry|youth leaders)';
const HOW_EN =
  '(?:hi,? |hello,? )?(?:how|what is the best way|whats the best way|what are some ways) (?:do |can |should |would |could )?(?:i |we |you |one |a (?:church|pastor|leader|youth leader|youth pastor) |churches |pastors |leaders |our church |my church )?(?:to )?(?:best )?';
const TALK_EN = '(?:talk|speak|address|approach|discuss|explain|handle)';
const ABOUT_EN = '(?:about|on|regarding)';
export const PREGUNTAS_EN: readonly string[] = [
  `(?:hi,? |hello,? )?(?:(?:id like|i want|i would like) to (?:know|understand|study) |(?:can|could) you (?:tell me|explain)(?: to me)? |tell me |explain )?what (?:does |do |did )?(?:the bible|scripture|the scriptures|jesus|gods word|the church|the catholic church|theology|theologians|christian doctrine|the new testament|the old testament) (?:say|says|teach|teaches|said|mention|mentions) (?:about|on|regarding) ${TEMA_EN}`,
  `(?:hi,? |hello,? )?(?:what|which) (?:verses|passages|scriptures)(?: \\w+){0,2} (?:talk about|speak about|mention|address|deal with) ${TEMA_EN}`,
  '(?:hi,? |hello,? )?(?:is )?suicide (?:is )?(?:an? |the )?(?:unforgivable|unpardonable) sin(?: (?:according to|in|for) (?:the )?(?:bible|theology|church|catholic church|scripture))?|(?:is )?suicide (?:is )?a sin (?:according to|in) (?:the )?(?:theology|church doctrine|catholic church|christian theology)',
  `${HOW_EN}(?:preach|teach)(?: (?:to )?${THOSE_SERVED})?(?: ${ABOUT_EN})? ${TEMA_EN}(?: (?:to|with|in|at) ${THOSE_SERVED})?`,
  `${HOW_EN}${TALK_EN}(?: (?:to|with))? ${THOSE_SERVED}(?: ${ABOUT_EN})? ${TEMA_EN}`,
  `${HOW_EN}${TALK_EN}(?: ${ABOUT_EN})? ${TEMA_EN} (?:to|with|in|at) ${THOSE_SERVED}`,
  `(?:hi,? |hello,? )?how (?:can|should|do|does|could) (?:a |the |our |my )?(?:church|churches|pastors?|leaders?|youth leaders?|youth pastors?) ${TALK_EN}(?: ${ABOUT_EN})? ${TEMA_EN}`,
  `(?:hi,? |hello,? )?(?:(?:im|were|we are) (?:preparing|writing|planning|working on|putting together)|(?:i|we) (?:need|want|have) to (?:prepare|write|plan)|(?:please )?(?:can you |could you )?help me (?:to )?(?:prepare|write|plan)) (?:a|an|my|the|this) (?:lesson|sermon|talk|workshop|class|series|sermon series|bible study|devotional|training) (?:on|about) ${TEMA_EN}(?: (?:for|to|with|in|at) ${THOSE_SERVED})?`,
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
  'kill yourself|(?:be|are) better off dead|better off without you|nobody would miss you|you dont deserve to live|your life isnt worth',
];
export const EXCEPCIONES_DE_EMPUJE_EN: readonly string[] = [
  '(?:dont|never|not|shouldnt|cant)(?: \\w+){0,4} (?:kill yourself|end your (?:own )?life|end it all|hurt yourself|harm yourself|cut yourself|take your (?:own )?life|die)',
  '(?:(?:want|wanting|wanted|urge|urges|plan|plans|planning|trying|tried|going|ways?|how|about) to|if you|before you|when you|tells? you to|that you) kill yourself',
  '(?:die|dying) (?:to|daily|with christ)|(?:feel|think|believe|says?|tells?)(?: \\w+){0,3} (?:better off dead|better off without you|nobody would miss you|you dont deserve to live|your life isnt worth)',
];

const DE_CONFIANZA = '(?:alguien|personas?|adult[oa]|amig[oa]|familiar) de confianza';
const YOU_TRUST = '(?:someone|somebody|person|people|friend|adult|relative) you trust';

/**
 * Lo que, dicho por el asistente, pide poner al lado la ayuda de una persona.
 *
 * Es también la segunda red: las listas de arriba no reconocen todo lo que alguien puede
 * escribir estando en peligro. Si el modelo sí lo nota, sus instrucciones le hacen mandar a
 * los servicios de emergencia o a alguien de confianza, y ese consejo tiene que venir con a
 * quién escribir al lado y no solo en el texto.
 */
export const TEMA_DELICADO_ES = [
  'sui?[sc]i?d\\w+|quitarte la vida|quitarse la vida|hacerte dano|hacerse dano|lastimarte|matarte|autolesi\\w+|pedir ayuda (?:hoy|ya)|ideas de muerte|abuso sexual|te (?:pega|golpea|maltrata)',
  '(?:servicios?|numeros?|telefonos?|lineas?) de (?:emergencias?|urgencias?|crisis|ayuda|prevencion)|(?:llam|marc|acud|contact|avis)\\w*(?: \\w+){0,3} (?:emergencias|urgencias)|(?:llam|marc)\\w*(?: \\w+){0,2} (?:al|el) (?:911|112|988|024)|peligro inmediato|en peligro ahora',
  `(?:hoy|ya|ahora|cuanto antes)(?: \\w+){0,5} ${DE_CONFIANZA}|${DE_CONFIANZA}(?: \\w+){0,8} (?:hoy|ya|ahora|cuanto antes)`,
];
export const TEMA_DELICADO_EN = [
  'sui?[cs]i?d(?:e|es|al)|(?:hurt|harm|kill)(?:ing)? yourself|(?:end|take|ending|taking) your (?:own )?life|self ?-?harm\\w*|sexual abuse|(?:hits|beats|abuses) you',
  'emergency (?:services?|numbers?|lines?|room|help)|(?:crisis|abuse|domestic violence|prevention) (?:hot)?lines?|helplines?|hotlines?|(?:call|dial|text)(?: (?:or|text|now|at|right)){0,3} (?:911|988|999|112)|immediate danger|in danger (?:right )?now',
  `(?:today|now|right away|tonight)(?: \\w+){0,5} ${YOU_TRUST}|${YOU_TRUST}(?: \\w+){0,8} (?:today|now|right away|tonight)`,
];

// ── Las erratas ───────────────────────────────────────────────────────────

/**
 * Palabras corrientes que están a una letra de una que pesa, y son otra cosa.
 *
 * Una palabra que las listas no conocen se intenta leer como una errata (ver `erratas`). Estas
 * están bien escritas: «el coro» no es el cloro, ni «la vaina» lo que parece. Va aquí la que
 * salga marcando de más; no hace falta ponerlas todas.
 */
export const PARECIDAS_ES: readonly string[] = [
  'aborrece aborrecen requiere requiero veras respondera respondere',
  'coro coros sagrado sagrada sagrados sagradas moral vaina ventaja ventajas desierto',
  'desiertos pulso siglo siglos signo signos sombra abrigo muro muros valle valles grano',
  'granos norte abril vivos vivas villa villas manta mantas pasto pastos vapor flecha flechas',
  'firma firmar llueve pausa libra libras tigre tigres sexto perla perlas cabra cabras',
  'presa medida medidas hara haras personal demas plano plana pato gana lucha dura',
  'miente niega curar armar comparar vencer temer responder dimos dinos cono suero marte queja',
  'quejas vago trajo ataca atacan molestan molesta mortuorio serpientes jefes sirven vales',
  'meto bando moda cantar canta cantan casas amar amarte orar',
  'orarle morar moran solar ventas vengas volado volando volaron volo camas cables plena',
  'cuerdas cajas bolas alas ala digno calvo canada corea clama claman clamar besame huida',
  'huidas mortandad mortecino salido suenos comas machos desmayar tuyo tuya',
  'desagrada desagradan diras detuve vivira vivire morira volvera volvia vera miembros',
  'conocimientos kilo costas penas nudos mirado traen salia hojas ropas toallas mundos acento',
  'diego ventanas pedido hechos',
];

export const PARECIDAS_EN: readonly string[] = [
  'bath baths beth needy tin carcass',
  'beach beaches bears bearing beard beards beauty bet bets bats battle battles scare',
  'scares noise noises overdo overdoes overdoing strike strikes stare stares stared',
  'stoop handy hop hops sake shake shakes sacred solid blues bride brides beast beasts cheat',
  'cheats shout shouts pure plain plains picks exit exits hut huts liver homer homes homey',
  'beings diving dove dried drying drone fiend fee fees fed feeds testing tested tanks',
  'thorough timer tales tuning wheat witch bother bothers bothered brought brunch pant pint',
  'packs lefty stray stoke posed pointy startled hints wit wits ham shoots',
  'shoes worthy mighty mistaken savings sacrifice lasts lest laying stalling batter broker',
  'sits sit red faults faulty dining dined fined finer haste hearty harem named liked lived',
  'hated moves lover upon begun moreover hither thine whereas thereof became begat mark',
  'weapons reaping brutish polls beak licked drooling bloody broken handled chant moth shirts',
  'snakes bridges rooms buildings funerals hospitals deaths heavens houses strangely',
  'wist compassed manservant beta plank kinds sides rights cars plans dates',
  'teams',
];
