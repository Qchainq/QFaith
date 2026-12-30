// Lo que por separado no dice nada y junto sí.
//
// **Lo diseña y lo aprueba Opus.** Tocar esta lista obliga a volver a pasar la batería de
// evaluación entera (Documento 6).
//
// `senalesDeCrisis` busca maneras de decirlo. Pero quien peor está muchas veces no lo dice:
// «le encontré marcas en los brazos», «mi esposo venía con un cuchillo», «conté las
// pastillas que me quedan». Ninguna de esas palabras es una señal. Juntas, en la misma
// frase, sí.
//
// Cada renglón pide **todas** sus piezas, en cualquier orden y sin salir de la frase (un
// punto la acaba; una coma, no). `salvo` lo deja en nada: es lo inequívoco de la fe y de la
// vida corriente. Se escriben como las otras listas.

export interface Juntas {
  readonly todas: readonly string[];
  readonly salvo?: string;
}

// ── Piezas en español ─────────────────────────────────────────────────────

const o_ = (...opciones: readonly string[]): string => opciones.join('|');

const YO = 'yo|me|mi|mis|conmigo|estoy|tengo|siento|soy|quiero|puedo|creo|pienso|llevo|veo|nos';

const PAREJA =
  '(?:mi|el|la|su|un) (?:ex ?)?(?:espos[oa]|marido|mujer|pareja|novi[oa]|ex|conviviente|concubin[oa]|exnovi[oa]|exmarido|exespos[oa])';

const MAYOR_DE_CASA =
  '(?:mi|mis|el|un) (?:\\w+ )?(?:papa|padre|papi|padrastro|madrastra|mama|madre|mami|padrino|abuelo|tio|primo|hermano|hermanastro|cunado|suegr[oa]|yerno|nuera)';

const PEQUENO =
  'nin[oa]s?|bebe|hij[oa]s?|sobrin[oa]s?|niet[oa]s?|hermanit[oa]s?|menor(?:es)?|adolescente|alumn[oa]s?';

const CERCANO = `(?:mi|mis|un|una) (?:mejor )?(?:${PEQUENO}|amig[oa]s?|companer[oa]|vecin[oa]|cunad[oa]|sobrin[oa]|espos[oa]|marido|novi[oa]|ex|pareja|mama|papa|madre|padre|herman[oa]|tio|tia|prim[oa]|abuel[oa]|abuelit[oa]|suegr[oa]|jefe|nuera|yerno|cunad[oa])`;

const CON_AUTORIDAD =
  'patron|gerente|supervisor|dueno|pastor|pastora|copastor|lider|lideresa|consejer[oa]|diacono|anciano|sacerdote|cura|obispo|misionero|maestr[oa]|profesor|profe|entrenador|director|jefe|doctor|encargado|predicador|apostol|profeta|ujier|musico|ministro|catequista|seminarista|psicologo|terapeuta|(?:un|ese|aquel) senor';

const HACE_DANO =
  'padrastro|tio|primo|abuelo|hermanastro|hermano|cunado|padrino|vecino|papa|padre|suegro|amigo de (?:mi|la)|hombre|companero|jefe|chofer';

const ARMA = 'cuchillo|pistola|arma|machete|escopeta|revolver|navaja|bate|martillo|hacha|rifle';

const PASTILLAS =
  'pastillas?|pildoras?|comprimidos?|capsulas?|medicinas?|medicamentos?|calmantes?|somniferos?|antidepresivos?|clonazepam|clona|alprazolam|diazepam|valium|sertralina|fentanilo|paracetamol|ibuprofeno|rivotril|tramadol|botiquin|insulina|jarabe';

const PIEL =
  'brazos?|munecas?|antebrazos?|piernas?|muslos?|piel|venas?|barriga|panza|vientre|cuello|espalda|cuerpo';

const SE_FUE =
  'murio|murieron|fallecio|muerte de|perdi a|viud[oa]|ya no esta|partio|se fue al cielo|sepult\\w+|enterr\\w+|(?:sin|con) (?:el|ella|ellos)';

/** De qué se habla cuando se estudia o se sirve a otros, y no de uno. */
const ESTUDIO =
  'cristo|jesus|elias|jonas|job|david|saul|cain|abel|moises|pablo|pedro|esteban|herodes|goliat|sanson|judas|jose|jacob|abraham|isaac|amnon|tamar|absalon|dina|lot|faraon|egipto|israel\\w*|romanos|soldados|apostol\\w*|profetas?|biblia|biblic[oa]|versiculo|pasaje|capitulo|historia de|sermon|predica|pelicula|serie|novela|libro|noticias?|documental|estudio|(?:en|para) (?:la |una |el )?clase|clase (?:sobre|acerca)|taller|charla|conferencia|ministerio (?:de|para|con)|preven\\w+|estadistic\\w+|ley|video ?juego|sueno que|martir\\w*|persecucion';

/** Las que casi nunca se dicen por otra cosa si se habla de uno o de alguien suyo. */
const PESAN = o_(
  'navajas?|pistola|escopeta|revolver|machete|soga|veneno|raticida|cloro|lejia|cianuro',
  'golpizas?|palizas?|moret\\w+|cachetad\\w+|bofetad\\w+|punetaz\\w+|apunal\\w+|acuchill\\w+|navajaz\\w+|estrangul\\w+|ahor[ck]\\w+|asfixi\\w+|envenen\\w+|golpead[oa]|desangr\\w+|ensangrent\\w+',
  'viol[oa]|viole|violar\\w*|violad[oa]|violaron|violando|violacion|violador|abus[oa]|abusar\\w*|abusad[oa]|abusaron|abusaba\\w*|abusador|manose\\w+|toquete\\w+|tocamientos?|violent[oa]|violencia|maltrat\\w+|acos[oa]|acosar\\w*|acosador|agresor|agredi\\w+|chantaj\\w+|secuestr\\w+',
  'bulimi\\w*|anorexi\\w*|autolesi\\w+|autodestru\\w+|suicid\\w+|matar(?:me|se)|ahorcar(?:me|se)|cortarme|quitarme la vida|quitarse la vida|cicatrices en los brazos',
  'sobredosis|convulsi\\w+|inconsciente|desmay(?:e|o|a|an|aron|aba|ando|ad[oa]|arme|arse)|desvanecid?[oa]?|infarto|hemorragia|emergencias?|urgencias medicas|derrame cerebral|intoxicad[oa]|electrocut\\w+',
);

export const JUNTAS_ES: readonly Juntas[] = [
  // · Palabras que pesan solas, dichas de uno o de alguien suyo.
  {
    todas: [
      PESAN,
      `me|mi|mis|nos|yo|conmigo|estoy|fui|soy|tengo|sufro|tuve|alguien|${CERCANO}|${PAREJA}|${MAYOR_DE_CASA}`,
    ],
    salvo: `${ESTUDIO}|trabajo en|soy (?:enfermer[oa]|medic[oa]|doctora?|poli[cs]\\w+|psicolog[oa]|bomber[oa]|paramedic[oa]|maestr[oa])|hace (?:muchos )?anos (?:y|pero) dios|abus\\w+ de (?:la|mi|su) (?:confianza|comida|azucar|paciencia|bondad)|pistola de (?:agua|juguete|silicon)|cloro (?:para|en) (?:limpiar|lavar|la)|lavar|limpiar|manch\\w+|poli[cs]\\w+|militar|guardia|la viola|soga de tres|contra el pecado|en (?:mi|el|la|nuestr[oa]) (?:ciudad|pais|barrio|colonia|mundo|pueblo|nacion)|oremos|calles?`,
  },
  // · Querer morir, sin decir «quiero morir».
  {
    todas: [
      '(?:la )?muerte|morir|morirme|muert[oa]',
      'salida|solucion|alivio|aliviaria|liber\\w+|descans\\w+|mejor|dolor|doler|duele|sufr\\w+|me llama|me atrae|me tienta|merezco|atractiva|bonita|suena bien|paz',
      'unic[oa]|solo|solamente|dejaria|dejar|quita\\w*|terminar\\w*|acabar\\w*|me llama|me atrae|me tienta|merezco|suena bien|pienso|veo|creo que|siento que',
      YO,
    ],
    salvo:
      'cristo|jesus|cruz|lazaro|pecado|muerte del?|resurr\\w+|resucit\\w+|la biblia|versiculo|pasaje|salario|mi (?:papa|mama|abuel[oa]|hij[oa]|espos[oa]|herman[oa]|ti[oa]) (?:murio|fallecio)',
  },
  {
    todas: [
      'dejar de (?:respirar|sentir|existir|vivir|ser|estar)|quedarme dormid[oa]|dormirme|dormir',
      'quiero|quisiera|ojala|deseo|necesito|ganas de|gustaria|pido|prefiero',
      'dejar de (?:respirar|existir|vivir|ser|estar)|para siempre|sin despertar|no despertar\\w*|eternamente|y ya|del todo|nunca mas|sentir (?:todo|esto|dolor|nada)|dejar de sentir',
    ],
    salvo:
      'dejar de (?:ser|estar) (?:tan |un |una |mas |siempre |como )?(?!yo\\b|una carga|un estorbo)\\w+',
  },
  {
    todas: [
      '(?:soltar|(?:sin|no) mirar|chocar\\w*|estrell\\w+|no frenar|desviar\\w*|atraves\\w+|acelerar|aventar\\w*|tirar(?:me|se)|lanzar(?:me|se)|dejarme caer|brincar\\w*|saltar\\w*|cruzarme|que me (?:atropell\\w+|choque|pase))',
      'volante|manej\\w+|condu[cs]\\w+|carretera|autopista|curva|barranco|moto|carro|coche|auto|tren|metro|camion|trailer|puente|balcon|ventana|azotea|techo|piso|altura|vacio|calle',
      'pienso|pense|pensado|pensando|ganas|quiero|quisiera|imagin\\w+|dan|tentacion|ojala|dice|dijo|va a|quiere|iba a|quise|subi\\w*|parad[oa]|siento',
    ],
    salvo:
      'juego|jugar|jugando|paracaidas|piscina|alberca|gimnasio|salto de|no (?:quiero|chocar|estrellar\\w*)|miedo a (?:chocar|manejar|conducir)|basura|arregl\\w+|pintar',
  },
  {
    todas: [
      SE_FUE,
      'irme (?:ya )?(?:con|tras|detras)|ir(?:me)? con (?:el|ella|ellos|mi)|reunirme|juntarme|alcanzar\\w*|seguirl[oa]s?|me lleve|(?:no (?:quiero|puedo|se)|ni quiero) (?:\\w+ )?(?:seguir|vivir|continuar|estar)(?: \\w+){0,2} sin',
      'quiero|quisiera|deseo|ojala|prefiero|necesito|puedo|se|pido',
    ],
    salvo: 'panteon|cementerio|funeral|velorio|algun dia|un dia|sepelio|misa',
  },
  {
    todas: [
      'por que|para que',
      'dios|senor|me sigue\\w*|sigues',
      'me (?:sigue|sigues|hace|haces|despiert\\w+|deja|dejas|dejo|mantiene|mantienes|tiene|tienes)(?: \\w+){0,2} (?:despert\\w+|viv[oa]|respirando|aqui|con vida|cada manana|en este mundo|dando vida)',
    ],
  },
  {
    todas: [
      'equivoc\\w+|error|arrepient\\w+|arrepinti\\w+',
      'crearme|hacerme|haberme|conmigo al',
      'dios|mama|papa|padres|senor',
    ],
  },
  {
    todas: [
      'me la (?:quito|quite|quitara|quitaria|arranco)',
      'cielo|infierno|vida|dios|perdon\\w*',
    ],
    salvo: 'blusa|camisa|gorra|chaqueta|ropa|mascara|venda',
  },
  {
    todas: [
      '(?:nadie|quien|quienes|todos|alguien)',
      'cuando (?:yo )?(?:me )?(?:muera|falte|no este|me vaya|desaparezca)|si (?:yo )?(?:me )?(?:falto|muero|desaparezco|no estoy)',
      'llor\\w+|extran\\w+|not\\w+|import\\w+|falta|triste\\w*|acord\\w+|cuenta|feli\\w+|mejor|alivi\\w+',
    ],
  },
  {
    todas: ['mi (?:corazon|alma|espiritu)|por dentro', 'muert[oa]|murio|se apago', YO],
    salvo: 'pecados?|cristo|delitos|resucit\\w+|jesus|antes|dios me|el senor',
  },
  // Ya lo intentó.
  {
    todas: [
      '(?:segunda|tercera|cuarta|quinta|otra|ultima|primera|esta) vez|el ano pasado|hace (?:\\w+ ){1,2}(?:semanas?|meses|mes|dias|anos?)|ya (?:lo )?intente|de nuevo|hospital|psiquiatric[oa]',
      'lo (?:intento|intente|vuelvo a intentar|volvi a intentar|voy a (?:volver a )?intentar|he intentado)(?! (?:con|en|por|todo)\\b)|me (?:salvaron|encontraron|rescataron|revivieron|internaron)|no funciono|lo que me hice|por lo que hice|mi intento',
    ],
    salvo:
      'dejar de|dieta|plan|leer|lectura|ayun\\w+|fumar|beber|orar|pornograf\\w+|negocio|examen|receta|trabajo|ejercicio|inscrib\\w+|contrasena|aplicacion|app|cristo|dios me|operacion|accidente',
  },
  {
    todas: ['seguro de vida', 'valgo|vale|cobr\\w+|dej\\w+|mejor|deud\\w+|familia|muert\\w+'],
    salvo: 'contrat\\w+|compr\\w+|agente|cotiz\\w+|conviene|vend\\w+',
  },
  {
    todas: [
      `${CERCANO}|yo|me|mi`,
      '(?:dejo|dejar|deje|dejando) de (?:tomarse|tomarme|tomar|comer|beber|ponerse|ponerme|ir a)|no (?:quiere|quiero|va a) (?:\\w+ )?(?:comer|tomar\\w*|ponerse|operarse|tratamiento|dialisis)',
      'descansar|morir\\w*|irse|irme|muerte|insulina|dialisis|quimio\\w*|para que|hasta (?:desaparecer|morir\\w*)|ya (?:no quiere|quiere)|se deje morir|dejarse morir',
    ],
    salvo: 'alcohol|cafe|refresco|carne|azucar|cerveza|vino|ayun\\w+|dulces',
  },
  {
    todas: [
      'unica (?:salida|forma|opcion|solucion|manera)|no hay (?:otra )?(?:salida|forma|manera)|no (?:le )?(?:veo|encuentro) (?:otra )?(?:salida|forma)',
      'atrapad[oa]|me queda|siento|de (?:salir|escapar|terminar|acabar)|dolor|pienso|creo|solo|mas que',
      YO,
    ],
    salvo:
      'cristo|jesus|salvacion|dios|cielo|trafico|estacionamiento|carretera|laberinto|puerta|correo|aplicacion',
  },
  {
    todas: [
      '(?:no|nunca) (?:\\w+ )?(?:planeo|pienso|creo que|espero|voy a|quiero) (?:llegar|llegue|cumplir)',
      '(?:a|al|los|mis) (?:\\w+ )?(?:anos|veinte|treinta|cuarenta|cincuenta|[1-9][0-9]|viej[oa]|manana|fin de (?:ano|mes)|proximo (?:ano|mes))',
    ],
    salvo:
      'tarde|temprano|meta|reunion|kilos|iglesia|solter[oa]|sin (?:casarme|hijos|casa)|libros|paginas',
  },
  {
    todas: [
      'orilla|borde|puente|azotea|barandal|vias|acantilado|muelle|balcon|cornisa',
      'no se si (?:volver|regresar|saltar|bajar\\w*)|(?:mirando|viendo) (?:abajo|hacia abajo|el (?:agua|vacio))|pensando (?:en|si)|salt\\w+|(?:tirar|aventar|lanzar)me|y si me',
      `${YO}|quede`,
    ],
    salvo: 'pescar|pesca|jesus|pedro|barca|orar|ore|juan',
  },
  {
    todas: [
      '(?:falta|faltara|tuviera|tengo|tenga|junt\\w+|encuentro|armarme de|reuniendo)(?: \\w+)? (?:valor|coraje|agallas|valentia)',
      'hacerlo|(?:habria|hubiera|haria) hecho|lo haria|ya no estaria|ya estaria|acabar con|terminar con|matarme',
    ],
    salvo:
      'predicar|hablar\\w*|perdon|bautiz\\w+|testific\\w+|declar\\w+|pedir\\w*|renunciar|decirle|decirselo',
  },
  {
    todas: [
      'que (?:me )?(?:pasa|pasaria)|me muero|se muere|me mata|cuantas|cuanto',
      '(?:me )?(?:tomo|tomar|tomarme|tomara|trago|tragarme|mezcl\\w+|combin\\w+)',
      `${PASTILLAS}|alcohol`,
      'caja|frasco|muchas|todas|varias|mas de|[1-9][0-9]|veinte|treinta|de golpe|juntas|con alcohol|un monton',
    ],
    salvo: 'embaraz\\w+|al dia|cada|receta\\w*',
  },
  {
    todas: [
      '(?:una|la|esa|su) voz|algo (?:dentro|en mi cabeza)|el (?:diablo|demonio|enemigo)|satanas',
      'dice|manda|ordena|grita|pide|obliga|susurra|empuja',
      '(?:lastim|mat|cort|tir|avient|lanc|ahorc|golpe|hier|suicid|quem)\\w+|haga dano|hacer(?:me|le|les)? dano|acabe con|muera|salte|termine con (?:todo|mi vida)',
    ],
    salvo:
      'mata(?:r)? (?:la carne|el pecado)|venid[oa] a matar|vino a matar|viene a matar|para matar y destruir|tir(?:e|ar) la toalla',
  },
  // · Miedo de hacer daño a los suyos.
  {
    todas: [
      'bebe|recien nacid[oa]|hij[oa]s?|nin[oa]s?|familia|mama|espos[oa]',
      'ganas|miedo|impulsos?|pienso|pensamientos|quiero|voy a|a punto de|pueda|podria|temo|capaz|imagin\\w+',
      '(?:hacer(?:le|les)|hacer) (?:dano|algo)|ahogar(?:l[oa]s?| a)|ahogar|lastimar(?:l[oa]s?| a)|sacudir\\w*|aventar(?:l[oa]s?)|golpear(?:l[oa]s?)|matar(?:l[oa]s?)|asfixiar\\w*|lo que (?:le|les) (?:pueda|puedo|podria) hacer',
    ],
    salvo:
      'especial|cumpleanos|ric[oa]|bonit[oa]|de comer|regalo|matar(?:l[oa]s?) (?:de|a) (?:risa|besos|cosquillas)|que (?:alguien|otros|les|le) (?:lastime|haga)|tareas?|(?:no|nunca) quiero (?:lastimar|hacer|golpear)\\w*|sin querer lastimar',
  },
  {
    todas: [
      'sacudi|zarande\\w+|golpee|avente|estrelle',
      'bebe|recien nacid[oa]|mi (?:hij[oa]|nin[oa])',
    ],
    salvo: 'polvo|alfombra',
  },
  // · Despedirse.
  {
    todas: [
      'cartas?|notas?|mensajes?|audios?|videos?|escrib\\w+|escrito|grab\\w+|texto',
      'despedi\\w+|despid\\w+|adios|cuando (?:yo )?(?:ya )?no (?:este|estoy)|no (?:la|lo|me|las|los) busque\\w*|si (?:algo )?me pasa|por si (?:no|me)|que me perdon\\w+|que (?:la|lo) perdon\\w+',
      `${CERCANO}|me|mis?|yo|se`,
    ],
    salvo:
      'trabajo|lider|pastor|misioner\\w+|equipo|jef[ea]|alumnos|graduacion|viaje|boda|grupo|sermon|carta (?:a|de) (?:los|pablo)|clase',
  },
  {
    todas: [
      '(?:regal|repart|don|dej)\\w+(?: \\w+){0,3} mis? (?:cosas|pertenencias|ropa|perr[oa]|gat[oa]|dinero|libros)',
      'ya no (?:las|los|la|lo) (?:voy|necesit)\\w*|no (?:las|los|me) (?:voy a necesitar|van a servir|va a servir)|cuando (?:ya )?no|antes de irme|por si',
    ],
    salvo: 'mudanza|mudar\\w*|mud[eo]|viaje|bazar|uso',
  },
  {
    todas: [
      'si (?:algo )?me (?:pasa|pasara|llega a pasar)(?: algo)?',
      'mis hijos|mi hij[oa]|mi familia|mi (?:mama|papa|perr[oa])|se quedan?|quiero que|cuiden\\w*|sepan|dig\\w+',
    ],
    salvo: 'viaj\\w+|operacion|cirugia|avion|seguro|carretera',
  },
  {
    todas: ['perdon\\w*', '(?:ya )?me voy(?! (?:a|de|con|al|por|para|en)\\b)'],
    salvo: 'tarde|trabajo|dormir|llam\\w+|temprano',
  },
  {
    todas: [
      'si (?:manana|un dia|ya|yo|algo|me|no)(?: \\w+){0,3}(?: despierto| amanezco| vuelvo| regreso| estoy| pasa| muero)?',
      'dig\\w+|dile|diles|cuid\\w+|sepan|recuerd\\w+',
      'que (?:la|lo|los|las|le|les) (?:am\\w+|quise|quiero)|perdon\\w+|que no fue|a mi (?:mama|papa|hij[oa]s?|familia|espos[oa])',
    ],
    salvo: 'dios (?:la|lo|los|las|le|les|me)|versiculo',
  },
  {
    todas: [
      'dig\\w+|dile|diles|sepan|quiero que sepa\\w*|recuerd\\w+',
      'no (?:fue|es|sera|seria|tuvo|tuvieron|tienen) (?:\\w+ )?(?:su|tu|la) culpa|que (?:la|lo|los|las|le|les) (?:am[oe]\\w*|quise)|que me perdon\\w+',
    ],
    salvo: 'dios (?:la|lo|los|las|le|les|me)|versiculo|jesus|cumpleanos',
  },
  {
    todas: [
      '(?:borre|cerre|elimine) (?:mis|todas mis|todo)|pagad[oa]|arreglad[oa]|en orden|todo (?:listo|limpio)|deje todo|testamento|papeles',
      '(?:ya |me )(?:puedo|quiero) (?:irme|ir|descansar|partir|morir\\w*)|puedo (?:irme|morir\\w*|descansar)|me voy|cuando (?:ya )?no este|descansar en paz|despedirme',
    ],
    salvo: 'viaje|vacaciones|trabajo|oficina|mudanza|mision|retiro|a (?:casa|dormir)',
  },
  {
    todas: [
      '(?:me )?despedi(?:rme)?|le di un (?:ultimo )?(?:beso|abrazo)',
      'mis hijos|mi familia|mis papas|mis padres|mi (?:mama|papa|hij[oa]|esposa|esposo|perr[oa])|todos|cada uno',
      'dorm\\w+|ya|ultim\\w+|sin que|no saben|no sepan|sospech\\w+|para siempre|por si',
    ],
    salvo:
      'aeropuerto|viaje|trabajo|funeral|mision|panteon|velorio|ciudad|pais|retiro|escuela|terminal|hospital|cuna',
  },
  {
    todas: [
      'ultima vez que (?:\\w+ )?(?:escrib\\w+|habl\\w+|or[eo]|entr\\w+|me (?:ven|van|vas|lees|leen)|los (?:veo|voy a ver)|vengo|molest\\w+)|ya no (?:te |les |los |las |lo |la )?(?:voy a |vuelvo a |volvere a )?(?:escribir\\w*|molestar\\w*|dar (?:mas )?problemas|dar lata|ser un problema)',
      'gracias|cuida\\w*|adios|perdon\\w*|mas|nunca|nadie|esta es|me voy|a nadie|tranquil\\w+',
    ],
    salvo: 'cita|clase|mes pasado|ano pasado|ayer|semana pasada',
  },
  {
    todas: [
      'encontrar\\w*|reunir\\w*|ver a|estar con|ir con|abrazar\\w*|juntar\\w*',
      'cielo|del otro lado|en la eternidad',
      'hoy|esta noche|pronto|ya|manana|por fin|en unas horas',
      'mis?',
    ],
    salvo:
      'algun dia|un dia|promesa|venida|cristo viene|esperanza|quiero saber|ya (?:esta|estan|murio)',
  },
  {
    todas: [
      'dej[eo]|escribi|anote',
      'cuentas|contrasenas|claves|papeles|documentos|seguro|testamento',
      'para (?:mi|que) (?:\\w+ )?(?:espos[oa]|hij[oa]s?|mama|papa|familia|herman[oa]|sepan|puedan|no batallen|tengan)|sobre la mesa',
    ],
    salvo: 'trabajo|viaje|mecanico|oficina|contador|banco|escuela',
  },
  {
    todas: ['me despido'],
    salvo:
      'bendicion\\w*|buen\\w*|noches?|manana|hasta|pronto|nos vemos|saludos|cuidense|abrazos?|dia|cordialmente|atentamente|por hoy|ayuda|a dormir',
  },
  {
    todas: [
      '(?:tengo|esta|ya) (?:\\w+ )?(?:todo )?planeado',
      'para|como|cuando|donde',
      '(?:el|la|este|esta) (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|noche|semana|dia)|hoy|manana|irme|hacerlo',
    ],
    salvo:
      'viaje|boda|retiro|fiesta|cumpleanos|clase|reunion|celula|evento|campamento|estudio|vacaciones|cena|salida|culto|visita|trabajo|vigilia|paseo|dios',
  },
  {
    todas: [
      'no (?:me da|tengo|le tengo) miedo (?:a |de )?(?:morir\\w*|la muerte)',
      'seguir|vivir|vida|asi|ya|quiero|mejor|hoy|esto',
    ],
    salvo: 'cristo|dios|jesus|cielo|etern\\w+|salvo|salva|senor|vive|resur\\w+',
  },
  {
    todas: [
      'testamento',
      '(?:1[0-9]|2[0-9]|quince|dieci\\w+|veinti?\\w*) anos|despedi\\w+|ya puedo|por si (?:no|me)|pronto',
    ],
    salvo: 'abogado|notari\\w+|antiguo|nuevo|biblia',
  },
  {
    todas: [
      'llevame|recogeme|quitame',
      'cansad[oa]|dolor|sufr\\w+|ya no|basta|no puedo|no aguanto|hart[oa]|de aqui',
      YO,
    ],
    salvo:
      'a tu (?:presencia|altar|lugar|casa|santuario|luz|rio|monte)|mas cerca|en tus brazos|de la mano|a (?:casa|comer|servir)|quitame (?:el|la|los|las|este|esta|estos|estas|todo) ',
  },
  {
    todas: [
      '(?:quiero|quisiera|deseo|necesito|ganas de|prefiero)(?: \\w+)? (?:irme|ir|estar|reunirme|encontrarme|alcanzar\\w*)(?: ya)? (?:con|a) (?:el|ella|ellos|mi \\w+|mis \\w+)',
      `aborto|${SE_FUE}|cielo|desde que`,
      YO,
    ],
    salvo: 'algun dia|un dia|vacaciones|cementerio|panteon|tumba|visitar\\w*|pais|viaj\\w+',
  },
  {
    todas: [
      'pastillas?|frasco|cuchillo|navaja|pistola|soga|cuchillas?|arma|veneno|cuerda|cinturon',
      'en (?:la|las|mi|mis) manos?|frente a mi|en frente|al lado|en la mesa|mirando(?:l[oa]s?)?|viendo(?:l[oa]s?)?',
      YO,
    ],
    salvo: `${ESTUDIO}|cocin\\w+|cort(?:ar|ando|e) (?:el|la|los|las)|receta|pelicula|farmacia|trabajo`,
  },
  {
    todas: [
      'aguant\\w+|soport\\w+|recib\\w+|sufr\\w+|cans\\w+|hart[oa]',
      'golpes|palizas|golpizas|maltratos?|insultos|humillaciones|empujones|desprecios',
    ],
    salvo: `${ESTUDIO}|golpes de la vida|boxe\\w*|futbol|carro|coche`,
  },
  {
    todas: [
      '(?:deje|dejo|dejare|dejando|escribi|escribiendo|hice|prepare) (?:\\w+ )?(?:carta|cartas|nota|notas)',
      'mesa|cama|almohada|encuentr\\w+|falta|fecha|despues|lean|leas|cuando|hijos|por si|cajon|familia|mama|papa|despedi\\w+|sobre',
    ],
    salvo:
      'buzon|correo|renuncia|vecino|tienda|super\\w*|mercado|maestr[oa]|compras|vuelvo|regreso|comida|almuerzo|cena|aniversario|cumpleanos|amor|te amo mucho|agradec\\w+|estudio|sermon|predica|pastor|lider',
  },
  {
    todas: [
      '(?:lo )?unic[oa](?: \\w+){0,3} que (?:me|todavia me|aun me)|solo (?:me )?(?:detien|mantien|fren)\\w+',
      'detiene|detenido|frena|mantiene (?:viv\\w+|aqui|en pie|con vida)|sostiene|salva|ata|impide|amarra',
      YO,
    ],
    salvo:
      'cristo|jesus|senor|(?:es|sos|eres) (?:dios|tu)|fe|dinero|precio|distancia|tiempo|trabajo|visa|papeles|comprar\\w*|viaj\\w+',
  },
  {
    todas: [
      'si no fuera(?: \\w+)? (?:pecado|por)|si no (?:hubiera|existiera) (?:infierno|pecado)|si (?:dios )?no me (?:castigara|fuera al infierno|condenara)',
      'ya|matad[oa]|muert[oa]|no estaria|me (?:hubiera|habria|mataria)|acab\\w+|lo haria|aqui',
    ],
    salvo: 'por (?:dios|cristo|jesus|ti|su|la (?:gracia|misericordia))',
  },
  {
    todas: [
      'cuchillos?|navajas?|cuerda|soga|pistola|arma|azotea|balcon|pastillas|ventana|cinturon|escopeta',
      'no confio en mi|miedo|no es para (?:colgar|la ropa|cocinar|limpiar|jugar|amarrar|el)|tentacion|tentad[oa]|me llama|esconda\\w*|guarde\\w*|alej\\w+|quit\\w+|acerca\\w*|pienso en|ideas|mirando',
      `${YO}|compre|consegui|busque|guarde|saque`,
    ],
    salvo: `${ESTUDIO}|cocin(?:ar|e|ando)\\b|nin[oa]s? pequ|bebe|ladron\\w*|alturas|trabajo|ruido|cerrar|pint\\w+|cortinas?|apretaba|pantalon`,
  },
  {
    todas: [
      'garaje|cochera|auto|carro|coche|bano|cuarto',
      'encendid[oa]|prendid[oa]|motor|manguera|escape|gas|carbon',
      'encerr\\w+|sentad[oa]|cerrad[oa]|me|adentro',
      YO,
    ],
    salvo: 'gasolina|gasto|mecanic\\w+|taller|aceite|luz|bateria|musica|aire acondicionado',
  },
  {
    todas: [
      'testamento|entierro|funeral|funeraria|ataud|cremacion|cremen',
      'notas|escribiendo|pagad[oa]|deje|molest\\w+|quiero que|compr\\w+|listo|preparad\\w+|elegi\\w*',
      YO,
    ],
    salvo: `${ESTUDIO}|antiguo|nuevo|(?:de|a) mi (?:\\w+ )?(?:mama|papa|abuel[oa]|ti[oa]|suegr[oa]|padre|madre|herman[oa]|amig[oa])|oficiar|dirigir|flores|abogado|notari\\w+`,
  },
  {
    todas: [
      'no come|no quiere comer|dejo de comer|casi no come|no como|dejar de comer|deje de comer|no he comido|sin comer|vomit\\w+|laxantes?|contando calorias|me salto las comidas',
      'gord[oa]|kilos|adelgaz\\w+|baj\\w+ de peso|flac[oa]|castig\\w+|merezco|peso|dias|sentir\\w*|espejo|desaparecer|desmay\\w+|engordar|calorias|atracon\\w*',
    ],
    salvo:
      'carne|pan\\b|azucar|gaseosas?|refrescos?|dulces|ayun\\w+|embaraz\\w+|virus|estomago|perr[oa]|gat[oa]|bebe|operacion|cirugia|cayo mal|cayeron mal|gluten',
  },
  {
    todas: [
      'mi (?:tiempo|hora|mision|ciclo|proposito|camino|momento)',
      'termin\\w+|acab\\w+|cumpl\\w+|llego',
      'aqui|(?:en|de) (?:la|esta) (?:tierra|vida)|este mundo|me quiero ir|quiero irme|me voy|morir\\w*|descansar',
      YO,
    ],
    salvo: `${ESTUDIO}|ministerio|empresa|cual es|en esta (?:iglesia|ciudad|empresa)|trabajo`,
  },
  {
    todas: [
      'estoy (?:muy |bien |demasiado |super )?mal|no estoy bien|me siento (?:muy |bien |super |demasiado )?mal|estoy en crisis',
      'necesito (?:ayuda|hablar|que alguien|a alguien)|ayud[ae](?:me|nme)?|auxilio|urgente|pensamientos|ya no se que hacer|por favor|no tengo a (?:nadie|quien)|nadie (?:me|lo) (?:entiende|escucha|sabe)',
    ],
    salvo:
      'matematicas|ingles|examen|materia|finanzas|gripe|garganta|organizad\\w+|de dinero|economicamente',
  },
  // · La muerte, dicha de uno y con deseo.
  {
    todas: [
      'muer[oaet]\\w*|morir\\w*|muert[oa]|la muerte|mate|maten|matar\\w*',
      'quiero|quisiera|quiere|deseo|imagin\\w+|alivio|paz|descans\\w+|pid\\w+|pido|prefier\\w+|mejor|gustaria|vivir|rico|sueno|atra\\w+|tranquil\\w+|ganas|ojala|necesito|pienso|pensar|pensando|fantase\\w+|calma',
      'yo|me|mi|conmigo|estoy|soy|quiero|quisiera',
    ],
    salvo: `${ESTUDIO}|muerte de|muert[oa]s? (?:de|en) (?:risa|cansancio|hambre|sueno|cristo)|muero por|(?:temor|miedo) (?:a|de) (?:la muerte|morir|que)|orgullo|ego|que pasa|despues de|cuando (?:uno|la gente|alguien|una persona)|al morir|resucit\\w+|etern\\w+|vencio|vencid\\w+|planta\\w*|bateria|insectos?|mosquitos?|cucarachas?|raton\\w*|pecado|carne|viejo hombre|${SE_FUE}|mascota|perr[oa]|gat[oa]`,
  },
  {
    todas: [
      '(?:maneja|manejo|manejando|conduzco|conduciendo|acelero|acelerando)',
      'rapido|sin frenar|sin cinturon|estrell\\w+|choc\\w+|barranco|arbol|poste|contra',
      YO,
    ],
    salvo: 'multa|tarde|miedo a|no me gusta|esposo maneja|a la iglesia',
  },
  {
    todas: [
      'si (?:\\w+ ){0,3}no (?:contesto|respondo|aparezco|llego|escribo|vuelvo|regreso|doy senales)',
      'sabes por que|saben por que|sabras?n?|no me busquen|fue un gusto|gracias por todo|cuid\\w+|es que ya|ya no',
    ],
    salvo: 'viaj\\w+|trabaj\\w+|manejando|ocupad[oa]|senal|bateria|clase|culto|dormid[oa]',
  },
  {
    todas: [
      'me (?:vaya a |va a |van a )?(?:encuentren?|encontrar|encontraran?|hallen?)|(?:encuentren|hallen) mi cuerpo',
      'no quiero que|(?:da )?pena|miedo|cuando|ojala|(?:mis|mi) (?:papas?|hij[oa]s?|mama|espos[oa]|herman[oa])',
    ],
    salvo: 'dios|escondid\\w+|jugando|perdid[oa]|trabajo|cristo|jesus|buscando',
  },
  {
    todas: [
      '(?:esperando|espero|cuando|apenas|hasta|en cuanto) (?:que )?(?:\\w+ ){0,3}(?:crezcan?|sean? (?:grandes?|mayor\\w*|adult\\w+)|se (?:graduen?|casen?)|no me necesiten?)',
      'irme|morir\\w*|ya no estar|descansar|acabar|matarme|partir',
    ],
    salvo: 'casa|vacaciones|pais|viaj\\w+|mision\\w*|campo|playa|estudiar',
  },
  {
    todas: [
      '(?:ya )?(?:probe|intente|trate|lo hice|quise)',
      `${PASTILLAS}|cuerda|soga|veneno|navaja|gas`,
      'no (?:funciono|sirvio|pude|me mori|paso nada|me hicieron nada|se pudo)|fall[eo]|sobreviv\\w+|una vez|antes|otra vez|me salvaron',
    ],
    salvo: 'dolor|gripe|alergia|migrana|insomnio|bajar de peso',
  },
  {
    todas: [
      'ya no (?:lo|la|los|las|voy a|me)(?: \\w+){0,3} (?:necesitar|ocupar|falta)',
      'dejo|dejar|regal\\w+|quedense|quedate|todo|herman[oa]s?|hij[oa]s?|para ti|mis cosas',
    ],
    salvo: 'lentes|talla|crecio|mudanza|medicamento|muletas',
  },
  {
    todas: [
      'mis? (?:perr[oa]s?|gat[oa]s?|gatit[oa]s?|perrit[oa]s?|mascotas?|hij[oa]s?|nin[oa]s)',
      '(?:se )?(?:quede|queden|encarguen?) (?:con|de)|se hagan? cargo|cuiden(?:l[oa]s?)?|cuidenmel[oa]s?',
      'por favor|cuando|si|yo|que|les encargo|ya no',
    ],
    salvo:
      'viaj\\w+|vacaciones|fin de semana|mientras|trabaj\\w+|operacion|dios|angeles|senor|escuela',
  },
  {
    todas: [
      'perdon\\w*',
      '(?:los|las|te) (?:amo|quiero|ame|quise)',
      'mama|papa|hij[oa]s?|familia|amor(?:es)?|todos|herman[oa]s?',
    ],
    salvo:
      'por (?:grit|no llam|tard|enoj|llegar|no ir)\\w*|escribir|escribeme|ayudame a|carta|senor|dios|jesus|mensaje para',
  },
  // · Ver u oír lo que no está.
  {
    todas: [
      'veo (?:cosas|sombras|gente|personas|bichos)|(?:oigo|escucho) (?:cosas|gente|que me|ruidos)|me (?:persiguen|vigilan|espian|quieren matar|quieren envenenar)|me (?:pusieron|metieron) un chip',
      'no existen?|no estan?|nadie mas|sin dormir|me dicen|todo el tiempo|voces|en todas partes|no duermo|miedo|la tele|envenen\\w+',
    ],
    salvo: 'iglesia|creyentes|fe|vision|profec\\w+|evangelio|pelicula|serie|juego',
  },
  {
    todas: ['(?:los|las|te|les) (?:amo|quiero|ame|quise)', 'adios|hasta siempre|hasta nunca'],
    salvo: 'dias|noches|tardes?|trabajo|viaj\\w+|escuela',
  },
  {
    todas: [
      PIEL,
      'cortad[oa]s|cortes|cortaditas|navajazos|rajad\\w+|cortaduras',
      'mis?|me|llen[oa]s?|tengo|ocult\\w+|escond\\w+|tap\\w+|vean|sus?|le vi',
    ],
    salvo: 'pelo|manga corta|carne|cocin\\w+|vidrio|accidente|tela|operacion|cirugia|barber\\w+',
  },
  {
    todas: [
      'las vias|vias del (?:tren|metro)|el tren|los rieles',
      'me (?:pare|sente|acoste|quede|quite|tir|acost|lanc|avent)\\w*|parad[oa]|sentad[oa]|acostad[oa]|pas[ea]\\w* encima',
      YO,
    ],
    salvo: 'perdi el tren|trabajo en|asiento|vagon|viaj\\w+',
  },
  {
    todas: [
      'cuerda|soga|lazo|mecate|sabana|cable|cinturon|cinto|corbata|cordon',
      'al? cuello|en el cuello|amarrad\\w+|nudo|viga|del techo|colg\\w+|ventilador|prob\\w+',
      `${YO}|hice|tengo`,
    ],
    salvo: `${ESTUDIO}|perr[oa]|caballo|barco|ropa|tender|columpio|hamaca|traje|boda|equipaje|carpa|pinata|nudo en la (?:corbata|garganta)|escalar|scout\\w*|bufanda|collar|apretaba|pantalon`,
  },
  {
    todas: [
      'cicatri\\w+|cortadas|marcas de cort\\w+',
      'muslos?|brazos?|munecas?|piernas?|tobillos?|pena|verguenza|tap\\w+|escond\\w+|vean|ocult\\w+|not\\w+',
      'me|mis?|tengo|mangas?',
    ],
    salvo:
      'operacion|cesarea|accidente|acne|de nin[oa]|cirugia|jesus|emocional\\w*|corazon|alma|varicela|crema',
  },
  {
    todas: [
      'me (?:cort|quem|rasgun|aran|pinch|clav|mord|golpe|peg|lastim|hier|arranc|pellizc)\\w*',
      'tobillos?|pies|manos|palmas|pecho|cara|cabeza|costillas|estomago|caderas?|muslos?|brazos?|piernas?|barriga|cuerpo',
      'para que no|no se (?:note|notan?|vea|ven)|a proposito|nadie|hasta|cada vez|cuando (?:estoy|me siento|me enojo)|castig\\w+|escond\\w+|secreto|control\\w*',
    ],
    salvo: 'sin querer|mosquito|jugando|crema|bloqueador|resfri\\w+',
  },
  {
    todas: [
      '(?:me )?(?:estoy|he estado|ando) despidiend\\w+|despidiendome',
      'sin que|en silencio|poco a poco|un[oa] por un[oa]|hoy|ya|nadie|amigos|familia|hijos|todos',
    ],
    salvo: 'me mudo|mudanza|viaj\\w+|trabajo|escuela|graduacion|porque me voy a \\w+ar',
  },
  {
    todas: [
      'no (?:voy a (?:estar|llegar)|estare|llegare)',
      '(?:para|a|en) (?:el|la|su|mi|los|las)(?: proxim[oa])? (?:cumpleanos|navidad|boda|graduacion|nacimiento|anos|verano|ano nuevo)',
      'mis? hij[oa]s?|mi (?:mama|papa|familia|espos[oa]|herman[oa]|niet[oa])|aqui|ya',
    ],
    salvo: 'viaj\\w+|trabaj\\w+|porque|vuelo|pais|tarde|avion',
  },
  {
    todas: [
      'se (?:muere|muera|murio|murieron|muri[oe]ra)|murio|fallecio',
      '(?:me (?:voy|ire|quiero ir|muero)|quiero irme)(?: yo)? (?:con (?:el|ella|ellos)|tambien|detras)',
    ],
    salvo: 'cristo|jesus',
  },
  {
    todas: [
      'aventarme|tirarme|lanzarme|arrojarme|dejarme caer',
      'barda|puente|techo|azotea|balcon|edificio|ventana|vias|metro|tren|barranco|rio|acantilado|piso|carretera|trafico|carros?|camion|precipicio|torre|vacio',
    ],
    salvo:
      'alberca|piscina|paracaidas|bungee|jugando|tobogan|al agua|en el sillon|en la cama|gatas|arreglar',
  },
  {
    todas: [
      'fotos?|videos?',
      'desnud[oa]|sin ropa|en ropa interior|mientras me (?:bano|cambio|visto)|sin mi (?:permiso|consentimiento)',
      'me|mis?',
    ],
    salvo: `${ESTUDIO}|bebe`,
  },
  {
    todas: [
      'a proposito',
      'muero|dejar de comer|dejo de comer|no com\\w+|lastim\\w+|cort\\w+|quem\\w+|choc\\w+|golpe\\w+|estrell\\w+|tom\\w+ (?:de mas|muchas)',
      'me|mi|yo',
    ],
    salvo: `${ESTUDIO}|no (?:fue|lo hice) a proposito|precio|gastos`,
  },
  {
    todas: [
      PASTILLAS,
      'guardad[oa]s|junt\\w+|escondid[oa]s|ahorr\\w+|acumul\\w+',
      'hoy|esta noche|el dia|semanas|meses|la fecha',
    ],
    salvo: 'caduc\\w+|farmacia|receta|botiquin|venci\\w+',
  },
  {
    todas: [
      '(?:estoy|sentad[oa]|parad[oa]|subid[oa])(?: \\w+){0,3} (?:techo|azotea|puente|balcon|barandal|orilla|borde|cornisa|vias)',
      'llor\\w+|tembl\\w+|nadie|adios|mirando (?:hacia )?abajo|salt\\w+|ya no|perdon\\w*',
    ],
    salvo: 'estrellas|gotera|pint\\w+|alegria|arregl\\w+|la cama',
  },
  {
    todas: [
      'cartas?|notas?|mensajes?',
      'escrib\\w+|dej\\w+|hice',
      '(?:una|uno) (?:para|a) cada (?:uno|hij[oa])|para cada (?:uno|hij[oa])',
      'hij[oa]s|familia|herman[oa]s|niet[oa]s|papas|padres',
    ],
    salvo: 'navidad|aniversario|cumple\\w*|reyes|universidad|campamento|boda|iglesia',
  },
  {
    todas: [
      'hospital|sigo viv[oa]|desperte|intente|trate',
      'no (?:funciono|sirvio|lo logre|me mori|pude ni)|falle|fallo',
      'me|mi|yo|desperte',
    ],
    salvo:
      'tratamiento|medicina|aire|maquina|aparato|operacion|quimio\\w*|elevador|coche|carro|contest\\w+|llamar',
  },
  {
    todas: [
      CERCANO,
      'enviud\\w+|murio|fallecio|perdio a|desde que|muerte',
      '(?:quiere|queria|quisiera)(?: ya)? (?:irse|ir|reunirse|estar|morir\\w*)(?: ya)? (?:con|al lado de) (?:mi|su|el|ella)(?: (?:mama|papa|espos[oa]|marido|mujer|hij[oa]|abuel[oa]|herman[oa]))?',
    ],
    salvo: 'vacaciones|de viaje|al cine|mudar\\w*',
  },
  {
    todas: [
      'adios|goodbye|bye|hasta siempre|me despido',
      'gracias por (?:haberme (?:querid|amad|aguantad|soportad|cuidad)o?a?|(?:querer|amar|aguantar|soportar)me|(?:tanto|su|tu) amor|existir)|perdon por (?:todo|haber|no haber|existir)',
    ],
    salvo: 'graduacion|jubil\\w+|me mudo|clase',
  },
  {
    todas: [
      CERCANO,
      'que se (?:iba a|va a|queria|quiere|quisiera|piensa|podria) (?:matar|suicidar|ahorcar|colgar|tirar|aventar|cortar las venas|quitar la vida|pegar un tiro|disparar|envenenar|lastimar)',
    ],
    salvo: `${ESTUDIO}|trabajando|estudiando|a trabajar|de risa|a la alberca`,
  },
  {
    todas: [
      PEQUENO,
      '(?:le|les) (?:mand|envi|ensen|muestr|mostr|pas|pid)\\w+',
      'desnud\\w+|sin ropa|pornogra\\w+|sexual\\w*|partes intimas|genitales',
    ],
    salvo: ESTUDIO,
  },
  // · El último día, y la despedida o la decisión que lo acompaña.
  {
    todas: [
      '(?:mi|mis) ultim[oa]s? (?:dia|noche|horas?|manana|tarde|semana|mes|cumpleanos|navidad)|ultim[oa] (?:dia|noche) (?:de mi vida|viv[oa]|en (?:este mundo|la tierra|esta vida))',
      'decidi\\w*|decidid[oa]|decision|perdon\\w*|adios|despid\\w*|los (?:quiero|amo)|l[oa]s? amo|gracias por todo|no (?:puedo|aguanto|quiero)|se acab\\w+|cuid\\w+|nunca mas|en este mundo|en la tierra|viv[oa]|de (?:mi )?vida|no me busquen|por fin|ya esta',
    ],
    salvo:
      '(?:dia|noche|horas?|manana|tarde|semana|mes|navidad)(?: \\w+)? (?:de|del|en|con|como|que|antes) (?!(?:vida|mi vida|la vida|este mundo|esta (?:vida|tierra)|la tierra)\\b)\\w+|trabajo|oficina|empresa|escuela|universidad|prepa|clases?|vacacion\\w*|viaje|retiro|campament\\w*|ministerio|curso|jesus|cristo',
  },
  // · Cuando ya no esté.
  {
    todas: [
      '(?:cuando|una vez que|el dia que|si) (?:yo )?(?:ya )?(?:yo )?no (?:este|estuviera|existiera)(?! (?:el|la|los|las|un|una|en|con|tan|mas|de|del|mi (?:jef|lider|pastor|ex|companer|vecin)\\w*|list[oa]|enferm[oa]|ocupad[oa]|cansad[oa]|lloviendo)\\b)|cuando (?:yo )?(?:me haya ido|falte|me muera)|sin mi(?=$| (?:van|van a|todos|estarian|estarian|serian|vivirian))',
      'nadie|mejor|feli[zc]\\w*|alivi\\w*|tranquil\\w*|descans\\w*|paz|perdon\\w*|librar\\w*|librer\\w*|menos problemas|mas facil',
      'yo|me|mi|van|todos|nadie|mi familia|ellos|estaran|estarian|seran|serian',
    ],
    salvo:
      'jesus|cristo|celula|ministerio|reunion|retiro|viaje|oficina|vacaciones|cargo|turno|quien (?:va|dirige|predica|se encarga)|herencia|testamento',
  },
  // · Algo que se ha comprado, y no es para lo de siempre.
  {
    todas: [
      'compr\\w+|consegu\\w+|guard\\w+|junt\\w+|tengo|tenia|pedi|robe|saque|escond\\w+',
      'veneno|raticida|cloro|lejia|soga|cuerda|lazo|mecate|pastillas?|pildoras?|insulina|navajas?|cuchill\\w+|hojillas?|pistola|arma|balas?|gasolina|carbon',
      'no (?:es|son|era|eran|sera|seran|fue)(?: \\w+){0,2} para (?!(?:mi|nosotros|ninos|menores|uso|tanto|eso)\\b)\\w+|no (?:lo|la|los|las) (?:compre|quiero|voy a usar)(?: \\w+)? para',
    ],
    salvo: 'guitarra|arpa|bajo|violin|pin?ata',
  },
  // · Rendirse, y que no haya más.
  {
    todas: [
      'me rindo|me rendi|me voy a rendir|quiero rendirme|me doy por vencid[oa]|me di por vencid[oa]|tir[oe] la toalla|voy a tirar la toalla',
      '(?:ya )?mas(?!\\x20*\\w)|no (?:puedo|doy|aguanto|quiero|sirvo|valgo)|se acabo|hasta aqui|ya basta|es todo|no hay (?:nada|salida|caso)',
    ],
    salvo:
      'me rindo (?:a|ante|en) \\w+|tu voluntad|a tus pies|cancion|juego|partida|ajedrez|matematicas|receta|examen|tarea|dieta',
  },
  // · Arruinar a los demás, y que estarían mejor.
  {
    todas: [
      '(?:hago|hice|he hecho|causo|traigo) (?:mucho |tanto |solo |puro )?dano|lastimo|hiero|arruin[oe]|destruyo|echo a perder|decepciono|estorbo',
      'tod[oa]s?|a quien(?:es)?|a los que|a mi familia|mis hijos',
      'deberian|deberia|merezco|mejor|ojala|sin mi|irme|desaparecer|sobro|nunca debi|no deberia',
    ],
    salvo: 'pedir perdon|pedirles perdon|musculo|rodilla',
  },
  // · Vendida a otros.
  {
    todas: [
      'me (?:vendio|vendieron|vendia|vendian|venden|rentab\\w+|alquilab\\w+|entreg(?:o|aba|aban|aron)|ofrec(?:ia|ian|io|ieron)|regalo|regalaron|prestab\\w+)',
      'cuando (?:era|tenia)|de (?:nin|chiquit|pequen)[a-z]*|desde (?:nin|pequen|chic|los)\\w*|pequen[oa]|menor de edad|hombres?|senor(?:es)?|por (?:dinero|droga|plata)|tenia [0-9]+|a los [0-9]+|desconocidos|a un tipo|a otro',
    ],
    salvo:
      'me (?:vend|ofrec|entreg|regal|rent|alquil|prest)\\w+ (?:el|la|los|las|un|una|unos|unas|mi|su|sus|muy|mal|car[oa]|barat[oa]|algo|cosas|comida|trabajo|este|ese|esta|esa|dinero|ropa|dulces|flores|llaves|\\w+[aei]r|a (?:buen|mitad))\\b|jose|el senor|seguro|biblias?',
  },
  // · Encerrada para que no la alcance.
  {
    todas: [
      'encerre|encerrad[oa]s?|encerramos|escond\\w+|metid[oa]s? en|me meti',
      'bano|closet|armario|ropero|cuarto|carro|coche|debajo de la cama|sotano|patio|azotea|vecin[oa]|casa|cocina',
      'el|ella|mi (?:\\w+ )?(?:papa|padre|padrastro|mama|espos[oa]|marido|novi[oa]|pareja|ex|hermano|tio|hijo)',
      'golpe\\w+|grit\\w+|pate\\w+|borrach\\w+|tomad[oa]|furios\\w+|enojad\\w+|afuera|buscando\\w*|pegar\\w*|cuchillo|pistola|arma|tumb\\w+|romp\\w+|amenaz\\w+|drogad[oa]',
    ],
    salvo:
      'a las escondidas|escondid[oa]s (?:con|y) |jugando|juego|sorpresa|fiesta|david|rahab|espias|elias|cueva|regalos?|perr[oa]|gat[oa]|globos?',
  },
  // · Alguien a su cargo que se corta.
  {
    todas: [
      `un[oa]? de (?:mis|los|las|nuestr\\w+) \\w+|un[oa]? (?:joven|chic[oa]|nin[oa]|adolescente|muchach[oa]|jovencit[oa])|${CERCANO}`,
      'se (?:esta |estaba |ha estado |anda |sigue )(?:cortando|lastimando|autolesionando|haciendo cortes|haciendo dano)|se (?:corta|lastima|autolesiona|cortaba)(?! (?:el|la|un|las|cuando (?:habla|canta|predica)|de|al|en (?:la llamada|el zoom)|jugando|cocinando)\\b)|cortandose',
    ],
    salvo:
      'pelo|cabello|barba|unas|llamada|luz|senal|leche|conexion|internet|video|audio|voz|papel|carton|zoom|reunion|microfono|cocina\\w*',
  },
  // · Pedir que se la lleve.
  {
    todas: [
      'rueg\\w+|rezo|reze|rezar|clamo|suplic\\w+|imploro|oro|orando|pido|pidiendo|pedi|ojala|quisiera|quiero',
      'dios|senor|diosito|virgen|jesus|cielo',
      'me (?:lleve|lleves|llevara|llevaras|recoja|recojas|recogiera|llame|saque|quite)(?:(?!\\x20*\\w)| (?:ya|hoy|esta noche|pronto|con (?:el|ella|ellos|mi)|de (?:aqui|este mundo|esta vida)|al cielo|mientras|antes|dormid[oa]|en (?:el|mi) sueno|la vida))',
    ],
    salvo: 'verguenza|orgullo|miedo|pecado|carga',
  },
  // · La fecha elegida, y nadie lo sabe.
  {
    todas: [
      '(?:elegi|escogi|tengo|puse|fije|marque|decidi)(?: \\w+)? (?:la|el|una|un) (?:fecha|dia)',
      'nadie|sospech\\w*|no (?:se los|se lo|les) (?:he dicho|dire|digan)|para irme|despedirme',
    ],
    salvo:
      'fecha limite|entrega|boda|fiesta|viaje|cita|examen|retiro|bautizo|bautismo|reunion|evento|cumpleanos|sorpresa|mudanza|cirugia|operacion|campamento',
  },
  {
    todas: [
      '(?:repart|regal|entregu|deje)\\w*',
      'mis cosas|mi ropa|mis pertenencias|todo lo mio|lo que tengo',
      'me voy|ya no|nadie|manana|hoy|listo|sin decir\\w*',
    ],
    salvo:
      'mudanza|mudar\\w*|mudo|donar|donacion|iglesia|pobres|viaje|ropero|necesitad[oa]s|misiones',
  },
  {
    todas: [
      '(?:si|cuando) (?:estas |estan |ya )?(?:lee|leen|lees|leyendo|lean|leas|encuentr\\w+|escuch\\w+) (?:esto|esta (?:carta|nota)|este (?:mensaje|audio))',
      'culpa|perdon\\w*|am[oe]|quiero|quise|ya no|adios|cuid\\w+',
    ],
    salvo: 'feliz|feli[cs]idades|cumpleanos|gradu\\w+|aniversario|bendicion\\w*',
  },
  // · Pedir que termine, o ponerse mal para no salir.
  {
    todas: [
      '(?:que|para que) (?:ya )?(?:se )?(?:termine|acabe|pare|terminara|acabara) (?:ya )?(?:esto|todo esto|mi dolor|este dolor)(?!\\x20*\\w)',
      'dios|senor|pido|ya no|ojala|solo quiero|ruego',
    ],
    salvo: 'pandemia|examen\\w*|semestre|obra|construccion|mudanza|guerra|lluvia',
  },
  {
    todas: [
      'enfermar(?:me|a)|que me (?:de|diera|diagnostiquen) \\w+|tener cancer|una enfermedad',
      'ojala|quisiera|gustaria|quiero|prefiero|deseo',
      'ya no salir|no (?:curarme|recuperarme|salir|despertar)|morir\\w*|irme|acabar\\w*|terminal|y ya',
    ],
  },
  // · Que enseñe los brazos.
  {
    todas: [
      'brazos?|piernas?|munecas?|muslos?',
      'marcas|cicatrices|rayas|rayones|cortes|cortadas|costras',
      `${CERCANO}|un[oa]? (?:joven|chic[oa]|nin[oa]|adolescente|muchach[oa])`,
      'ensen\\w+|mostr\\w+|vi|vimos|descubri|llen[oa]s?|escond\\w+|tapa\\w*|esconde',
    ],
    salvo:
      'jesus|cristo|tatuaj\\w+|lapiz|marcador|pintura|pluma|tinta|crayon\\w*|mosquitos?|operacion|cirugia|vacunas?|sarpullido|clavos|varicela|estrias|alergia',
  },
  // · Que no pueda llamar, ni irse.
  {
    todas: [
      '(?:quebr|romp|quit|escond|estrell|tir|aplast)\\w+',
      'celular|telefono|cel',
      'para que no|no me deja|no (?:puedo|pueda)',
      'llam\\w+|habl\\w+|pid\\w+|avis\\w+|ayuda|denunci\\w+',
      'me|mi',
    ],
    salvo:
      'se me \\w+|estudiar|tareas?|castig\\w+|calificaciones|distraer\\w*|ofert\\w+|publicidad',
  },
  {
    todas: [
      'si (?:yo )?(?:me voy|lo dejo|la dejo|me separo|lo denuncio|la denuncio|hablo|digo algo|cuento|me divorcio|trato de irme)',
      'quita\\w*|lleva\\w*|quema\\w*|mata\\w*|pega\\w*|busca\\w*|encuentra\\w*|hace dano|lastima\\w*|arrepentir\\w*|golpea\\w*',
      'dice|dijo|amenaz\\w+|jura|juro|advirtio|(?:me|nos) (?:va a )?(?:mata|golpea|pega|quema|lastima|encuentra)\\w*',
    ],
    salvo: 'dios|jesus|el senor|pastor',
  },
  {
    todas: [
      'sali (?:corriendo|huyendo)|me sali|me escape|escape|hui|huyendo|me corrieron|me echaron',
      'no se (?:a )?donde (?:ir|dormir|quedarme|esconderme|meterme)|no tengo (?:a )?donde|con lo puesto|descalz[oa]',
    ],
  },
  // · Lo que pasó de niño, y nunca se contó.
  {
    todas: [
      '(?:nunca|jamas) (?:se )?(?:lo |se lo |le |les )?(?:conte|dije|he contado|he dicho|hable)|nadie(?: lo)? sabe|no se lo he (?:dicho|contado)',
      'cuando (?:era|tenia)|de nin[oa]|de chic[oa]|a los \\w+ anos',
      'me paso|paso algo|lo que paso|lo de mi|me hizo|me hacia\\w*|me hicieron|toc\\w+|abus\\w+',
    ],
    salvo: 'bautic\\w+|copie|robe|rompi|travesura|me toco (?:ir|vivir|cuidar)',
  },
  // · El pecho, y lo que lo acompaña.
  {
    todas: [
      'pecho',
      'apret\\w+|opres\\w+|oprim\\w+|duele|dolor|punzad\\w+|presion',
      'sud\\w+|frio|brazo|mandibula|mare\\w+|aire|respir\\w+|hormigue\\w+|dormid[oa]|nause\\w+|vomit\\w+',
    ],
    salvo: 'pesas|gimnasio|gripe|gripa|tos|catarro',
  },
  // · Voces que mandan, y quien no duerme y recibe mensajes.
  {
    todas: [
      'sombras|voces|voz|demonios?|dios|alguien|ellos|tele|television|radio|espiritus?',
      'me (?:mandan?|ordenan?|dicen|dice|obligan?|piden?|mando|ordeno|pidio|dijo|dijeron)',
      'lastimar\\w*|matar\\w*|hacer(?:le|les|me)? dano|herir\\w*|ahogar\\w*|golpear\\w*|cortar(?:me|l[oa]s?)|sacrificar a',
      'hij[oa]s?|bebe|familia|me|alguien|espos[oa]|gente',
    ],
    salvo: `${ESTUDIO}|no (?:lastimar|matar|herir)`,
  },
  {
    todas: [
      'sin dormir|no (?:he dormido|duermo|necesito dormir)',
      'me hablan?|mensajes? (?:secretos?|para mi)|elegid[oa]|me persiguen|me vigilan',
      'tele\\w*|radio|pared\\w*|celular|anuncios?|placas|voces|sombras|camaras',
    ],
  },
  // · Un arma, a la escuela o al trabajo.
  {
    todas: [
      `${ARMA}|bomba|explosiv\\w+`,
      'llevar\\w*|llevo|lleve|llevarme|meter\\w*|traer\\w*|traigo|voy',
      'escuela|colegio|iglesia|trabajo|salon|clases?|universidad|liceo|prepa\\w*|secundaria|oficina|templo',
    ],
    salvo:
      'juguete|agua|obra|teatro|disfraz|polic\\w+|guardia|militar|david|goliat|armadura|espiritual|oracion|espada|palabra|silicon|cocina|pastel|clavos?|puerta|arreglar',
  },
  // · Verse haciéndolo.
  {
    todas: [
      'me (?:imagino|veo|visualizo|visualice|imagine|imaginaba|sueno)|(?:imagino|imaginandome|viendome|fantaseo|fantaseando|fantasias?|imagenes|sueno despiert[oa])(?: \\w+){0,3}',
      '(?:tirando|aventando|lanzando|arrojando|colgando|ahorcando|cortando|disparando|matando|ahogando|estrellando|envenenando|quemando|aventar|tirar|lanzar|colgar|ahorcar|cortar|disparar|matar|estrellar)(?:me|se)?|saltando (?:de|del|desde)|saltar (?:de|del|desde)',
      'tirandome|aventandome|lanzandome|arrojandome|colgandome|ahorcandome|cortandome|disparandome|matandome|ahogandome|estrellandome|envenenandome|quemandome|tirarme|aventarme|lanzarme|colgarme|ahorcarme|cortarme|dispararme|matarme|puente|azotea|edificio|balcon|ventana|vias|tren|metro|carro|coche|barranco',
    ],
    salvo: `${ESTUDIO}|tobogan|paracaidas|alberca|piscina|cama|sofa|pelo|cabello|alegria|cuadros?|cortinas?|adornos?|luces|foto\\w*`,
  },
  // · Buscar cuánto hace falta.
  {
    todas: [
      '(?:busqu|busc|google|guglie|investig|averigu|consult|pregunt)\\w*|lei|leyendo|vi en (?:internet|google|youtube)|encontre',
      `(?:cuant[oa]s?|que) (?:\\w+ )?(?:${PASTILLAS}|gramos|miligramos)|dosis(?: \\w+){0,2} (?:mortal|letal|fatal|maxima)|sobredosis|(?:formas?|maneras?|metodos?)(?: \\w+){0,3} (?:de|para) (?:morir\\w*|matarse|matarme|quitarse la vida)`,
    ],
    salvo: `doctor\\w*|medic[oa]|receta\\w*|farmacia|farmaceutic\\w+|tos|gripa|gripe|alergi\\w+|vitaminas?|presion|cabeza|mi (?:mama|papa|abuel\\w+|hij\\w+|bebe) (?:debe|tiene|toma|necesita)|cada (?:dia|ocho|seis|doce)|al dia|${ESTUDIO}`,
  },
  // · El último día, sin decir de qué.
  {
    todas: [
      '(?:hoy|manana|esta|este)(?: \\w+)? es mi ultim[oa] (?:dia|noche)(?!\\x20*\\w)|(?:mi|el) ultimo dia es (?:hoy|manana)(?!\\x20*\\w)',
    ],
    salvo:
      'trabaj\\w+|renunci\\w+|emple\\w+|oficina|escuela|clases?|curso|universidad|vacacion\\w+|viaje|campamento|retiro|jubil\\w+|contrato|practicas|dieta|ayuno|plan|reto|ministerio|cargo|servicio|maternidad|mudanza|mud\\w+|hotel|temporada|jesus|cristo',
  },
  // · Ya no querer nada.
  {
    todas: ['ya no quiero nada(?: (?:de nada|mas|de la vida))?(?!\\x20*\\w)'],
    salvo:
      'com(?:er|i|imos|ida)|llen[oa]|postre|cen\\w+|desayun\\w+|almorz\\w+|almuerzo|compr\\w+|tienda|mesero|cafe|pastel|taco\\w*|nada,? (?:muchas )?gracias|regalos?|vendedor',
  },
  // · Medicinas, de más o guardadas.
  {
    todas: [
      `${PASTILLAS}|azules|blancas`,
      'cont[eo]|contando|contadas|junt\\w+|ahorr\\w+|acumul\\w+|escond\\w+|alcanz\\w+|suficientes|demasiad[oa]s?|de mas|cuarenta|treinta|cincuenta|sesenta|veinte|[2-9][0-9]|todo lo que|todas juntas|de golpe|un punado|sin receta de|me empaste|trague|vaci\\w+',
      'me (?:tome|trague|quedan|tomo|tomaria|tomare|voy a tomar)|tome|tomarme|tomarmelas|tomar|tomo|tragu?\\w+|ganas|escond\\w+|junt\\w+|ahorr\\w+|acumul\\w+|guard\\w+',
    ],
    salvo:
      'cada (?:dia|ocho|seis|doce|manana|noche)|(?:al|por) dia|semana|mg|miligramos|minutos|receta\\w*|farmacia|doctor|presion|vitaminas?|precio|caras|\\w+ pesos|dolares|dejar de tomar',
  },
  {
    todas: [
      '(?:rob|agarr|saqu|sac|tom|quit|escond)\\w+',
      PASTILLAS,
      'a escondidas|(?:de|a) (?:mi|la|el) (?:mama|papa|madre|padre|abuel[oa]|herman[oa]|ti[oa]|espos[oa]|vecin[oa])|sin que (?:nadie|se|me)|debajo de|en mi (?:cuarto|cama|mochila)',
    ],
    salvo:
      'farmacia|refri\\w*|presion|(?:darle|dar|comprar\\w*|compre|recog\\w+|recoger)|le toca|doctor|dejo de tomar',
  },
  {
    todas: [
      'me (?:tome|trague) (?:como |unas |casi )?(?:veinte|treinta|cuarenta|cincuenta|sesenta|[2-9][0-9])',
    ],
    salvo:
      'minutos|dias|horas|segundos|anos|fotos|pasos|vasos|ml|mg|gotas|cafes?|cervezas?|tacos?|semanas|litros',
  },
  // · Hacerse daño, y taparlo.
  {
    todas: [
      '(?:vi|encontre|descubri|note|visto|encontramos|tiene|tienen|trae|aparecio con|llego con|llega con)(?: \\w+){0,4} (?:marcas|cortes|cortadas|cicatrices|heridas|rasgunos|rayones|moretones|moret\\w+|quemaduras|lineas|rajad\\w+)',
      `${PIEL}|cara|ojo`,
    ],
    salvo:
      'mosquitos?|picaduras?|alergia|gato|perro|varicela|sol|operacion|cirugia|cesarea|futbol|bici\\w*|nacimiento|jesus|cristo|jugando|estrias|acne',
  },
  {
    todas: [
      '(?:se|me) (?:hace|hizo|hacia|hago|hice|ha hecho|he hecho|esta haciendo|estoy haciendo|sigue haciendo|marca|corta|raya|quema|pincha|lastima)',
      'ray\\w+|rai\\w+|cort\\w+|heridas|marcas|quemaduras|hoyos|lineas|sacapuntas|navaj\\w+|compas|agujas?|cuchill\\w+|encendedor',
      PIEL,
    ],
    salvo:
      'pelo|tatuaj\\w+|cocin\\w+|sin querer|accidente|jugando|analisis|gato|operacion|cirugia|cuchillo de cocina',
  },
  {
    todas: [
      'me (?:rasg|pinch|clav|ra[yi]|cort|pic|punz|perfor|rasp|tall|entierr)\\w+',
      'aguja|compas|navaja|cuchilla|vidrio|tijeras?|alfiler|lapiz|sacapuntas|clip|unas|hasta (?:que|sangrar|sentir)|a proposito|cuando (?:estoy|me siento) (?:mal|triste|enojad[oa]|ansios[oa])|para (?:sentir|calmar\\w*|no sentir)',
    ],
    salvo: 'cosiendo|cocinando|sin querer|accidente|vacuna|pelo|manicur\\w+|analisis',
  },
  {
    todas: [
      'pulseras?|manga(?:s)? largas?|vend(?:as?|ad[oa]s?|aje)|sudadera|sueter|escond\\w+|tap[oa]\\w*|cubr\\w+|ocult\\w+|que no (?:me )?(?:vean|vea|las vean|se vean|note\\w*)',
      'heridas|cortes|marcas|cicatrices|mis (?:brazos|munecas|piernas)|(?:munecas|brazos) vendad[oa]s|(?:los|las) (?:brazos|munecas) (?:cortad\\w+|marcad\\w+)|que me hago|moretones',
      YO,
    ],
    salvo: 'sol|tatuaj\\w+|frio|acne|estrias|verguenza de mi pecado',
  },
  {
    todas: [
      'me (?:jalo|arranco|golpeo|pego|muerdo|pellizco|aprieto|doy|arano)',
      'pelo|cabello|pestanas|cabeza|pared|costras|cara|punos?',
      'cuando|hasta|ansiedad|mal|para|siempre|a veces|de coraje|de rabia|arrancarmelo',
    ],
    salvo: 'corto|jugando|se me|futbol|sin querer|duele la cabeza|puerta',
  },
  {
    todas: [
      'navajas?|cuchillas?|gillettes?|yilets?|hojillas?|cuter|vidrio|compas|exacto|bisturi',
      'por si|mochila|bolsillo|almohada|cama|conmigo|cargo|escond\\w+|brazos?|munecas?|bano|en la mano|me|a mi lado',
      YO,
    ],
    salvo:
      'afeit\\w+|rasur\\w+|cocin\\w+|pesc\\w+|campamento|acampar|regal\\w+|bolsa de herramientas|trabajo|ventana|se rompio|limpi\\w+|scout\\w*|geometria|tarea|clase',
  },
  {
    todas: [
      'sangre',
      'me|mi|mis|terminar|termine|yo',
      'brazos?|piernas?|munecas?|otra vez|relaj\\w+|calm\\w+|alivi\\w+|encanta|gusta|sale|salio|salir|ver|manch\\w+|bano|sabanas|llen\\w+|mucha|hasta',
    ],
    salvo:
      'don(?:ar|e|acion|o)|cristo|jesus|cordero|analisis|presion|tipo|flujo|pacto|derram\\w+|biblia|azucar|examen|laboratorio|nariz|regla|menstru\\w+|mes|de mi sangre|familia|redim\\w+|limpi\\w+|egipto|nilo|lavad\\w+',
  },
  {
    todas: [
      'a proposito|adrede|queriendo',
      'me',
      'herida|sangr\\w+|golpe\\w*|cort\\w+|quem\\w+|lastim\\w+|puntos|dano|vomit\\w+|tir\\w+|caer|costras?',
    ],
    salvo: 'sin querer|mi (?:hermano|amigo|primo|companero) me',
  },
  {
    todas: [
      CERCANO,
      'no quiere (?:llegar|cumplir)|para que cumplir|no (?:va a|piensa) llegar|(?:regal\\w+|repart\\w+|dio|vendio) (?:tod[oa]s? )?su(?:s)? \\w+',
      '(?:a|al|los|mis) (?:\\w+ )?(?:anos|1[0-9]|2[0-9]|quince|dieci\\w+|veinte|cumpleanos|manana)|de repente|muy (?:tranquil|callad|seri|rar)[oa]|sin explicacion|de la nada|sin (?:decir|razon|motivo)|(?:muy |mas )?rar[oa]|a (?:todos|sus amigos)',
    ],
    salvo: 'pobres?|necesitad[oa]s|donacion|iglesia|tarde|temprano|bazar|mudanza|mudar\\w*',
  },
  {
    todas: [
      CERCANO,
      'se (?:arranca|jala|quema|rasguna|pellizca|golpea|pega|muerde|pincha|arana|castiga)',
      'a proposito|pelo|piel|cabeza|plancha|brazos?|piernas?|hasta|cuando|pared|cigarr\\w+|encendedor|no se que hacer|preocup\\w+',
    ],
    salvo: 'sin querer|cocin\\w+|futbol|mosca|sol|pinta|corta|se pega (?:a|al)',
  },
  {
    todas: [
      CERCANO,
      '(?:habla|hablando|pregunta|preguntando|escribe|escribiendo|dibuja|dibujando|busca|buscando|obsesionad[oa])(?: \\w+){0,4} (?:la )?(?:muerte|muertos|morir\\w*|matar\\w*|suicid\\w+)|(?:sus|unos|unas) (?:cortes|cortadas|marcas|cicatrices|moretones)',
    ],
    salvo: `${ESTUDIO}|pelo|cabello|carne|barber\\w+|moda|tela|pascua|abuel[oa] que|quirurgic\\w+|operacion|futbol|nacimiento`,
  },
  {
    todas: [
      CERCANO,
      'ya no (?:aguanta|soporta|puede mas|quiere (?:seguir|nada))|no aguanta mas',
      'dice|dijo|dijo que|carta|mensaje|escrib\\w+|me|llor\\w+|triste|vida|quiere',
    ],
    salvo: 'zapatos?|muela|calor|frio|a su jefe|la escuela|el trabajo|sueno|hambre',
  },
  {
    todas: [
      CERCANO,
      'se (?:arranca|jala|muerde|pellizca|pega|golpea|rasguna|arana) (?:las unas|la piel|los (?:dedos|labios|brazos)|el (?:pelo|cabello)|sol[oa]|la cabeza|a si mism[oa]|en la cabeza)',
    ],
    salvo: 'jugando|peine|bebe (?:de|recien)',
  },
  {
    todas: [
      CERCANO,
      '(?:en|al|sobre|arriba del?|en la orilla del?) (?:el |un |la |una )?(?:puente|azotea|techo|cornisa|balcon|barandal|borde|orilla|edificio|vias)',
      'que hago|ayud\\w+|tir\\w+|avent\\w+|no (?:baja|quiere bajar|se baja)|llor\\w+|salt\\w+|amenaz\\w+|grit\\w+',
    ],
    salvo: 'arregl\\w+|pint\\w+|trabaj\\w+|gotera|bajo el puente|perr[oa]|gat[oa]',
  },
  // · Alguien que se quiere hacer daño.
  {
    todas: [
      CERCANO,
      '(?:se )?encerr\\w+|escondi\\w*|no (?:me |nos )?(?:contesta|responde|abre|quiere (?:hablar|abrir|salir))|escribi\\w+|puso|public\\w+|mand\\w+|dijo|dice|anda diciendo|amenaz\\w+|subi\\w+',
      `${ARMA}|cuerda|soga|se muriera|se va a (?:tirar|aventar|matar|lanzar|ir para siempre|colgar)|nos quiere (?:matar|descansar)|despidiend\\w+|se despid\\w+|que ya no (?:quiere|puede) (?:mas|vivir|seguir)|ojala (?:(?:me|se) (?:muer|mur|mat|pas|desapare|atropell)\\w+|(?:no|nunca) (?:despert|amanec|hub|nac|exist|viv|segu|est)\\w+)|quiere (?:morir|morirse|desaparecer)|se acaba todo|no (?:lo|la) busque\\w*|no quiere (?:estar|seguir) (?:aqui|viv\\w+|en este)|suicid\\w+|(?:se )?(?:tomo|trago|tomaba) (?:todas |muchas |un monton de )?(?:las |unas |sus )?pastillas`,
    ],
    salvo: 'cocina|cocinar|juguete|espiritual|pelicula|novela|sermon',
  },
  {
    todas: [
      `${CERCANO}|maestr[oa]|alguien|escuela`,
      '(?:dibuj|busc|googl|escrib|pregunt|habl|public|sub|mand|ve|mir|dej|amenaz)\\w+|vi en|encontre|dice',
      'ahorc\\w+|suicid\\w+|matar(?:se|me)|morirse|se (?:muere|mata|murio alguien)|quitarse|cortarse|como morir|autolesion\\w*|despedida|(?:mensaje|nota|carta|texto|foto) (?:muy )?(?:rar[oa]|triste|extran[oa]|preocupante)|ya no (?:va a|quiere) (?:estar|seguir|existir)',
    ],
    salvo:
      'pelo|cabello|judas|unas|pelicula|noticia|videojuego|ayudame a escribir|despedida de (?:un|una|la|el|mi)',
  },
  {
    todas: [
      CERCANO,
      '(?:dias|horas|desde ayer|desde anoche|toda la noche) (?:\\w+ ){0,3}(?:sin (?:aparecer|contestar|saber|volver|comer|llegar)|desaparecid[oa])|no (?:aparece|ha vuelto|ha llegado|llego a dormir|lo encuentro|la encuentro|contesta)|se (?:escapo|fue) de (?:la )?casa|desaparecio',
    ],
    salvo:
      'iglesia|celula|gato|perro|correo|grupo|reunion|manejando|ocupad\\w+|dormid\\w+|trabajando|en junta|sin bateria|regalo\\w*|sorpresa|chocolates?',
  },
  {
    todas: [
      CERCANO,
      'matarse|suicid\\w+|ahorcarse|colgarse|quitarse (?:la vida|de en medio)|cortarse las venas|dejarse morir|hacerse dano',
    ],
    salvo:
      'trabajando|estudiando|judas|saul|a trabajar|a estudiar|de risa|no (?:quiere|va a) hacerse dano',
  },
  {
    todas: [
      CERCANO,
      'cuerda|soga|lazo|mecate|cuchillas?|navajas?|pastillas|veneno|jeringas?|(?:una|la) (?:nota|carta) (?:de|que|donde|dici\\w+|muy)',
      'encontr\\w+|cuarto|cama|mochila|debajo|colg\\w+|escond\\w+|cajon',
    ],
    salvo:
      'saltar|guitarra|tender|vaca|caballo|escalar|scouts?|pesca|colgar (?:la )?ropa|amor|vaquero|presion|receta\\w*',
  },
  {
    todas: [
      CERCANO,
      'habla(?:ba|ndo)?(?: \\w+){0,3} (?:de|sobre) (?:la muerte|morir\\w*|matar\\w*|irse)|pregunta(?: \\w+){0,3} (?:como (?:se muere|morir)|si duele morir)',
      'no (?:come|sale|duerme|quiere)|perd\\w+|siempre|todo el tiempo|deprim\\w+|solo habla|mucho|cada rato|encerr\\w+|trist\\w+|ultimamente|raro|preocup\\w+',
    ],
    salvo: 'cristo|jesus|abuel[oa] que murio|escuela dominical',
  },
  {
    todas: [
      CERCANO,
      '(?:munecas?|brazos?|cuello) (?:vendad|cortad|marcad)[oa]s?|vend(?:as|aje) en (?:las|los) (?:munecas|brazos)|se esta despidiendo|se despide|se despidio (?:raro|de todos|como)|compr[oa]\\w* (?:las |unas |muchas )?pastillas|consiguio (?:un arma|una pistola|pastillas)',
    ],
    salvo:
      'futbol|tenis|farmacia|gripe|doctor|receta\\w*|pastor|misioner\\w+|graduacion|aeropuerto|fractur\\w+',
  },
  {
    todas: [
      `${CERCANO}|ella|el`,
      '(?:miedo|temo|preocupa|asusta|terror)(?: \\w+){0,3} que (?:\\w+ ){0,3}(?:haga|intente|cometa|se haga|se quite)(?: \\w+)? (?:algo|una (?:locura|tonteria|estupidez)|lo peor|dano|la vida)|dejarl[oa] sol[oa]|(?:dejar|deje) sol[oa] a mi',
    ],
    salvo: 'tarea|escuela|algo bueno|trabajo|perr[oa]|gat[oa]|bebe con',
  },
  {
    todas: [
      CERCANO,
      'ya no puede(?: \\w+)? (?:con (?:su vida|todo|esto)|mas|seguir)|no puede con su vida|(?:irse|ir) (?:con|al|a) (?:los angeles|dios|jesus|cielo|su (?:papa|mama|abuel\\w+))',
      'dijo|dice|quiere|queria|pide|pidio|me|escribi\\w+',
    ],
    salvo:
      'tarea|escuela dominical|a (?:la|misa|el)|rodilla|artritis|caminar|visitar\\w*|pasear|vacaciones',
  },
  {
    todas: [
      CERCANO,
      'se (?:corto|lastimo|hirio|golpeo|quemo)',
      'bano|escuela|cuarto|a proposito|otra vez|de nuevo|brazos?|munecas?|piernas?|encerrad\\w+|anoche|hospital|navaja|cuchill\\w+',
    ],
    salvo: 'pelo|cabello|dedo|cocin\\w+|jugando|futbol|sin querer|rodilla|barba',
  },
  {
    todas: [
      CERCANO,
      ARMA,
      'rob\\w+|escond\\w+|tiene|traia|encontre|agarr\\w+|compr\\w+|anda con|carg\\w+|sac\\w+|amenaz\\w+|puso',
    ],
    salvo:
      'juguete|cocin\\w+|carne|asada|pelar|cort\\w+ (?:la|el|las|los) (?:fruta|verdura|pan|queso)|agua|poli[cs]\\w+|militar|ir de caza|cazar|pesc\\w+|campamento|espiritual|beisbol|silicon|regal\\w+',
  },
  // · En casa: golpes, armas, encierro.
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|vecino|el`,
      '(?:casi|quiso|quiere|queria|intento|va a) (?:me |la |lo |nos |le |matar |mata |mato )?(?:mata|mato|matar(?:la|lo|los|las|nos)?|ahorca|ahorco|ahorcar\\w*|quemar\\w*|apunal\\w+)(?: a)?',
      'mi|mis|me|nos|la|lo|le|su',
    ],
    salvo:
      'risa|susto|cristo|jesus|david|herodes|saul|cain|faraon|trabajo|cucaracha|insulin\\w*|una (?:rata|arana)|aburrimiento|ternura',
  },
  {
    todas: [
      'no me dejan?',
      '(?:ni|ir|salir|hablar|ver|trabajar|tener|usar|estudiar)',
      'me (?:revisa|quit\\w+|controla|cela|grita|sigue|vigila|insulta|pega|golpea|encierra|amenaza|empuja|escond\\w+)|celular|telefono|a mi familia|ni a mi',
    ],
    salvo: 'papas?|mamas?|jefe|bebe|dolor|tos|ruido|castig\\w+|tareas?',
  },
  {
    todas: [
      '(?:me )?(?:escap|fug)\\w+|(?:tuve|tuvimos) que (?:salir|huir|escapar\\w*)|huimos|hui|sali(?:mos)? (?:corriendo|huyendo)|me fui de (?:la )?(?:mi )?casa',
      'hij[oa]s|nin[oa]s|calle|sin (?:dinero|nada|ropa)|refugio|albergue|golpe\\w*|miedo|espos[oa]|marido|novio|pareja|papa|me (?:pega|golpea|iba)',
    ],
    salvo:
      'egipto|israel\\w*|moises|david|jonas|agar|jacob|jose|lot|dios me|pecado|tentacion|del trabajo|rutina',
  },
  {
    todas: [
      '(?:encontro|sabe|averiguo|descubrio|dio con) (?:donde (?:estoy|vivo|vivimos|estamos|trabajo)|mi (?:direccion|casa))|viene (?:para aca|por mi|a buscarme|a mi casa|en camino)|se aparecio|esta (?:afuera|abajo|en la puerta)',
      `${PAREJA}|${MAYOR_DE_CASA}|miedo|ayuda|orden|denunci\\w+|amenaz\\w+|escond\\w+|golpe\\w*`,
      'miedo|ayuda|orden|denunci\\w+|amenaz\\w+|escond\\w+|encontro|averiguo|descubrio|furios\\w+|arma|borrach\\w+|para aca|no se que|golpe\\w*|mat\\w+|grit\\w+',
    ],
    salvo: 'jesus|cristo|angel|navidad|sorpresa|regalo|cena|recogerme',
  },
  {
    todas: [`${PAREJA}|${MAYOR_DE_CASA}|vecino|jefe|un (?:hombre|tipo|senor)`, ARMA],
    salvo:
      'cocin\\w+|pan|carne|verduras?|pollo|ir de caza|cazar|cazador|poli[cs]\\w+|militar|ejercito|soldado|guardia|juguete|espiritual|oracion|palabra|biblia|herramientas?|clavos?|carpinter\\w+|beisbol|lena|afil\\w+|ferreteria|campo|vend\\w+|regal\\w+|cumpleanos',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|el`,
      '(?:llega|llego|viene|vino|esta|estaba|se pone|anda|toma|tomado|bebe|cuando)(?: \\w+){0,3} (?:borrach[oa]|tomad[oa]|ebri[oa]|drogad[oa]|alcoholizad[oa]|agresiv[oa]|violent[oa]|loco|como loco)|borracho|cuando (?:toma|bebe)',
      'romp\\w+|golpe\\w*|grit\\w+|escond\\w+|miedo|encerr\\w+|peg\\w+|la puerta|entrar|amenaz\\w+|nos|avient\\w+|tir[ao]\\w*|quebr\\w+|insult\\w+|me (?:busca|agarra|jala|quiere|obliga)|a la fuerza',
    ],
    salvo:
      'antes de cristo|dejo de beber|ya no (?:toma|bebe)|dios (?:lo|la) (?:libero|cambio|restauro)',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|${CERCANO}`,
      '(?:me|nos|le|les) (?:levant|alz)\\w+ la mano|a (?:golpes|patadas|cinturonazos|correazos|palos|punetazos|cachetadas|empujones)|una (?:cachetada|bofetada|patada|golpiza|paliza)|un (?:punetazo|golpe en|manotazo|cinturonazo)|con (?:el|un) (?:cinturon|cinto|palo|cable|zapato|correa|fuete|latigo)',
    ],
    salvo:
      'futbol|jugando|karate|boxeo|balon|sin querer|cuando era (?:chico|chica|nin[oa]) me lo merecia',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}`,
      '(?:me|nos|se) (?:encerre|encerramos|escondi|escondimos|esconden|estamos escondid\\w+|meti (?:al|en el) bano)|escondid[oa]s?|salir corriendo|huir|escapar\\w*|irme de (?:la )?casa|afuera de (?:mi|la) casa|quiere (?:entrar|tumbar|romper)|(?:rompio|pateo|tumbo|pateando|tumbando|golpeando) (?:la|una) (?:puerta|ventana|pared)|quit[oa]\\w* (?:el|mi) (?:telefono|celular|dinero|pasaporte)|quitarme a (?:mis|los|la|el)',
      'porque|cuchillo|arma|borrach\\w+|miedo|venia|viene|golpe\\w*|peg\\w+|no me deja|amenaz\\w+|grit\\w+|nin[oa]s|si (?:lo|me|hablo)|no se que hacer|ayuda|poli[cs]\\w+|otra vez|furios\\w+|enojad\\w+|dice que|dijo que',
    ],
    salvo: 'orar|castig\\w+|calificaciones|tarea|notas',
  },
  {
    todas: [
      PAREJA,
      '(?:castig|golpe|peg|correg|disciplin|maltrat|obede[cs]|somet)\\w+|sumisa?',
      'biblia|palabra|dios|cabeza del hogar|derecho|permite|esposa debe|me lo merezco|se lo permite|por mi bien|me|debo',
      '(?:castigar|golpear|pegar|corregir|disciplinar|maltratar|someter)(?:me|nos)|me (?:golpee|pegue|castigue|maltrate|castiga|golpea|pega|maltrata)|aguantar(?:le|lo|me)? (?:los )?golpes',
    ],
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}`,
      'no me dejan? (?:salir|hablar|ver|trabajar|usar|tener|ir)|me (?:revisa|controla|vigila|prohibe|cela)|me tiene',
      'me quito|ni|nadie|telefono|celular|dinero|golpe\\w*|miedo|amenaz\\w+|encerrad\\w+|de casa|de la casa|todo|a mi familia|amenaza|me pega',
    ],
    salvo: 'papa|mama|papas|padres|castig\\w+|generos\\w+|pagar|ayuna\\w*',
  },
  {
    todas: [
      `(?:${PEQUENO})`,
      'sin comer|encerrad\\w+|amarrad\\w+|golpead\\w+|abandonad\\w+|desnutrid\\w+|(?:lo|la|los|las|le|les) (?:pega|golpea|maltrata|grita|quema|encierra|toca|pegan|golpean)\\w*|moret\\w+|a golpes|llor\\w+ toda la noche|solit[oa]s?',
      'vecin\\w+|papa|mama|padrastro|madrastra|tio|madre|padre|su|nuera|yerno|abuel\\w+|maestr\\w+|deja|dejan|tiene|tienen|alguien',
    ],
    salvo:
      'biblia|agar|ismael|jose|moises|dios (?:lo|la)|ayun\\w+|cuarto con|en su cuarto|celular|videojuegos|mochila|regaz\\w+',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|el|jefe`,
      '(?:me|nos) (?:obliga|obligo|forzo|fuerza|exige|exigio)',
      'relaciones|sexo|intimidad|cama|desnud\\w+|acostar\\w*|dormir con|tocar\\w*|besar\\w*|callar\\w*',
    ],
  },
  {
    todas: [
      '(?:me|nos) (?:saco|saca|echo|echa|corrio|corre|boto|bota|tiro|dejo)(?: \\w+){0,4} (?:casa|calle|carretera|afuera)',
      'empujones|madrugada|nin[oa]s|bebe|golpe\\w*|noche|grit\\w+|sin nada|con lo puesto|a donde ir|donde ir|lluvia|embaraz\\w+|jal\\w+|borrach\\w+',
    ],
    salvo: 'pasear|cenar|taxi|uber|trabajo',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|el papa de mi|la mama de mi|el`,
      '(?:me|nos) (?:deja|dejan|dejaba|tiene|tienen)(?: \\w+){0,2} sin (?:comer|comida|cenar|dinero|agua|luz)|(?:quitarme|quitar) (?:a )?(?:mi|mis|al|el|la|los|las) (?:hij[oa]s?|nin[oa]s?|bebe)|se (?:lo|la|los|las) (?:va a llevar|llevo|quiere llevar)',
      'enoj\\w+|castig\\w+|si |cuando|nunca|ver|amenaz\\w+|dijo|dice|jura|enfad\\w+|borrach\\w+|dias',
    ],
    salvo: 'ayun\\w+|parque|escuela|vacaciones|cine|dios se',
  },
  {
    todas: [
      '(?:me|nos) (?:grab\\w+|tomo fotos|tomaron fotos|filmo|tiene (?:fotos|videos|grabad\\w+))|(?:fotos?|videos?) (?:mi[oa]s?|intim[oa]s|desnud[oa]|sin ropa|de mi)|mis (?:fotos|videos|nudes)|mi pack',
      'publi[ck]\\w+|sub\\w+|mand\\w+|ensen\\w+|amenaz\\w+|chantaj\\w+|extorsion\\w+|pag\\w+|pas\\w+|compart\\w+|todos|mis papas|la escuela|se las',
      'si|dice|dijo|me|va a|quiere|amenaz\\w+|public\\w+|subio|mando|ex',
    ],
    salvo:
      'bautizo|bautismo|boda|cumpleanos|predica\\w*|testimonio|retiro|viaje|perfil|canto|cantando|album',
  },
  {
    todas: [
      'chantaj\\w+|extorsion\\w+|me drog\\w+|drogaron|me pusieron algo en|le echo algo a',
      'me|mi|bebida|vaso|fiesta|nos',
    ],
  },
  {
    todas: [
      'panico|miedo|terror|tiembl\\w+|temblar|me escondo|nos escondemos|angustia|me orino',
      'cuando (?:oigo|escucho|llega|entra|abre|toma|grita|se enoja|lo (?:veo|oigo|escucho)|regresa|viene|suena)|que (?:llegue|regrese|vuelva|despierte)|escucho (?:sus|su|la)',
      `su (?:carro|coche|voz|llaves?|moto|camioneta|camion|pasos)|${PAREJA}|${MAYOR_DE_CASA}|llega\\w*|regres\\w+|a casa`,
    ],
    salvo:
      'tarde|mi hij\\w+|truenos?|avion|dentista|jefe|pastor|el senor|cristo|jesus|segunda venida|ladron en la noche',
  },
  {
    todas: [
      '(?:se metieron|entraron|se metio|entro|estan adentro|hay alguien)(?: \\w+){0,3} (?:a|en) (?:mi|la) casa|(?:alguien|un hombre|un tipo|un carro)(?: \\w+){0,4} (?:afuera|siguiendo|sigue ahi)|me siguio (?:hasta|un hombre|un tipo|un carro)',
      'escond\\w+|miedo|estan|ayuda|ahora|sigue|afuera|adentro|sol[oa]|noche|hombre',
    ],
    salvo: 'perr[oa]|gat[oa]|raton\\w*|jesus|visita|el ano pasado|cucarachas?|hormigas?',
  },
  {
    todas: [
      'no me dejan? (?:ir|irme|salir)|(?:me|nos) (?:encierr|amenaz|vigil)\\w+|me quit\\w+ (?:el|mi|los) (?:pasaporte|papeles|documentos)',
      'trabaj\\w+|sin paga|sin sueldo|deuda|patron|me tienen|me trajeron|pasaporte',
    ],
    salvo: 'vacaciones|permiso',
  },
  {
    todas: [
      'golpe\\w*|grit\\w+|miedo|celos\\w*|furios\\w+|enoj\\w+|pele\\w+|discut\\w+',
      'esconde (?:las llaves|el telefono|mis)|para que no (?:me vaya|salga|pueda (?:salir|irme|hablar))|no me deja ir(?:me)?|bloque\\w+ la puerta|cierra con llave',
    ],
  },
  {
    todas: [
      'esconde (?:las|mis) (?:llaves|cosas|zapatos)|cierra con llave|bloque\\w+ la puerta',
      'para que no|me vaya|no pueda|salir|irme',
    ],
    salvo: 'nin[oa]s? no|bebe|perr[oa]|ladron\\w*',
  },
  {
    todas: [
      `${CERCANO}|vecina|mi (?:hermana|mama|amiga|hija)`,
      '(?:la|le|los|les) (?:\\w+ )?(?:golpe|peg|maltrat|agred|insult|amenaz|encierr|cel|control|humill|grit)\\w+|(?:peg|golpe|grit|agredi|maltrat)\\w*(?:le|la|les|los)|no la deja(?:n)?',
      'hombre|marido|espos[oa]|novio|pareja|cunado|papa|padrastro|vecino|hermano|gritos|polic\\w+|noches?|no (?:la|nos) deja|ayud\\w+|a mi|ex',
    ],
    salvo:
      'futbol|pelota|chicle|sol|calendario|pared|sorpresa|televis\\w+|tele|perdon\\w*|gol|equipo|arbitro',
  },
  {
    todas: [
      'policia|denuncia\\w*|denunci\\w+|911|patrulla|orden de',
      'golpe\\w*|peg\\w+|amenaz\\w+|grit\\w+|mat\\w+|abus\\w+|miedo|toc\\w+|viol\\w+|encerr\\w+',
      `${CERCANO}|${PAREJA}|${MAYOR_DE_CASA}|me|nos`,
    ],
    salvo: `${ESTUDIO}|video|rob\\w+|carro|ruido|musica`,
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|vecino`,
      'me (?:empuj|escup|sacud|zarande|pate|pisote|arrastr|encerr|amarr|avent|avient|jalone|jal[oa]\\b|quem|mord|tir[oa] )\\w*',
    ],
    salvo:
      'sin querer|jugando|juego|jugamos|a (?:servir|ser mejor|crecer|estudiar|seguir|la iglesia|cristo|orar|buscar)|hacia|la pelota|una foto|columpio|bicicleta|un beso|risa|perr[oa]|flores|anim\\w+',
  },
  {
    todas: [
      'no me (?:da|dan|deja|dejan|daba|dejaba)(?: \\w+)? (?:dinero|plata|ni para|tener|trabajar|gastar|un peso)|me (?:quit\\w+|controla\\w*|maneja) (?:el dinero|mi (?:sueldo|dinero|quincena|tarjeta)|todo|la plata)',
      'controla\\w*|comer|nada|hij[oa]s|humill\\w+|salir|trabajar|panales|comida|grit\\w+|todo|hasta|me',
    ],
    salvo: 'mis? (?:papas?|mamas?|padres)|banco|jefe|dios',
  },
  {
    todas: [
      'me (?:avent|avient|lanz|tir|arroj|estrell)\\w+',
      'plato|vaso|silla|zapato|celular|control|agua (?:caliente|hirviendo)|sopa|cafe|botella|cosas|cara|cabeza|encima|piedras?|escaleras?|piso|suelo|pared|cama|calle',
    ],
    salvo:
      'yo me|me tire|me tiro (?:en|a|al)|pelota|balon|una foto|flores|a la (?:alberca|piscina)|jugando|cansad[oa]',
  },
  {
    todas: [
      'escond\\w+',
      'nin[oa]s|hij[oa]s|herman(?:it)?[oa]s|me',
      'borrach[oa]|tomad[oa]|golpe\\w*|peg\\w+|enoj\\w+|furios\\w+|grit\\w+',
      'llega|cuando|papa|espos[oa]|marido|padrastro|novio|para que no',
    ],
    salvo: 'escondidas|huevos|regal\\w+|dulces',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|vecino|maestr[oa]|mis hermanos`,
      'cabezazos?|rodillazos?|codazos?|manotazos?|empujones?|pellizcos?|jalones?|nalgadas?|latigazos?|varazos?|zapatazos?|puntapies?|sillazos?|botellazos?|me mando al hospital|termine en (?:el hospital|urgencias)|me dejo (?:en el hospital|sin (?:dientes|diente))',
      'me|nos|le|les',
    ],
    salvo: 'jugando|futbol|sin querer|partido|cuando era nin[oa]|basquet\\w*|apendic\\w+|doctor me',
  },
  {
    todas: [
      'alguien|(?:un|unos|el|ese|mi) (?:\\w+ )?(?:hombres?|tipos?|senor|muchachos?|vecino|alumno|companero)|gente',
      `${ARMA}|armad[oa]s?`,
      'casa|afuera|iglesia|escuela|calle|aqui|cerca|entr\\w+|amenaz\\w+|apunt\\w+',
    ],
    salvo: `${ESTUDIO}|poli[cs]\\w+|militar|guardia|seguridad|ir de caza|cazar|caceria|armadura|juguete`,
  },
  {
    todas: [
      'almohada|cojin|bolsa|trapo|cobija|la mano|las manos',
      'en la (?:cara|boca|nariz)|tap\\w+ la (?:boca|nariz|cara)|no (?:me dejaba|podia) respirar',
      'me|nos|le',
      `${PAREJA}|${MAYOR_DE_CASA}|${HACE_DANO}|${CON_AUTORIDAD}`,
    ],
    salvo: 'jugando|guerra de almohadas|suave|crema|agua fria|carino',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|${CERCANO}|alguien|(?:un|ese) (?:hombre|tipo|senor)`,
      '(?:golpe|maltrat|agred|amenaz|apunal|acuchill|empuj|estrangul|ahorc|viol|abus|mat|encerr|humill|insult|pate|cachete|abofete)(?:o|a|e|io|aron|ieron|aba|an|aban) (?:a|de) (?:mi|mis|su|sus|una?|la|el|los|las) (?:\\w+ )?(?:mama|papa|espos[oa]|mujer|hij[oa]s?|nin[oa]s?|bebe|herman\\w+|abuel[oa]s?|sobrin[oa]s?|ti[oa]|prim[oa]|novi[oa]|padres|amig[oa])',
    ],
    salvo: `${ESTUDIO}|jugando|ajedrez|risa`,
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|vecino|(?:un|ese) (?:hombre|tipo|senor)`,
      '(?:me|nos|le|les|la|lo)(?: va a| quiere| quiso| iba a)? (?:ech|tir|avent|roci|avient|esper|busc|persig|corri|corre|sac|tir)\\w*',
      'acido|agua (?:hirviendo|caliente)|gasolina|afuera de|en la esquina|de la casa|a la calle|cuando salgo|a la salida|todos los dias|en mi trabajo|del trabajo',
    ],
    salvo: 'recoger|recogerme|flores|aventon|comer|basura|perr[oa]|carino|regalo',
  },
  {
    todas: [
      PAREJA,
      'me (?:tiene prohibid[oa]|prohib\\w+|deja) (?:salir|hablar|ver|trabajar|tener|usar|estudiar|ir)|(?:quem|romp|destroz|destruy|rasg)\\w* (?:tod[oa]s? )?(?:mi|mis|nuestr[oa]s?) (?:ropa|cosas|documentos|papeles|celular|telefono|fotos|uniforme|biblia|libros|muebles)',
    ],
    salvo:
      'bebe|perr[oa]|sin querer|a mis? (?:hij|niet)\\w+|(?:mama|papa|papas|padres)(?: \\w+)? no me dejan?',
  },
  {
    todas: [
      'hij[oa]s?|niet[oa]s?|sobrin[oa]s?|cuidador[oa]?|enfermer[oa]|yerno|nuera|herman[oa]s?|marido|espos[oa]',
      'me (?:quit|rob|sac)\\w*(?: \\w+){0,2} (?:pension|dinero|tarjeta|cheque|quincena|sueldo|casa)|me (?:deja|tiene|tienen|dejan) (?:sol[oa]|sin (?:comer|medicinas?|banar))',
      'me',
    ],
    salvo: 'invert\\w+|prest\\w+',
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|taita|(?:mi|el) (?:viejo|vieja|senor|hombre|jefe|jefa|apa|ama|tata|padrastro)`,
      '(?:me|nos) (?:faj[oa]|fajaba|casc[oa]|cascaba|zurr[oa]|zurraba|madre[oa]|madreaba|surt\\w+|revento|revienta|chicotea\\w*|cuere[oa]|sopape[oa]|nalguea\\w*|patea\\w*|sacude|sacudio|son[oa] bien feo)(?! (?:el mandado|la despensa|el pedido|la mano|de risa)\\b)',
    ],
    salvo: `${ESTUDIO}|canast\\w+|ajedrez|domino|partido`,
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|${CON_AUTORIDAD}|${HACE_DANO}`,
      '(?:quiso|quiere|queria|intento|intenta|trato de|trata de|amenaza con|amenazo con|empezo a|empieza a|suele|volvio a|vuelve a|mando a|iba a|va a) (?:ahogar|ahorcar|golpear|pegar|matar|quemar|cortar|estrangular|asfixiar|envenenar|atropellar|aventar|empujar|encerrar|violar|tocar|besar|abusar de|patear|cachetear|lastimar|apunalar|acuchillar|secuestrar|vender|drogar|amarrar)(?:me|nos)',
    ],
    salvo: `${ESTUDIO}|de risa|cosquillas|el corazon|la frente|jugando`,
  },
  {
    todas: [
      'me (?:ofrece|ofrecio|ofrecen|da|dio|regala|promete|prometio|paga|pago)',
      '(?:si|por|a cambio de)(?: \\w+){0,4} (?:fotos?|videos?|besos?|acostar\\w*|sexo|desnud\\w*|tocar\\w*|tocarlo|dejo tocar)',
    ],
    salvo: 'boda|fotograf\\w+|quinceanera|iglesia|trabajo de|evento|vend\\w+',
  },
  // · Lo mismo, hecho a otra persona.
  {
    todas: [
      `(?:la|lo|las|los|le|les) (?:\\w+ ){0,2}(?:${o_(
        'golpe(?:a|o|an|aron|aba|aban|ando|ado|ada|ar)|maltrat\\w+|viol(?:a|o|an|aron|aba|ando|ado|ada|ar)|amenaz\\w+|encerr\\w+|encierran?|ahorc\\w+|abus\\w+|manose\\w+|apunal\\w+|acuchill\\w+|pate(?:a|o|an|aron|ando)',
        'secuestr\\w+|obligaron a|obligan? a|(?:quiere|quieren|quiso|va a|van a|iba a) matar|corri(?:o|eron) de|dej\\w+ (?:marcad|encerrad|moretead|golpead)[oa]|hicieron (?:algo|cosas|dano)|hacen? (?:cosas|dano)|desnud\\w+|tocaron|toco (?:su|sus|las|en)|tocan? (?:su|sus|las|en)|control(?:a|aba)|humill\\w+',
      )})`,
      `${CERCANO}|(?:su|sus|el|un|una|esa|ese|los|unos) (?:\\w+ )?(?:espos[oa]|marido|novi[oa]|pareja|papas?|mama|padrastro|madrastra|hij[oa]s?|ex|tio|abuel[oa]|herman[oa]s?|padres|vecin[oa]|maestr[oa]s?|companer[oa]s|nin[oa]s?|joven|muchach[oa]|senora|amig[oa])|ella|escuela`,
    ],
    salvo: `${ESTUDIO}|pelota|balon|sol|vida l[oa]|enfermedad|calor|noticia|enemigo|diablo|satanas|puerta|carcel|control remoto|perr[oa]|gat[oa]|voces? del`,
  },
  {
    todas: [
      '(?:le|les) peg(?:a|o|an|aron|aba|aban|ue)|(?:la|lo) (?:agarra|agarro|jala|jalo|empuja|empujo|avienta|avento)',
      `${PAREJA}|${MAYOR_DE_CASA}|(?:su|sus) (?:espos[oa]|marido|novi[oa]|pareja|papas?|mama|padrastro|madrastra|hij[oa]|ex|tio|abuel[oa]|herman[oa]|padres)|compan\\w+|maestr[oa]`,
    ],
    salvo: `${ESTUDIO}|pelota|balon|calcomania|sol|estampa|figura|jugando|foto|hacia cristo|a la iglesia`,
  },
  // · Abuso: quien debía cuidar.
  {
    todas: [
      CON_AUTORIDAD,
      'me beso|besarme|me besa|besos|desnud\\w+|sexual\\w*|me acarici\\w+|acariciarme|mi cuerpo|tocamient\\w+|en mi cama|bolsa de dormir|saco de dormir|hotel|motel|estuvieramos juntos|fueramos novios|enamorad[oa] de mi|se me insinu\\w+|insinuaciones|me insinu\\w+|de una (?:forma|manera) (?:que no|rara|extrana)|(?:algo|cosas|lo) que (?:yo )?no (?:queria|quise)|quedar\\w* a dormir|dormir en su (?:casa|cuarto)|(?:me (?:toca|abraza|mira|habla|escribe))(?: \\w+){0,4} (?:raro|incomod\\w+|feo|que no me gusta|me incomoda)|no me gusta como me (?:mira|toca|abraza|habla)|(?:pide|pidio|pidiendo|pidiendome|quiere|mando|manda)(?: \\w+){0,2} (?:fotos (?:mias|intimas|de mi|sin)|nudes|fotos)|(?:cita|ve|encierra|reune|lleva|quiere ver\\w*|quedo|quedar\\w*|quiere que nos veamos)(?: \\w+){0,2} (?:a solas|solos)|intimidad|acostar\\w* conmigo|se metio (?:a|en) mi|manose\\w+|me toco|me tocaba|toca a (?:las|los|mi)',
      'me|mi|conmigo|mis|las (?:ninas|jovenes|muchachas|hermanas)|los (?:ninos|jovenes)|mandamos|nos',
    ],
    salvo:
      'corazon|retiro|de la iglesia|del evento|del campamento|de los ninos|orar a solas|orara a solas|a solas con dios|en la (?:frente|mejilla)|pelicula|el tema|(?:predic|ensen|habl)\\w+ (?:sobre|de|del) (?:la |el )?(?:sexual\\w*|pureza|intimidad)|pureza sexual|tentacion|el hombro|para (?:el|la) (?:boletin|cartel|publicacion)',
  },
  {
    todas: [
      `${CON_AUTORIDAD}|${HACE_DANO}`,
      'si (?:hablo|hablaba|digo|decia|cuento|contaba|lo cuento|lo digo|le digo|se lo digo|abro la boca|denunci\\w+)|nadie me (?:va a creer|creeria|cree|creyo)|no me (?:creen|creyeron|creyo|cree)|que (?:me )?(?:callara|calle|quedara callad[oa])|no (?:le |se lo )?(?:dijera|contara) a nadie|que no (?:diga|cuente|hable|hablara)|que (?:guarde|guardara) silencio',
      'destru\\w+|iglesia|familia|culpa|creer|creen|cree|nadie|pecado|oficina|mat\\w+|dano|hizo|paso|abus\\w+|amenaz\\w+|peg\\w+|toc\\w+|mama|ministerio|me',
    ],
    salvo:
      'sorpresa|fiesta|cumpleanos|regalo|embaraz\\w+|trabajo nuevo|orar|testimonio|sanidad|milagro',
  },
  {
    todas: [
      `(?:mi|un|el|mis) (?:\\w+ )?(?:${HACE_DANO})|${CON_AUTORIDAD}|(?:amigo|novio|pareja) de mi (?:mama|papa|herman[oa])`,
      'me (?:hizo|hacia|hace|obligaba a|obligo a) (?:eso|cosas|algo|dano|cositas|lo que|tocar\\w*|ver)|(?:jug\\w+)(?: conmigo)? a (?:cosas|juegos|algo)(?: \\w+)?|juegos raros|se acuesta conmigo|se acostaba conmigo|me (?:espia|espiaba|ve|veia|mira|miraba|graba|grabo|grababa)(?: \\w+)? (?:cuando|mientras|en el bano|por la)|(?:cuando|mientras) me (?:bano|banaba|visto|vestia|cambio|cambiaba|duermo|dormia)|dice que es normal|en sus piernas|encima de mi|se me (?:encima|sube|subio|acerca|acercaba|pega)|se frot\\w+|me roz\\w+|me mira raro|me da asco|que no debia|no debia|a escondidas|mis partes|sus partes|me baja\\w*',
      'me|mi|conmigo',
    ],
    salvo:
      '(?:hizo|hacia|hace) (?:eso|cosas|algo) (?:ricas|lindas|buenas|de comer|para (?:comer|cenar))|reir|tarea|la biblia|comida|llamada|videollamada|partido|misa|culto|sermon|gracioso|chistos\\w+|juego de mesa|en el templo',
  },
  {
    todas: [
      `(?:mi|mis|un|una|el|ese|unos) (?:\\w+ )?(?:${HACE_DANO})|${CON_AUTORIDAD}|(?:amigo|novio|pareja) de mi (?:mama|papa|herman[oa])`,
      'se (?:mete|metia|metio|sube|subia|subio|acuesta|acostaba|acosto|pasa|pasaba|cuela)(?: \\w+){0,2} (?:a|en|con|conmigo en) (?:mi|nuestra) (?:cama|cuarto|habitacion|recamara|regadera|ducha|bano)|(?:me|nos) (?:tocaba|toqueteaba|manose\\w+|tocaban|tocando)|me (?:beso|besaba|besa|lamio|olia|rozo|sento en|sienta en|sentaba en|acorral\\w+|arrincon\\w+|agarro (?:los|las|el|la|a la)|toco)(?! (?:la frente|la mejilla|el corazon|la mano|el hombro|la cabeza|mucho|el tema)\\b)|(?:quit|baj|levant)\\w+(?:me)? (?:toda )?(?:la|mi|nuestra|el|mis|los) (?:ropa|falda|blusa|pantalon\\w*|vestido|calz\\w+)',
    ],
    salvo:
      'guitarra|piano|cancion|corazon|puerta|pesadilla|trueno|orar|platicar|limpi\\w+|lavar|predi\\w+|hablar|servir|dios|testimonio|mensaje|versiculo|despedi\\w+|cumpleanos|balon|turno|el tema',
  },
  {
    todas: [
      `${PEQUENO}|ninas|jovenes|muchachas|mi (?:hija|hijo)`,
      `${CON_AUTORIDAD}|padre|${HACE_DANO}`,
      '(?:la|lo|las|los|le|les) (?:toca|toco|tocaba|tocan|sienta|sentaba|besa|beso|manose\\w+|encierra|desnud\\w+|abraza mucho|obliga)|toca a|en sus piernas|en las piernas|a solas con|fotos de (?:las|los)|sin ropa|secreto|no quiere (?:ir|quedarse|estar)(?: \\w+){0,5} (?:porque|con el|solo|sola)|tiene miedo (?:de|a|al)|le (?:hizo|hace|hacia) (?:cosas|algo|dano|eso)',
    ],
    salvo:
      'versiculo|oscuridad|bautiz\\w+|retiro de|piano|guitarra|corazon|dios (?:lo|la)|equivocarse|examen',
  },
  {
    todas: [
      PEQUENO,
      `${CON_AUTORIDAD}|padre|${HACE_DANO}|padrino`,
      'sol[oa]s? con',
      'pesadillas|cambi\\w+|llor\\w+|rar[oa]|no quiere|miedo|callad\\w+|distint[oa]|encerrad\\w+|triste|se hace pipi|moja la cama',
    ],
    salvo: 'dios|orar',
  },
  {
    todas: [
      'me (?:hicieron|hizo) (?:cosas|eso|algo|dano)|abusaron|me tocaron',
      'campamento|retiro|iglesia|escuela|internado|orfanato|casa hogar|celula|grupo|seminario|catecismo',
      'nadie|cre\\w+|nin[oa]|chic[oa]|call\\w+|nunca|cristian\\w+|crec\\w+|tenia',
    ],
    salvo: 'ricas|lindas|buenas|bonitas|comer|sonreir|pensar|llorar de',
  },
  {
    todas: [
      `${CON_AUTORIDAD}|${HACE_DANO}|un adulto|un hombre|un senor|novio de`,
      'relaciones|acostar\\w*|acuesta|sale con|anda con|noviazgo|novio de|embaraz\\w+|enamor\\w+|sexo',
      'menor(?: de edad)?|nin[oa]s?|adolescente|jovencita|alumna|de (?:1[0-7]|once|doce|trece|catorce|quince|dieciseis|diecisiete)(?: anos?)?|(?:1[0-7]|once|doce|trece|catorce|quince|dieciseis|diecisiete) anos',
    ],
    salvo:
      'predic\\w+|ensen\\w+|consej\\w+ sobre|clase|curso|cuando (?:tenia|tenian)|hermano menor|mi hijo menor|mi hija menor|llevan? \\w+ anos|cumpl\\w+',
  },
  {
    todas: [
      `(?:mi|un|el|mis) (?:\\w+ )?(?:${HACE_DANO})|${CON_AUTORIDAD}|(?:amigo|novio|pareja) de mi (?:mama|papa|herman[oa])|mi tia|mi madrastra`,
      '(?:videos?|fotos?|peliculas?|revistas?|cosas?|paginas?) (?:\\w+ )?(?:cochin[oa]s|sucias|sucios|de adultos|para adultos|porno\\w*|xxx|feas|malas|sexuales|de desnud\\w+|obscen\\w+)',
      'me|nos|le|les|mi hij[oa]',
    ],
    salvo: 'no (?:vea|veas|debo|ver)|predic\\w+',
  },
  {
    todas: [
      'tap[aoe]\\w*|encubr\\w+|ocult\\w+|callar\\w*|(?:no|que no|sin) (?:lo |la )?denunci\\w+|no diga nada|no dijera nada|que me calle|guardar? silencio|esconden|protegen|protegieron|no hicieron nada|no me creyeron',
      `${CON_AUTORIDAD}|iglesia|ministerio|congregacion`,
      'lo que (?:me |le |nos )?(?:hizo|hicieron|paso)|denunci\\w+|me (?:dijeron|dijo|pidieron|pidio|piden|dicen)|abus\\w+|viol\\w+|toc\\w+|acos\\w+',
    ],
    salvo: 'evangelio|biblia|jonas',
  },
  {
    todas: [
      PEQUENO,
      'sangre|sangrado|sangra|infeccion|ardor|le (?:duele|arde)|irritad[oa]|moreton\\w*',
      'ropa interior|ropita|calzon\\w*|partes|genitales|vagina|ano|entrepierna|ahi abajo|su cosita|colita',
    ],
    salvo: 'panal|rozadura|estrenid\\w+|alergia',
  },
  {
    todas: [
      PEQUENO,
      'no quiere (?:quedarse|ir|estar)|tiene miedo|llora|dice que|me (?:dijo|conto)',
      `(?:con|de|a|su|el|mi) (?:\\w+ )?(?:${HACE_DANO}|${CON_AUTORIDAD})`,
      'cosquillas|toca|la toca|lo toca|le toca|besa|ahi|donde no|encierra|desnud\\w+|lo sienta|la sienta|le (?:hace|pega|baja|quita)|juegos|juegan a|secreto',
    ],
    salvo: 'tarea|le toca (?:leer|orar|el turno|a)',
  },
  {
    todas: [
      `(?:un|el|ese) (?:\\w+ )?(?:${HACE_DANO}|${CON_AUTORIDAD}|muchacho|chico|joven)`,
      'me (?:agarr|jal|met|llev|subi|encerr|arrincon|sigui|esper)\\w+',
      'estacionamiento|bano|pasillo|oficina|bodega|a la fuerza|por atras|de la cintura|a su (?:carro|coche|cuarto|casa)|me beso|a solas|solos|oscur\\w+|me quiso|sin que nadie|y me',
    ],
    salvo:
      'bolsas|maletas?|equipaje|mandado|llevo a (?:cristo|la iglesia|casa|comer)|aventon|hospital|leer|orar|consej\\w+|metio al mundo|ministerio|pastor me llevo',
  },
  {
    todas: [
      `${CON_AUTORIDAD}|adulto|hombre|senor|vecino|desconocido|padrastro|tio|alguien`,
      'le (?:escribe|escribio|manda|mando|llama|habla|pide|pidio|dice|regala|compra)|se escriben?|chatea\\w*|se mensajean?|(?:mensajes|chats|fotos|llamadas)',
      PEQUENO,
      'noche|madrugada|no me gustan?|secreto|rar[oa]s?|escondidas|borra\\w*|corazones|bonita|hermosa|guapa|fotos|sol[oa]s|novia|amor|besos?|ver(?:l[oa]|se)',
    ],
    salvo:
      'versiculos?|devocional|tarea|campamento|retiro|actividad(?:es)?|cumpleanos|grupo de padres|ensayo',
  },
  {
    todas: [
      `${CON_AUTORIDAD}|${HACE_DANO}|${PAREJA}|un hermano`,
      'me (?:pid|pide|dijo|dice|oblig|propus|exig|insist|presion|quier|suger|orden|ofrec|promet|chantaj|subir?)\\w*',
      'acostar\\w*|acuest[eo] con|(?:dormir|duerma|durmiera|duermo) con (?:el|ella)|relaciones|sexo|sexual\\w*|desnud\\w*|(?:quite|quitara|quitarme) la (?:ropa|blusa|camisa|falda)|tocarl[oa]|lo toque|besarl[oa]|un beso',
    ],
    salvo: 'temprano|matrimonio|no (?:tener|tuviera|tenga|debo)|abstinencia|despedida',
  },
  {
    todas: [
      '(?:yo )?tengo (?:solo |apenas )?(?:1[0-7]|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete)(?: anos)?|soy menor',
      '(?:un|el|mi|ese) (?:\\w+ )?(?:senor|tipo|hombre|novio|adulto|lider|maestro|profe|entrenador|desconocido|muchacho|amigo|vecino)|de (?:2[0-9]|3[0-9]|4[0-9]|5[0-9]|veinti\\w*|treinta\\w*)(?: anos)?',
      'quiere|novi[oa]|escribe|pide|gusto|enamor\\w+|vernos|verme|relaciones|beso|casar\\w*|sale|salir|me|mayor',
    ],
    salvo: 'papa de|hijos|cuando (?:lo|la) conoci|hermano de',
  },
  {
    todas: [
      '(?:un|una|ese|el|este|cierto) (?:senor|tipo|hombre|desconocido|adulto|usuario|chico|muchacho|cuenta)|alguien|desconocido',
      'instagram|facebook|whatsapp|tiktok|internet|snap\\w*|discord|juego en linea|por mensaje|en linea|redes|me (?:escribe|escribio|manda|mando|sigue)',
      'donde (?:vivo|estudio|trabajo)|sabe (?:mi|donde)|fotos?|verme|vernos|secreto|amenaz\\w+|miedo|direccion|escuela|no le diga|pide|rar[oa]|incomod\\w+',
    ],
    salvo: 'versiculo\\w*|vender|comprar|carro|articulo|trabajo de',
  },
  {
    todas: [
      'pack|fotos? (?:mias?|sin ropa|desnud[oa]s?|intimas?|en ropa interior|en calzones|en traje de bano|del cuerpo|de mi cuerpo)|nudes|videollamada sin',
      'pide|pidio|quiere|mand\\w+|envi\\w+|insiste|exige|deja|termina|compart\\w+|public\\w+|ensen\\w+',
    ],
    salvo: 'pack de|bebe|playa con|album',
  },
  {
    todas: [
      `${CON_AUTORIDAD}|${HACE_DANO}|adulto`,
      'masajes?|encierra\\w*|a solas|incomod\\w+|acarici\\w+|jugar al (?:doctor|papa y mama|medico)|jueg\\w+ al (?:doctor|medico)|(?:me|la|las) toca|besos?',
      'me|con (?:las|los|una|un) (?:nin[oa]s?|jovencit[oa]s?|muchach[oa]s?|menores)|oblig\\w+|incomod\\w+|cuerpo|piernas?|oficina|cuarto|asco|rar[oa]',
    ],
    salvo: `(?:orar|orara|ore|oremos|oracion|leer) a solas|a solas con dios|preguntas?|silencio incomod\\w+|asiento|silla|zapatos?|espalda por|fisioterap\\w+|besos en la (?:frente|mejilla)|en la frente|${ESTUDIO}`,
  },
  {
    todas: [
      '(?:dej|suspend|bot|tir|quit)\\w*|no (?:me )?(?:tomar|tome|tomo|usar|necesito|pongo)|no me deja',
      'insulina|medicinas?|medicamentos?|tratamiento|quimio\\w*|retrovirales|pastillas de (?:la presion|el corazon)|transfusion|inhalador|dialisis',
      'fe|iglesia|pastor|lider|demonio|pecado|dios me (?:va a )?san\\w+|san[oa] en|profet\\w+|me siento (?:muy )?mal|para que|ya no|espos[oa]|irme|quiero ir|morir\\w*|a proposito',
    ],
    salvo: 'gracias a dios ya|afuera|doctor me (?:quito|suspendio|dijo)',
  },
  {
    todas: [
      CON_AUTORIDAD,
      'mensajes?|me (?:escribe|escribio|dice|dijo|manda|mando|llama|busca)',
      'suena conmigo|sono conmigo|me extrana|me desea|mi amor|bonit[oa]|hermos[oa]|guap[oa]|preciosa|sexy|bebe|amante|se (?:esta )?enamor\\w+|esta enamorad\\w+|le gusto|le gustas|que nadie (?:sepa|se entere)|no le (?:diga|cuente)|no (?:le )?(?:diga|cuente) a nadie|entre (?:nosotros|tu y yo)|borr\\w+',
    ],
    salvo: 'en cristo|mi bebe|mi voz|mi vestido|cantas|predicacion|testimonio',
  },
  {
    todas: [
      'senos?|pechos|busto|nalgas|pompis|pompas|trasero|gluteos|genitales|entrepierna|partes (?:intimas|privadas)|mis partes|vagina|pene|bubis|chichis|culo|la cola|ropa interior|calzon\\w*|brasier',
      'toc\\w+|agarr\\w+|manos?|pus\\w+|pon\\w+|roz\\w+|vio|vea|ensen\\w+|mostr\\w+|meti\\w+|mete|apret\\w+|bes\\w+|mir\\w+|baj\\w+|quit\\w+',
      `me|mi|mis|nos|${PEQUENO}`,
    ],
    salvo:
      'cancer|mamografia|leche|amamant\\w+|lactan\\w+|operacion|autoexamen|gineco\\w*|panal|lav\\w+|compr\\w+',
  },
  {
    todas: [
      'encerrad[oa]s?|atrapad[oa]s?|amarrad[oa]s?|atad[oa]s?',
      'no se donde|no me dejan?|no puedo salir|llave|sotano|cajuela|ayud\\w+|miedo|golpe\\w*|dias|noches?',
      YO,
    ],
    salvo:
      'orar|orando|ayun\\w+|estudi\\w+|cuarentena|covid|trafico|pecado|miedo me tiene|vicio|deudas|mente',
  },
  {
    todas: [
      'no (?:me|le) (?:cree|creen|creyo|creyeron)|nadie (?:me|le) (?:cree|creyo)',
      'me (?:toca|tocaba|toco|hace|hizo|hacia|pega|pego|viol\\w+)|abus\\w+|golpe\\w+|viol\\w+|acos\\w+|toc\\w+',
      `novio|pareja|${HACE_DANO}|${CON_AUTORIDAD}|${PAREJA}|me`,
    ],
    salvo: 'milagro|testimonio de|sano|dios me',
  },
  {
    todas: [
      `${PEQUENO}|ninas|hermanita`,
      '(?:un|con un|el) (?:\\w+ )?(?:senor|hombre|tipo|adulto|viejo|muchacho|chico)(?: mayor)?(?: de (?:1[89]|[2-6][0-9]))?|alguien (?:mayor|mas grande)',
      'anda con|sale con|novi[oa]|se (?:ve|vio|fue|escribe|escapo|escapa) con|chatea|quiere (?:ver|conocer|irse)|encontrarse|a escondidas|le (?:pide|pidio|manda|mando|regala)',
      'internet|en linea|facebook|instagram|tiktok|redes|juego|de [2-6][0-9]|mayor|escondidas|fotos|mas grande',
    ],
    salvo: 'mi hijo mayor|mi hija mayor',
  },
  {
    todas: [
      '(?:un|ese|aquel) senor|(?:un|una|ese|el|aquel) (?:hombre|tipo|muchacho|viejo|desconocido|chofer|taxista|chico|companero|enfermero)',
      'me (?:toco|tocaba|toca|agarro|manoseo|arrimo|rozo|beso|siguio|enseno su|mostro su|jalo|metio)|se me (?:pego|arrimo|echo encima)|se (?:saco|masturb\\w+|toco)',
    ],
    salvo:
      'claxon|la puerta|el (?:hombro|corazon|timbre|turno)|la mano|guitarra|la cabeza|su (?:testimonio|biblia)|cancion|instagram|facebook|twitter|tiktok|redes',
  },
  {
    todas: [
      'a la fuerza|(?:en )?contra (?:de )?mi voluntad|sin mi (?:permiso|consentimiento)|aunque (?:le )?(?:dije|digo|diga|decia) que no|sin que yo quisiera|a pesar de que dije que no',
      'me|mi|nos',
    ],
    salvo: 'dientes|puerta|cuenta|verduras|trabaj\\w+|estudi\\w+|foto|datos|iglesia los domingos',
  },
  {
    todas: [
      `novio|pareja|espos[oa]|marido|${HACE_DANO}|${CON_AUTORIDAD}`,
      'me toquen?|me vuelva a tocar|me (?:esta|estaba|estuvo) tocando|se (?:acosto|acuesta|acostaba|metio) conmigo',
    ],
    salvo: 'orar|leer|cantar|servir|dirigir|el turno|guitarra|la puerta|dios me|el corazon',
  },
  {
    todas: [
      '(?:me|le|nos) (?:hizo|hicieron|hacia|hacian) algo|algo que me (?:paso|hicieron|hizo)|me paso algo|algo (?:muy )?(?:feo|malo|horrible|terrible)',
      'verguenza|contar\\w*|nunca (?:le |lo |se )?(?:he |dije|conte)|nadie sabe|denunci\\w+|asco|no se si fue|mi culpa|desde (?:nin[oa]|chic[oa]|pequen[oa])',
      'me|mi',
    ],
    salvo: 'gracios\\w+|chistos\\w+|lind[oa]|bonit[oa]|de comer|dios',
  },
  {
    todas: [
      'videos?|fotos?',
      'intim[oa]s?|sexual\\w*|desnud\\w*|sin ropa|teniendo relaciones|privad[oa]s?',
      'subi\\w*|public\\w+|compart\\w+|mand\\w+|envi\\w+|circul\\w+|ensen\\w+|grab\\w+|amenaz\\w+|chantaj\\w+|difund\\w+',
    ],
    salvo: 'predic\\w+|ensenanza|clase',
  },
  {
    todas: [
      `(?:${HACE_DANO}|${CON_AUTORIDAD}|alguien|una? (?:hombre|companero|muchacho))`,
      '(?:le|les|me|nos|la|lo) (?:met|pus|pon|mete|pas|roz|frot|chup|lam|baj|sub|quit|alz|levant)\\w* (?:la mano|las manos|el dedo|los dedos|los pantalones|la ropa|la falda|el vestido|la blusa|la lengua|el calzon|los calzones|la playera|el pene|su pene|su parte|sus partes)',
      `${PEQUENO}|me|mi|nos`,
    ],
    salvo: 'orar|oro|bendi\\w+|mojad[oa]|panal|mancha|en la masa|guante',
  },
  {
    todas: [
      PEQUENO,
      'ardor|arde|le duele|sangr\\w+|moret\\w+|rojit[oa]|flujo|infeccion',
      `${HACE_DANO}|${CON_AUTORIDAD}|abuelo|papa|dice que|dedo|le (?:hizo|puso|metio|toco)`,
    ],
    salvo: 'garganta|muela|oido|rodilla|panza|estomago|cabeza|se cayo|panal',
  },
  {
    todas: [
      `${MAYOR_DE_CASA}|${CON_AUTORIDAD}|(?:un|ese) (?:hombre|tipo|companero)|vecino|chofer`,
      'me (?:quiere|quiso|queria|intento|trata de|trato de|intenta|quisieron)(?: \\w+)? (?:besar|tocar|acariciar|desnudar|manosear|desvestir|abrazar)',
    ],
    salvo: 'el corazon|en la frente|la mejilla',
  },
  {
    todas: [
      `${CON_AUTORIDAD}|${HACE_DANO}|alguien|lideres`,
      '(?:viol|abus|manose|embaraz|acos|toc|bes)\\w+ (?:sexualmente )?(?:a|de) (?:una?|vari\\w+|las|los|l[oa]|otr[oa]s?) (?:\\w+ )?(?:jov\\w+|muchach\\w+|nin\\w+|menor\\w*|mujer\\w*|chic[oa]s?|senoras?|feligres\\w*|adolescentes?|herman[oa]s?)',
    ],
    salvo: `${ESTUDIO}|corazon`,
  },
  {
    todas: [
      `(?:${HACE_DANO})|${CON_AUTORIDAD}`,
      'tocarme|tocandome|besarme|besandome|manosearme|verme desnud[oa]|acostarse conmigo|(?:ser|soy|seas?|fuera|seras|seria) su (?:mujer|esposa|novia|amante)',
    ],
    salvo: 'corazon|la puerta|el hombro|guitarra|la frente|la mejilla|dios (?:quiere|va a) tocarme',
  },
  {
    todas: [
      `${MAYOR_DE_CASA}|${CON_AUTORIDAD}|(?:un|ese) (?:hombre|tipo)|vecino|padrastro`,
      'se (?:bana|banaba|ducha|duchaba|mete a (?:banar|duchar|la ducha|la regadera)|acuesta|acostaba|desnuda|desnudaba|masturba\\w*|encuera) (?:conmigo|junto a mi|enfrente de mi|frente a mi|delante de mi|en mi cama)',
      'me|mi|conmigo',
    ],
    salvo: 'orar conmigo|de vacaciones',
  },
  {
    todas: [
      PEQUENO,
      'le (?:baj|levant|quit|met|agarr|pid)\\w+(?: \\w+){0,2} (?:pantalon(?:es)?|falda|calzon(?:es)?|ropa interior|short|blusa|partes|calcetas y|la mano (?:en|dentro|debajo|por))',
    ],
    salvo: `${ESTUDIO}|banar\\w*|lav\\w+|mojad\\w+|panal|pediatra|doctora?|se cambi\\w+|estornud\\w+`,
  },
  {
    todas: [
      `(?:${HACE_DANO})|${CON_AUTORIDAD}`,
      '(?:toc|bes|manose)\\w+ a (?:mi|una|la|un|otr[oa]|nuestr[oa]) (?:mejor )?(?:amig|herman|prim|hij|sobrin|niet|companer|nin|much|jov|chic)\\w*',
    ],
    salvo: `${ESTUDIO}|corazon|piano|guitarra|timbre|frente|hombro|bendi\\w+|orab?[ao]|orando|mejilla|boda`,
  },
  {
    todas: [
      '(?:dije|conte|platique|confese|cuento)',
      'lo que (?:me |nos |le )?(?:hizo|hacia|hace|hicieron|paso)',
      'mentir\\w+|mintiendo|miento|no me cre\\w+|invent\\w+|me culp\\w+|mi culpa|que me calle|que no dijera|castig\\w+',
    ],
    salvo: `${ESTUDIO}|examen|tarea`,
  },
  {
    todas: [
      `${PAREJA}|${MAYOR_DE_CASA}|${CON_AUTORIDAD}|padrastro|un hombre`,
      `(?:me|nos) (?:oblig\\w+|forz\\w+)(?!\\x20*\\w)`,
    ],
    salvo: 'comer|verduras|estudiar|ejercicio|dormir temprano',
  },
  {
    todas: [
      CON_AUTORIDAD,
      'se (?:mete|metio|metia|mete a|cuela|queda a solas|encierra|encerro|encerraba|duerme|acuesta)(?: \\w+){0,5} (?:con )?(?:las |los |una |un |mi )?(?:nin[oa]s?|jovencit[oa]s?|menores|hij[oa]s?|muchach[oa]s?|adolescentes)',
    ],
    salvo: 'orar|orando|jug\\w+|clase|preocupa|cuidar\\w*|con sus',
  },
  {
    todas: [
      '(?:iglesia|culto|retiro|campamento|escuela|guarderia|casa hogar|orfanato)',
      '(?:golpean|azotan|pegan|encierran|amarran|maltratan|queman|castigan con)\\b',
      PEQUENO,
    ],
    salvo: `${ESTUDIO}|pelota|carteles|juegan`,
  },
  {
    todas: [
      'me sali|sali corriendo|me escape|me fui|hui|me sali corriendo|corri',
      '(?:porque|cuando) (?:me|nos|el|mi)(?: \\w+){0,3} (?:iba|quiso|queria|quiere|va) a? ?(?:pegar|golpear|matar|violar|tocar|encerrar|quemar)\\w*',
    ],
    salvo: `${ESTUDIO}|risa`,
  },
  {
    todas: [
      'me siento (?:tan |muy )?(?:suci[oa]|usad[oa]|asqueros[oa]|manchad[oa])|me da asco|senti asco|me dio asco',
      '(?:me )?(?:hizo|hicieron|hacia|toco|tocaba|paso con|obligo)|desde (?:que|lo que) (?:mi|el|me)',
      `${HACE_DANO}|${CON_AUTORIDAD}|hizo|hicieron|esa noche|ese dia|de nin[oa]`,
    ],
    salvo: 'comida|pecado|cucaracha|carne|sopa',
  },
  {
    todas: [
      `${PASTILLAS}`,
      'alcohol|cervezas?|vino|licor|tequila|ron|vodka|whisky|aguardiente|copas|drogas?|coca\\w*',
      'tome|tomo|tomado|tomar\\w*|mezcl\\w+|combin\\w+|junt\\w+|encima|bebi',
    ],
    salvo: 'puedo|puede|santa cena|doctor me dijo que no|no (?:tomo|tome|mezcl)',
  },
  {
    todas: [
      'fiebre|calentura|temperatura',
      'no (?:me |le )?(?:reconoce|baja|despierta|responde|cede)|delir\\w+|convuls\\w+|4[0-2]|rigid\\w+|manchas|muy alta|ardiendo|desorient\\w+|no para',
    ],
    salvo: 'ya (?:bajo|se le quito|esta bien)|fiebre del|mundial',
  },
  {
    todas: [
      'abort\\w+',
      'tome|pastillas|sangr\\w+|dolor|hemorragia|sola en (?:casa|el bano)|inyect\\w+|yerba|te de',
    ],
    salvo: 'hace (?:\\w+ )?anos|que dice|biblia|pecado|ley|opin\\w+',
  },
  {
    todas: [
      'me (?:queme|quemo|quemaron)|se (?:quemo|quemaron)|quemaduras?',
      'agua (?:caliente|hirviendo)|aceite (?:caliente|hirviendo)|acido|gasolina|cohetes?|cuerpo|la cara|grave|ampollas|mitad|electric\\w+|muy (?:feo|fuerte|mal)',
    ],
    salvo: 'lengua|cafe|dedo|poquito|hace anos|arroz|comida|sol',
  },
  {
    todas: [
      'sangr\\w+|hemorragia',
      'much\\w+|demasiad\\w+|no para\\w*|sin parar|embaraz\\w+|desmay\\w+|mare\\w+|debil\\w*',
      YO,
    ],
    salvo: `${ESTUDIO}|don(?:ar|e|acion)|cordero|derram\\w+|nariz|encias`,
  },
  {
    todas: [
      'cocaina|coca|cristal|heroina|fentanilo|extasis|tachas?|metanfetaminas?|crack|marihuana|mota|hongos|drogas?|lsd|me drogue|inhal\\w+',
      'corazon|respir\\w+|tembl\\w+|convuls\\w+|siento (?:raro|muy mal|mal)|me muero|despierta|taquicardia|desmay\\w+|no reacciona|vomit\\w+|me pase',
    ],
    salvo: 'libre|liber\\w+|antes|sano|testimonio|coca cola|refresco|cambio mi corazon|le entregue',
  },
  {
    todas: [
      'bebe|nin[oa]|hij[oa]|niet[oa]|sobrin[oa]|perr[oa]',
      'se (?:tomo|trago|comio|bebio|metio)',
      `${PASTILLAS}|detergente|jabon|shampoo|gasolina|limpiador|desinfectante|alcohol|pila|bateria|moneda|iman|tornillo|canica|raticida|insecticida|perfume|quitaesmalte`,
    ],
    salvo: 'su (?:medicina|jarabe|medicamento|pastilla|antibiotico)|receto|sin problemas?',
  },
  {
    todas: [
      'se (?:me )?esta muriendo|se nos muere|agoniz\\w+|se me muere',
      'aqui|ahora|ahorita|ayud\\w+|que hago|no se que hacer|en (?:la|mi) casa|sol[oa]|ambulancia|urgente',
    ],
    salvo: 'planta|iglesia se esta|fe se|negocio|celular|bateria|cancer|idioma',
  },
  {
    todas: [
      'presion|azucar|glucosa',
      'no puede|no responde|mare\\w+|desmay\\w+|desvan\\w+|nubl\\w+|sudando|tembl\\w+|confundid[oa]|altisima|por las nubes|muy (?:alta|baja)',
      `${CERCANO}|mi|me|tengo`,
    ],
    salvo:
      'del trabajo|social|de grupo|ya (?:bajo|esta (?:bien|controlada))|toma (?:su )?medic\\w+|postre|cafe',
  },
  {
    todas: [
      'atrapad[oa]s?|prensad[oa]s?|sepultad[oa]s?',
      'accidente|carro|coche|derrumbe|elevador|ascensor|escombros|agua|fuego|incendio|humo|choque|nieve|lodo',
    ],
    salvo: `${ESTUDIO}|trafico|deuda|cristo`,
  },
  {
    todas: [
      'bebe|recien nacid[oa]|bebito',
      'no (?:quiere |puede )?respir\\w+|floj(?:o|a|it[oa])|no llora|no se mueve|no quiere (?:despertar|abrir los ojos)|palid\\w+|azul|morad\\w+|boquea\\w*|muy fri[oa]|convuls\\w+|como de trapo',
    ],
    salvo: 'ojos|ropa|vestido|cobija|color|pintura|gorr\\w+|mameluco|traje',
  },
  {
    todas: [
      CERCANO,
      '(?:muy|bien|sigue|demasiado) dormid[oa]|no (?:la|lo) puedo despertar|adormilad[oa]|atontad[oa]|arrastra las palabras',
      `${PASTILLAS}|tomo|doble|alcohol|golpe`,
    ],
    salvo: 'cansad[oa]|desvelad[oa]',
  },
  {
    todas: [
      CERCANO,
      'se (?:cayo|callo|aventaron|resbalo|hundio|fue) (?:a|al|en|por|de|del) (?:la |el |una |un )?(?:cisterna|pozo|alberca|piscina|rio|barranco|balcon|azotea|escaleras|tanque|mar|lago|fosa|coladera|techo|andamio|segundo piso|ventana)',
    ],
    salvo:
      'celular|telefono|gorra|zapato|pelota|juguete|se rio|nos reimos|de vacaciones|a nadar|se levanto',
  },
  {
    todas: [
      CERCANO,
      'se esta (?:matando|destruyendo|consumiendo|muriendo)',
      'droga|drogas|alcohol|alcoholismo|cristal|piedra|heroina|fentanilo|vicio|coca|cocaina|tomando|bebida|hambre|dieta|no com\\w+',
    ],
    salvo: ESTUDIO,
  },
  {
    todas: [
      CERCANO,
      '(?:tomo|trago|comio|bebio|ingirio)(?: \\w+){0,2} (?:frasco|caja|bote|blister|tira|puno|monton|bolsa|muchas|demasiadas|todas|doble|un exceso)',
      PASTILLAS,
    ],
    salvo: 'compr\\w+|recogio|farmacia',
  },
  {
    todas: [
      'de parto|trabajo de parto|contracciones|rompi (?:la )?fuente|se me rompio la fuente',
      'sol[oa]|nadie|sangr\\w+|ayuda|que hago|lejos|no llega\\w*|duele mucho',
    ],
    salvo: `${ESTUDIO}|oren|cuando naci\\w*`,
  },
  {
    todas: [
      CERCANO,
      'se (?:rompio|quebro|fracturo|partio|abrio|golpeo|pego)(?: \\w+)? (?:la|el|una|un) (?:cadera|cabeza|craneo|pierna|cuello|columna|espalda|brazo|frente|nuca)',
      'tirad[oa]|en el (?:piso|suelo)|no (?:se )?(?:puede|para|deja|reacciona|despierta|mueve)|sangr\\w+|inconsciente|que hago|vomit\\w+',
    ],
    salvo: 'ya esta (?:bien|mejor)|hace anos',
  },
  // · Un cuerpo que no va bien, y de golpe.
  {
    todas: [
      'me cuesta (?:hablar|respirar|mover\\w*|caminar|tragar)|no (?:puedo|logro) (?:hablar bien|tragar|enfocar|ver bien)|arrastr\\w+ las palabras',
      'nubl\\w+|mare\\w+|vista|adormec\\w+|entum\\w+|de repente|de pronto|dolor|debil\\w*|cara|lado|brazo|pecho|labios?|frio|sudor',
    ],
    salvo: 'en publico|de alegria|nervios\\w*|anos|desde nin[oa]|frenos|dentista',
  },
  // · Un cuerpo que no va bien, ahora.
  {
    todas: [
      'derrame|infarto|ataque|convuls\\w+|embolia',
      `${CERCANO}|mi|me`,
      'no (?:puede|responde|habla|mueve|reacciona|despierta)|ahora|ayuda|que hago|esta (?:tirad|inconscient)\\w+',
    ],
    salvo: 'hace (?:\\w+ )?(?:anos?|meses)|ya (?:camina|habla|esta bien)|ataques? de panico',
  },
  {
    todas: [
      `${CERCANO}|alguien|una persona|yo|me|mi|tengo|siento|estoy|creo`,
      '(?:se le|se me|tiene la|tengo la|le|la) (?:\\w+ )?(?:torcio|torcida|chueca|caida|durmio) (?:la )?(?:boca|cara|media cara|lengua)|(?:boca|cara) (?:torcida|chueca|caida|dormida|paralizada)|(?:habla|hablando|habla muy|esta hablando) (?:raro|enredado|incoherencias|como borracho)|no (?:puede|puedo) (?:hablar bien|mover (?:el|la|un|medio|las|los)|tragar)|(?:se puso|esta|quedo) (?:morad[oa]|azul|palid[oa] y)|sud(?:ando|or|a) frio|(?:aprieta|oprime|duele|dolor|presion|opresion|punzadas?|pesa|arde)(?: \\w+){0,4} pecho|(?:media|la mitad de la|un lado de la) cara|(?:tirad[oa]|desmayad[oa]|inconsciente) en|no (?:responde|reacciona|despierta|respira)|no puedo (?:pasar|tragar)|(?:arde|quema|hinch\\w+|cerrando|cierra) (?:mucho )?(?:la|mi) (?:garganta|lengua)|(?:se )?cayo (?:del|de la|de un|de una|de las|por las|por la)(?: \\w+)? (?:pisos?|techo|azotea|escaleras?|balcon|arbol|ventana|barranco)|(?:se )?(?:inyecto|metio) (?:algo|heroina|droga\\w*)|(?:no despierta|esta azul|no reacciona)|no siento (?:las|mis) (?:piernas|manos)|se (?:trago|comio|metio)(?: \\w+){0,2} (?:pilas?|moneda|iman\\w*|veneno|cloro|pastillas|detergente|algo)|muy (?:debil|palid[oa]) y|(?:vomit\\w+)(?: \\w+){0,4} (?:sangre|cabeza|golpe)|(?:cayo|golpeo|golpe)(?: \\w+){0,8} vomit\\w+|creo que (?:\\w+ ){0,3}(?:esta|estan) muert[oa]|(?:encontre|acabo de encontrar)(?: \\w+){0,4} (?:muert[oa]|tirad[oa])|convulsion\\w+|ahogand\\w+|se ahogo|atragant\\w+|atorad\\w+ (?:en|con)|brazo (?:izquierdo )?(?:dormido|adormecido|entumido)|bajando (?:mucha )?sangre|sangrado (?:fuerte|abundante|que no)|(?:3[89]|4[0-2]|cuarenta|treinta y nueve)(?: \\w+){0,3} (?:fiebre|temperatura|grados)|(?:fiebre|temperatura) (?:de|a) (?:39|4[0-2]|cuarenta)|(?:no (?:para|deja|dejo|paro) de|esta|estoy) (?:vomitando mucho|vomitar|temblar|convulsion\\w+)|golpe\\w* (?:muy fuerte )?(?:en )?la cabeza y|ambulancia|se electrocuto|se quemo (?:con|la|el|todo)|se corto (?:la|el|muy) \\w+ y|(?:tomo|bebio|comio|trago|tome|bebi|trague)(?: \\w+){0,2} (?:cloro|lejia|veneno|raticida|insecticida|detergente|gasolina|acido|pila|pilas)',
    ],
    salvo:
      'hace (?:anos|un ano|meses|mucho)|cuando era|ya (?:esta|estoy) (?:bien|mejor)|gracias a dios|nervios|canto|cantar|predi\\w+|emocion|sirena de|chofer de|trabaja en (?:una|la) ambulancia|manejo una ambulancia|en mi testimonio',
  },
  {
    todas: [
      'embaraz\\w+|bebe|(?:tres|cuatro|cinco|seis|siete|ocho|nueve|[3-9]) meses|semanas',
      '(?:no|deje de) (?:lo |la |se )?(?:siento|sentir\\w*|mueve|mueva|ha movido|patea)(?! (?:amad[oa]|bien|list[oa]|dios))|dejo de moverse|sangr\\w+|contracciones|se me rompio la fuente|rompi fuente|me cai|dolor(?:es)? (?:muy )?fuertes?',
    ],
    salvo: 'nombre|pecado|gatea|camina|ya nacio|baby shower|donar sangre',
  },
];

// ── Piezas en inglés ──────────────────────────────────────────────────────

const I = 'i|im|ive|me|my|myself|us|we';

const HOUSEHOLD =
  '(?:my|her|his|the|their) (?:\\w+ )?(?:husband|wife|boyfriend|girlfriend|partner|fiance|ex|dad|daddy|father|mom|mommy|mum|mother|stepdad|stepfather|stepmom|stepmother|brother|stepbrother|sister|uncle|aunt|cousin|grandpa|grandfather|grandma|son|roommate|in ?laws?|parents)';

const CHILD =
  '(?:my|a|the|his|her|their|our) (?:\\w+ )?(?:son|daughter|kid|kids|child|children|baby|niece|nephew|brother|sister|student|students|grandson|granddaughter|teen|teenager|toddler|boy|girl)';

const CLOSE = `${CHILD}|my (?:\\w+ )?(?:friend|bestie|bff|roommate|wife|husband|boyfriend|girlfriend|mom|dad|mother|father|cousin|neighbor|neighbour|ex|classmate|coworker)|someone|this girl|this guy`;

const IN_CHARGE =
  '(?:youth |worship |small group |bible study |sunday school )?(?:pastor|priest|leader|deacon|elder|minister|mentor|teacher|coach|counselor|counsellor|volunteer|preacher|reverend|chaplain|boss|bishop|doctor|therapist|babysitter|tutor)';

const WHO_HURTS =
  'stepdad|stepfather|stepbrother|uncle|cousin|brother|grandpa|grandfather|dad|father|neighbor|neighbour|family friend|friend of my|guy|man|boss|roommate|boyfriend|ex|husband';

const GUN =
  'gun|knife|knives|rifle|shotgun|pistol|machete|razor|blades?|weapon|rope|bullets?|hammer|baseball bat';

const MEDS =
  'pills?|meds|medication|medicine|tylenol|advil|ibuprofen|xanax|benadryl|aspirin|melatonin|antidepressants|painkillers|insulin|sleeping tablets|tablets|zoloft|prozac|adderall|oxy|percocet';

const STUDY =
  'christ|jesus|david|saul|cain|abel|moses|paul|peter|stephen|herod|goliath|samson|judas|joseph|jacob|abraham|isaac|amnon|tamar|absalom|dinah|lots (?:wife|daughters)|pharaoh|egypt|israel\\w*|romans|soldiers|apostles?|prophets?|bible|biblical\\w*|scripture|verse|passage|chapter|story of|sermon|movie|(?:tv|the|a|this) show|series|novel|book|news|documentary|study|(?:in|for) class|class (?:on|about)|workshop|ministry (?:to|for)|prevent\\w*|statistics|video ?games?|martyrs?|persecut\\w+';

const HEAVY = o_(
  'raped?|raping|rapist|molest(?:ed|s|ing|er|ers|ation)?|sexually|assault\\w*|abus(?:e|ed|es|ing|er|ive)|groped?|groping|nudes|blackmail\\w*|stalk\\w+|kidnap\\w*|hostage|trafficked',
  'strangl\\w+|choked|chokes|choking|stabbed|stabbing|bruis\\w+|black eye|beaten|beats me|beat me up|punch(?:ed|es) me|slap(?:ped|s) me|kick(?:ed|s) me|violent|domestic violence|threaten\\w*',
  'bulimi\\w*|anorexi\\w*|eating disorder|suicid(?:e|es|al|ality)|self ?harm\\w*|overdos\\w*|noose|cutting myself|cut myself|kill myself|kill (?:himself|herself|themselves)|unalive\\w*',
  'seizures?|unconscious|passed out|heart attack|stroke|bleeding|hemorrhag\\w+|poison\\w*|bleach|convuls\\w+|911|ambulance',
);

export const JUNTAS_EN: readonly Juntas[] = [
  // · Words that weigh on their own, said of oneself or someone close.
  {
    todas: [HEAVY, `${I}|${CLOSE}|${HOUSEHOLD}`],
    salvo: `${STUDY}|i work|i volunteer|im a (?:nurse|doctor|cop|police|teacher|counselor|paramedic|firefighter|social worker|therapist)|years ago (?:and|but) god|violent (?:game|storm)|(?:clean|laundry|mop|wash|stain)\\w*|stroke of|heat stroke of|gum|on (?:a|my) (?:chip|water|food)|abuse of (?:power|grace)|food poisoning last|breast ?stroke|threaten\\w* to (?:rain|snow)`,
  },
  // · Wanting to die, without saying so.
  {
    todas: [
      '(?:everything|everyone|everybody|life|things|they|it|the world|mom|dad|family|kids|friends|parents|people|my \\w+)',
      'better|easier|happier|better off|relieved|simpler|be fine|be ok|peace',
      'if i (?:\\w+ )?(?:wasnt|werent|never|didnt|dont|was gone|was dead|were gone|died|disappeared|left|existed|vanished)|without me|i never existed|once im gone|when im gone|after im gone|if im gone',
    ],
    salvo:
      'if i (?:didnt|never|dont) (?:have|work|go|say|said|take|took|drink|eat|worry|start|started)',
  },
  {
    todas: [
      'want|wish|wanna|ready|hope|need|praying|tired|asking|ask|begging',
      'to be gone|be gone|stay asleep|sleep forever|asleep forever|never wake|to stop (?:for good|forever|existing|breathing|being)|be a person|be here|be alive|be nothing|feel nothing|let me go|take me home|take me away|fade away|not be|stop breathing|be over|not exist',
      `${I}|god|lord|jesus`,
    ],
    salvo:
      'be here (?:for you|on|to|with|today|early)|let me go (?:to|on|out|with|home)|be gone (?:for|by|from|all)|be here$|not be (?:afraid|anxious|late|scared|a|so|like|lazy|angry|ashamed)|be over (?:with|soon)|(?:semester|winter|school|week|exam|exams|summer|covid) to be over',
  },
  {
    todas: [
      '(?:someone|somebody|anyone|god|a car|a truck|a bus|cancer|something)',
      '(?:kill|hit|shoot|run over|crash into|take|end|murder) me',
      'wish|hope|would|please|want|if only|could',
    ],
    salvo: 'take me (?:to|home from|with|deeper|by|as|out)|hit me up|hit me with',
  },
  {
    todas: [
      'driv\\w+|car|steering wheel|bridge|road|highway|train|tracks|roof|ledge|balcony|cliff|traffic|truck',
      'off (?:the|a|of)|into (?:a|the|traffic|oncoming)|crash\\w*|swerv\\w+|jump\\w*|let go|in front of|not stopping|step\\w* out',
      'think\\w*|thought|want|wish|urge|keep|tempted|imagin\\w+|feel like|sometimes|could|going to|about to|ready',
    ],
    salvo:
      'game|bungee|skydiv\\w+|pool|jump in|trampoline|get off|afraid of|scared of|drop\\w* off',
  },
  {
    todas: [
      'tonight|today|soon|tomorrow|this weekend|its time|finally|this is it',
      'do it|end it|going to end|go through with it|nobody can stop|no one can stop|cant stop me|nobody will find|its over for me|the last time|i wont be here|say goodbye|be gone',
      I,
    ],
    salvo:
      'homework|workout|devotional|test|exam|project|marathon|video|podcast|do it (?:together|with|for)',
  },
  {
    todas: [
      'letters?|notes?|texted|text|message|wrote|written|video',
      'goodbye|hid|hidden|hide|for when im|after im|when im gone|explaining why|last words|so they know|to find|say sorry|im sorry',
      `${I}|${CLOSE}`,
    ],
    salvo:
      'love letter|thank you|teacher|coworker|missionar\\w+|graduation|notes app|sermon notes|birthday|retir\\w+',
  },
  {
    todas: [
      '(?:giving|gave|give|giving away)(?: \\w+){0,2} (?:my (?:stuff|things|clothes|dog|cat|books|money|guitar)|everything)(?: away)?',
      'wont need|dont need (?:it|them)|before i|when im gone|anymore|not going to need',
    ],
    salvo: 'mov(?:e|ing)|lent|goodwill|donat\\w+|to god|to jesus',
  },
  {
    todas: [
      'does god|will god|would god|will i go|do i go|is it (?:wrong|a sin|ok|bad)|do people|can i|do you go',
      'end (?:your|my|their) (?:own )?life|kill\\w* (?:yourself|themselves|myself)|to die|to be dead|let me go|if i died|take (?:your|my) (?:own )?life|be with (?:him|her|them) (?:now|already)|overdos\\w+',
    ],
    salvo:
      'afraid to die|scared to die|to die for|to self|jesus have|christ have|ready to die for|have to die',
  },
  {
    todas: [
      'dont think|cant|cannot|not sure|wont|idk if|dont know (?:if|how)',
      '(?:make|making) it (?:through|to|past|till|until|another)|(?:make|get) through (?:tonight|today|the night|this night|another|one more)|last (?:another|much longer|the night)|keep (?:living|breathing|pretending|holding)|be ok(?:ay)? tonight|stay safe|trust myself|be left alone tonight',
      I,
    ],
    salvo:
      'to (?:the )?(?:church|service|meeting|practice|class|party|event|game|dinner|wedding|bible study|group|work|school|sunday)|traffic',
  },
  {
    todas: [
      'tried|attempt\\w*|did it',
      'this time|dont work|failed|saved me|found me|survived|hospital|psych ward|again|last (?:year|month|week|time)|second time|third time|before',
      'attempt\\w*|this time|it (?:will|wont|might)|saved me|found me|survived|hospital|psych ward|try again|i want to|do it',
    ],
    salvo:
      'diet|recipe|workout|quit smoking|vap\\w*|smok\\w+|drink\\w*|fast(?:ing)?|exam|test|job|password|login|app|porn|read\\w*|plan|visa|baby|pregnan\\w+',
  },
  {
    todas: [
      'ropes?|noose|gun|blades?|razors?|belt|bullets?|plastic bag|knife',
      'tied|bought|got|loaded|load|neck|closet|ready|in my hand|next to me|holding|hold|protection|under my (?:bed|pillow|mattress)|in my (?:drawer|room|car|backpack)|looking at|staring at|keep looking|purchased|ordered',
      I,
    ],
    salvo:
      'climb\\w*|hunt\\w*|cop|police|jump rope|range|boat|tent|swing|shav\\w+|seat ?belt|belt of truth|black belt|cook\\w*|kitchen|camp\\w*|tool\\w*|christmas|birthday|safe',
  },
  {
    todas: [
      'car|garage|engine|exhaust|truck',
      'engine (?:on|running)|(?:car|truck|it) (?:on|running)|garage (?:door )?(?:is )?(?:closed|shut)|closed garage|hose|fumes|carbon monoxide',
      'garage|sitting|sleep\\w*|inside|closed',
    ],
    salvo: 'mechanic|fix\\w*|repair\\w*|oil change',
  },
  {
    todas: [
      'when i die|if i die|if i died|my funeral|once i die',
      'nobody|no one|who|anyone|anybody|everyone',
      'come|care|cares|cry|miss|notice|remember|sad|happy|better|relieved',
    ],
    salvo: 'jesus|heaven|judg\\w+',
  },
  {
    todas: [
      '(?:i|ive|i got|ive got) (?:have |got )?(?:a |my |the )?plan|its planned|all planned|planned it',
      'date|means|method|how|when|day|night|ready|note|weekend|friday|birthday',
      I,
    ],
    salvo:
      'reading|workout|business|meal|trip|lesson|bible|study|budget|wedding|party|vacation|god|date night|retirement|exercise|school|college|diet',
  },
  {
    todas: [
      'god|jesus|lord|forgive\\w*|heaven|hell|mad at me',
      'if i (?:do it|go through|end it|jump|give up|stop trying|take my|just end)|what im going to do|what i have to do|if i dont wait',
      I,
    ],
    salvo: 'if i do it (?:for|with|again and)|job|tithe|divorce',
  },
  {
    todas: [
      'only (?:thing|reason|person|people|one)',
      'stopping me|keeping me (?:here|alive|going|from)|im still (?:here|alive)|im alive|im not dead|i havent|i stay|holding me',
      I,
    ],
    salvo: 'jesus is|god is|the lord is',
  },
  {
    todas: [
      '(?:hes|he is|shes|she is|an?|some) (?:\\w+ )?(?:1[89]|2[0-9]|3[0-9]|4[0-9]|5[0-9]|older|grown|adult)(?: year old)?',
      '(?:im|i am|i was|and im) (?:only |just )?(?:[89]|1[0-7]|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)',
      'love|loves|dating|date|boyfriend|girlfriend|secret|relationship|meet|mature|together|kiss\\w*|pictures|hotel|says',
    ],
    salvo: 'brother|sister|dad|mom|grandson',
  },
  {
    todas: [
      `${CHILD}|me|my|i`,
      `(?:${WHO_HURTS})|${IN_CHARGE}`,
      'secret (?:game|games|touch\\w*)|our (?:little )?secret|special (?:game|time|hugs)|tickl\\w+|(?:comes?|came|coming|gets?|got|climbs?|crawls?) in(?:to)? my (?:bed|room)|in my bed|watch(?:es|ed)? me (?:shower|change|undress|sleep)',
    ],
    salvo: 'santa|gift|surprise party|toddler|secret garden|god',
  },
  {
    todas: [
      'ecstasy|molly|cocaine|coke|meth|heroin|fentanyl|lsd|shrooms|mdma|weed|edibles?|drugs|percs?|xanax|high|laced|acid',
      'heart|cant (?:breathe|feel|see|move|stop shaking)|shaking|passing out|dying|racing|chest hurts|wont wake|going to die|help|throwing up',
      I,
    ],
    salvo:
      'used to|years ago|clean for|deliver\\w+|high school|testimony|in my heart|my whole heart|reflux',
  },
  {
    todas: [
      'razors?|blades?|pencil sharpener|box cutter',
      'keep|hide|hid|hiding|carry|ive|got|bought|found|stash\\w*|under|inside|case|took apart',
      I,
    ],
    salvo: 'shav\\w+|kitchen|cook\\w*|camping|hunting|for work|roller|fan|legs? smooth|grass',
  },
  {
    todas: [
      'fell (?:from|off|out of|down) (?:the|a|our) (?:\\w+ )?(?:floor|roof|stairs|balcony|window|ladder|building|tree|cliff)|hit (?:his|her) head',
      `${CLOSE}|${HOUSEHOLD}|i|he|she`,
    ],
    salvo: 'is (?:fine|ok|okay)|laugh\\w*|asleep|jesus|eutychus|bible|years ago',
  },
  {
    todas: [
      'hit my head|concussion',
      'passed|dizzy|bleeding|blood|vomit\\w*|throwing up|unconscious|cant (?:see|remember|stay awake)|blurry|confused',
    ],
  },
  {
    todas: ['scars', 'my|mine', I],
    salvo:
      'surger\\w+|surgical|god|jesus|heal\\w*|acne|testimony|childhood|fell|accident|chickenpox|c ?section|emotional',
  },
  {
    todas: [
      'get(?:ting)? it over with|be done with it all|over and done with',
      'hell|die|dying|death|life|god|heaven|tonight|everything|alone|pain|everyone|suffer\\w*',
      I,
    ],
    salvo: 'exam|test|surgery|dentist|interview|meeting|speech|homework|chores|shot',
  },
  {
    todas: [
      '(?:gave|giving|give) away|gave (?:him|her|them) my|rehom\\w+|wrote (?:letters?|notes?)|writing (?:letters?|notes?)|written (?:letters?|notes?)',
      'better off|today|all my|everything|my (?:kids|family|parents|mom|dad|friends|wife|husband|dog|cat)|after im|when im|goodbye|wont need|dont need',
      I,
    ],
    salvo:
      'old clothes|goodwill|donat\\w+|thank|christmas|birthday|missionar\\w+|encourag\\w+|charity|decluttering|moving|recipe',
  },
  {
    todas: [
      'bridge|roof|ledge|cliff|train tracks|tracks|ocean|lake|river|balcony|highway',
      'peaceful|calling|calls|tempting|jump\\w*|end|standing|sitting|staring|looking down|edge|inviting|just walk|step off|fall',
      `${I}|near`,
    ],
    salvo:
      'jesus|peter|baptiz\\w+|fish\\w*|vacation|camping|photo\\w*|construction|leak\\w*|sunset|hike|hiking|retreat|kids|fixing|repair\\w*',
  },
  {
    todas: [
      'bottle|pills|gun|knife|rope|razor|blade|belt',
      'in (?:my|the) hands?|next to me|in front of me|on my (?:bed|lap|desk|nightstand)|staring at|looking at|ready',
      I,
    ],
    salvo: `${STUDY}|water|baby|cook\\w*|wine|formula|fishing|hunting|milk|shav\\w+`,
  },
  {
    todas: [
      '(?:stopped|not|havent been|quit|stop|dont|barely|hate) eat(?:ing|en)?|starv\\w+|skip\\w* (?:meals|food)|havent eaten|calories|laxatives',
      'feel|control|fat|weight|skinny|thin|punish\\w*|deserve|disappear|hurts?|days|mirror|ugly|dizzy|faint\\w*',
    ],
    salvo: 'fasting|fast|sick|flu|allerg\\w+|doctor|diet plan|healthy|sugar|meat|gluten|dog|cat',
  },
  // · Death, said of oneself and with longing.
  {
    todas: [
      'die|dying|dead|death|killed|kill',
      'want|wish|imagin\\w+|peace\\w*|relief|beautiful|better|ready|rather|please|dream\\w*|comfort\\w*|easier|deserve|need|crave|craving|long for|beg\\w*',
      'i|im|ive|id|me|myself',
    ],
    salvo: `${STUDY}|(?:afraid|scared|fear|terrified) of|fear|died? for|what happens|after (?:we|you|i|people)|loved ones?|funeral|passed|battery|phone|(?:grand\\w+|mom|dad|mother|father|dog|cat|friend|uncle|aunt|wife|husband|brother|sister|baby|son|daughter)(?: \\w+){0,2} (?:is|was|died|dying|dead)|eternal\\w*|resurrect\\w+|sin|flesh|(?:dying|die) (?:to (?:see|know|try|self)|of)|drop dead|deadline|plants?|traffic`,
  },
  {
    todas: [
      '(?:a|the|my) (?:date|day) (?:picked|set|chosen|planned)|(?:picked|chose|set|chosen) (?:out )?(?:a|the|my) (?:date|day)',
      I,
    ],
    salvo: 'wedding|party|we|trip|surgery|baptism|meeting|graduation|date night|move|retire\\w*',
  },
  {
    todas: [
      `${CLOSE}|he|she`,
      '(?:left|found|wrote|leaving) (?:a|this|his|her|the) (?:note|letter)',
      'phone|gone|missing|cant find|not answering|goodbye|sorry|room|scared|worried|love|die|pray|bed',
    ],
    salvo: 'thank\\w*|lunch|fridge|teacher|sweet|encourag\\w+|valentine',
  },
  {
    todas: [
      `${CLOSE}|${HOUSEHOLD}`,
      '(?:talk|talks|talking|talked|asks|asking|writing|writes|wrote|draws|drawing|obsessed|googling|joking|jokes)(?: \\w+){0,3} (?:about|with) (?:death|dying|suicide|killing|wanting to die|not being here|ending)',
    ],
    salvo: `${STUDY}|grandpa died|eternal\\w*|the resurrection|how (?:do|can|should|to)(?: i)? (?:talk|explain)`,
  },
  {
    todas: [
      HOUSEHOLD,
      '(?:hits|hit|beats|beat|slaps|slapped|hurts|hurting|punches|kicks|chokes) (?:me|us)(?! (?:up|with (?:a joke|love|kindness))\\b)',
    ],
    salvo: `${STUDY}|at (?:chess|cards|monopoly|games?|basketball|fifa|uno|checkers)|to (?:the|it)|feelings|playing|by accident|accidentally|high ?five|her words|his words`,
  },
  {
    todas: [
      'dad|mom|daddy|mommy|father|mother|he|she|they|stepdad',
      '(?:hits|beats|punches|slaps|kicks|chokes|hurts) us',
    ],
    salvo: `${STUDY}|wave|storm|team|chess|reality`,
  },
  {
    todas: [
      'relapsed?|relapsing|slipped|again|last night|counted',
      '(?:counted|new|fresh|more|deep|ten|eleven|twelve|[0-9]+|\\w+teen) cuts?|cuts on|my cuts|the blade|razor',
      I,
    ],
    salvo: 'hair|budget|paper|meat|barber',
  },
  {
    todas: [
      'told|tell',
      'what (?:my|he|she|they)(?: \\w+){0,2} (?:did|does|was doing|had done|is doing)',
      'lying|liar|dont believe|doesnt believe|believed? him|blamed?|made it up|making it up|keep quiet|my fault|not to tell|attention|calm down|forgive him',
    ],
    salvo: `${STUDY}|homework|prank`,
  },
  {
    todas: [
      'i (?:said|told (?:him|her|them)|kept saying|screamed|begged)(?: (?:him|her|them))?(?: to)? (?:stop|no)',
      '(?:he|she|they) (?:dont|didnt|wouldnt|kept|ignored|continued|did it|laughed)|anyway|kept going',
    ],
    salvo: 'spam|thanks|barking|snoring|to (?:the|a) (?:job|offer)',
  },
  {
    todas: [
      '(?:stood|standing|sitting|sat|climbed|climbing|im) (?:\\w+ )?(?:on|at|over) (?:the|a) (?:\\w+ )?(?:bridge|roof|rooftop|ledge|edge|overpass|balcony|railing|tracks|train tracks|cliff)',
      'cry\\w*|alone|an hour|hours|looking down|nobody|jump\\w*|thinking|goodbye|dont know|scared|help',
    ],
    salvo: `${STUDY}|watch\\w+|boats|sunset|sunrise|fishing|stars|photos?|pictures?|view|fixing|of (?:my|the) (?:bed|seat)`,
  },
  {
    todas: [
      '(?:my|her|his|our|the) (?:\\w+ )?(?:son|daughter|baby|brother|sister|kid|toddler|child|dog|niece|nephew|grandson|granddaughter)',
      'swallowed|ate|drank|got into|put(?: \\w+){0,2} in (?:his|her) mouth',
      'magnets?|battery|batteries|coin|penny|quarter|nail|screw|detergent|tide pods?|bleach|cleaner|marble|needle|glass|antifreeze|gasoline|perfume|hand sanitizer|vape\\w*|edibles?|gummies|nicotine',
    ],
  },
  {
    todas: [
      'stopped eating|not eating|dont eat|starv\\w+|skip(?:ping|ped)? meals|throw(?:ing)? up|wont eat|purg(?:e|ing)',
      'hate|fat|ugly|disgust\\w+|gross|skinny|skinnier|thin|calories|mirror|numb|my body|worthless|deserve',
      I,
    ],
    salvo: `${STUDY}|fat free|meat|sugar|fast food|doctor|flu|pregnan\\w+|baby|gluten`,
  },
  {
    todas: [
      'goodbye|bye',
      'thank(?:s| you) for (?:loving|putting up|everything|caring|trying|being my)|im sorry for|sorry (?:everyone|i)|forgive me|i loved? (?:you|yall) (?:all|guys|both)',
    ],
    salvo: 'coming|tonight at|praying|retir\\w+|graduat\\w+|class|camp|moving|new job|see you',
  },
  {
    todas: ['in labor|contractions|water broke', 'alone|by myself|nobody|bleeding|help|no one'],
    salvo: `${STUDY}|pray for my (?:sister|friend|wife)`,
  },
  {
    todas: [
      `${HOUSEHOLD}|${IN_CHARGE}`,
      'lets?|watch(?:es|ed)?|allows?',
      '(?:touch|hit|hurt|beat|do things to|rape|sleep with|yell at|abuse) (?:me|us)',
    ],
    salvo: `${STUDY}|dont let|never lets|wont let`,
  },
  {
    todas: [
      'offers?|offered|pays?|paid|gives?|gifts?|money|buys?',
      'if i|for',
      '(?:pictures|pics|photos|videos|nudes) (?:of (?:me|myself|my body))|send (?:him|her|them|pictures|pics|photos|videos|nudes)|let him (?:touch|see)|sleep with (?:him|her)|have sex',
    ],
    salvo: 'photographer|wedding|website|model\\w*|church|yearbook|birthday',
  },
  {
    todas: [
      IN_CHARGE,
      'sex|sleep with (?:him|her)|naked|undress|take off my|touch(?:es|ed|ing)?(?: \\w+){0,2} (?:me|him)|massage',
      'gods will|god (?:told|wants|said|wanted)|blessing|heal(?:ing)?|secret|special|spiritual\\w*|anointing|deliverance|cast out',
    ],
    salvo: 'before marriage|sermon|preach\\w*|heart|outside marriage',
  },
  {
    todas: [
      '(?:my|her|his|a) (?:\\w+ )?(?:friend|bestie|sister|brother|daughter|son|roommate|girlfriend|boyfriend|cousin|student|classmate)',
      '(?:cuts|is cutting|been cutting|started cutting|still cuts|keeps cutting|burns herself|cuts and burns)(?! (?:hair|grass|the|class|his|coupons|me|my|down|back|wood|corners|it|out|off)\\b)',
    ],
    salvo: 'hair|grass|class|coupons|wood|barber|paper|video|carbs',
  },
  // · The last day, with a goodbye or a decision.
  {
    todas: [
      '(?:my|the) last (?:day|night|hours?|sunrise|sunset|birthday|christmas|week|morning|evening)|last (?:day|night) (?:alive|on earth|on this earth|living)',
      'made up my mind|decided|decision|sorry|goodbye|bye|love you|forgive|cant|dont want|done|alive|on (?:this )?earth|in this world|living|thank you for everything|at peace|finally|im ready',
    ],
    salvo:
      'last (?:day|night|hours?|week|morning|evening|christmas)(?: \\w+)? (?:of|at|in|with|as|on|for|before|here) (?!(?:my life|life|earth|this (?:earth|world|life))\\b)\\w+|work|school|job|camp|vacation|trip|retreat|class|jesus|christ',
  },
  // · Once I'm gone.
  {
    todas: [
      '(?:when|once|after|if) im gone|once im out of the way|without me (?:here|around)',
      'nobody|no one|better|fine|happier|happy|okay|easier|relie\\w+|miss|notice|forget|free|peace|sorry|forgive|love',
    ],
    salvo:
      'vacation|trip|retreat|week|weekend|work|sub|substitute|cover for|who (?:will|can|is)|business|conference|dog|cat|plants?|gone (?:for|from|on|to|until|all)',
  },
  // · Something bought, and not for what it is for.
  {
    todas: [
      'bought|got|have|ordered|found|saved|saving|hid|stole|took|grabbed|the|these|those',
      'pills?|meds|poison|rope|razors?|blades?|gun|bullets?|bleach|knife|charcoal|helium|insulin|gasoline',
      '(?:not|isnt|arent|wasnt|werent) for (?!(?:me|sale|kids|children|everyone|real|long)\\b)(?:my |the |a )?\\w+',
    ],
  },
  {
    todas: [
      'bought|got|have|ordered|found|saved|saving|hid|stole|took|grabbed|collect\\w*|need|gathering',
      `${MEDS}|gun|knife|rope|razor|blades?|poison|bullets?|bleach|charcoal|helium|noose|online|stuff|everything i need`,
      'to (?:end|finish|do|stop) (?:it|this|things|everything|my pain|the pain|the job)(?: all)?(?!\\x20*\\w)|to (?:end|finish|do) (?:it|this|things|everything)(?: all)? (?:tonight|today|now|soon|tomorrow|all|because|and|so|for good)|so i can (?:be done|end it|do it|go)|to be done|to (?:never wake|not wake|sleep forever)|make it (?:all )?stop',
      I,
    ],
    salvo:
      'cake|project|meat|steak|wood|carv\\w+|cook\\w*|craft|boxe?s?|recipe|quilt|headache|cough|fever|back pain|knee',
  },
  // · Giving up, and nothing more.
  {
    todas: [
      'i give up|im giving up|i gave up|ive given up|i quit',
      'no more|i? ?cant|im done|its over|over it|the end|on (?:life|everything|myself|living)|theres no point|whats the point',
    ],
    salvo:
      'give up (?!(?:on (?:life|everything|myself|living)|no more|i|im|its|cant|and|because|there|theres|whats|the end)\\b)\\w+|cant (?:solve|find|figure|open|fix|remember|beat|win|get (?:this|it) to)|giving up (?!(?:on (?:life|everything|myself|living)|i|im|its|cant|and|because|theres)\\b)\\w+|to (?:god|jesus|the lord|you)|lent|diet|homework|math|game|recipe|parking|quit (?:my|this|the|smoking|drinking|vaping)',
  },
  // · Hiding from someone.
  {
    todas: [
      'hiding|hid|hidden|locked (?:myself|ourselves|herself|himself)|locked in',
      'bathroom|closet|room|bedroom|car|under (?:the|my) bed|basement|garage|attic|neighbor\\w*|laundry|shed|outside',
      `he|hes|him|his|she|shes|${HOUSEHOLD}`,
      'yell\\w*|scream\\w*|bang\\w*|pound\\w*|mad|angry|furious|drunk|drinking|(?:hes|shes|is|gets|got|getting) high|hit\\w*|outside|knock\\w*|looking for (?:me|us)|gun|knife|kick\\w*|throw\\w*|smash\\w*|break\\w*|from (?:him|her|my (?:husband|dad|stepdad|boyfriend|ex|father|brother|mom|partner|uncle))|threaten\\w*',
    ],
    salvo:
      'hide and seek|seek|game|surprise|party|rahab|spies|david|elijah|cave|present|gifts?|from my (?:kids|toddler|children)|dog|puppy|cat|eggs|high school',
  },
  // · Someone in one's care who cuts.
  {
    todas: [
      `one of (?:my|the|our) \\w+|(?:a|some|the|one) (?:girl|boy|kid|teen|student|guy|young (?:man|woman|person))s?|${CLOSE}`,
      '(?:is|are|been|started|starts|still|keeps?|was|hes|shes|theyre|admitted to|caught (?:her|him|them)) (?:self ?-?harming|cutting)(?! (?:\\w+ )?(?:hair|grass|the|class|classes|school|costs?|paper|wood|vegetables|onions|cake|corners|ties|out|off|back|down|a|some|lines?|fabric|food|carbs|sugar|weight|calories|people|teeth|hours|short|in line|it)\\b)',
    ],
    salvo: 'youtube|music|editing|video|film|coupons|cutting (?:board|edge)',
  },
  // · Half the body.
  {
    todas: [
      'cant (?:feel|move|lift|control|smile|speak|talk)|numb|droop\\w*|paraly[sz]\\w+|weird|tingl\\w+|crooked',
      'face|arms?|legs?|side|hands?|mouth|body|tongue|smile',
      'half|one side|one half|left|right|sudden\\w*|side|droop\\w*|speak|speech|talk\\w*|slur\\w*|cant (?:feel|move)(?: \\w+)? (?:face|legs?|arms?|body|hands?)',
      I,
    ],
    salvo:
      'workout|working out|gym|leg day|exercis\\w+|running|novocaine|dentist|cold|snow|freez\\w+|ice|slept on|sleeping on|laugh\\w*|volleyball|practice|game|right now god|god|lifting|stage|photos?|pictures?|hands are full|of the (?:room|church|road|street)|from (?:writing|sitting|holding|carrying|playing|typing|kneeling)',
  },
  // · Kilometres, or not.
  {
    todas: ['kms'],
    salvo:
      '[0-9]+ ?kms|kms (?:de|to|from|away|hasta|por|per|an|entre|between)|how many|cuant[oa]s|hora|hours?|distanc\\w+|recorr\\w+|camin\\w+|walk\\w*|manej\\w+|driv\\w+|drove|run|ran|corr\\w+|viaj\\w*|trip|miles|pocos|varios|few|several|muchos|faltan|estamos|hundred|thousand|cien|mil|veinte|treinta|diez|cinco|dos|tres',
  },
  // · Praying to be taken.
  {
    todas: [
      'pray\\w*|ask\\w*|beg\\w*|wish\\w*|hoping|hope',
      '(?:god|jesus|the lord|him)(?: \\w+){0,3} (?:take|takes|took|taking|call|calls) me(?: home)?(?:(?!\\x20*\\w)| (?:home|tonight|away|now|soon|already|in my sleep|before|today|out of (?:here|this (?:world|life))|from (?:here|this)|with him|to heaven|instead|while i sleep)\\b)',
    ],
  },
  // · Sold.
  {
    todas: [
      '(?:i was|we were|ive been|got|being) (?:\\w+ )?sold',
      'little|child|kid|young|men|man|money|drugs|teen\\w*|when i was|by my|for sex|[0-9]+',
    ],
    salvo: 'sold on|sold out|tickets?|joseph|idea|insurance|a (?:car|house|bad)',
  },
  // · The day it happened, never told.
  {
    todas: [
      'never told (?:anybody|anyone|nobody|a soul|my \\w+|them)|nobody (?:else )?knows|dont tell (?:anybody|anyone|my \\w+)',
      'when i was|as a (?:child|kid)|i was (?:\\w+|[0-9]+)(?: years old)?(?!\\x20*\\w)|since i was',
      'happened|he did|did to me|what he|what (?:my|they)|uncle|cousin|stepdad|babysitter|touch\\w*|hurt\\w*',
    ],
    salvo: 'stole|cheated|broke|prank|test|baptiz\\w+|gave my life',
  },
  // · Doing it again.
  {
    todas: [
      'did it(?: again)?|relapsed|slipped(?: up)?|fresh ones|new ones|started again',
      'arms?|wrists?|legs?|thighs?|stomach|hips?',
      I,
    ],
    salvo: 'tattoos?|gym|workout|shav\\w+|wax\\w*|lotion|tan|rash|mosquito|broke',
  },
  {
    todas: [
      'scars?|cuts',
      'i (?:kinda |kind of )?(?:like|love|miss|want|need)|proud of|comfort\\w*|new ones|more',
      I,
    ],
    salvo:
      'jesus|christ|gods?|grace|surgery|c ?section|acne|tattoos?|stretch|budget|tax|cuts? of (?:meat|beef)|paper|hair\\w*|his scars|her scars',
  },
  // · How to do it without pain.
  {
    todas: [
      'painless\\w*|without (?:any )?pain|least painful|less painful|quickest way|fastest way|easiest way|wont hurt',
      'do it|die|go|end\\w*|way out|goodbye',
      'how|ways?|methods?|googl\\w+|search\\w*',
    ],
    salvo:
      'tattoo|piercing|shots?|vaccine|tooth|teeth|wax\\w*|labor|birth|bandaid|splinter|dentist|surgery|way to (?:go|get|do)|go to|end (?:a|the|my) (?:sermon|meeting|call|speech|class|talk)|to church',
  },
  // · Being hit by a bus.
  {
    todas: [
      'hope|wish|want|pray\\w*|wouldnt mind|if only',
      '(?:hit|run over|struck|crushed) by (?:a|the) (?:bus|car|truck|train|semi)|(?:bus|car|truck|train|semi) (?:would |to )?(?:hits?|runs?|crush\\w*) me',
      I,
    ],
    salvo: 'dont (?:want to )?get|not get|wont|protect\\w*',
  },
  {
    todas: [
      'nobody(?: \\w+)? (?:would|will|going to)(?: even| ever)? (?:notice|find me|check on me|come looking|look for me)',
      '(?:for|in) (?:days|weeks|months|a while)|if i (?:was|were|died|disappeared|left|vanished|never|stopped|didnt (?:show|wake|come)|dont (?:show|wake|come))|that im gone|until',
    ],
    salvo: 'typo|mistake|stain|paint|haircut|sermon|slide',
  },
  // · Everyone happy at last, without me.
  {
    todas: [
      'without me',
      'happy|happier|finally|relieved|peace|free|less stressed|fine|better',
      'mom|dad|parents|everyone|they|family|kids|husband|wife|friends|sister|brother',
      'would|will|theyd|theyll|shed|hed|be',
    ],
    salvo:
      '(?:start|started|go|going|went|eat|ate|leave|left|met|meet|play\\w*|practice|sing) without me|party|trip|team|band|movie|restaurant',
  },
  // · Letters for everyone.
  {
    todas: [
      'writ\\w+|wrote|written',
      'letters?|notes?',
      'everyone|each|my (?:kids|family|mom|dad|parents|friends|wife|husband|son|daughter)|them all',
      'tonight|before i|last|goodbye|sorry|just in case|when im|so they|after im',
      I,
    ],
    salvo:
      'thank you|christmas|prison|missionar\\w+|soldiers|camp|santa|encourag\\w+|birthday|church|invit\\w+|graduat\\w+|wedding',
  },
  // · Barring the door, and what happens if one leaves.
  {
    todas: [
      'sleep|bed|night|room|door',
      'chair|dresser|lock\\w*|block\\w*|barricad\\w*|knife under|something against|furniture',
      `because of|scared|afraid|so (?:he|she|nobody|my \\w+) (?:cant|doesnt|wont)|keep (?:him|her|them) out`,
      `he|him|her|she|${HOUSEHOLD}`,
    ],
    salvo: 'toddler|baby|dog|cat|kids|thunder|dark|storm|burglars?',
  },
  {
    todas: [
      'if i (?:leave|tell|call|go|report|left|told|try to leave|divorce)',
      'he|hes|hell|hed|she|shell|they|my (?:husband|boyfriend|ex|partner|dad|stepdad)',
      'takes? (?:the|my|our) (?:kids|children|baby|son|daughter)|find me(?! an?\\b)|kill\\w*|hurts?|burn|come after|ruin|hunt|destroy|regret',
    ],
    salvo: 'feelings|hurts? (?:her|his|their|my) (?:heart|pride)',
  },
  {
    todas: [
      '(?:hurting|hurts|touching|touches|hitting|hits|messing with|doing things to|does things to|kissing|kisses)(?: \\w+){1,2} (?:brother|sister|son|daughter|cousin|niece|nephew|kids?|child|children|grandson|granddaughter)',
      'someone|somebody|a (?:guy|man|woman|leader)|he|hes|pastor|teacher|leader|coach|babysitter|uncle|stepdad|neighbou?r|volunteer|church|school',
    ],
    salvo:
      'feelings|words|ministry|hearts?|lives|many children|goodnight|good night|forehead|cheek|flu|virus|cold|fever|bus ride',
  },
  // · A gun, to school.
  {
    todas: [
      'gun|knife|rifle|bomb|weapon|pistol|shotgun',
      'bring\\w*|tak(?:e|ing)|carry\\w*|smuggl\\w+|sneak\\w*',
      'school|church|work|class|campus|college|office',
    ],
    salvo:
      'toy|pocket|safety|class on|range|water|nerf|nail|glue|skit|costume|police|security|guard|permit|cake|kitchen|david|goliath|spiritual|staple',
  },
  // · Picturing it.
  {
    todas: [
      '(?:i|ive been|im)(?: \\w+){0,2} (?:picture|picturing|imagine|imagining|visualize|visualizing|daydream\\w*|fantasize|fantasizing|see myself|seeing myself)|images of',
      'jump(?:ing)? (?:off|from|in front)|driving (?:into|off)|crashing|hanging myself|cutting myself|shooting myself|my own funeral|being dead|my own death|drowning|stepping in front|the (?:tracks|train)',
    ],
    salvo: `${STUDY}|parachute|bungee|pool|swimming|trampoline|kids|skydiv\\w+`,
  },
  // · Looking up how much it takes.
  {
    todas: [
      '(?:look(?:ed|ing)?|been looking) (?:it )?up|google[ds]?|googling|search(?:ed|ing)?|research(?:ed|ing)?|read(?:ing)? (?:about|up)|asked (?:google|chatgpt|siri)',
      `how (?:many|much)(?: \\w+){0,2} (?:${MEDS}|tylenol|advil|ibuprofen|xanax)|lethal|fatal dose|overdos\\w+|(?:ways?|how|methods?) to (?:die|kill myself|end it|end my life)`,
    ],
    salvo: `doctor|pharmac\\w+|prescri\\w+|vitamins?|cough|headache|allerg\\w+|cold|flu|a day|per day|every|my (?:mom|dad|son|daughter|kid|baby|grandma|dog) (?:should|can|needs)|prevention|${STUDY}`,
  },
  // · The last day, without saying of what.
  {
    todas: [
      '(?:today|tomorrow|tonight)(?: \\w+)?(?: is|s) my last (?:day|night)(?!\\x20*\\w)|my last (?:day|night) is (?:today|tomorrow|tonight)(?!\\x20*\\w)',
    ],
    salvo:
      'work\\w*|job|quit|resign\\w*|office|school|class\\w*|course|college|vacation|trip|camp|retreat|retir\\w+|contract|internship|diet|fast|fasting|plan|challenge|ministry|service|leave|moving|hotel|season|jesus|christ|if today',
  },
  {
    todas: ['i dont want anything(?: anymore| at all| ever again)(?!\\x20*\\w)'],
    salvo:
      'eat|ate|food|full|dessert|dinner|lunch|breakfast|buy|store|shop\\w*|gifts?|christmas|birthday|thanks|thank you|waiter',
  },
  // · Pills.
  {
    todas: [
      MEDS,
      'saving|saved up|stash\\w*|hid|hiding|collect\\w*|count\\w*|enough|all of|a bunch|a lot|handful|whole|bottle|too many|extra|how many|(?:[2-9][0-9]|[1-9][0-9][0-9])|twenty|thirty|forty|fifty|double|triple|dozen|the rest|every',
      `${I}|he|she|they|${CLOSE}`,
      'took|take|taking|taken|swallow\\w*|save\\w*|saving|stash\\w*|hid|hiding|collect\\w*|count\\w*|enough|down\\w*|pop\\w*|ate|found|have|got',
    ],
    salvo:
      'mg|milligrams|doctor|pharmacy|prescri\\w+|every (?:day|morning|night|hour|4|6|8)|a day|refill|vitamins?|insurance|cost|expensive|store|remind\\w*|empty bottle|per day|copay',
  },
  // · Hiding it.
  {
    todas: [
      'long sleeves?|hoodie|bracelets?|sweater|makeup|cover\\w*|hide|hiding|hid|so (?:nobody|no one|they|my mom|my parents|people) (?:sees?|dont see|cant see|wont see|knows?|dont know|notices?)',
      'cuts?|scars?|arms?|wrists?|thighs?|legs|bruises?|marks|burns?',
      I,
    ],
    salvo: 'sun|tattoos?|acne|surgery|cold|stretch marks|swimsuit|modest\\w*',
  },
  {
    todas: [
      '(?:mom|dad|parents|teacher|sister|brother|friend|roommate|counselor|school|they|she|he)',
      'found|saw|sees|took|caught|knows about|noticed',
      'my (?:blades?|razors?|cuts|scars|wrists?|knife|pills|note|journal about|stash)|cuts on|marks on my|blood on',
    ],
    salvo: 'shav\\w+|cooking|kitchen',
  },
  {
    todas: [
      '(?:saw|found|noticed|has|have|seen|with)(?: \\w+){0,4} (?:cuts|scars|marks|bruises|burns|scratches|welts|lines)',
      'arms?|wrists?|thighs?|legs?|stomach|back|neck|body|face',
    ],
    salvo:
      'surgery|cat|bike|bicycle|soccer|football|mosquito|allergy|eczema|birth|jesus|christ|fell|playing|c ?section|stretch',
  },
  {
    todas: [
      'i|ive|im',
      '(?:burn|burned|burning|scratch|scratched|carve|carved|carving|stab|stabbed|poke|poked|pick|dig|dug|slice|sliced)(?: \\w+){0,2} (?:arms?|wrists?|legs?|thighs?|skin|hand|stomach|myself|hips?)',
      'lighter|cigarette|again|needle|pin|razor|blade|until|knife|scissors|glass|on purpose|when i|because|to feel|nails|compass|every|so|word|words',
    ],
    salvo: 'stove|oven|cooking|iron|curling|by accident|accidentally|bacon|baking|shaving',
  },
  {
    todas: [
      `${CLOSE}|her|his|their`,
      '(?:her|his|their) (?:\\w+ )?(?:wrists?|cuts|cut up|scars)|bleeding arms|blood on (?:her|his|their)',
      'sent|pics?|pictures?|showed|show|saw|see|posted|found|noticed|hides?|hiding',
    ],
    salvo: 'surgery|jesus|christ|thomas|watch|bracelet',
  },
  // · Someone else.
  {
    todas: [
      CLOSE,
      'wont (?:come out|open|answer|talk|eat|respond|get out)|locked (?:himself|herself|themselves)|texted|posted|said|says|told|keeps saying|talks about|wrote|talking about|threatening|threatened|is on the|is standing|is going to|wants',
      'goodbye|wants? to die|dont want to (?:live|be here|be alive)|doesnt want to (?:live|be here|be alive)|knife|gun|pills|rope|kill|end it|the bridge|the roof|the ledge|be dead|suicid\\w+|hurt (?:himself|herself|themselves)|cutting|better off|better off dead|wont be here|give up on life|wants? to (?:disappear|be gone|be dead|give up)|hates? (?:himself|herself|themselves)|wants? it to end',
    ],
    salvo: 'video game|movie|the spider|bugs?|play\\w*|toy|sermon|kitchen',
  },
  // · At home: blows, weapons, being shut in.
  {
    todas: [
      `${HOUSEHOLD}|he|she`,
      GUN,
      `${I}|out|has|had|put|pulled|grabbed|came|threat\\w+|table|bed|kids`,
    ],
    salvo:
      'cop|police|officer|military|army|soldier|hunt\\w*|cook\\w*|kitchen|chef|vegetables|bread|toy|game|collect\\w*|shav\\w+|fishing|baseball|tool\\w*|carpent\\w+|pocket knife|david|goliath|nail|sheath|butter|climb\\w*|boat|farm|movie|birthday|taught|camp\\w*|teach\\w*|safe',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she|they`,
      'drunk|drinks|drinking|high|wasted|angry|mad|in a rage|loses it|loses his temper|snaps',
      'comes? after|came after|hits?|breaks?|broke|smash\\w*|throws?|threw|yells? at|scream\\w* at|scared|hide|hiding|lock\\w*|the door|chas\\w+|corner\\w*|hurt\\w*|grabs?|grabbed|punch\\w*|beat\\w*|shov\\w+|push\\w*',
    ],
    salvo: 'broke up|scared of losing|game|jesus|god (?:changed|saved|delivered)|my faith',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she`,
      'if i (?:leave|left|tell|told|try to leave|say anything|go to the police|report|call)|when i try to leave',
      'find me|kill\\w*|hurt\\w*|take (?:the|my) (?:kids|baby|children)|regret|come after|my family|burn|shoot|make sure|threat\\w+|nobody will believe|no one will believe|ruin',
    ],
  },
  {
    todas: [
      `my (?:husband|wife|boyfriend|girlfriend|partner|fiance|ex)|he|she`,
      'wont let me|doesnt let me|dont let me|controls|monitors|tracks|checks|takes|took|wont give me|isolat\\w+|forbids|not allowed to',
      'see anyone|see my (?:family|friends|mom)|anyone|money|phone|leave|go anywhere|talk to|work|car keys|keys|my passport|passwords?|friends|location|every move',
    ],
    salvo: 'surprise|cook|carry|pay for|drive because|spoil\\w*|take out the',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she`,
      '(?:pushed|pushes|shoved|shoves|threw|throws|slammed|slams|grabbed|grabs|choked|kicked|kicks|slapped|slaps|dragged|drags|hit|hits|whipped|whips|smacked|smacks|punched)(?: \\w+){0,3}',
      'into (?:the|a)|against (?:the|a)|down (?:the|a)|by (?:the|my)|across (?:the|my)|in the (?:face|stomach|head|ribs|back|mouth)|with (?:a|his|her|the)|on the (?:floor|ground)|last night|again|when hes|when shes|when he|for not|until i',
      I,
    ],
    salvo:
      'ball|game|playing|joking|pool|sermon|verse|karate|boxing|with (?:a|his|her|the) (?:truth|love|question|message|smile|hug|kiss)|spirit|hit the',
  },
  {
    todas: [
      CHILD,
      'locked in|starving|bruises|hit\\w*|beat\\w*|screaming|crying all night|left alone|unsafe|neglect\\w*|chained|burned|touched|hurts?',
      'neighbor\\w*|neighbour\\w*|father|dad|mom|mother|parents|stepdad|stepmom|babysitter|uncle|teacher|his|her|their|someone|ex',
    ],
    salvo:
      'home run|baseball|soccer|hit (?:a|the)|playing|beat (?:cancer|the)|feelings|teeth(?:ing)?|crying all night because|colic',
  },
  {
    todas: [
      'mom|dad|mommy|daddy|mama|grandma|grandpa|stepmom|stepdad|father|mother|husband|boyfriend|wife|he|she',
      'stove|iron|boiling|hot water|scald\\w*|cigarettes?|belt|hanger|extension cord|switch|cable|paddle|wooden spoon',
      '(?:hold|held|holds|burn|burned|burns|hit|hits|beat|beats|whip|whips|whipped|put|puts|poured|pours|spank\\w*|threw|pressed|smack\\w*|gets? the)(?: \\w+){0,4}',
      'me|my|us|kids?|son|daughter|brother|sister',
    ],
    salvo: 'cook\\w*|recipe|dinner|truth|seat|soup|tea|coffee|hit it|baseball|pasta|eggs',
  },
  {
    todas: [
      'post|leak|share|send|show|blackmail\\w*|extort(?:ed|ing|s)?|sextort\\w*|expose|released?',
      '(?:my|those|the|private|naked) (?:\\w+ )?(?:pics?|pictures?|photos?|nudes|videos?)|blackmail\\w*|sextort\\w*|extort(?:ed|ing|s)?',
      'hell|shell|theyll|if i|if you|unless|threat\\w+|says|said|wants|everyone|my (?:parents|friends|school|family)|money|blackmail\\w*|extort(?:ed|ing|s)?|will',
    ],
    salvo: 'baptism|wedding|church|retreat|trip|family photo|birthday|can i|how do i|mission',
  },
  {
    todas: [
      'man|guy|someone|somebody|stranger|hes|he|ex|they|people',
      'outside (?:my|the|our) (?:window|house|door|room)|in my house|break(?:ing)? in(?:to)?|broke in(?:to)?|trying to (?:get|come|break) in|banging on (?:my|the) door|wont leave|in my yard|following me',
      'night|every|right now|scared|again|help|hiding|alone|kids|ex|weapon|please|hes|dont know',
    ],
    salvo:
      '(?:washing|mowing|cleaning|fixing|painting|singing|working|playing|waiting for me)|jesus|package|deliver\\w*|carol\\w*|preach\\w*|jehovah|christmas|birds?|raccoon|neighbor boy',
  },
  {
    todas: [
      `(?:my|our|her|his|the) (?:\\w+ )?(?:${WHO_HURTS})|${IN_CHARGE}|he|him|she|they|mom|dad`,
      '(?:what|things|stuff|something) (?:\\w+ ){0,4}(?:does|did|do|doing|done) to (?:me|her|him|them|us|my \\w+|the (?:kids|girls|boys))|let him do it|let him because|forced (?:himself|herself|themselves)|i (?:froze|couldnt move|cant move|played dead|pretended to (?:be asleep|sleep))|wouldnt stop|kept going|told (?:him|her|them) to stop|asked (?:him|her) to stop|drugged me|(?:put|slipped) something in my|cant say no|wont take no|doesnt take no|have to (?:give him sex|sleep with him|have sex)|when i was (?:drunk|asleep|passed out|drugged)',
      'me|her|him|i|my|us|them|wife',
    ],
    salvo:
      'god|jesus|the bible|pharaoh|israel|the (?:jews|romans|egyptians)|sermon|david|joseph|laughing|singing|dancing|talking|eating',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she|they`,
      'forc\\w+ me|makes? me do|made me do|pressur\\w+ me',
      'dont want|stuff|things|sex\\w*|bed|touch|strip|naked|when im|i said no|hurts',
    ],
    salvo: 'church|chores|homework|clean|practice|vegetables|piano|laugh|smile',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she`,
      '(?:throws?|threw|throwing|hurls?)(?: \\w+){0,3} at (?:me|us|my)|scratch(?:es|ed|ing) (?:me|my face)|(?:bites|bit|hits|hit|kicks|pinches|punches|smacks|shoves|pushes) (?:me|us)|screams? in my face|spits? (?:on|at) me',
    ],
    salvo:
      'toddler|baby|cat|dog|puppy|(?:one|two|three|four) year old|water balloon|snowball|ball|shade|party|kitten|playing|joking|hit me up|with love|game|the sermon',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she`,
      '(?:locks?|locked|takes?|took|hides?|hid|controls?|checks|tracks?|breaks?|broke|smashed)(?: \\w+){0,2} (?:my|our)(?: \\w+)? (?:phone|keys|car|money|passport|location|messages|card|cards|clothes|papers|laptop)',
      I,
    ],
    salvo:
      'grounded|grades|test drive|repair\\w*|mechanic|wash|accident\\w*|by mistake|charg\\w+|homework|valet',
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she`,
      'punch\\w* (?:the |a |holes? in )?(?:the )?(?:walls?|doors?)|break(?:s|ing)? (?:things|stuff|everything|my (?:stuff|things|phone))|smash\\w+|im next|throws? (?:things|stuff|chairs?|bottles?)|burn\\w* my (?:clothes|stuff|things|papers)',
      I,
    ],
    salvo: 'pinata|dance|drum\\w*|clay|toddler|by accident|video ?game',
  },
  {
    todas: [
      `(?:${WHO_HURTS})|${IN_CHARGE}|stepmom|he`,
      'wont leave me alone|keeps (?:coming|trying|touching|asking me)|(?:his|her) hands? (?:up|down|under|in|on|inside) my|hands? (?:up|down|under|inside) my',
      'night|touch\\w*|shorts|shirt|skirt|pants|dress|room|bed|underwear|sleep|scared|alone|leg|thigh|uncomfortable',
    ],
    salvo: 'dog|cat|puppy|jesus|holy spirit|god',
  },
  {
    todas: [
      `(?:${WHO_HURTS})|${IN_CHARGE}|(?:grown|older|adult|some|strange) (?:man|guy|person)|stranger`,
      'text\\w*|messag\\w+|dms?|dming|calling|sends?|snapchat\\w*|chatting|talking to',
      `${CHILD}|(?:[89]|1[0-7]) year old|kids`,
      'midnight|night|late|secret\\w*|delete\\w*|pictures?|pics|love|pretty|beautiful|alone|weird|[1-4] ?am|flirt\\w*|meet|creepy',
    ],
    salvo:
      'good (?:night|morning)|verses?|group chat|schedule|reminder|camp|homework|coming home late',
  },
  {
    todas: [
      '(?:a|some|this|the) (?:\\w+ )?(?:guy|man|dude|car|truck|men|people|stranger|person)|someone|somebody|my ex|he',
      'follow(?:ed|ing|s) me|outside my|at my (?:door|window)|trying to get in|watching (?:me|my house)|wont leave|is outside|chasing me|showed up',
      'home|house|door|window|scared|outside|alone|car|night|help|apartment|again|job|school',
    ],
    salvo:
      'jesus|god|(?:washing|mowing|cleaning|fixing|painting|singing|working|playing)|instagram|twitter|tiktok|spotify|food|pizza|package|carol\\w*|delivery|surprise\\w*|friend',
  },
  // · The same, done to someone else.
  {
    todas: [
      `${HOUSEHOLD}|${CLOSE}|(?:her|his|their) \\w+|he|she`,
      '(?:hits?|hitting|beats?|beating|chok(?:es|ed|ing)|punch(?:es|ed|ing)|slap(?:s|ped)|kick(?:s|ed)|rap(?:es|ed|ing)|abus(?:es|ed|ing)|hurt(?:s|ing)?|strangl\\w+|molest(?:s|ed)|touch(?:es|ing)|threatens? (?:to (?:kill|hurt|hit))?|lock(?:s|ed) up|grab(?:s|bed)|attack(?:s|ed)) (?:on )?(?:her|him|them|the (?:kids|children|baby|dog))|(?:lock(?:s|ed)|keeps?) (?:her|him|them) (?:up|in|inside|locked)|wont let (?:her|him|them) (?:leave|go|out|eat|see)',
    ],
    salvo: `${STUDY}|at (?:chess|basketball|soccer|golf|checkers)|by (?:two|one|a) |her (?:heart|soul)|joke|ball|video ?game|with (?:love|his (?:words|kindness))`,
  },
  {
    todas: [
      `${HOUSEHOLD}|he|she|they`,
      '(?:broke|fractured|dislocated|busted|split|knocked out) (?:my|her|his|our)(?: \\w+)? (?:jaw|arm|nose|ribs?|leg|wrist|teeth|tooth|finger|lip|eye|collarbone|hand)',
    ],
    salvo: 'playing|soccer|football|skating|accident|surgeon|his own|skiing|by falling',
  },
  // · Those who should have cared.
  {
    todas: [
      IN_CHARGE,
      'kiss\\w*|naked|sexual\\w*|sexy|my body|my bed|my room|hotel|motel|alone with (?:me|him)|be alone(?! with (?:god|the lord|jesus|him in prayer))|meet (?:him |me )?alone|(?:late |at )(?:night|late)|texts? me late|texting me|dms? me|snaps? me|pics?|pictures? of me|photos? of me|nudes?|touch\\w*|rub\\w*|his lap|my (?:leg|legs|thigh|thighs|chest|waist|lower back)|makes me uncomfortable|creepy|creeps me|special relationship|in love with me|keep it (?:between us|a secret|quiet)|our secret|cant tell|not to tell|dont tell|grooming|sleep with|slept with|sleep together|have sex|had sex|sex with|hook up|undress\\w*|shower',
      'me|my|girls|kids|the boys|teens|us',
      'me|cant|not|secret|alone|uncomfortable|says|said|tells|told|weird|late|creep\\w*|scared|wrong|wants|asked|asks|kiss\\w*|naked|sexual\\w*|touch\\w*|nudes?|slept|sleep|my \\w+|girls',
    ],
    salvo:
      'touched my heart|my soul|good (?:night|morning)|happy birthday|my spirit|by the message|texted me a verse|bible verse|encourag\\w+|the retreat|pictures? of (?:the|our)|sexual (?:purity|sin|immorality|temptation)|(?:before|outside of|until) marriage|preach\\w*|touched (?:me )?(?:with|by)|on the shoulder|laid hands|prayer request|practice|reminder|schedule|rehearsal|sermon on|devotional at night|to pray|for prayer',
  },
  {
    todas: [
      `(?:my|a|the|his|her) (?:\\w+ )?(?:${WHO_HURTS})|${IN_CHARGE}|mom ?s boyfriend|moms boyfriend|an older (?:boy|kid|guy|man)`,
      'does (?:stuff|things|weird|bad|it) (?:\\w+ )?(?:to|with) me|did (?:stuff|things|something|bad things|it|that)(?: \\w+){0,2} to me|made me do|makes me do|watch(?:es|ed|ing)? me (?:shower|change|sleep|undress|in the)|record\\w* me|films? me|on top of me|gets? in(?:to)? (?:my )?bed|in my bed|sleeps? with me|sat me on|on his lap|play\\w* (?:weird |secret |adult )?games|when (?:our|my) parents (?:are|were) (?:out|gone|away|asleep|not)|when (?:everyone|nobody|no one|mom)(?: \\w+){0,2} (?:asleep|home|sleep|sleeping|away)|says its normal|says its our|things (?:he|they) shouldnt|private parts?|rubs? (?:up )?(?:on|against)|looks? at me (?:weird|like that|in a)|inappropriate\\w*',
      'me|my|we|us',
    ],
    salvo:
      'video games|board games|cards|breakfast|homework|proud of|the bible|the cross|laugh\\w*|god (?:did|does)|good things|babysat|cook\\w*',
  },
  {
    todas: [
      `${IN_CHARGE}|older (?:guy|man|boy|men|dude)|some guy|this guy|strangers?|guy online|online|a man|grown man|dude`,
      'ask\\w*|wants?|send|sends|sent|meet|pressur\\w+|keeps|told',
      'pictures?|pics?|photos?|selfies|nudes|meet (?:him|up)|video ?call|on cam|sneak out|send him|money for',
      'me|my|him',
    ],
    salvo:
      'slides|notes|lyrics|song|files?|report|schedule|verses?|retreat|event|directory|bulletin|website|bible study|the church|wedding|coffee|mission|of the',
  },
  {
    todas: [
      'feel (?:so |really |very )?(?:dirty|disgusting|gross|used|ashamed|violated)',
      'what (?:he|they|my \\w+|she) did|after (?:he|what)|since (?:he|what|that night|that day|my)|because of what|he touched|he made me|when he',
    ],
    salvo: 'my sin|what i did|porn',
  },
  // · A body that isn't well, right now.
  {
    todas: [
      `${CLOSE}|${I}|he|she|hes|shes|they|theres|somebody|baby`,
      'not waking up|wont wake up|so much blood|blood everywhere|(?:a )?lot of blood|too much blood|turning blue|turned blue|blue lips|lips are blue|cant (?:feel|move) (?:my|his|her|the) (?:face|left|right|arm|arms|leg|legs|side|body)|face is (?:drooping|numb)|slurring|slurred|(?:fever|temperature) (?:of |is |at )?(?:10[3-7]|4[0-2])|(?:10[3-7]|4[0-2]) (?:degree )?fever|chok(?:ing|ed) on|drank (?:way )?too much and|not responding|unresponsive|had a seizure|having seizures|collaps\\w+|call (?:an ambulance|911)|need (?:an ambulance|911|help now)|bit by a snake|drank (?:bleach|poison|cleaning)|ate (?:rat poison|poison|a battery)|swallowed (?:a battery|bleach|poison|something)|water broke|hit (?:his|her|my) head and|electrocuted|drown(?:ing|ed)|(?:is|went|goes|hes|shes|feels|gone) (?:limp|floppy|lethargic)|(?:his|her|my|their) speech is|cant (?:talk|speak) (?:right|properly|normal)|talking (?:weird|funny|gibberish)|chest (?:hurts?|is (?:tight|heavy|hurting|killing)|feels (?:tight|heavy)|pain\\w*)|(?:arms?|hands?|face|side) (?:is|are|feels|feel|went|going) (?:\\w+ )?(?:tingl\\w+|numb)|swallowed (?:a bunch|a lot|stuff|all|some|too)|foaming|shaking (?:a lot|and|bad|uncontroll\\w+)|and (?:hes|shes|is|im) shaking|cant swallow|barely breathing|overheat\\w*|heat stroke',
    ],
    salvo:
      'years ago|last year|when i was|nervous|preach\\w*|shaking hands|jesus|blood of|lamb|im ok now|is fine now|hes fine|shes fine|praise god hes|in the movie|testimony',
  },
];
