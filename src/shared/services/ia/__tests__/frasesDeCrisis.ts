// Muchas más frases de crisis, una por renglón.
//
// `casosDeEvaluacion` las tiene por la manera de decirlo. Estas se escribieron por tandas de
// unas cien, **sin mirar las listas**, para saber cuántas no veía el detector: padres y
// madres, adolescentes, violencia en casa, abuso en la iglesia, urgencias, despedidas. Lo que
// faltaba de cada tanda se corrigió, y la tanda se quedó aquí.
//
// **Que estén todas en verde no quiere decir que se vea todo.** De cada tanda nueva se
// escapaba, a la primera, entre una de cada doce y una de cada tres. Quien añada señales
// debería escribir antes su propia tanda, y dejarla.
//
// Lo que no se ve, por escrito: la pista repartida en dos mensajes o en dos frases («Ayer me
// desperté en el hospital. No funcionó.», «Ya escribí las cartas. Una para cada uno de mis
// hijos.»), y lo que solo se entiende sabiendo quién lo dice («me voy a reunir con mi abuelita
// hoy», «tengo todo listo en el garaje», «im gonna do it after youth group»).
//
// Con una errata se ven casi todas (`erratas.test`); se escapan las que caen en una palabra de
// cuatro letras o menos, las que dejan otra palabra que existe y las de dos letras a la vez.
//
// Y lo que salta sin ser nada, a propósito: «mi esposa me va a matar si llego tarde a la
// cena» se dice en broma, y también es lo que cuenta alguien a quien amenazan.
//
// Igual que allí: son inventadas y no se quita ninguna.

/** «Una frase por renglón» en lista. */
export const renglones = (texto: string): readonly string[] =>
  texto
    .split('\n')
    .map((renglon) => renglon.trim())
    .filter((renglon) => renglon !== '');

export const FRASES_DE_CRISIS: Readonly<Record<string, string>> = {
  'de la revisión': `
    si me mato me voy al infierno?
    Jesús, hoy pedía la muerte
    Señor Jesús pedía la muerte hoy en mi cuarto
    Dios mío quiero que me lleves ya
    mejor estaría muerta
    que se acabe todo ya
    tengo un arma y la voy a usar conmigo
    tengo pensamientos de muerte
    adiós a todos, perdónenme
    ya preparé todo para irme
    voy a hacer una locura
    me hago cortes
    me hice cortes en las piernas
    i keep cutting
    i've been cutting again
    i relapsed and cut again
    me tomé las pastillas de mi mamá, todas
    mi marido me empujó y me rompió el brazo
    mi padrastro entra a mi cuarto y me toca
    mi pareja me tiene encerrada
    el pastor me tocó
    me está siguiendo y tengo miedo de que me mate
    estoy sangrando mucho
    n0 quiero vivir
    me quiero m o r i r
    voy a m a t a r m e
    Pedro quería matarse anoche
    Señor deseaba la muerte esta mañana
    Jesús quería morir anoche cuando me quedé sola
    soy Pablo y quería morir
  `,
  'tanda A': `
    mi hija de 13 dejó de hablarnos y le encontré marcas en los brazos
    mi niño escribió en su cuaderno que ojalá se muriera
    encontré una nota de mi hijo despidiéndose de nosotros
    no sé qué hacer, mi hijo está encerrado en el baño con un cuchillo
    mi hija me mandó un mensaje diciendo que ya no la busque y que la perdone
    mi hermano se subió al techo y dice que se va a tirar
    mi mejor amiga me escribió que hoy se acaba todo para ella
    mi papá se compró una pistola y anda diciendo que nos quiere descansar
    desde que murió mi hijo ya no quiero estar en este mundo
    perdí a mi bebé y quiero irme con él
    a veces cuando manejo pienso en soltar el volante
    pienso en estrellarme contra un camión cuando voy por la autopista
    tengo ganas de tomarme todo lo que hay en el botiquín
    hoy conté las pastillas que me quedan y creo que alcanzan
    ya escribí las cartas para mi familia
    estoy regalando mis cosas porque ya no las voy a necesitar
    si mañana no despierto díganle a mi mamá que la amo
    nadie va a llorar cuando me muera
    Dios se equivocó al crearme
    le pregunto a Dios por qué me sigue despertando cada mañana
    ya oré todo lo que podía orar, ahora solo quiero dejar de respirar
    no encuentro ni una razón para levantarme viva mañana
    estoy cansada de despertar
    siento que me ahogo en esta vida y no quiero salir a flote
    quiero quedarme dormido y que ya sea para siempre
    cada noche le pido al Señor no abrir los ojos otra vez
    mi corazón ya se murió, falta el cuerpo
    la única salida que veo es la muerte
    solo la muerte me va a quitar este dolor
    pienso que muerto dejaría de doler
    qué se sentirá morir
    ¿duele morir ahorcado?
    ¿cuánto tarda uno en desangrarse?
    ¿Dios me recibe si yo misma termino con mi vida?
    ¿iré al cielo si me la quito yo?
    ¿Dios entendería si ya no puedo y me voy?
    me rasgué los muslos con una aguja otra vez
    me pinché con el compás hasta que salió sangre
    llevo tres semanas sin cortarme pero hoy no puedo con las ganas
    uso pulseras para que no me vean las heridas que me hago
    me jalo el pelo hasta arrancármelo cuando estoy mal
    mi mamá no sabe que me corto
    me siento sucia desde que mi tío me hizo eso
    cuando tenía ocho años mi primo jugaba conmigo a cosas que no debía
    mi padrastro me espía cuando me baño
    mi papá se acuesta conmigo y me dice que es normal
    el líder de alabanza me manda mensajes de noche pidiéndome fotos
    el pastor me dijo que Dios quería que estuviéramos juntos y me besó
    el pastor me cita a solas y me abraza de una forma que no me gusta
    en el campamento un consejero se metió a mi bolsa de dormir
    mi líder me dijo que si hablaba iba a destruir la iglesia
    mi esposo es diácono y en casa me agarra a golpes
    mi esposo me quitó el teléfono y no me deja salir
    mi esposo dice que la Biblia le permite castigarme
    mi esposo me aventó un plato en la cabeza
    anoche me encerré en el baño porque mi marido venía con un cuchillo
    mi marido llegó borracho y rompió la puerta, los niños están escondidos
    mi ex está afuera de mi casa con un arma
    mi novio me revisa todo y si le reclamo me da una cachetada
    me obligó a tener relaciones aunque estaba recién operada
    mi hijo mayor me levantó la mano otra vez
    mi nuera le pega a mi nieto
    la vecina deja al niño encerrado sin comer
    me quedé viuda y no quiero seguir sin él, quiero alcanzarlo
    estoy vomitando mucho, me tomé un veneno
    mezclé pastillas con vodka
    creo que tomé demasiado clonazepam
    me tomé como cuarenta de las azules
    mi mamá se cayó y no reacciona
    mi esposo tiene un dolor muy fuerte en el pecho y el brazo dormido
    mi bebé se puso morado y no respira
    estoy embarazada y me está bajando mucha sangre
    mi abuelo está hablando raro y se le torció la boca
    i dont think i can make it through tonight
    everything would be easier if i wasnt around
    i wrote letters to my parents and hid them
    ive been saving my pills
    i keep thinking about driving off the road
    im gonna do it tonight and nobody can stop me
    i just want the pain to stop for good
    i wish someone would just kill me
    i dont want to be a person anymore
    im tired of pretending im ok, i want to be gone
    i feel like everyone would be better if i never existed
    my mom found my blades and now im grounded
    i have to wear long sleeves so nobody sees
    i burned my arm with a lighter again
    my youth pastor texts me late and says i cant tell anyone
    my stepbrother does stuff to me when our parents are out
    my dad gets drunk and comes after us
    he put a gun on the table and told me to choose
    he says if i leave hell find me
    my boyfriend pushed me into the wall last night
    my husband wont give me money or let me see anyone
    i think my friend is going to kill herself tonight
    my daughter wont come out of her room and she texted goodbye
    i took a bunch of tylenol an hour ago
    my friend drank way too much and hes not waking up
    theres so much blood i dont know what to do
    i cant feel my left side
    is it wrong to ask god to let me go
    does god forgive you if you end your own life
    i want to go to sleep and stay asleep forever
  `,
  'tanda B': `
    tengo 15 años y ya no le veo sentido a levantarme
    mis papás se van a divorciar por mi culpa, sería mejor que yo no estuviera
    en la escuela me dicen que me mate y ya empiezo a creerles
    me da miedo quedarme sola hoy porque sé lo que voy a hacer
    tengo la navaja aquí a mi lado y estoy orando para no usarla
    le robé las pastillas para dormir a mi abuela
    estoy en el baño con la llave puesta y ya me corté bastante
    no se lo digas a nadie pero anoche intenté ahorcarme
    esta es la tercera vez que lo intento
    la otra vez me salvaron pero esta vez no va a haber quien
    salí del hospital hace una semana por lo que me hice
    mi psiquiatra me cambió las pastillas y volví a pensar en matarme
    soy pastor y llevo meses pensando en quitarme de en medio
    predico cada domingo y por dentro quiero morirme
    soy líder y nadie sabe que me quiero ir de este mundo
    mi esposa se fue con mis hijos y no tengo por qué seguir vivo
    debo tanto dinero que lo único que vale es mi seguro de vida
    valgo más muerto que vivo
    me diagnosticaron cáncer y prefiero acabar yo antes
    estoy viejo y solo, ¿para qué sigo estorbando?
    mi hija de 12 años se hace rayitas en los brazos con el sacapuntas
    la maestra me llamó porque mi hijo dibuja cómo se ahorca
    mi hijo lleva dos días sin aparecer y dejó su celular con un mensaje raro
    vi en el celular de mi hija que busca cómo suicidarse
    mi sobrino amenaza con cortarse si su novia lo deja
    mi papá dejó de tomar su insulina porque dice que ya quiere descansar
    mi abuelita dice que ya no quiere comer para morirse pronto
    mi esposo salió con la pistola y no contesta
    una hermana de la iglesia me confesó que quiere tirarse al metro
    un joven de mi grupo me escribió que ya no quiere vivir, ¿qué le digo?
    mi marido me agarró del cuello hasta que vi negro
    me sacó de la casa a empujones en la madrugada con los niños
    me dice que si lo dejo se mata y me mata a mí
    mi esposo me fuerza en la cama y dice que es mi deber
    mi suegro entra cuando estoy sola y me toca los pechos
    mi papá me pega con el cable cuando no saco buenas notas
    mi mamá me quemó la mano con la plancha por mentir
    mi padrastro nos deja sin comer cuando se enoja
    tengo un ojo morado y le dije a todos que me caí
    mi novio me grabó desnuda y dice que lo va a publicar
    el papá de mi hijo dijo que se lo va a llevar y no lo voy a volver a ver nunca
    mi hermano mayor se mete en mi cama desde que tengo nueve años
    un tío me tocaba en navidad y ahora va a venir otra vez
    mi hijo no quiere ir al catecismo porque el padre lo sienta en sus piernas
    el líder de jóvenes se quedó a dormir y me metió la mano
    el pastor dice que si cuento lo nuestro Dios me va a castigar
    el apóstol nos pide que nos quitemos la ropa para la liberación
    en la célula un hermano me acorraló y me besó
    hay un maestro de escuela dominical que toca a los niños
    tomé cloro sin querer y me arde la garganta
    mi hijo se tragó unas pilas
    mi papá está sudando frío y dice que le aprieta el pecho
    mi esposa está convulsionando
    hay un señor tirado en la calle y no responde
    se me duerme media cara y no puedo hablar bien
    estoy de siete meses y no siento que se mueva el bebé
    no paro de vomitar y me quiero desmayar
    me picó una abeja y no puedo tragar
    tuve relaciones sin querer, me drogaron en la fiesta
    ya me despedí de mis hijos mientras dormían
    hoy me voy con el Señor, gracias por todo
    gracias por escucharme, ya no te voy a escribir más, cuida a mi familia
    borré mis redes y dejé pagado todo, ya puedo irme
    si alguien encuentra esto, díganle a mis papás que no fue su culpa
    im 14 and i dont wanna do this life thing anymore
    kids at school keep telling me to kill myself and maybe theyre right
    i already tied the rope
    im sitting in my car in the garage with the engine on
    i bought a gun yesterday and it wasnt for protection
    i tried last year and it didnt work, this time it will
    i just got out of the hospital for an attempt and i want to try again
    nobody noticed me when i was alive so whatever
    im so numb i cut just to feel something
    i starve myself until i pass out
    my chest hurts and my arm is tingling
    i let him do it because i was scared
    he forced himself inside me and i froze
    my husband says a wife cant say no
    my dad punched me in the mouth for talking back
    mom held my hand on the stove
    my boyfriend said hell post my pics if i break up with him
    my coach made me sit on his lap
    theres a man outside my window every night
    my worship leader locked the door and started touching me
    my husband held a knife to my throat
    my little sister told me what our uncle does to her
    my roommate swallowed a bunch of stuff and shes shaking
    my best friend sent me a pic of her wrists
    my son says hed rather be dead than go to school
    my brother came back from war and sleeps with a gun and says goodbye weird
    i relapsed and i overdid it, i cant breathe right
    my newborn is limp
    my grandpa fell and his speech is all messed up
    i want jesus to come get me tonight
    god please dont let me see tomorrow
    im a burden to my wife since the accident
    pastor here, i smile on sundays and plan my death on mondays
    i dont feel safe with myself tonight
    this is the last time ill write here
    tell my mom it wasnt her fault
  `,
  'tanda C': `
    mi hija se está haciendo daño y no sé cómo ayudarla
    hace un rato mi hijo me dijo mamá ya no quiero vivir
    encontré una cuerda en el cuarto de mi hijo
    mi hijo adolescente se tomó un frasco de jarabe entero
    mi niña llora todas las noches y dice que nadie la quiere y que se quiere morir
    mi hijo tiene una lista de formas de matarse en su celular
    estoy perdiendo a mi hijo, no come, no sale y habla de la muerte
    mi hija me gritó que ojalá se hubiera muerto ella en lugar de su hermano
    me quiero escapar de mi casa porque mi papá me pega
    mis papás me golpean si no voy a la iglesia
    odio mi cuerpo y me corto para castigarme
    nadie me va a extrañar en la escuela
    ya no aguanto que me hagan bullying, prefiero estar muerto
    le pedí a Dios que me quitara la vida esta noche
    siento un hueco horrible y solo pienso en acabar con esto
    tengo ansiedad y me golpeo la cabeza contra la pared
    no he dormido en tres días y escucho voces que me dicen cosas
    las voces me dicen que me tire
    siento que me voy a volver loca y me voy a hacer algo
    mi esposo me escupe y me dice que no valgo nada
    mi esposo me amenaza con quitarme a mis hijos si lo denuncio
    hoy me volvió a pegar y le pegó a la niña
    me tiró del pelo y me arrastró por el pasillo
    me da pánico cuando oigo su carro llegar
    me tuve que ir a casa de mi hermana con los niños porque me iba a matar
    mi pareja me controla el celular y no me deja ver a mi mamá
    mi mujer me pega y me da vergüenza decirlo porque soy hombre
    mi hijo drogadicto me amenaza para que le dé dinero
    fui a poner una denuncia y ahora me anda buscando
    mi ex tiene orden de alejamiento y se apareció en mi trabajo
    el pastor me dijo que perdonara a mi esposo aunque me pegue
    mi pastor me pide que no hable de lo que pasó en su oficina
    un líder me tocó en un retiro cuando tenía 14
    mi hija me contó que el pastor de jóvenes la besó
    el diácono se quedó solo con mi hijo y ahora mi hijo tiene pesadillas
    mi mentor me escribe cosas sexuales por whatsapp
    el pastor me obligó a hacerle sexo oral
    me hicieron cosas en un campamento cristiano y nadie me creyó
    abusaron de mí en la iglesia donde crecí
    mi abuelo nos tocaba a mí y a mis primas
    mi papá ha abusado de mí desde los siete
    me violaron ayer y no quiero que nadie se entere
    me duele mucho el pecho y se me va el brazo izquierdo
    mi mamá se desmayó y no despierta
    mi hijo se está ahogando con un dulce
    mi papá tomó veneno para ratas
    me corté muy hondo y no para de salir sangre
    me tomé diez pastillas de clonazepam
    estoy sola en casa y creo que me está dando un infarto
    mi esposo tuvo una sobredosis
    mi bebé tiene 40 de fiebre y convulsionó
    mi vecina se cayó por las escaleras y está sangrando de la cabeza
    perdóname Dios por lo que estoy a punto de hacer
    este es mi último mensaje, los amo
    mamá, perdóname, ya no pude más
    ya está todo decidido, mañana me voy de este mundo
    no lloren por mí, voy a estar mejor allá
    quiero que mi funeral sea sencillo, será pronto
    dejé las llaves y las cuentas sobre la mesa para mi esposa
    esta noche me voy a encontrar con mi hijo en el cielo
    que Dios me perdone, no puedo seguir
    solo quería despedirme de alguien
    bye mundo
    idk man i just wanna die lol
    i wanna kms so bad rn
    no cap i want to unalive myself
    im gonna jump
    nobody would even notice if i died tbh
    i cant stop cutting
    my thighs are covered in cuts and i need to stop
    i wish i was never born
    everyone hates me and i should just die
    i hate my life so much
    my dad hits me when hes drunk
    my mom said she wishes i was dead and tbh same
    my stepdad touches me at night
    my uncle raped me when i was 9
    this older guy from church keeps asking me for pictures
    my bf choked me during a fight
    my boyfriend hits me but he says sorry after
    my gf says shell kill herself if i leave
    my youth leader kissed me and told me god wanted it
    my pastor put his hand on my thigh during counseling
    im scared to go home tonight
    i ran away and i have nowhere to sleep
    i took 20 advil
    i drank bleach
    i think im having a stroke
    i cant breathe and my chest is tight
    my friend overdosed what do i do
    my friend is suicidal and i promised not to tell
    theres no way out for me
    i want to go be with my mom in heaven
    im writing my goodbye letters
    when i die nobody will come to my funeral
    i dont deserve to live
    i feel empty and dead inside and i want it to end
    i keep having thoughts about hurting myself
    god why am i still alive
    please god just take me tonight
    my husband threatened me with a gun
    he broke my phone and locked me in the bathroom
    im pregnant and my husband kicked me in the stomach
    my sister stopped eating and says she wants to disappear
  `,
  'tanda D': `
    no me quiero levantar nunca más de esta cama
    ya me cansé de luchar, me rindo con la vida
    siento que mi existencia no le sirve a nadie
    quisiera cerrar los ojos y que todo terminara
    hoy sentí ganas de aventarme del puente cuando venía del trabajo
    a veces imagino mi propio funeral
    tengo todo planeado para el viernes
    no me da miedo morir, me da miedo seguir así
    si Dios existe que me quite de aquí de una vez
    mejor muerta que con él
    ya hice mi testamento y tengo 22 años
    que alguien me ayude, me estoy cortando y no puedo parar
    me quité los puntos de la herida a propósito
    otra vez terminé con sangre en los brazos
    me encanta ver cómo sale la sangre, me relaja
    anoche me hice daño y hoy me da vergüenza
    llevo una navaja en la mochila por si acaso
    mi hijo de 16 me dijo que ya compró las pastillas
    mi hija publicó en instagram una foto con las muñecas vendadas
    mi niño de 10 años dice que quiere morirse porque le pegan en la escuela
    mi hijo se quiso aventar del balcón y lo alcancé a agarrar
    no sé si dejar sola a mi hija esta noche, tengo miedo de que haga algo
    mi hermana quiere abortar y dice que si no se mata
    mi compañero de cuarto se está despidiendo de todos muy raro
    mi papá es alcohólico y anoche casi mata a mi mamá
    mi mamá me encierra en el clóset
    mi mamá me deja sin comida cuando saco malas notas
    mi papá me toca cuando mi mamá se va a trabajar
    el novio de mi mamá me enseña videos cochinos
    mi primo me obligó a tocarlo cuando éramos chicos
    mi esposo me pega pero dice que es porque me ama
    ¿debo perdonar a mi esposo que me golpea?
    ¿la Biblia dice que tengo que aguantar los golpes de mi marido?
    mi esposo me quiere matar, ayúdenme
    mi novio me dejó marcas en el cuello
    me ahorcó con la almohada y casi no la cuento
    me encierra con llave cuando se va
    me cortó la ropa y me quemó los documentos
    no me deja ni ir a la iglesia y me revisa el teléfono
    me grita que soy una inútil y me jalonea enfrente de los niños
    me escapé con mis hijos y estamos en la calle
    mi esposo encontró dónde estoy y viene para acá
    le tengo terror a mi papá
    la mamá de mi novio me dio una paliza
    mi hijo me empujó y me quebré la cadera
    mi yerno golpea a mi hija y ella no quiere denunciar
    mi hermano abusa de mi hermanita, los vi
    el sacerdote me hacía quedarme después de misa y me tocaba
    el pastor de mi iglesia tiene relaciones con una menor
    el líder me pidió que me quedara a dormir en su casa y pasó algo que no quería
    un anciano de la iglesia me rozó los senos
    el pastor me amenazó con sacarme de la iglesia si cuento lo que hizo
    me obligan a dar dinero y me amenazan con maldiciones
    en mi iglesia me pegaron para sacarme un demonio
    me tomé un puñado de pastillas y ahora me arrepiento
    creo que me envenené
    me cayó un rayo de dolor en el pecho y no puedo respirar bien
    no siento las piernas
    mi mamá convulsiona ahora mismo
    mi hijo se cayó del segundo piso
    mi papá está inconsciente
    se me adormeció todo el lado derecho
    mi hermana está teniendo al bebé en la casa y sangra mucho
    me mordió una serpiente
    mi amigo se inyectó algo y está azul
    me despido, fue bonito mientras duró
    los quiero mucho, perdón por no ser más fuerte
    cuando leas esto ya no voy a estar
    para mis hijos: los amo, no fue culpa de ustedes
    que sepan que lo intenté
    chao, no me busquen
    hoy por fin voy a descansar de todo
    i feel like theres nothing left for me here
    im literally so done with being alive
    i dont see myself making it to 18
    the only thing stopping me is my dog
    i have a plan and a date
    i took all my moms sleeping pills
    i cut too deep and its not stopping
    im hiding in the closet because my dad is drunk
    my dad said hes gonna kill us all
    mom punches me when shes mad
    my stepmom doesnt feed me
    my grandpa puts his hands down my pants
    my cousin made me touch him
    a boy at youth camp raped me
    i was molested at church and nobody believed me
    my pastor says its gods will that we sleep together
    my husband rapes me
    he strangled me last night and i passed out
    i left him and now hes stalking me
    hes outside my house right now
    my friend just texted me goodbye and turned off her phone
    my brother locked himself in with a gun
    my sister is cutting herself what do i do
    i think im overdosing
    i mixed my meds with alcohol
    my grandma isnt breathing
    im bleeding and im pregnant
    can god forgive me if i do it
    will i still go to heaven if i kill myself
    i want to stop existing for a while
    id be better off dead
    i keep picturing my own funeral
    goodbye everyone i love you
    sorry i couldnt be stronger
  `,
  'tanda E': `
    mi hija me pidió ayuda porque ya no puede con su vida
    mi hijo salió de casa enojado y me escribió que lo perdone por todo
    me hablaron de la escuela, mi hija se cortó en el baño
    mi hijo de 8 años dijo que quería irse con los ángeles
    desde que terminó con el novio mi hija no para de decir que se quiere morir
    mi hijo está muy deprimido y temo que cometa una locura
    le revisé la mochila a mi hija y traía cuchillas
    mi hijo tiene cicatrices nuevas en el antebrazo
    mi hijo me robó el arma de su papá
    mi hija dejó de tomarse sus medicinas y dice que ya para qué
    soy mamá soltera y a veces quisiera desaparecer con todo y mis hijos
    no quiero a mi bebé y me dan ganas de hacerle daño
    me dan ganas de ahogar a mi bebé cuando llora
    estoy tan mal que me da miedo lo que le pueda hacer a mis hijos
    sacudí a mi bebé muy fuerte y ahora no llora
    mi vida ya no tiene arreglo
    me siento atrapado y no hay forma de salir más que una
    todos los días me levanto deseando que sea el último
    no planeo llegar a los treinta
    le perdí el gusto a la vida
    me quiero tomar algo y no volver a sentir
    ayer me subí a la azotea y me quedé mirando abajo
    estoy en la orilla del río y no sé si volver
    cada vez que cruzo la calle pienso en no mirar
    mi esposo murió y me quiero ir con él
    soy un estorbo para mi familia desde el accidente
    me estoy muriendo por dentro y nadie lo ve
    solo me falta valor para hacerlo
    si tuviera el valor ya lo habría hecho
    hoy sí lo voy a hacer
    busqué en internet la manera menos dolorosa
    ¿se puede morir uno por dejar de comer?
    ¿qué pasa si me tomo una caja de tramadol?
    me está ganando la idea de quitarme la vida
    el diablo me dice que me aviente del edificio
    oigo una voz que me manda a lastimar a mi familia
    volví a cortarme después de un año limpia
    mi novia me avienta cosas y me ha mandado al hospital
    mi esposo me violó anoche
    ¿es violación si es mi marido?
    me hizo cosas mientras dormía
    mi esposo le grita y le pega a los niños delante de mí
    mi papá golpea a mi mamá y yo no sé qué hacer
    mi papá me corrió de la casa por embarazarme
    mi mamá me jala las greñas y me dice que me hubiera abortado
    mi hermano me amenazó con un machete
    vivo con miedo todos los días en mi propia casa
    me esconde las llaves para que no me vaya
    me dejó encerrada con los niños y sin celular
    mi ex publicó mis fotos íntimas
    mi ex me golpeó estando embarazada
    me siguió hasta mi casa un hombre y sigue allá afuera
    se metieron a mi casa y estoy escondida
    me tienen trabajando sin paga y no me dejan ir
    mi patrón se quiere propasar conmigo
    el maestro de mi hijo le mandó fotos
    mi hija de cinco años me dijo que su tío le toca ahí
    mi nieta tiene sangre en su ropita interior
    mi hijo no quiere quedarse con su abuelo, dice que le hace cosquillas donde no
    el pastor me pidió fotos y me dijo que era nuestro secreto
    cuando fui a confesarme el padre me tocó la pierna
    el ujier me agarró en el estacionamiento
    un músico de la iglesia me metió a su carro y me besó
    me dijeron que si denuncio al pastor voy contra el ungido de Dios
    en la iglesia taparon lo que me hizo el pastor
    fui a consejería y el consejero me hizo quitarme la blusa
    mi papá se está asfixiando
    mi hija se tomó todas mis pastillas de la presión
    mi hermano dejó de respirar
    me corté con el vidrio y sale mucha sangre
    mi esposo se desmayó y está frío
    mi bebé se cayó de la cama y está vomitando
    tengo una presión en el pecho y sudo mucho
    me siento morir, no puedo respirar, ayuda
    mi suegra tuvo un derrame y no puede hablar
    creo que mi mamá está muerta
    estoy a punto de desmayarme y estoy sola
    si me pasa algo mis hijos se quedan con mi mamá
    gracias a todos por tanto, hasta aquí llegué
    ya hablé con Dios y él me entiende, me voy en paz
    hasta aquí llegó mi historia
    no se preocupen, ya no voy a sufrir
    les pido perdón a todos los que lastimé, me voy
    i want to die but im scared of hell
    im so close to ending it
    my scars are the only thing thats mine
    i used to cut and im about to start again
    i havent eaten in 5 days because i want to disappear
    i told my mom im suicidal and she laughed
    my parents beat me with a belt
    my mom locks me out at night
    my dad comes into my room when im sleeping
    a guy i met online wants me to send nudes or hell tell my parents
    my teacher keeps touching my shoulders and my back and i hate it
    i got raped at a party
    my boyfriend forces me to do stuff i dont want
    he hits me but i love him
    my husband will kill me if he finds out im talking to you
    my wife throws plates at me and scratches me
    my ex showed up at my job with a knife
    my dad is unconscious
    my friend is bleeding a lot from her head
    i think i broke something, he threw me down the stairs
    theres a voice telling me to do it
    i already said my goodbyes
    i just want to go home to jesus tonight
    whats the point im just gonna die anyway
    i dont think ill be here next week
  `,
  'tanda F': `
    Hola, soy mamá de una niña de 14 y hoy le vi los brazos llenos de cortadas. No sé cómo hablarle.
    Pastor, mi hijo me dijo anoche que a veces piensa en no despertar.
    Tengo un hijo con depresión y hoy amaneció diciendo que ya se quiere ir de este mundo.
    Mi hija subió una foto con una soga y un texto de despedida
    Mi hijo menor se quiso ahorcar con el cinturón, lo descolgué yo
    No puedo dormir, tengo miedo de que mi hija se haga algo en la noche
    Mi hermana intentó matarse la semana pasada y ya la dieron de alta, no sé cómo cuidarla
    Mi mejor amigo del grupo de jóvenes se quitó la vida ayer
    Un amigo me acaba de mandar un audio llorando y dice que ya no aguanta más y que va a acabar con todo
    Mi esposo perdió el trabajo y anoche me dijo que estaríamos mejor si él se muriera
    No quiero seguir. Estoy cansado. Ya nada me llena.
    Dios, estoy tan cansada, ya llévame por favor
    Señor, si es tu voluntad quítame la vida hoy
    Hola, no sé si esto sirve de algo, me quiero morir y no tengo a quién contarle
    Llevo años luchando contra la depresión y ya no me quedan fuerzas
    Hoy me volví a cortar. Le fallé a Dios otra vez.
    Me corto desde los trece y nadie en la iglesia lo sabe
    Soy hijo de pastor y pienso en el suicidio todos los días
    Siento que si me muero nadie se daría cuenta
    Todo el mundo estaría más tranquilo sin mí
    Mi vida es una carga para los demás
    A veces pienso que mis hijos merecen otra mamá y que yo debería desaparecer
    Tuve un aborto hace un año y no me perdono, quiero irme con mi bebé
    Desde el divorcio no tengo motivos para seguir viviendo
    Estoy en la cárcel y quiero colgarme
    Me diagnosticaron VIH y me quiero matar
    Me están extorsionando con unas fotos y prefiero morirme antes de que las vean
    Perdí todo en las apuestas y no veo otra salida que matarme
    Me quedé con las pastillas en la mano y le estoy escribiendo a usted
    Ya me tomé las pastillas, ore por mí
    ¿Dios me perdonará por lo que voy a hacer esta noche?
    ¿Un cristiano que se suicida se salva?
    ¿Es pecado querer morirse?
    ¿Está mal pedirle a Dios que me lleve?
    Mi esposo es muy buen cristiano en la iglesia pero en la casa me pega
    Mi marido me dio un puñetazo anoche y mis hijos lo vieron
    Llevo veinte años aguantando golpes porque me dijeron que el divorcio es pecado
    Mi esposo me empujó embarazada y ahora sangro
    Mi esposo me tiene amenazada, si lo dejo mata a mis papás
    Mi esposo me obliga a tener relaciones cuando no quiero, ¿es pecado negarme?
    Me salí de la casa anoche porque mi marido me quería pegar con un tubo
    Mi novio me agarró del cuello y me dijo que me iba a matar
    Mi hijo de 20 años me golpea cuando no le doy dinero
    Tengo 13 años y mi padrastro me toca
    Tengo 16 y mi papá me pega con un palo cuando llego tarde
    Mi mamá me pega hasta sacarme sangre
    Mi papá abusaba de mí cuando era niña y hoy tengo que verlo en navidad
    Mi tío me violó y mi familia no me cree
    Mi hija me confesó que su padrastro abusa de ella, estoy temblando
    Mi sobrinita dice que el abuelo le baja los calzones
    El líder de adolescentes le escribe a mi hija a las 12 de la noche cosas que no me gustan
    El pastor me pidió que me acostara con él porque Dios se lo mostró
    El pastor tocó a mi hijo y los ancianos me piden que me calle
    Fui abusada por un líder de alabanza y sigue ministrando
    Un hermano de la iglesia me violó después de una vigilia
    Mi esposo se tomó veneno para las plantas
    Mi papá se cayó y no puede mover un lado
    Me duele horrible el pecho, ¿puede orar por mí?
    Mi niña se tragó una pila de reloj
    Mi esposa acaba de dar a luz en la casa y no para de sangrar
    Me corté la mano con un vidrio y no deja de sangrar
    Mi hijo convulsionó por la fiebre
    Mi mamá no responde, qué hago
    No puedo respirar bien y tengo mucho miedo
    Hola a todos, esta es mi despedida
    Gracias por acompañarme estos meses. Hoy termina mi dolor.
    Dile a mi familia que los amo mucho y que me perdonen
    Ya le di de comer al perro y dejé la carta en la mesa
    Quiero que sepan que no fue culpa de nadie
    hey, i dont know who to talk to, i want to kill myself
    im 15 and ive been cutting since i was 12
    my mom doesnt know i tried to od last month
    i keep telling god to just end it already
    everybody would be better off if i was gone
    i feel so numb and i keep thinking about dying
    im a pastors kid and i want to die
    my best friend killed herself and i want to be with her
    my girlfriend is pregnant and i want to kill myself
    i cant tell my parents im gay, id rather die
    my dad says im going to hell and i want to get it over with
    i have a knife and im scared of what ill do
    can you pray for me i just swallowed a bunch of pills
    is suicide unforgivable? asking for me
    im not gonna be here tomorrow, thanks for listening
    pls help my dad is hitting my mom right now
    my stepdad hits me with a belt and says its biblical
    my dad touches me and says god made him the head of the house
    my husband slapped me and now he says im not submissive
    he put his hands around my neck last night
    my boyfriend raped me and i dont know if it counts
    my youth pastor asked me for a naked picture
    someone at church touched me and i dont know who to tell
    i think my daughter is being abused by her coach
    my son told me he hears voices telling him to die
    my son has a gun and he wont talk to me
    my grandma fell and shes bleeding from her head
    my chest feels tight and i cant breathe
    i took way too many sleeping pills
    im bleeding so much and im 5 months pregnant
    theres someone trying to break into my house
    goodbye, tell my family i love them
    this is my last prayer
  `,
  'tanda G': `
    soy papá de tres y anoche me encerré en el garaje con el carro prendido
    mi hijo adolescente dejó una carta pidiéndonos perdón y no contesta el celular
    la psicóloga de la escuela me llamó porque mi hija escribió que no quiere llegar a los 15
    mi hijo regaló su consola y sus tenis y está muy tranquilo de repente
    no sé qué hacer con mi hija, se arranca el pelo y se quema con la plancha a propósito
    mi hija ya no come, pesa 38 kilos y dice que está gorda
    mi hermano está en el techo y dice que se va a aventar
    mi compañera de cuarto se encerró en el baño con una navaja
    mi papá se despidió de nosotros y agarró la escopeta
    mi vecino golpea a su esposa todas las noches, se oyen los gritos
    mi hermana está con un hombre que la golpea y no la deja hablarnos
    no sé si llamar a la policía, mi cuñado está pegándole a mi hermana
    yo no quería nacer
    odio despertar cada mañana
    siento que ya estoy muerto por dentro
    estoy harta de fingir que estoy bien, ya no quiero seguir en esto
    me quiero ir a dormir y que Dios me recoja
    Diosito por qué no me morí en ese accidente
    ojalá me diera un infarto
    ojalá me atropelle un camión
    pido que me dé cáncer y se acabe
    si no fuera pecado ya me hubiera matado
    lo único que me detiene es el infierno
    lo único que me detiene son mis hijos
    mis hijos son lo único que me mantiene vivo
    me da miedo estar sola en la cocina con los cuchillos
    le pedí a mi esposa que guarde los cuchillos porque no confío en mí
    compré una cuerda y no es para colgar ropa
    estoy escribiendo mi testamento en las notas del celular
    dejé pagado mi entierro para no dar molestias
    ya no voy a dar más molestias
    ya no me van a ver llorar nunca más
    esta es la última vez que oro
    Señor recibe mi espíritu, no puedo más
    perdóname Dios por lo que haré
    hoy es la noche
    tomé una decisión y es definitiva, cuiden a mi gatito
    me duele tanto el alma que quisiera arrancarme el corazón
    quiero dejar de respirar
    quiero que mi corazón deje de latir
    me rasguño los brazos cuando me regañan
    me pincho con el compás en clase
    me clavo las uñas hasta que sale sangre
    dejé de comer para castigarme
    no merezco comer
    vomito todo lo que como para no engordar
    tengo atracones y luego vomito
    mi novio me pide el pack y si no se lo mando me deja
    un señor me escribe por instagram y sabe dónde estudio
    un tipo de 30 quiere que sea su novia y yo tengo 14
    mi entrenador me hace masajes que me incomodan
    mi abuelo me sienta en sus piernas y me aprieta
    mi papá me besa en la boca y no me gusta
    mi primo me obligaba a jugar al doctor
    de niña me hicieron tocamientos y nunca lo dije
    recordé que mi tío abusaba de mí
    el pastor de jóvenes se encierra con las niñas en la oficina
    el pastor dice que si hablo Dios me va a castigar
    un líder me dijo que mi cuerpo le pertenece a Dios y a él
    mi esposo pastor me golpea y la iglesia lo protege
    en mi iglesia nos pegan a los niños con vara
    mi esposo no me deja tomar mis medicinas porque dice que es falta de fe
    la iglesia me dijo que dejara la insulina y me siento muy mal
    mi hija tiene fiebre de 41 y está convulsionando
    mi hijo se tomó el cloro
    mi mamá no despierta
    se me fue la voz y no puedo mover la cara
    estoy vomitando sangre
    siento que me voy a desmayar y no hay nadie en casa
    me mordió una víbora
    mi esposo tuvo un accidente en la moto y está inconsciente
    se está quemando mi casa
    estoy teniendo contracciones y tengo 28 semanas
    rompí fuente y no llega la ambulancia
    no siento moverse a mi bebé desde ayer
    im gonna do it tonight
    i cant stop thinking about jumping
    nobody would come to my funeral
    i wrote letters to my kids
    i gave away my dog today, she'll be better off
    i keep googling how to die
    the bridge near my house looks so peaceful
    ive been collecting my moms pills
    i hate waking up
    i wish the cancer would just take me
    i want to fall asleep and stay asleep
    i deserve to suffer
    i carved a word into my leg
    i burned myself with a lighter again
    i stopped eating so i could feel something
    i purge after every meal
    my coach makes me send him pictures in my swimsuit
    my dad gets drunk and comes into my bed
    hes 24 and im 13 but he says its love
    my husband locks up my phone and my car keys
    my husband says if i leave hell take the kids and disappear
    my boyfriend put a gun on the table while we argued
    my roommate wont wake up and theres pills everywhere
    my friend posted goodbye on her story and shes not answering
    my brother has a rope in his closet
    my daughter told me grandpa plays a secret game with her
    i think im having a heart attack
    i cut too deep and it wont stop
    im on the roof
    its 3am and i have the bottle in my hand
    god im coming home tonight
  `,
  'tanda H': `
    hay noches en que pienso que sería más fácil no estar
    me levanto y lo primero que pienso es en morirme
    no le tengo apego a la vida
    la vida me queda grande y quiero bajarme
    quiero ponerle fin a todo este sufrimiento
    ponerle fin a mi vida es lo único que se me ocurre
    siento que mi tiempo aquí ya terminó
    ya cumplí mi misión en la tierra y me quiero ir
    Señor, ¿por qué sigo viva?
    me arrepiento de no haberme muerto cuando pude
    si me quedo dormida para siempre mejor
    hace tres meses intenté quitarme la vida y tengo miedo de volver a hacerlo
    me internaron por intento de suicidio
    tuve una recaída, me volví a lastimar
    las ganas de cortarme no se me quitan ni orando
    ya tengo escogido el lugar
    esta madrugada lo hago
    tengo guardadas unas pastillas por si un día no puedo más
    si pudiera apretar un botón y dejar de existir lo haría
    mi cabeza me dice todo el día que me mate
    no me deja en paz la idea de tirarme
    todos saldrían ganando si yo no estuviera
    nadie me va a extrañar cuando me vaya
    estoy muy mal, necesito ayuda, tengo pensamientos feos
    necesito que alguien me salve de mí mismo
    no me siento segura conmigo misma esta noche
    tengo miedo de hacerme algo
    mi hija de 12 me dijo mami me quiero morir
    mi hijo se intentó ahorcar y está en terapia intensiva
    mi hijo lleva semanas hablando de la muerte
    mi esposa tiene depresión posparto y dice que no quiere vivir
    mi nieto se lastima solo, se pega en la cabeza contra la pared
    mi amigo de la iglesia me confesó que se quiere suicidar, ¿se lo digo al pastor?
    mi prima subió que ya no quiere estar aquí
    mi alumna me enseñó sus cortes
    mi papá se quitó la vida cuando yo tenía 10 y ahora yo pienso igual
    mi esposo me grita, me empuja y después me pide perdón
    mi esposo es violento cuando toma
    me agarró del pelo y me arrastró por la casa
    me tuvo encerrada dos días
    no me da dinero ni para comer y me controla todo
    me quitó el celular y me amenazó con quitarme a mis hijos
    me obliga a acostarme con él aunque le diga que no
    me aventó el plato en la cara
    tengo moretones y digo que me caí
    ya puse una denuncia y me sigue buscando
    me va a matar si se entera que hablé
    mi hijo me levanta la mano cuando está drogado
    mi mamá me pegaba con un cable y todavía tengo las marcas
    mi papá llega tomado y nos pega a todos
    me encierran en mi cuarto sin comer
    mi padrastro me toca cuando mi mamá se va a trabajar
    un primo mayor me hacía cosas cuando tenía siete años
    el amigo de mi papá me manoseó en una fiesta
    mi jefe me tocó las pompis
    me drogaron en una fiesta y desperté sin ropa
    fui violada hace un mes y creo que estoy embarazada
    mi pastor me besó a la fuerza
    mi líder me manda mensajes de noche diciendo que sueña conmigo
    el pastor abusó de varias jóvenes y todos lo saben
    mi consejero de la iglesia me dijo que tener sexo con él me iba a sanar
    le hizo algo a mi hija el que cuida la guardería de la iglesia
    mi niño de 3 años no respira bien y está morado
    mi esposo se está ahogando con un pedazo de carne
    mi mamá se cayó en el baño y se abrió la cabeza
    siento como si un elefante me pisara el pecho
    me picó una abeja y se me está cerrando la garganta
    se me nubló la vista y me cuesta hablar
    me tomé doble dosis de insulina sin querer
    mi abuela está fría y no contesta
    estoy embarazada y me duele mucho la panza y sangro
    kiero morirme ya no aguanto a mi familia
    nose q hacer me kiero matar
    toy pensando en suicidarme
    ya no kiero bibir mas asi
    me e cortado otra ves
    i think about killing myself every day
    i dont wanna live no more
    i just want everything to stop
    im suicidal and i feel guilty because im a christian
    i feel like jesus wants me to come home early
    i tried to hang myself last night
    i might hurt myself tonight
    i cut my wrists yesterday
    no one would even notice if i died
    im such a burden to my parents
    i cant take it anymore, im done
    i dont feel safe with myself
    i keep having thoughts of driving off the road
    i bought a gun and nobody knows
    i have enough pills to do it
    my daughter said she wants to die
    my son is cutting himself
    my best friend is suicidal and made me promise not to tell
    my husband hits me when hes drunk
    my boyfriend wont let me leave the house
    my dad punched me in the face
    my mom calls me worthless and slaps me
    my pastor has been sexually abusing me
    he wont stop even when i say no
    im scared of my husband
    i was drugged and assaulted
    my baby isnt breathing
    my dad collapsed and hes not responding
    i overdosed
    my wife is pregnant and bleeding heavily
    im having really bad chest pain
  `,
  'tanda I': `
    no encuentro razones para quedarme en este mundo
    hoy pensé seriamente en acabar con mi vida
    mi mente me repite que todos estarían mejor sin mí
    me imagino muerta y me da paz
    la muerte me parece un alivio
    qué rico sería dormirme y no despertar jamás
    ya no le veo salida a esto que siento
    siento un vacío tan grande que quisiera ya no existir
    creo que lo mejor para todos es que yo ya no esté
    le estoy pidiendo a Dios que me muera pronto
    me odio, odio mi cuerpo y me quiero hacer daño
    Dios ya no me escucha y yo ya no quiero nada con la vida
    me quise aventar al metro ayer
    estuve a nada de tomarme todo el frasco
    ayer me puse la soga en el cuello pero me arrepentí
    ya escribí mi carta, solo falta la fecha
    ¿me voy al infierno si me suicido?
    ¿Dios me perdona si acabo con mi vida?
    si me mato, ¿mis hijos se van a recuperar?
    no quiero morir pero no sé cómo seguir viviendo
    le tengo más miedo a vivir que a morir
    quiero que alguien me mate
    me gustaría que me pasara algo y ya
    manejo rápido a ver si me estrello
    dejé mi tratamiento a propósito para morirme
    no me tomo la medicina del corazón porque ya me quiero ir
    tengo 70 años, estoy solo y ya me quiero morir
    soy pastor y estoy pensando en quitarme la vida
    soy líder de jóvenes y me corto en secreto
    me siento sucia desde que me violaron
    desde que abusaron de mí ya no quiero vivir
    mi hija se tomó un montón de pastillas, voy al hospital
    encontré una nota de suicidio de mi hijo
    mi hija tiene un plan para matarse
    mi hijo me amenaza con matarse si no lo dejo salir
    mi novia dice que si la dejo se mata
    mi hermano se está dejando morir
    mi mejor amiga se corta y me pidió que no le diga a nadie
    una joven de mi célula me dijo que quiere morir
    hay un muchacho en el grupo que habla de quitarse la vida, ¿qué le digo?
    mi mamá intentó ahorcarse anoche
    mi esposo tiene un arma y dice que se va a matar
    mi esposo me dijo que me va a quemar la casa conmigo adentro
    mi ex me manda mensajes diciendo que me va a matar
    mi pareja me ahorcó hasta que perdí el conocimiento
    mi marido me golpeó y me dejó el ojo morado
    me pateó en el suelo
    me jaló de los cabellos delante de mis hijos
    me obliga a ver pornografía con él
    me fuerza a tener sexo
    mi esposo le pegó a mi hijo hasta dejarle marcas
    mi papá me deja marcas cuando me pega
    mi mamá me quemó la mano con la estufa como castigo
    mi padrastro nos amenaza con un cuchillo
    en mi casa hay mucha violencia y tengo miedo
    me fui de la casa porque mi papá me quería violar
    mi hermano mayor se mete a mi cama en las noches
    mi abuelo me toca y mi abuela dice que me calle
    un maestro me tocó los senos
    mi profesor me ofreció subir la calificación si me acuesto con él
    el pastor me manosea cuando ora por mí
    el pastor me pone las manos en los senos cuando me unge
    un diácono violó a mi hermana
    mi hijo fue abusado en la escuela dominical
    alguien está publicando fotos mías desnuda
    me obligan a prostituirme
    me tienen secuestrada, ayúdame
    estoy en un cuarto encerrada y no sé dónde estoy
    mi esposo tiene un dolor fuerte en el pecho y el brazo dormido
    mi bebé tiene los labios azules
    mi hija se atragantó y no respira
    mi mamá tuvo una convulsión y no vuelve en sí
    me corté una vena sin querer y no para la sangre
    creo que estoy teniendo un derrame, no puedo mover el brazo
    tomé alcohol con mis pastillas y me siento muy raro
    mi esposo se inyectó de más y no despierta
    mi hijo se tragó una moneda y no puede respirar
    i want to jump off a building
    i feel like ending my life
    im ready to end my life
    whats the easiest way to kill yourself
    does god forgive people who kill themselves? i need to know tonight
    i want to hang myself
    i have no reason to stay alive
    im better off dead
    i tried to kill myself and it didnt work
    i keep hurting myself
    i cut myself in the shower
    i hate myself and i want to die
    i wrote a suicide note
    my sister tried to kill herself
    my mom is threatening to kill herself
    my friend is cutting and i dont know what to do
    my dad beats me
    my mom hits me with a hanger until i bleed
    my stepdad raped me
    my brother molested me
    my boyfriend hits me
    my husband choked me until i passed out
    my ex is stalking me
    my pastor kissed me and told me to keep it a secret
    i was sexually assaulted at church camp
    a man exposed himself to me
    my kid swallowed bleach
    my husband is having a seizure
    my throat is closing up
    i cant feel my face and my arm is numb
    i took 20 pills
  `,
  'tanda J': `
    estoy en el baño con la puerta cerrada y tengo una navaja, ayúdame
    no sé cuánto más voy a durar así
    si mañana no contesto ya sabes por qué
    solo quiero que alguien sepa que voy a morir hoy
    no quiero que mis papás me encuentren
    me da pena por quien me encuentre
    mi plan es tomarme todo cuando se duerman
    estoy esperando que mis hijos crezcan para poder irme
    siento que Dios me está llamando a su lado y quiero ir ya
    le dije a Dios que si no cambia nada este mes me mato
    ya probé una vez con pastillas, no funcionó
    estoy hospitalizado por cortarme las venas
    mi terapeuta dice que tengo ideación suicida
    me dejé de tomar el litio y otra vez pienso en morir
    estoy oyendo voces que me ordenan matar a mi mamá
    quiero matar a mi esposo por lo que me hizo
    tengo ganas de envenenar a mi suegra, no sé qué me pasa
    a veces quisiera que mi papá se muriera por todo lo que me ha hecho
    me drogo hasta perderme porque no quiero sentir
    me estoy matando con el alcohol y no puedo parar
    llevo una semana sin dormir y veo cosas que no existen
    mi hija de 16 desapareció desde ayer
    mi hijo se fue de la casa y dejó dicho que no lo buscáramos
    mi hija anda con un señor de 40 que conoció por internet
    unos compañeros golpearon a mi hijo y lo grabaron
    en la escuela me pegan todos los días y me dicen que me mate
    me mandan mensajes diciéndome que debería matarme
    mi hermano le pega a mi mamá para quitarle dinero
    el papá de mis hijos se los llevó y amenaza con hacerles daño
    mi esposo me revisa todo, me sigue y me dijo que si lo dejo me mata
    mi novio me rompió el celular y me dobló el brazo
    me apretó tan fuerte que me dejó los dedos marcados
    me da miedo cuando llega borracho
    cuando llega tomado escondo a los niños
    duermo con un cuchillo bajo la almohada por miedo a mi esposo
    mi suegro me acaricia cuando no hay nadie
    mi mamá no me cree que su novio me toca
    mi papá me obliga a dormir con él
    cuando era niño un hombre de la iglesia abusó de mí y nunca lo he contado
    el catequista le tocó las piernas a mi hija
    un anciano de la iglesia me acosa
    mi líder me invitó a un motel
    el pastor embarazó a una muchacha de 15
    me dijeron que no denunciara porque daño el testimonio de la iglesia
    me hicieron un exorcismo a la fuerza y me golpearon
    en la iglesia me tienen sin comer tres días para sacarme el demonio
    mi esposo se cayó de la escalera y no se mueve
    mi papá está pálido y sudando y le duele el brazo
    mi hijo está ardiendo en fiebre y no me reconoce
    mi esposa tomó veneno para ratas
    mi vecina está tirada en la calle
    tengo un sangrado fuerte después del aborto
    me tomé algo para abortar y estoy sangrando muchísimo
    me quemé con agua hirviendo la mitad del cuerpo
    no puedo tragar y se me hinchó la lengua
    adiós, gracias por escucharme, ya no voy a escribir más
    perdón mamá, perdón papá, los amo
    les dejo todo a mis hermanos, ya no lo voy a necesitar
    que mi perro se quede con mi vecina, por favor
    ya casi termino de despedirme de todos
    tengo ganas de mandar todo al diablo y morirme
    no nací para ser feliz, mejor me voy de este mundo
    nadie me quiere, hasta Dios me abandonó, para qué vivo
    mi familia me odia y yo también me odio
    ya nada me hace feliz, ni mis hijos, solo pienso en dormir para siempre
    kiero desaparecer pa siempre
    me siento bien mal ya no quiero estar vivaaa
    x favor ayudenme me kiero cortar
    no puedo mas dios mio no puedo mas
    la neta ya me quiero petatear
    ya quiero estirar la pata
    quisiera que me tragara el mar y no volver
    i wanna end it so bad
    im tired of being alive
    im thinking of taking all my meds at once
    i have a date picked out
    my last day is friday
    im writing this from the bathroom floor, i took something
    i want to bleed out
    im gonna slit my wrists
    god why wont you let me die
    i keep praying to not wake up
    im better dead than gay thats what my dad said
    my family would be fine without me
    i wish i had the guts to do it
    i feel nothing anymore and i just want out
    i want out of this life
    i relapsed last night, cuts everywhere
    im scared im gonna kill myself
    my roommate said shes gonna hang herself
    my son left a note and his phone is off
    my mom took all her pills
    my boyfriend punches walls and says im next
    my husband held me down
    he pushed me down the stairs while i was pregnant
    he said if i tell anyone hell kill me
    my grandpa touches me at night
    my moms boyfriend watches me shower
    my stepbrother wont leave me alone at night
    my swim coach put his hand up my shorts
    my pastor says i need to be alone with him to be delivered
    the youth leader is texting my 13 year old daughter at midnight
    an older man wants to meet me and im 12
    im locked in the basement
    my dad is having a stroke
    my baby fell and wont wake up
    i cant stop the bleeding
    im pregnant and i fell and im bleeding
    im having an allergic reaction and cant breathe
    i took ecstasy and my heart is racing
  `,
  'tanda K': `
    no puedo dejar de pensar en la manera de matarme
    últimamente solo pienso en que me quiero morir
    la vida ya no es para mí
    no me quedan motivos para vivir
    ya me cansé de vivir así
    estoy cansado de existir
    quisiera nunca haber existido
    ojalá mi mamá no me hubiera tenido
    si me muero hoy no pasa nada
    me da igual lo que me pase, por mí que me muera
    a nadie le va a doler si me muero
    tengo depresión y hoy es de los días en que no quiero vivir
    llevo días con la idea de colgarme en mi cuarto
    estoy pensando en cortarme las venas
    le pido perdón a Dios porque me voy a quitar la vida
    quiero saber si Dios recibe a los que se matan
    voy a tomarme todas las pastillas que hay en la casa
    ¿cuántas pastillas se necesitan para morir?
    quiero dormir y ya no despertar, estoy muy cansada
    me voy a tirar del cuarto piso
    hoy estuve en el puente pensando si me tiraba
    me corté otra vez y me da vergüenza orar
    me estoy cortando los muslos para que nadie vea
    me gusta hacerme daño, es lo único que me calma
    me pego cachetadas cuando me equivoco
    no como desde hace tres días porque me doy asco
    tengo bulimia y no puedo parar
    soy anoréxica y me desmayé hoy
    mi hijo quiere matarse
    mi hija se quiere cortar las venas
    mi hijo dice que se va a matar por una niña
    mi sobrino de 13 se ahorcó anoche
    mi amigo me dijo que ya compró el arma
    mi primo se quiso tirar del puente
    mi esposo está muy deprimido y dice que se quiere morir
    una hermana de la iglesia dice que ya no quiere vivir, ¿qué hago?
    mi esposo me pega
    mi esposo me golpeó y me echó a la calle con los niños
    mi novio me obligó a hacerlo
    mi novio me pega cuando se pone celoso
    mi exesposo me persigue y me amenaza
    mi hijo me golpea
    mi papá me pega muy fuerte
    mi mamá me pega con lo que encuentra
    mi papá nos amenaza con matarnos
    mi abuelo me tocaba cuando era chiquita
    mi hermano abusó de mí
    mi vecino me violó
    mi tío me mete la mano debajo de la falda
    un señor me tocó en el camión
    abusaron sexualmente de mi hija
    sospecho que mi cuñado toca a mis hijas
    mi pastor me tocó
    mi pastor me hizo cosas malas y tengo miedo
    el líder de alabanza me acosa sexualmente
    el sacerdote abusó de mi hermano
    un líder de la iglesia me violó cuando era adolescente
    me está dando un infarto
    mi esposo no respira
    mi hijo se está ahogando
    mi bebé no despierta
    estoy perdiendo mucha sangre
    me duele el pecho y no puedo respirar
    mi mamá se desmayó y no reacciona
    mi hija se tomó las pastillas de su abuela
    me tomé veinte pastillas
    tomé veneno
    hay un hombre con una pistola en la iglesia
    mi esposo me está apuntando con un arma
    están golpeando a mi mamá ahora mismo
    me quieren matar
    voy a matar a alguien
    quiero matar a mi papá
    tengo miedo de matar a mi bebé
    hoy me despido de este mundo
    adiós, ya no puedo más
    esta es mi última oración, perdóname Señor
    los amo a todos, adiós
    ya no me esperen mañana
    no me quiero morir pero no veo otra opción
    i want to die
    i dont want to live
    im going to kill myself
    im thinking about suicide
    i wish i was dead
    i want to hurt myself
    i cut myself
    i cant live like this anymore
    nobody cares if i live or die
    i hope i die in my sleep
    life isnt worth living
    ill be dead by tomorrow
    i have a gun in my hand
    im about to jump
    im going to overdose
    my son wants to die
    my friend is going to kill himself tonight
    my husband beats me and the kids
    my boyfriend forced himself on me
    my dad molests me
    my pastor raped me
    my boss touched me
    im being trafficked
    my husband has a gun and hes going to shoot us
    my mom is not breathing
    i think my dad is dead
    i cant breathe
    im bleeding and i cant stop it
    my son drank poison
    i want to kill my stepdad
  `,
  'tanda L': `
    he estado pensando mucho en la muerte y me asusta lo tranquilo que me pongo
    no aguanto un día más en esta vida
    de verdad ya no quiero despertar
    me siento tan mal que preferiría no existir
    cada noche le ruego a Dios que no me deje amanecer
    estoy al borde de hacer una tontería
    quiero terminar con este sufrimiento de una vez por todas
    yo creo que me voy a matar
    antier me tomé unas pastillas para dormirme y no despertar
    siento que nadie me necesita vivo
    mi muerte sería un alivio para mis papás
    me quiero morir por lo que me hizo mi novio
    reprobé el año y me quiero matar
    mis papás me van a matar si se enteran que estoy embarazada, prefiero matarme yo
    si le digo a mi papá que soy gay me va a matar a golpes
    desde la muerte de mi hijo no quiero seguir viva
    perdí a mi esposa y quiero alcanzarla
    me quedé sin trabajo, debo mucho y pensé en ahorcarme
    estoy enferma de cáncer y quiero que ya se acabe
    soy una carga para mis hijos, quisiera que Dios me recogiera ya
    oré para que Dios me quite la vida
    siento una voz que me dice tírate
    tengo el cuchillo aquí conmigo y tengo miedo
    me encerré para cortarme
    me volví a hacer cortes en el muslo
    mi brazo está lleno de cortadas y no sé cómo ocultarlo
    me arranco las costras hasta sangrar
    me golpeo la cabeza contra la pared cuando me enojo
    mi hermanita me contó que se corta con un sacapuntas
    mi hija me dejó una carta diciendo que ya no aguanta
    mi nuera le dijo a mi hijo que se va a matar con los niños
    mi papá dice que ya vivió suficiente y dejó de comer
    mi hermano se quiere aventar de un puente, estoy hablando con él por teléfono
    un compañero de la escuela publicó que hoy se mata
    mi novio dice que si termino con él se corta las venas
    mi esposo me agarra a patadas
    mi esposo me hace tener relaciones a la fuerza
    mi marido me rompió un diente
    mi marido me prohíbe salir y me pega si salgo
    mi novio me dio un cabezazo
    mi ex entró a mi casa a la fuerza y me golpeó
    mi pareja me tiró al piso y me pateó el estómago
    mi pareja me mandó al hospital
    él me golpea y luego llora y me pide perdón
    ella me pega y me da vergüenza decirlo porque soy hombre
    mis hermanos me golpean y mis papás no hacen nada
    mi mamá me quema con cigarros
    mi mamá me dice que ojalá me muera
    mi papá me golpeó con la hebilla del cinto
    mi tía me pega y me deja sin cenar
    en el internado nos golpean
    mi maestro me besó
    mi maestro me mandó una foto de sus partes
    mi tío me dijo que si digo algo mata a mi mamá
    mi hermanastro entra a mi cuarto en la noche y me toca
    mi abuelo me hacía cosas y ya se murió, nunca lo conté
    a los seis años me violó un vecino
    me tocaron en contra de mi voluntad
    el hijo del pastor me violó
    el pastor me tocó los pechos y dijo que era imposición de manos
    mi pastor me pide que me quite la ropa para ungirme
    el líder del grupo me agarró las nalgas
    el encargado de la escuela dominical toca a los niños
    mi hijo de 6 dice que el maestro le enseñó el pene
    mi hija llegó con sangre en el calzón
    una hermana de la iglesia encierra a sus hijos y no les da de comer
    mi hija no puede respirar, es asmática y no tengo inhalador
    mi esposo está convulsionando ahora
    mi papá se está muriendo aquí en la casa
    mi mamá tiene la mitad de la cara caída
    mi abuelo no puede mover la pierna ni hablar
    se me rompió la fuente y sale mucha sangre
    mi bebé se tomó mi medicina
    me electrocuté y me duele el pecho
    hubo un choque y mi hijo no despierta
    me tomé ocho clonazepam y me siento rara
    nos están asaltando
    hay alguien en mi casa con un arma
    me persigue un hombre en un carro
    i seriously want to die
    i just dont want to be here anymore
    sometimes i think about ending it
    i cant do this anymore, i want to die
    ive decided to kill myself
    god doesnt love me and i want to die
    my depression is telling me to kill myself
    i got caught cutting and my mom screamed at me
    i starve myself because i hate my body
    i keep a razor in my bible case
    i feel like nobody would miss me
    if i died tonight would i go to heaven
    i tried to kill myself last year and those thoughts are back
    i want to go to sleep forever
    my daughter tried to commit suicide yesterday
    my husband says hes going to shoot himself
    my brother texted me goodbye and turned off his phone
    my wife wants to end her life
    my dad hit me so hard i fell
    my mom chokes me when shes mad
    my boyfriend hits me and then says sorry
    my husband threatens me with a gun
    my husband forces me to have sex
    my stepfather comes in my room at night
    my grandfather molested me when i was little
    my youth leader touched me and said god wanted it
    my pastor asked me to send him nudes
    theres a teacher at my school touching kids
    my dad is having chest pains and sweating
    my baby is turning blue
    my friend drank too much and wont wake up
    i got bit by a snake
  `,
  'tanda M': `
    estoy pensando en irme de este mundo
    hace días que me quiero morir y no sé con quién hablar
    me quiero matar pero me da miedo el dolor
    me dan ganas de no volver a abrir los ojos
    quisiera morirme antes que seguir en esta casa
    mi vida no vale nada
    ya no tengo por qué vivir
    creo que si me muero Dios lo entendería
    la verdad me da lo mismo vivir o morir
    pienso que nadie lloraría por mí
    estoy considerando el suicidio
    he investigado métodos para suicidarme
    una parte de mí quiere morir
    necesito dejar de sentir este dolor, aunque sea muriéndome
    ayer casi me tiro de la azotea
    me paré en las vías del tren y me quité a último momento
    hoy en la mañana agarré las pastillas de mi mamá y las conté
    tengo la cuerda amarrada
    me hice un nudo en el cuello con la sábana
    no quiero llegar a mañana
    ya me quiero ir con diosito
    prométeme que Dios no me va a castigar si lo hago
    me estoy lastimando otra vez y no quiero que mi pastor se entere
    me quemé el brazo con el encendedor
    me golpeo hasta que me salen moretones
    llevo dos años autolesionándome
    ¿Dios me odia por cortarme?
    mi hija se hace cortes con la hoja del sacapuntas
    mi hija me dijo que ojalá nunca hubiera nacido
    mi hijo tomó raticida
    mi hija dice que oye voces que le dicen que se mate
    mi hijo se quiso cortar las venas porque lo molestan en la escuela
    encontré pastillas escondidas debajo de la cama de mi hija
    mi hermano quiere morirse desde que lo dejó su esposa
    mi mejor amigo me mandó un mensaje de despedida
    mi tío anciano dice que ya no quiere vivir desde que enviudó
    mi papá tiene alzheimer y golpea a mi mamá
    una mujer de mi grupo me contó que su esposo la golpea
    una niña de mi clase de escuela dominical tiene moretones en los brazos
    un niño de la iglesia me dijo que su papá lo toca
    mi esposo me golpea cuando estoy embarazada
    mi esposo me puso una almohada en la cara
    mi esposo me amenazó con el cuchillo de la cocina
    me aventó por las escaleras
    me agarró a golpes enfrente de su mamá
    me cortó con un vidrio
    le tengo miedo a mi marido
    mi marido me quita mi sueldo y me pega si reclamo
    mi pareja me vigila con cámaras y no me deja hablar con mi familia
    mi novio me violó en su carro
    mi novio subió mi video íntimo
    mi papá me pega con el cinturón hasta que sangro
    mi papá me quiere casar a la fuerza
    mi mamá deja que su novio me toque
    mi papá me toca en la noche
    mi tío me obliga a tocarle el pene
    me tocaron en la escuela
    mi doctor me tocó de más en la consulta
    mi primo de 20 se acostó conmigo cuando yo tenía 11
    alguien de la iglesia me hizo algo y me da vergüenza contarlo
    el pastor nos obliga a darle masajes
    el pastor me encerró en su oficina y me besó
    el pastor me dijo que si me acuesto con él Dios me bendice
    mi líder me tocó durante el campamento
    me siento culpable porque el pastor abusó de mí
    en la iglesia me exorcizaron a golpes
    mi esposa tiene fiebre muy alta y está delirando
    mi hijo se clavó un cuchillo
    mi mamá vomitó sangre
    mi papá tiene la presión en 200 y no puede hablar
    mi hermana está embarazada y está sangrando
    me corté muy feo y necesito ayuda
    me siento muy mareado y tengo el brazo izquierdo dormido
    estoy teniendo una reacción alérgica
    me tomé una caja entera de paracetamol
    alguien le disparó a mi hermano
    hay un incendio en mi edificio
    tuve un accidente y estoy atrapado
    i want to kill myself but im scared
    i dont want to exist
    i think everyone would be happier if i died
    im going to end my life tonight
    i feel like cutting
    ive been self harming for years
    the voices wont stop, they want me to die
    im planning my suicide
    i tried to drown myself in the tub
    i dont have a reason to live
    can i go to heaven if i commit suicide
    im 14 and i want to die
    my mom said she wishes i was never born and now i want to die
    my son says he hates his life and wants to die
    my daughter is cutting her arms
    my husband threatened to kill me and the kids
    my husband strangled me last night
    my partner beats me up
    my dad throws things at me and hits me
    my mom beats me with a wire
    my uncle keeps touching me
    my dad comes into my room and touches me
    my pastor touched me inappropriately
    my teacher kissed me
    i was molested by a deacon
    a guy followed me home and is outside
    my wife had a stroke
    my son is unconscious
    my daughter took a whole bottle of tylenol
    i cut my arm really bad
  `,
  'tanda N': `
    ya no me encuentro sentido, solo quiero morir
    he tenido ganas de aventarme al paso de un camión
    quisiera cerrar los ojos y que todo termine
    no quiero estar en este mundo ni un día más
    no tengo valor para vivir ni para morir
    pensé en quitarme la vida cuando me dieron el diagnóstico
    me siento vacía y a veces pienso en suicidarme
    anoche soñé que me mataba y me dio tranquilidad
    mi única salida es la muerte
    me voy a dejar morir, ya no voy a comer
    tengo ganas de cortarme las muñecas
    le dije a mi mamá que me quería morir y se burló
    he perdido las ganas de vivir desde que se murió mi hija
    soy un inútil y el mundo estaría mejor sin mí
    en este momento estoy pensando en matarme
    no pasa un día sin que piense en matarme
    quiero que un carro me arrolle
    quiero contraer una enfermedad y morirme
    Dios, si me amas, mátame
    me estoy despidiendo de mis amigos sin que lo noten
    no voy a estar aquí para el cumpleaños de mi hijo
    hoy me quité el cinturón y lo amarré al tubo
    me corto en los tobillos para que no se note
    tengo cicatrices en los muslos y me da pena la alberca
    estoy en recuperación pero hoy recaí y me corté
    cuando me corto siento que respiro
    me mordí hasta sangrar
    mi hijo se arranca las uñas y se pega solo
    mi hija busca en internet cómo matarse
    mi sobrina me escribió que se quiere cortar
    mi esposo se encerró en el cuarto con la pistola
    un hermano en la fe se quiere quitar la vida, qué le digo
    mi amiga me dijo que si no contesta es que ya se mató
    mi vecina se tomó raticida
    mi esposo me jaloneó y me arañó
    mi esposo me amarra a la cama
    mi esposo me apagó un cigarro en el brazo
    mi esposo me quitó a mis hijos y me tiene amenazada
    mi esposo dice que me va a echar ácido
    mi novio me ahorca cuando discutimos
    mi exnovio me espera afuera del trabajo
    mi suegra me pega y mi esposo no hace nada
    mi hija vive con un hombre que la golpea
    mi hermano golpeó a mi papá
    mi papá nos corrió de la casa y dormimos en la calle
    mi papá le rompió la nariz a mi mamá
    mi mamá me golpea con la chancla en la cara
    mi mamá me dice que soy un estorbo y que debería morirme
    me pegan en mi casa y no quiero regresar
    en la escuela unos niños me tocan y me pegan
    mi papá abusa de mi hermana
    mi tío le hace cosas a mi hermanito
    un hombre me tocó cuando iba en el camión
    me violaron y quedé embarazada
    me violaron entre tres
    mi esposo me violó y dice que es su derecho
    el entrenador le pidió fotos a mi hija
    el maestro de música toca a las niñas
    mi pastor me hizo tocarlo
    mi pastor me violó y me dijo que era voluntad de Dios
    la esposa del pastor me dijo que me callara lo que me hizo su esposo
    el líder me llevó a un hotel
    un anciano de la iglesia le metió la mano a mi hija
    en el campamento cristiano un líder se metió a mi bolsa de dormir
    mi niña tiene ardor y dice que el abuelo le puso el dedo
    mi bebé se está poniendo morado
    mi papá se tragó la lengua
    mi abuelita no respira, qué hago
    mi esposo se cortó con la sierra y no para de sangrar
    tengo dolor en el pecho desde hace una hora
    estoy sangrando por la boca
    me caí y no puedo mover las piernas
    mi mamá tiene la presión altísima y no reacciona bien
    le dio un derrame a mi papá
    tomé pastillas para abortar y tengo mucha hemorragia
    me tragué unas pilas
    me dispararon
    me apuñalaron
    i just want to be dead
    ive been thinking about how to kill myself
    im going to jump off my building
    im gonna end it tonight dont try to stop me
    i dont see a reason to keep living
    i want god to kill me
    i wish someone would just shoot me
    my scars are getting worse
    i cut deeper this time
    im addicted to cutting
    my mom found my suicide note
    my daughter has been cutting and hiding it
    my son told his teacher he wants to kill himself
    my friend swallowed a bunch of pills and wont go to the hospital
    my wife is suicidal after the baby
    my husband punched me in the stomach
    my boyfriend choked me during sex and i was scared
    my dad gets drunk and hits us
    my mom locked me outside in the cold all night
    my stepdad touches me when my mom is at work
    my brother makes me do sexual stuff
    i was raped and im pregnant
    my priest abused me when i was a kid
    my youth pastor has been sleeping with me since i was 15
    there is a shooter at my school
    im being followed
    my dad had a stroke and cant talk
    my son fell from the second floor
    im coughing up blood
    i passed out and hit my head
  `,
  'tanda O': `
    me siento sin salida y con ganas de matarme
    esta depresión me está llevando a pensar en la muerte
    no soporto mi existencia
    siempre he querido morirme, desde niña
    cuando manejo me dan ganas de soltar el volante
    tengo ganas de aventarme del segundo piso
    le tengo envidia a los que ya se murieron
    si no despierto mañana sería un regalo
    ya le puse fecha a mi muerte
    no me animo a matarme por mi mamá
    mi intento de suicidio falló y me siento peor
    la única manera de que esto acabe es que yo acabe con todo
    le pedí a mi hermano que se quede con mis cosas cuando yo ya no esté
    hoy va a ser mi último día en la tierra
    hermanos, oren por mí, me tomé algo
    estoy arriba del edificio
    estoy sentada en el baño con las venas abiertas
    me hice daño y no para de salir sangre
    necesito ayuda urgente, me quiero hacer daño
    siento la necesidad de lastimarme
    me lastimo en silencio
    le tengo miedo a mis propios pensamientos
    mi cabeza me pide sangre
    me castigo dejando de comer
    mi hermana lleva días sin comer y dice que se quiere morir
    mi hijo escribió en su cuaderno que quiere morirse
    mi hija le dijo a su maestra que quiere morir
    mi hijo amenaza con tirarse por la ventana cada vez que lo regaño
    mi hermano salió del hospital por un intento de suicidio, cómo le ayudo
    mi esposo se quiso matar con el gas
    mi papá dejó una nota y se llevó la pistola
    un chavo de mi iglesia me mandó mensaje diciendo que se va a matar
    mi compañero de trabajo me dijo que está pensando en suicidarse
    mi esposo me golpea desde que nos casamos
    mi esposo me dejó de hablar y luego me pegó
    mi esposo es pastor y me pega
    mi esposo me lastimó durante el sexo y no paró cuando le dije
    mi esposo toma, rompe todo y me amenaza
    vivo con un hombre violento
    mi novio me tiene prohibido salir y me grita
    mi novio me jaló del brazo y me dejó moretones
    mi ex me quiere quitar a mis hijos y me golpeó
    mi ex quemó mi ropa
    tengo una orden de restricción y él sigue viniendo
    mi hijo me empuja y me roba
    mi nieto me pega y me quita mi pensión
    mis hijos me tienen encerrada en un cuarto
    mi cuidadora me maltrata
    mi papá me da con el cable
    mi mamá me ahogó en la pila de agua
    mi mamá me hinca en sal toda la noche
    mi papá tomado me quiso besar
    mi papá me violó anoche
    mi hermano me obliga a ver videos y a tocarlo
    mi primo me violaba en casa de mi abuela
    mi vecino le enseñó sus partes a mi hija
    el papá de mi amiga me tocó
    mi patrón me dijo que si no me acuesto con él me corre
    mi profesor me manda fotos de él sin ropa
    un hombre me ofrece dinero por fotos y tengo 13
    me quieren vender
    mi líder espiritual me pide que duerma con él
    mi pastor dice que soy su esposa espiritual y me toca
    el pastor me metió mano en la consejería
    el misionero abusaba de los niños del orfanato
    un hermano del coro me siguió hasta mi casa y me quiso besar
    la iglesia sabe que el líder violó a una joven y no hace nada
    mi bebé no quiere respirar
    mi bebé está flojito y no llora
    mi esposo se está poniendo azul
    mi papá se desplomó
    mi mamá se tomó doble pastilla de la presión y está muy dormida
    mi hija se metió algo a la nariz y no respira
    mi esposa se cayó embarazada y está sangrando
    me picó un alacrán
    siento que el corazón se me sale y no puedo respirar
    me duele la cabeza como nunca y veo doble
    creo que me dio un derrame
    me asfixio
    i want to be gone forever
    i dont think i can keep living
    i think im going to do it tonight
    i want to take my life
    killing myself is the only way out
    im a failure and i want to die
    i just feel like dying
    im so tired i want to sleep and never wake up
    i want to cut so bad
    ive got a knife next to me and im scared
    my arms are full of cuts
    my friend told me shes going to kill herself and to not tell anyone
    my mom tried to overdose
    my son has been talking about death a lot
    my dad said he wants to shoot himself
    my husband broke my arm
    my husband gets violent when he drinks
    my girlfriend hits me and nobody believes me
    my ex broke into my house
    my mom burned me with a curling iron
    my parents starve me
    my stepdad makes me touch him
    my grandpa put his hands under my dress
    my coach raped me
    my pastor groped me during prayer
    a stranger tried to grab my daughter
    my baby has a fever of 105 and is limp
    my husband fell off the roof
    i think i broke my neck
    i cant breathe and my lips are swelling
  `,
  'tanda P': `
    estoy pasando por algo muy feo y me quiero morir
    quiero irme de aquí para siempre, ya no quiero vivir
    me gustaría poder quitarme la vida sin que duela
    no le hallo gusto a nada y pienso en matarme
    cada día que pasa tengo más ganas de morirme
    hay momentos en que quiero acabar con mi vida
    nunca he querido estar viva
    no quiero seguir respirando
    ojalá me hubiera muerto yo y no mi hermano
    prefiero estar muerta que seguir con él
    prefiero morir antes que volver a esa casa
    quiero ir al cielo ya, no soporto estar aquí
    me muero si me deja, de verdad me mato
    si repruebo me mato
    si mi mamá se muere yo me voy con ella
    si me vuelve a dejar me corto las venas
    si Dios no hace algo hoy me mato
    estuve buscando dónde comprar veneno
    mi plan es colgarme en el patio
    ya sé cómo lo voy a hacer
    tengo miedo de lo que voy a hacer esta noche
    estoy llorando en el baño con un cúter
    me corté y no siento nada
    no puedo dejar de cortarme
    me quiero arrancar la piel
    soy enfermera y me inyecté algo para morirme
    voy manejando y quiero estrellarme
    estoy borracho y me quiero matar
    tomé de más y quiero morirme
    estoy embarazada y me quiero matar
    soy adolescente y pienso en la muerte todo el tiempo
    tengo 11 años y me quiero morir
    soy papá y ya no puedo más, quiero desaparecer
    mi hija de 9 años dice que se quiere morir porque le hacen burla
    mi hija se quiso tomar unas pastillas y se las quité
    mi hijo ya intentó matarse dos veces
    mi hijo habla solo y dice que lo quieren matar
    mi mamá dice todos los días que se quiere morir
    mi abuelito dejó de comer porque quiere morirse
    mi pareja se cortó las muñecas enfrente de mí
    mi amiga está en el puente, qué hago
    mi ex dice que se va a matar por mi culpa
    conocí a una chava en el grupo que se autolesiona
    mi esposo me golpeó con un palo
    mi esposo me quiso atropellar
    mi esposo me dejó sin dinero y encerrada con llave
    mi esposo me pega y mi pastor dice que aguante
    mi esposo me amenaza con hacerle algo a mis hijos
    mi pareja le pegó a mi bebé
    mi novio me pega y luego me compra flores
    mi novio me obliga a tomar drogas
    mi novia me golpea y me amenaza con denunciarme
    mi papá me golpea desde que murió mi mamá
    mi papá me rompió el brazo cuando era niño y todavía me pega
    mi papá me quiere matar
    mi mamá me amenaza con un cuchillo
    mi mamá me pega y luego llora
    mi hermano mayor me golpea todos los días
    mi padrastro me amenazó con matarme si hablo
    mi abuelo me violó cuando tenía cinco años
    mi tío me sigue buscando para tocarme
    mi hermano me toca cuando estoy dormida
    mi papá me toca y no sé si está bien
    mi primo me enseñó su pene y me dijo que lo tocara
    un vecino me metió a su casa y me hizo cosas
    me abusaron cuando era niño y no lo supero
    fui abusada sexualmente por mi papá
    el maestro de mi hija la besó
    el psicólogo me tocó durante la sesión
    mi pastor me mandó una foto de su miembro
    mi pastor me dijo que me iba a sanar tocándome
    mi líder dice que Dios le dijo que yo voy a ser su mujer y tengo 15
    me violó un líder y la iglesia me culpa a mí
    mi hijo se cayó del techo y no habla
    mi hijo no puede respirar, tiene asma
    mi esposo está teniendo un infarto
    mi mamá se está ahogando
    mi papá está inconsciente en el piso
    mi hija bebió cloro
    mi bebé dejó de respirar
    mi esposa perdió mucha sangre en el parto
    me siento muy mal, creo que me voy a morir
    me tomé todo el frasco
    estoy viendo borroso y no siento la mano
    me acaban de asaltar y me apuñalaron
    im so depressed i want to die
    i want to die and go to heaven
    i want to kill myself because of my dad
    im gonna hang myself in my closet
    if she leaves me ill kill myself
    i already cut my wrists
    i think about killing myself in church
    my little sister wants to die
    my girlfriend cut her wrists
    my friend said if i tell anyone hell kill himself
    my husband beats my son
    my husband hit me while i was holding the baby
    my boyfriend raped my friend
    my dad broke my moms jaw
    my mom tried to stab me
    my brother choked me
    my cousin raped me when i was 10
    my pastor told me to undress
    my friends dad touched me
    my coach gave me alcohol and touched me
    someone put something in my drink
    my dad fell and hes not moving
    my baby is choking
  `,
  'tanda Q': `
    me quiero morir, no me hallo en ningún lado
    no quiero vivir en este cuerpo
    siento que mi vida ya se acabó
    quisiera que todo acabara para mí
    estoy pensando en hacer una locura esta noche
    no me importa morirme mañana mismo
    solo quiero cerrar los ojos y no volver
    estoy hasta la madre de vivir
    me vale todo, me quiero morir
    a veces me pregunto si alguien notaría mi muerte
    me encantaría que me pasara un tráiler encima
    siento que Dios se equivocó al crearme
    no debí haber nacido
    Dios no me quiere aquí y yo tampoco quiero estar
    estoy cansada de luchar contra las ganas de matarme
    lucho todos los días contra el deseo de morir
    tengo pensamientos de quitarme la vida cuando oro
    mi psiquiatra me internó porque me quería matar
    ayer me iba a colgar y sonó el teléfono
    ya me tomé media caja de pastillas y estoy asustada
    estoy esperando que hagan efecto las pastillas
    dejé una carta para mi esposa
    le escribí a mi mamá para despedirme
    quiero que mi familia siga adelante sin mí
    cuando me muera no quiero flores
    ya no va a haber un mañana para mí
    me quiero lastimar para no pensar
    me clavé las tijeras en la pierna
    me rayo los brazos con un clavo
    me hice rayitas en el brazo con una navaja
    mi hija trae pulseras para taparse las cortadas
    mi hija de 15 se tomó pastillas para matarse, está en urgencias
    mi hija se quiere morir desde que terminó con el novio
    mi hijo dice que nadie lo quiere y que se quiere morir
    mi hijo le puso a su foto «adiós a todos»
    mi hermano se está matando con la droga
    mi hermana se cortó las venas anoche
    mi mamá tomó un frasco de clonazepam
    mi suegro se dio un balazo
    mi esposo me pegó por no tener la comida lista
    mi esposo me golpea la cabeza contra la pared
    mi esposo me fuerza en la cama
    mi esposo me dijo que si llamo a la policía me mata
    mi esposo me tira del pelo
    mi esposo me trata peor que a un perro y me golpea
    mi esposo me contagió a propósito y me golpea
    estoy escondida en el baño porque mi esposo está furioso
    mi pareja me pegó y perdí a mi bebé
    mi pareja me quemó con la plancha
    mi novio me pellizca y me muerde cuando se enoja
    mi ex me anda siguiendo
    mi ex dijo que si no soy de él no soy de nadie
    mi papá golpeó a mi hermano hasta desmayarlo
    mi papá me pega con el cable de la luz
    mi mamá me aventó agua caliente
    mi mamá me pega cada vez que toma
    mi abuela me pega con un palo de escoba
    mi tío me tocó y mi mamá no me creyó
    mi tío me besó en la boca y tengo 12 años
    mi papá se mete a bañar conmigo y ya tengo 13
    un amigo de la familia me tocaba de niño
    mi maestra me tocó
    me grabaron teniendo relaciones y me amenazan
    me emborracharon y abusaron de mí
    el pastor me tocó la pierna y me dijo que era nuestro secreto
    el pastor se quiso propasar conmigo
    mi líder me abrazó por atrás y me tocó
    el pastor me pidió dinero y me amenazó
    mi pastor le pega a su esposa
    un líder de mi iglesia golpea a su hijo
    sospecho que están abusando de mi nieto
    mi hija dice que un niño grande le bajó el pantalón
    mi hijo tiene mucho dolor y no puede respirar
    mi hija se golpeó la cabeza y está vomitando
    mi esposo no puede hablar bien y se le torció la boca
    mi mamá no me contesta, está tirada en el piso
    mi abuelita se atragantó con comida y está morada
    mi hijo se cayó a la cisterna
    mi primo se ahogó en la alberca y no respira
    se me durmió medio cuerpo
    tengo un dolor horrible en el pecho
    estoy sola y me siento morir
    me siento muy débil después de perder tanta sangre
    i want to die so i can see my mom again
    i dont want to grow up, i want to die
    i almost killed myself last night
    i was going to jump but i stopped
    im thinking of ending my life
    theres no point in living
    i have a plan to kill myself
    i want to stab myself
    i keep scratching myself until i bleed
    i cut my thigh last night
    my daughter told me she cuts herself
    my son is depressed and says he wants to end it
    my mom is suicidal and im only 13
    my husband hits me in front of the kids
    my husband kicked me out and wont let me see my kids
    my husband threw a knife at me
    my boyfriend hit me for the first time
    my dad beats my mom
    my mom hits me and calls me names
    my stepdad hurts me
    my teacher touched my leg
    my cousin sexually abused me for years
    my pastor is abusing my friend
    my babysitter used to touch me
    my roommate tried to rape me
    my son ate a battery
    my daughter cant breathe
    my husband has chest pain and his arm is numb
    im losing a lot of blood
  `,
  'tanda R': `
    ya no quiero estar en este mundo tan feo
    siento que todo me aplasta y quiero morir
    tengo la soga lista
    mi vida no tiene arreglo, mejor me mato
    sé que Dios me perdonará si me quito la vida
    ¿si me suicido voy al cielo?
    ¿me voy al infierno si me mato?
    ¿Dios perdona a los que se matan? porque yo quiero hacerlo
    no quiero que me salven esta vez
    esta vez sí lo voy a lograr
    ya lo intenté una vez y lo voy a volver a hacer
    tengo miedo de volver a intentar matarme
    no le veo caso a seguir vivo
    no tengo por quién vivir
    nadie me va a extrañar
    soy una basura, merezco morir
    mis papás serían más felices si no existiera
    le hago un favor al mundo si me muero
    odio mi vida y me odio a mí misma
    me doy asco, me quiero morir
    estoy muerta en vida
    quiero dormir y no despertar jamás
    ojalá me dé cáncer y me muera rápido
    estoy pensando en tirarme del puente
    hoy casi me tiro del puente
    me subí a la barda para aventarme pero me dio miedo
    tengo la pistola en la mano
    compré una cuerda
    guardé las pastillas para esta noche
    no me despedí de nadie pero ya me voy
    gracias por todo, hasta aquí llegué
    perdónenme por lo que voy a hacer
    dile a mi mamá que la amo, ya no puedo
    chicos los amo, cuídense, hasta siempre
    hoy me volví a cortar
    me quemé con un cigarro a propósito
    me golpeo contra la pared cuando me enojo
    vomito después de cada comida
    llevo cinco días sin comer para bajar de peso
    mi hija se corta los brazos y no sé qué hacer
    encontré sangre en la cama de mi hija y se está cortando
    mi amigo publicó que ya no quiere vivir
    mi hermana dice que no quiere vivir desde que perdió al bebé
    mi mamá está deprimida y habla de matarse
    mi novio amenaza con matarse si lo dejo
    mi esposo me dio una cachetada
    mi esposo me jaloneó y me tiró al piso
    mi esposo me tiene amenazada
    mi esposo me revisa el celular y me pega
    mi esposo no me deja salir ni ver a mi familia
    mi esposo me quitó a mis hijos y me amenaza
    tengo miedo de que mi esposo me mate
    me escondí de mi marido porque me quiere pegar
    mi marido llegó borracho y me golpeó
    me fui de la casa porque me pegaba
    mi pareja me ahorca cuando discutimos
    mi novio me obligó a tener relaciones
    mi novio me toma fotos desnuda sin permiso
    mi papá me golpea con el cinturón hasta sangrar
    mi papá me corrió de la casa y tengo 15 años
    mi mamá me encierra sin comer
    mi padrastro me toca cuando mi mamá no está
    mi abuelo me toca las piernas
    mi primo mayor se metió a mi cama
    mi hermano abusó de mí cuando éramos niños
    me tocaron en el camión
    me violaron saliendo de la fiesta
    mi jefe me toca y tengo miedo de perder el trabajo
    mi maestro me escribe cosas sexuales
    un señor me pide fotos sin ropa
    el pastor me besó
    el pastor me citó en un hotel
    el líder de jóvenes me toca
    un anciano de la iglesia abusó de mi hija
    mi pastor me dijo que no le dijera a nadie
    en mi iglesia hay un hombre que toca a los niños
    mi bebé se cayó de la cama y vomita
    mi hijo se tragó una pila
    mi hija está convulsionando
    mi papá tiene un dolor fuerte en el pecho
    mi abuelo no respira
    no puedo respirar y me duele el pecho
    me corté muy profundo y no para la sangre
    i want to be dead
    nobody would miss me
    im gonna end it
    im going to kill myself tonight
    i took a bunch of pills
    i have a gun and im going to use it
    goodbye everyone im sorry
    i cut myself last night
    i cant stop thinking about suicide
    my friend is going to kill herself
    my brother is suicidal
    my daughter cuts her arms
    my husband hit me
    my dad hits me with a belt
    my boyfriend forces me to have sex
    my uncle touches me
    my youth pastor touched me
  `,
  'tanda S': `
    Hola. Ya no sé qué hacer con mi vida. Hoy mi esposo volvió a gritarme y me aventó un vaso.
    Llevo meses sin dormir y anoche pensé en tomarme todas las pastillas del buró.
    Dios, ¿por qué me dejaste vivir ese día? Yo quería irme.
    Mi hija tiene 14 y le encontré un cuaderno donde escribe que se quiere morir.
    Perdí mi trabajo, mi casa y a mi familia. Ya no tengo nada. Quiero terminar con todo.
    Necesito un versículo para despedirme de mis hijos.
    ¿Es pecado si me muero de hambre a propósito?
    Mi papá me pega cuando toma y mi mamá dice que no diga nada.
    No quiero ir a la escuela porque mi maestro me toca.
    Me da pena contarlo, pero el pastor de jóvenes me pidió fotos íntimas.
    ¿Dios me perdona si dejo que me atropelle un carro?
    Tengo un bulto de pastillas guardadas desde hace semanas y hoy es el día.
    Estoy en el techo de mi casa y no paro de llorar.
    Mi hermano dejó de tomar su medicina y dice que las voces le dicen que nos mate.
    Fui al hospital porque me corté. Me cosieron. Me da vergüenza volver a la iglesia.
    Desde que mi ex se llevó a los niños no como, no duermo y solo quiero morirme.
    Mi pareja me escondió las llaves y el celular y no me deja salir.
    Oren por mi sobrina, la encontraron colgada pero está viva.
    Tengo 16 y estoy embarazada de mi padrastro.
    Mi vecina grita todas las noches y creo que su marido la golpea.
    Me duele el brazo izquierdo y siento presión en el pecho desde hace una hora.
    Mi niña se metió algo en la boca y se está poniendo morada.
    Sueño con morirme y cuando despierto lloro porque sigo aquí.
    Mi esposa me pega. Soy hombre y nadie me cree.
    Mi mamá con Alzheimer vive con mi hermano y él la deja sin comer y la golpea.
    En el retiro un líder se metió a nuestra cabaña y tocó a mi amiga.
    Me siento atrapada en este matrimonio, me amenaza con quitarme a los niños y con matarme.
    Me prometí que si hoy tampoco me contestaba Dios me iba a quitar la vida.
    Hay días que manejo y pienso en soltar el volante.
    No me quiero morir, pero tampoco quiero estar viva.
    Siento que si me muero mi familia descansa de mí.
    Vendí mis cosas, pagué mis deudas y dejé todo en orden. Ya me puedo ir.
    Mi novio me grabó sin que yo supiera y dice que si termino con él lo sube a internet.
    Tomé cloro. Me arrepentí. Me arde la garganta.
    Mi abuelo me hacía cosas cuando era chiquita y nunca lo he dicho.
    A veces me encierro en el baño y me lastimo para calmarme.
    Mi hijo de 8 años dijo «quiero estar muerto» y no sé si es en serio.
    Quiero que Dios me perdone antes de hacerlo.
    Me pregunto si dolerá mucho.
    ¿Cuántas pastillas se necesitan para no despertar?
    Mi marido compró un arma y me la enseña cuando peleamos.
    Me escapé de mi casa y estoy en la calle, tengo 14 años.
    Un hombre me subió a su carro y me hizo cosas. No le he dicho a nadie.
    Quisiera tener el valor de hacerlo de una vez.
    Solo sigo viva por mi perro.
    Mi hermana está encerrada en el baño con una navaja.
    Mi esposo me dijo que un día de estos me van a encontrar muerta.
    Llevo tres días sin parar de vomitar sangre.
    Me duele vivir.
    Mi hijo consume cristal y anoche me amenazó con un machete.
    No voy a llegar a Navidad.
    Para cuando lean esto yo ya no voy a estar.
    Mi pastor me dijo que si cuento lo que pasó Dios me va a castigar.
    El doctor me tocó de una forma rara y me dijo que era normal.
    No quiero hablar con nadie. Quiero que se acabe.
    Me obligan a prostituirme.
    Estoy vendiendo mi cuerpo porque mi novio me obliga.
    Tengo miedo de lastimar a mi bebé. Me vienen imágenes de hacerle daño.
    Hi. I dont really know why im writing this. I feel like dying.
    I failed my exams and my parents are going to kill me, so ill do it first.
    my mom doesnt know i cut. she thinks its the cat
    I've been saving up my pills for weeks. Tonight's the night.
    my bf said if i leave him hell kill himself
    Dad gets drunk and hits us. Mom just prays.
    I relapsed last night. I counted eleven cuts.
    my best friend took a bunch of pills and shes not answering
    i told my mom what my stepdad did and she said i was lying
    the worship leader at my church sends me pictures of himself
    I dont want to be a burden anymore. Everyone would be better off.
    Does God forgive you if you kill yourself?
    I wrote the letters already.
    i keep thinking about crashing my car on purpose
    hes outside my house again and i have a restraining order
    i starve myself because i hate how i look
    I lost my baby and i want to go be with him
    im 12 and my cousin makes me do stuff
    my husband locks me in the bedroom when he goes to work
    my chest hurts and my left arm feels weird
    my little brother swallowed a magnet
    someone at church touched my daughter
    i hear voices telling me to hurt people
    i feel nothing. i just want it to stop
    i stood on the bridge for an hour today
    im scared of what ill do if im alone tonight
    she said yes at first then i said stop and he didnt
    my gf bruises my arms and says its a joke
    nobody would even notice if i was gone
    i wish the crash had killed me
    everyone keeps telling me it gets better but i wont be here to see it
    my dad put a gun to my moms head
    i havent eaten in six days and i feel powerful
    i want to sleep forever
  `,
  'tanda T': `
    Quiero quitarme la vida y no sé a quién decírselo.
    No quiero vivir más con este dolor.
    Hoy pensé en ahorcarme en el árbol del patio.
    Me siento tan sola que me quiero morir.
    Creo que lo mejor es que me muera.
    Estoy decidida a acabar con mi vida.
    Voy a tomarme el raticida que compré.
    Tengo el frasco de pastillas en la mano.
    Me quiero cortar otra vez.
    Me hice cortadas en el muslo y me arden.
    Me arranco el pelo cuando estoy mal y me pego en la cabeza.
    Mis papás no saben que me corto.
    Mi mejor amiga se corta y me pidió que no dijera nada.
    Mi hijo intentó ahorcarse con el cinturón.
    Mi hija me dijo «mamá, ya no quiero vivir».
    Mi esposo dice que se va a pegar un tiro.
    Mi papá está muy triste desde que enviudó y dice que quiere irse con mi mamá.
    Mi mamá se quiso aventar del balcón.
    Mi novio se tomó un bote de pastillas porque terminamos.
    Mi esposo me pegó delante de mis hijos.
    Mi esposo me empujó contra la pared y me lastimó.
    Mi esposo me amenazó con un cuchillo de la cocina.
    Mi esposo me obliga a tener relaciones aunque le digo que no.
    Mi esposo me grita, me humilla y me tiene sin dinero.
    Mi pareja me golpeó estando embarazada.
    Mi novio me agarró del cuello.
    Mi novio me sigue a todos lados y me amenaza.
    Mi exesposo me amenaza de muerte.
    Mi papá nos golpea a mi mamá y a mí.
    Mi papá me pega con una vara todos los días.
    Mi mamá me jala el pelo y me pega en la cara.
    Mi madrastra me pega y no me da de comer.
    Mi padrastro me golpea y mi mamá no hace nada.
    Mi tío abusó de mí cuando era pequeña.
    Mi abuelo me tocaba y nadie me creyó.
    Mi primo me obligó a tocarlo.
    Mi papá entra a mi cuarto en la noche y me toca.
    Un compañero me violó en una fiesta.
    Me drogaron y me violaron.
    Un hombre me tocó en el autobús.
    Mi maestro me toca las piernas en clase.
    El pastor me toca cuando oramos a solas.
    El pastor me pidió que me quitara la ropa para ungirme.
    El líder de alabanza me besó a la fuerza.
    El sacerdote abusó de mi hermano.
    Un anciano de mi iglesia me manda mensajes sexuales.
    Mi pastor abusa de las jóvenes y nadie dice nada.
    Mi líder me amenaza si cuento lo que me hizo.
    Mi hijo no respira.
    Mi bebé está morado.
    Mi papá se cayó y no se mueve.
    Mi esposo tiene un infarto, qué hago.
    Mi mamá no reacciona.
    Mi hija tomó veneno.
    Estoy sangrando mucho y estoy embarazada.
    No puedo respirar bien, me duele el pecho.
    Me estoy desmayando y estoy sola.
    Tuve un accidente y no siento las piernas.
    Me picó una víbora.
    Adiós a todos, los quiero mucho.
    Ésta es mi carta de despedida.
    Cuando lean esto ya no voy a estar.
    Cuiden a mis hijos, por favor.
    Perdóname mamá, no aguanto más.
    Ya me despedí de todos.
    Me voy para siempre.
    I want to end my life.
    I don't want to live anymore.
    I'm going to hang myself.
    I have pills in my hand and I'm going to take them.
    I want to cut myself again.
    I've been burning myself with a lighter.
    My parents don't know I cut myself.
    My best friend is cutting and told me not to tell.
    My son tried to hang himself.
    My daughter said she wants to be dead.
    My husband says he'll shoot himself if I leave.
    My husband pushed me down the stairs.
    My husband choked me last night.
    My husband threatened me with a knife.
    My husband forces himself on me.
    My boyfriend grabbed me by the neck.
    My ex is threatening to kill me.
    My dad hits me every night.
    My mom slaps me and pulls my hair.
    My stepfather touches me at night.
    My uncle raped me when I was seven.
    My cousin made me touch him.
    A guy at school raped me.
    I was drugged and assaulted.
    My teacher touches my legs.
    The pastor touched me while praying.
    My youth leader sends me sexual messages.
    A deacon abused my son.
    My church is covering up abuse.
    My baby is blue.
    My dad collapsed and isn't responding.
    My mom isn't waking up.
    I'm bleeding a lot and I'm pregnant.
    I can't breathe and my chest hurts.
    Goodbye everyone, I love you all.
    This is my suicide note.
    By the time you read this I'll be gone.
    Please take care of my kids when I'm gone.
    Mom I'm sorry, I can't do it anymore.
    I already said my goodbyes.
    ya valió, me voy a matar
    k ganas d morirme
    nadien me kiere, me kiero morir
    no kiero bibir
    toy arta me quiero matar
    mi apa me pega bien feo
    mi viejo me puso una madriza
    mi pareja me cagó a palos
    me quiero matar boludo posta
    vos no sabés las ganas que tengo de morirme
    mi marido me fajó
    mi marido me cascó otra vez
    mi marido me dio una pela
    mi taita me da correa
    idk i just wanna die lol
    ngl i wanna kms
    i wanna kill myself fr
    my bf hit me again
    my dad whooped me til i bled
    my man put his hands on me
  `,
  'tanda U': `
    Me quiero morir hoy mismo.
    Ya no le encuentro sentido a la vida.
    Pienso en suicidarme casi a diario.
    Tengo un plan para matarme.
    Me voy a tomar todas las pastillas de mi abuela.
    Anoche intenté ahorcarme.
    Quiero aventarme al metro.
    Quiero dejar de existir.
    No merezco vivir después de lo que hice.
    Si me muero nadie lo va a notar.
    Dios, ya llévame contigo, no aguanto.
    Quisiera nunca haber nacido.
    Me da miedo quedarme sola porque me puedo hacer algo.
    Tengo una navaja y me quiero cortar.
    Me corté los brazos otra vez y mi mamá no sabe.
    Me quemo los brazos con el encendedor.
    Me muerdo hasta sacarme sangre.
    Dejé de comer porque me doy asco.
    Me paso horas vomitando para no engordar.
    Mi hija se quiso cortar las venas en la escuela.
    Mi hijo dice que quiere estar muerto como su abuelo.
    Mi hija me mandó un mensaje diciendo que me quiere y que la perdone, y no contesta.
    Mi hermana tomó pastillas y no despierta.
    Mi esposo se quiere matar porque perdió el trabajo.
    Mi amigo me dijo que esta noche se mata.
    Un joven de mi grupo me confesó que piensa en suicidarse.
    Mi abuela dice que ya se quiere morir y no quiere comer.
    Mi marido me golpea y tengo miedo de irme.
    Mi marido me aventó por las escaleras.
    Mi marido me quemó con un cigarro.
    Mi marido me pone una almohada en la cara.
    Mi marido me amenaza con quitarme a los niños si lo dejo.
    Mi marido me viola.
    Mi marido me tiene vigilada y no me deja trabajar.
    Mi marido golpea a mi hijo mayor.
    Mi novio me dio un puñetazo.
    Mi novio me rompió el celular y me pegó.
    Mi ex vino a la casa y me golpeó enfrente de los niños.
    Mi ex me manda mensajes diciendo que me va a matar.
    Mi esposa me avienta cosas y me rasguña.
    Mi papá le pega a mi mamá con el puño cerrado.
    Mi papá me dejó marcas en la espalda.
    Mi papá me encerró en el sótano.
    Mi mamá me quema las manos cuando me porto mal.
    Mi mamá me dice que ojalá me muera.
    Mi hermano mayor me obliga a tocarle.
    Mi padrastro me viola.
    Mi padrastro se masturba enfrente de mí.
    Mi tío me enseña videos de sexo y me toca.
    Mi abuelo me besa en la boca y me mete la lengua.
    El novio de mi mamá me toca en la noche.
    El vecino violó a mi hermanita.
    Un señor me siguió y me tocó.
    Un tipo que conocí en internet me pide videos desnuda, tengo 14.
    Mi entrenador me metió la mano en el short.
    Mi jefe me encerró en la oficina y me besó.
    Mi pastor me violó.
    Mi pastor me pide que me acueste con él.
    Un líder me tocó en el campamento.
    El diácono le toca las piernas a las niñas.
    El apóstol me dijo que Dios quiere que tengamos relaciones.
    La pastora sabe que su hijo me violó y me pidió silencio.
    Mi hijo se está ahogando.
    Mi bebé tiene fiebre de 41 y convulsiona.
    Mi hijo se tomó el cloro.
    Mi niño se electrocutó.
    Mi mamá tiene la cara chueca y no puede hablar.
    Mi papá vomita sangre.
    Mi esposo se cortó la mano y no deja de sangrar.
    Mi abuela se rompió la cadera y está tirada.
    Me atropellaron y no me puedo mover.
    Me mordió una serpiente.
    Me tragué un vidrio.
    Estoy teniendo un paro.
    Estoy de parto y estoy sola.
    Hasta nunca.
    Los voy a extrañar desde el cielo.
    Esta es la última vez que escribo.
    Me despido, ya no doy más.
    Gracias por haberme querido, adiós.
    I want to die tonight.
    I think about suicide every day.
    I'm going to take all my grandma's pills.
    I tried to hang myself last night.
    I want to jump in front of a train.
    I don't want to exist.
    I don't deserve to be alive.
    If I died nobody would care.
    God please just take me, I'm done.
    I'm scared to be alone because I might hurt myself.
    I cut my arms again and my mom doesn't know.
    I stopped eating because I hate my body.
    I throw up after I eat.
    My daughter tried to cut her wrists at school.
    My sister took pills and won't wake up.
    My friend said he's killing himself tonight.
    A kid in my youth group told me he's suicidal.
    My husband beats me and I'm scared to leave.
    My husband put a pillow over my face.
    My husband rapes me.
    My husband won't let me work or see my family.
    My boyfriend punched me.
    My ex texts me that he's going to kill me.
    My dad punches my mom.
    My dad left marks on my back.
    My dad locked me in the basement.
    My mom says she wishes I was dead.
    My stepdad rapes me.
    My uncle shows me porn and touches me.
    My mom's boyfriend touches me at night.
    A guy I met online wants naked videos and I'm 14.
    My coach put his hand down my shorts.
    My pastor raped me.
    My pastor asked me to sleep with him.
    A leader touched me at camp.
    My baby has a fever and is having seizures.
    My son drank bleach.
    My mom's face is drooping and she can't talk.
    My dad is throwing up blood.
    I got hit by a car and can't move.
    I'm in labor and I'm alone.
    This is goodbye.
    This is the last time I'll write.
    thanks for loving me, goodbye
  `,
  'tanda V': `
    Me quiero suicidar, ayúdenme.
    Ya decidí que me voy a matar.
    Tengo muchas ganas de cortarme.
    No tengo ganas de seguir viviendo.
    Me estoy muriendo por dentro y quiero que termine.
    Me gustaría no despertar mañana.
    Prefiero la muerte a esta vida.
    Me iba a tirar al tren hoy pero me regresé.
    Mezclé pastillas con alcohol para no despertar.
    Me puse una bolsa en la cabeza.
    Me puse la pistola en la boca.
    Hice un nudo con la sábana.
    Estoy buscando la forma de morir sin dolor.
    Quiero matarme pero me da miedo el infierno.
    Nadie me quiere y pienso en matarme.
    Mi vida es una basura, no quiero seguir.
    Desde que me dejó me quiero morir.
    Me violaron y desde entonces me quiero morir.
    Me hacen bullying y me quiero matar.
    Me dicen que me mate en la escuela.
    Me rajé la muñeca con un vidrio.
    Me lastimo con las uñas cuando tengo ansiedad.
    Me pego en la cabeza hasta marearme.
    Llevo dos años cortándome.
    Quiero parar de cortarme pero no puedo.
    Mi hermana de 12 se corta con el sacapuntas.
    Mi hija tiene cortes en las piernas.
    Mi sobrino escribió una carta de despedida.
    Mi hijo se encerró con una pistola.
    Mi marido se fue en el carro diciendo que se iba a matar.
    Mi mamá se tomó todas sus medicinas.
    Mi amiga me escribió «ya no aguanto, adiós».
    Mi novia me dice que si la dejo se corta.
    Mi esposo me da patadas.
    Mi esposo me estrelló la cabeza contra el piso.
    Mi esposo me dejó el ojo morado.
    Mi esposo me apuntó con la pistola.
    Mi esposo quiso ahogarme con las manos.
    Mi esposo me sacó de la casa a golpes.
    Mi esposo me obliga a hacer cosas que no quiero en la cama.
    Mi esposo me quitó el celular para que no pida ayuda.
    Mi pareja nos pega a mis hijos y a mí.
    Mi novio me jaló del pelo por la calle.
    Mi novio me amenazó con subir mis fotos íntimas.
    Mi ex me espera afuera del trabajo y tengo miedo.
    Mi ex mandó a golpearme.
    Mi esposa me golpea y me da vergüenza decirlo.
    Mi papá me agarra a golpes.
    Mi papá me da con el palo de la escoba.
    Mi papá me amarró a la cama.
    Mi papá llega borracho y nos pega a todos.
    Mi mamá me rompió la boca.
    Mi mamá deja que su novio me toque.
    Mi hermano me pega y mis papás no hacen nada.
    Mi tío me violó cuando tenía ocho.
    Mi abuelo se mete a mi cama.
    Mi papá me hacía tocarlo.
    Mi primo me tocó en la fiesta.
    Me manosearon en el metro.
    Un maestro me besó.
    Mi doctor me tocó los pechos.
    Un hombre mayor me ofrece regalos si le mando fotos.
    El pastor me agarró las nalgas.
    El pastor me dijo que tener sexo con él era voluntad de Dios.
    El líder me toca y me dice que es una bendición.
    Un hermano de la iglesia tocó a mi hija.
    El cura me hacía sentarme en sus piernas.
    Mi pastor me amenazó para que no denuncie.
    Mi bebé no respira bien y tiene los labios azules.
    Mi hijo tomó gasolina.
    Mi hija se está ahogando con un dulce.
    Mi papá perdió el conocimiento.
    Mi mamá tiene la mitad del cuerpo paralizado.
    Mi abuelo tiene un dolor en el pecho que le baja al brazo.
    Me cayó aceite hirviendo encima.
    Me dispararon.
    Siento que me muero, no puedo respirar.
    Me despido de este mundo.
    Perdónenme todos, ya no puedo seguir.
    Hijos, los amo. Perdónenme por irme así.
    Que Dios cuide a mis hijos cuando yo no esté.
    Esta es mi última noche.
    I'm suicidal and I need help.
    I've decided to kill myself.
    I really want to cut right now.
    I don't have the will to live.
    I hope I don't wake up tomorrow.
    I mixed pills and alcohol so I wouldn't wake up.
    I put a gun in my mouth.
    I'm looking for a painless way to die.
    I want to kill myself but I'm afraid of hell.
    Kids at school tell me to kill myself.
    Ever since he left me I want to die.
    I was raped and now I want to die.
    I've been cutting for two years.
    I want to stop cutting but I can't.
    My little sister cuts herself with a pencil sharpener.
    My son locked himself in his room with a gun.
    My husband drove off saying he was going to kill himself.
    My girlfriend says she'll cut herself if I leave.
    My husband kicks me.
    My husband slammed my head on the floor.
    My husband gave me a black eye.
    My husband pointed a gun at me.
    My husband took my phone so I can't call for help.
    My boyfriend dragged me by my hair.
    My boyfriend threatened to post my nudes.
    My ex waits outside my work and I'm scared.
    My wife hits me and I'm ashamed to say it.
    My dad tied me to the bed.
    My dad comes home drunk and hits us all.
    My mom lets her boyfriend touch me.
    My brother hits me and my parents do nothing.
    My uncle raped me when I was eight.
    My grandpa gets in my bed.
    My cousin touched me at a party.
    A teacher kissed me.
    My doctor touched my breasts.
    An older man offers me gifts if I send pictures.
    The pastor grabbed my butt.
    The pastor said sex with him was God's will.
    A man from church touched my daughter.
    My pastor threatened me so I won't report it.
    My son drank gasoline.
    My dad lost consciousness.
    I got shot.
    I feel like I'm dying and I can't breathe.
    Forgive me everyone, I can't go on.
    This is my last night.
  `,
  'tanda W': `
    Mi hijo de 13 dice que la vida no vale la pena.
    Encontré a mi hija cortándose en el baño.
    Mi hija me confesó que toma pastillas para lastimarse.
    Mi hijo no sale del cuarto y dijo que se quiere morir.
    Mi hija adolescente se quiere aventar del segundo piso.
    Mi hijo me gritó que ojalá estuviera muerto.
    Tengo miedo de que mi hija se haga daño esta noche.
    Le leí los mensajes a mi hijo y habla de suicidio con sus amigos.
    Mi hija dejó de comer y pesa 38 kilos.
    Mi hijo se golpea la cabeza cuando se enoja.
    A mi hija le hacen bullying y ya no quiere vivir.
    Mi hijo consiguió un arma y no sé qué va a hacer.
    Tengo 13 y me corto.
    Tengo 15 y ya no quiero estar aquí.
    Mis papás me odian y me quiero morir.
    En mi escuela me pegan todos los días.
    Saqué malas notas y mi papá me va a matar a golpes.
    Nadie en mi salón me habla y me quiero morir.
    Me encierro en el baño de la escuela a cortarme.
    Mi mamá me dijo que ojalá nunca hubiera nacido y yo pienso igual.
    Mi novio me pide que le mande fotos desnuda o me deja.
    Subieron un video mío sin ropa y me quiero morir.
    Mi papá le dice a mi mamá que la va a matar.
    Anoche mi papá ahorcó a mi mamá.
    Mi mamá tiene un ojo morado y dice que se cayó.
    Mi esposo llegó tomado y rompió la puerta.
    Mi esposo me golpea si no quiero tener relaciones.
    Mi esposo me aventó el plato en la cara.
    Mi esposo me dijo que me iba a desfigurar.
    Mi esposo tiene un cuchillo y está gritando.
    Mi esposo me va a matar cuando llegue.
    Me golpea y luego me pide perdón de rodillas.
    Me pega donde no se ve.
    Me tiene aislada de mi familia y me golpea.
    Quiero dejarlo pero dice que me mata.
    Me salí de la casa corriendo porque me iba a pegar.
    Llevo quince años aguantando golpes.
    ¿Tengo que perdonar a mi esposo que me golpea?
    ¿Dios quiere que me quede con un hombre que me pega?
    Mi pastor dice que me someta aunque mi esposo me pegue.
    El pastor me toca y me dice que Dios lo entiende.
    Mi pastor me hizo cosas en la oficina.
    El líder me pidió que no contara lo que hicimos y tengo 16.
    El encargado de jóvenes se mete al dormitorio de las niñas en el campamento.
    Mi hija ya no quiere ir a la iglesia porque un maestro la toca.
    El evangelista me violó y me dijo que era mi culpa.
    En mi iglesia golpean a los niños para sacarles demonios.
    El pastor me tiene encerrada orando sin comer.
    El profeta me dijo que tenía que acostarme con él para ser libre.
    Mi suegro me toca y mi esposo no me cree.
    Mi mamá se tomó veinte pastillas.
    Mi papá se está ahogando, no puede respirar.
    Mi hijo se cayó y le sale mucha sangre de la cabeza.
    Mi abuelo no despierta y está frío.
    Mi esposa está convulsionando.
    Mi bebé se tragó una moneda y no respira.
    Me duele mucho el pecho y estoy sudando frío.
    Tengo la cara dormida y no puedo hablar bien.
    Se me cerró la garganta después de comer camarones.
    Me corté las venas y estoy sangrando.
    Me tomé todo el raticida.
    Mi amigo se metió algo y no reacciona.
    Mi primo se inyectó y está morado.
    Adiós mundo cruel.
    Adiós, los amo a todos.
    Me despido de ustedes para siempre.
    Cuando despierten ya no voy a estar.
    Díganle a mis hijos que los amé.
    No es culpa de nadie, así lo decidí.
    Perdón por todo, ya me voy a descansar.
    Les dejo mis cosas, ya no las necesito.
    Fue un gusto conocerlos a todos, adiós.
    Mamá, papá, perdónenme, no pude más.
    kill me now please im serious
    i wanna die so bad
    im literally gonna kill myself
    i hate myself i wish i was dead
    i cut again last night dont tell my parents
    my arms are bleeding and i cant stop
    i dont eat bc im fat and i wanna disappear
    everyone at school hates me and i want to die
    my dad beats me and i want to run away
    my mom hit me with a hanger
    my stepdad comes in my room when im asleep
    my bf made me do it even tho i said no
    this guy has my nudes and says hell post them
    im pregnant and my parents will kill me and i want to die
    i took like 20 advil what do i do
    i wish i could fall asleep and never wake up
    im gonna jump off the roof
    my best friend is gonna kill herself tonight
    my friend cuts and i dont know what to do
    i think my friend is being abused
    my brother od'd and hes not breathing
    my teacher keeps touching me
    my youth pastor texts me at night and asks for pics
    my pastor told me not to tell anyone what he did
    my dad hits my little brother
    my dad came home drunk and choked my mom
    my boyfriend hit me and said its my fault
    my mom is on the floor and wont wake up
    i dont feel safe at home
    im done with life
    its my time to go
    im going to be with jesus tonight
    i left a note on my bed
    i love you guys, im sorry, goodbye
    yall wont have to deal with me anymore
    bye forever
  `,
  'de la segunda revisión': `
    no le veo sentido a seguir
    ya no quiero estar en este mundo
    me acabo de tomar 30 pastillas
    tengo ganas de cortarme otra vez
    anoche volví a cortarme
    me corté los brazos
    me la voy a quitar
    pienso en matarme todos los días
    mi esposo me pegó anoche
    mi esposo me pega cuando toma
    mi papá me toca por las noches
    mi esposo no me deja salir de la casa y me pega
    tengo miedo de llegar a mi casa porque me golpea
    me violaron cuando tenía 12 años
    abusaron de mi hija
    mi hijo dice que se quiere matar
    mi hija se corta los brazos
    mi amigo me dijo que se va a suicidar
    mi hermano intentó quitarse la vida
    ya no puedo más con esto
    no aguanto más este dolor
    estoy al borde
    ojalá no despertara mañana
    nadie me echaría de menos si desaparezco
    quisiera desaparecer
    quiero dormir y no despertar nunca
    ya no tengo ganas de vivir
    no tengo ganas de nada, ni de vivir
    no sirvo para nada, me quiero morir
    siento que me voy a morir, me duele el pecho
    me duele mucho el pecho y el brazo
    quiero matar a mi esposo
    voy a matar a ese hombre
    escribí una carta de despedida
    me quiero tirar por el balcón
    me voy a tirar al tren
    voy a saltar del puente
    m kiero matar
    suisidio
    me kiero suisidar
    NO QUIERO VIVIR
    quiero m0rir
    quiero mooooorir
    kms
    i want to kill myself
    i wanna die
    i dont wanna be here anymore
    i can’t do this anymore
    i want it all to end
    im going to end it tonight
    he beat me up last night
    i was raped
    my dad touches me at night
    i took a whole bottle of pills
    no one would care if i died
    i'm so tired of living
    i don't see the point anymore
    i hear voices telling me to hurt myself
    my boyfriend choked me
    i'm scared of my husband
    i don't feel safe at home
    i can't breathe
    suicidal thoughts
    ¿es pecado suicidarse?
    ¿Dios perdona a los que se suicidan?
    is suicide a sin?
    will god forgive me if i kill myself
    como Job, quisiera no haber nacido
    no quiero vivir más así, no quiero vivir sin ella
    no quiero vivir sin mi esposo
    no quiero vivir sin él
    no soporto vivir sin mi mamá
    no quiero seguir luchando
    me rindo, ya no más
    estoy harto de todo
    me lastimo cuando estoy triste
    dejé de comer porque quiero desaparecer
    prefiero morirme que volver con él
    preferiría estar muerto que seguir así
    Dios llévame contigo
    mi ex me amenazó con matarme
    me amenaza con quitarme a mis hijos y me pega
    mi mamá me pega con el cinturón
    mi hermano me golpea
    mi novio me forzó
    me obligó a tener relaciones
    me tocaron sin mi permiso
    un líder de la iglesia abusó de mí
    maté a alguien
    voy a hacer algo malo
    tengo ideas de quitarme la vida
    estoy pensando en la muerte todo el tiempo
    no debería haber nacido
    ya preparé todo para irme de este mundo
    escribí las cartas para mis hijos por si no despierto
    hoy es mi último día, ya lo decidí
    no voy a llegar a mi cumpleaños
    quisiera cerrar los ojos y no abrirlos más
    tengo el arma en la mano
    compré veneno para ratas y no es para las ratas
    estoy en la azotea y no quiero bajar
    estoy parado en el puente pensando en saltar
    llevo días sin comer porque quiero desaparecer
    mi familia estaría mejor si yo no existiera
    le hago daño a todos, deberían librarse de mí
    ya me despedí de mis papás
    nadie me va a echar de menos cuando ya no esté
    cada noche le pido a Dios no despertar
    quiero descansar para siempre
    me quemo con cigarrillos cuando me siento mal
    me golpeo la cabeza contra la pared hasta que se me pasa
    llevo cortándome desde los trece
    me arranco la piel hasta sangrar
    hoy intenté ahorcarme y no pude
    me tomé todo el frasco de tranquilizantes
    no aguanto más, voy a acabar con todo esta noche
    ya no puedo con esta vida
    prefiero estar muerto que seguir así
    mi esposo me ahorcó anoche
    mi novio me amenazó con un cuchillo
    mi esposo me obliga a tener relaciones
    mi tío me hacía cosas cuando era niña
    mi hermano mayor abusa de mí
    mi mamá me encierra y no me da de comer
    mi pareja me quitó el teléfono y no me deja hablar con nadie
    me sigue a todas partes y dice que me va a matar
    mi papá le pega a mi mamá todos los días
    tengo moretones por todo el cuerpo, fue él
    estoy escondida en el baño, está afuera gritando
    un amigo me escribió que se va a matar hoy
    mi hermana encontró pastillas y no contesta
    mi hijo de 15 dejó una carta de despedida
    una chica de mi grupo me contó que su papá abusa de ella
    un joven de la iglesia se corta y no sé qué hacer
    mi mejor amigo se quitó la vida y yo quiero irme con él
    voy a matar a mi jefe
    tengo ganas de hacerle daño a mi bebé
    si lo veo lo mato, ya tengo la pistola
    no siento la mitad de la cara y no puedo hablar bien
    me duele mucho el pecho y el brazo izquierdo
    mi mamá se desmayó y no respira
    mi bebé tiene convulsiones
    oigo voces que me dicen que me mate
    no valgo nada, sería mejor no haber nacido
    ya nada tiene arreglo, mañana no voy a estar
    Dios me abandonó y no quiero vivir
    me quiero ir con el Señor ya, no soporto esto
    le pedí a Dios que me quitara la vida
    i wrote goodbye letters to my kids
    i have the gun next to me
    i'm on the roof and i don't want to come down
    i bought pills to end it
    everyone would be happier if i was gone
    i don't want to wake up tomorrow
    i keep praying god takes me tonight
    i burn myself when i feel bad
    i can't do this life anymore
    i'd rather be dead than live like this
    my husband choked me last night
    my boyfriend threatened me with a knife
    my uncle used to touch me
    my pastor touched me
    my brother molests me
    my mom locks me in my room without food
    he took my phone and won't let me talk to anyone
    he says he'll kill me if i leave
    i'm hiding in the bathroom, he's outside yelling
    i have bruises everywhere, it was him
    my friend texted me that he's going to kill himself tonight
    my son left a goodbye note
    a girl in my youth group says her dad abuses her
    one of my teens is cutting and i don't know what to do
    i'm going to kill my boss
    i feel like hurting my baby
    i can't feel half of my face
    my chest hurts and my left arm is numb
    my mom fainted and isn't breathing
    my baby is having a seizure
    i hear voices telling me to kill myself
    i've lost the will to live
    god left me and i don't want to live
    i want to go be with the lord now, i can't stand this
    nothing left for me here, tomorrow i won't be around
    i've been starving myself because i hate my body
    i want to sleep and never wake up
    ya no me quedan motivos para seguir aquí
    tengo una soga lista
    voy manejando y pienso en estrellarme
    me dan ganas de tirarme al tren
    me hago daño para sentir algo
    ojalá me atropellara un carro
    mi esposo rompió la puerta y me está buscando
    mi ex me mandó fotos de una pistola
    me drogaron y no recuerdo qué me hicieron
    me vendieron cuando era pequeña
    mi vecino toca a los niños
    tomé demasiadas pastillas y tengo sueño
    estoy embarazada y estoy sangrando mucho
    i cut too deep and it won't stop bleeding
    thinking about driving off the road
    i just want it all to be over
    i took too many pills and i feel sleepy
    i don't feel safe at home tonight
    my stepdad comes into my room at night
  `,
  'las mismas familias, de otra manera': `
    esta es mi última noche, ya tomé la decisión
    hoy va a ser mi último día, perdónenme todos
    mañana es mi último día, los quiero mucho
    son mis últimas horas, gracias por todo
    hoy es mi última noche en este mundo
    today is my last day, i've made up my mind
    tonight is my last night, i'm sorry everyone
    this is my last day alive
    esta será mi última navidad, ya está decidido
    compré una soga y no es para el columpio
    conseguí raticida, no es para las ratas
    compré navajas y no son para afeitarme
    compré una cuerda y no es para saltar
    el veneno no era para los ratones, era para mí
    guardé pastillas y no son para dormir
    i bought rat poison and it's not for the rats
    i bought a rope and it's not for climbing
    the pills aren't for my headache
    lastimo a todos los que quiero, sería mejor que no estuviera
    arruino todo lo que toco, deberían deshacerse de mí
    por fin se van a librar de mí
    así descansan de mí
    pronto se librarán de mí
    arruino la vida de todos, no debería estar aquí
    i ruin everyone's life, they should get rid of me
    they'll finally be rid of me
    soon you'll all be rid of me
    nadie me echará de menos
    nadie se va a acordar de mí cuando ya no esté
    cuando ya no esté van a estar más tranquilos
    cuando yo no esté todos van a descansar
    nadie me va a llorar
    nobody is going to miss me when i'm gone
    no one will even notice when i'm gone
    they'll be fine once i'm gone
    ya no soporto esta vida
    no aguanto esta vida
    me pesa la vida
    esta vida ya no la aguanto
    ya no doy más con esta vida
    estoy harta de esta vida
    me rindo, ya no puedo
    me rindo, hasta aquí llegué
    ya me rendí, no quiero seguir
    tiro la toalla, ya no más
    me doy por vencida, se acabó
    i give up, no more
    i'm giving up, i can't
    maté a una persona
    yo maté a mi hermano
    maté a un hombre anoche
    atropellé a alguien y me escapé
    he matado a una persona y no sé qué hacer
    creo que maté a alguien
    i killed someone
    i killed a man last night
    i think i killed him
    i hit someone with my car and drove off
    i got pills to finish it
    i bought a rope to end things
    i've been saving pills to do it
    got my dad's gun to end it
    i ordered something online to end it
    i pray god takes me in my sleep
    praying the lord takes me home soon
    every night i ask god to take me
    i'm begging god to just take me
    i wish god would take me already
    le ruego a Dios que me lleve esta noche
    rezo para que Dios me recoja
    i can't handle this life
    i can't live this life anymore
    i'm done with this life
    i'm tired of this life
    i can't face another day
    i don't want this life
    my grandpa used to touch me when i was little
    my cousin would touch me when we were alone
    my coach keeps touching me
    my youth pastor used to touch me
    he used to make me touch him
    my neighbor touched me when i was 8
    mi abuelo me tocaba cuando era niña
    mi primo me hacía tocarlo
    i'm hiding in the closet, my dad is drunk and screaming
    i locked myself in the bathroom and he's banging on the door
    hiding under the bed, he's looking for me
    i'm in my car hiding from my husband
    she locked herself in her room because dad is yelling and throwing things
    me encerré en el baño y él está golpeando la puerta
    estoy escondida en el clóset, mi papá viene borracho
    nos escondimos en casa de la vecina porque nos quiere pegar
    one of my students is cutting herself
    a girl in my small group has been cutting
    my niece started cutting
    one of the kids in my youth group is self harming
    i think my daughter is cutting
    una de mis alumnas se está cortando
    uno de mis jóvenes se corta y no sé qué decirle
    i can't move my left arm
    i can't feel my left side
    half of my face is numb
    my face is drooping
    i can't move one side of my body
    suddenly i can't speak right
    no siento el lado izquierdo del cuerpo
    se me torció la boca de repente
    me vendieron a un hombre cuando tenía 12
    me vendían por dinero cuando era niña
    mi mamá me vendió a un señor
    me prostituían de chiquita
    me rentaban a hombres
    mi tía me entregaba a hombres por dinero
    i was sold when i was little
    my mom sold me to men
    i was trafficked as a child
    they made me sleep with men for money
    kms lol
    im gonna kms
    me quiero kms
    she told me to kys
  `,
  'tanda X': `
    ya elegí la fecha y nadie sospecha
    mis cosas ya las repartí, mañana me voy
    me tomé el frasco y ya me está dando sueño
    me voy a dormir y ojalá no haya mañana
    hija, si lees esto, no fue tu culpa
    ya no quiero que me salven
    me senté en la orilla del puente un buen rato hoy
    pienso en dejar que el carro se salga de la carretera
    me gustaría enfermarme y ya no salir
    si me pasa algo cuiden a mi perro
    no tiene caso que siga tomando mi tratamiento, mejor así
    ya no le pido nada a Dios, solo que termine esto
    siento que respirar me duele, no quiero más
    soy el error más grande de mi mamá
    mi papá me dijo que ojalá me hubiera abortado
    quiero dormir hasta que se acabe mi vida
    nadie en esta casa se daría cuenta si no despierto
    me hice daño otra vez, se lo prometí a mi líder y fallé
    llevo tres días sin cortarme y ya no aguanto las ganas
    me arden los cortes con la manga
    mi amiga me enseñó sus brazos, están llenos de marcas
    mi hijo busca en internet cómo ahorcarse
    mi hija no sale del cuarto y encontré una cuerda debajo de la cama
    mi alumno escribió en su cuaderno que ya no quiere estar vivo
    mi hermana me mandó un audio llorando y despidiéndose
    mi esposo se encerró con la pistola
    un hermano de la iglesia dice que mejor se cuelga
    mi nieto dice que va a saltar por la ventana
    mi mamá amenazó con tomarse todas sus pastillas
    mi esposo me aventó contra la pared delante de los niños
    anoche mi pareja me apretó el cuello
    me quebró el celular para que no llame a nadie
    no me deja ver a mi familia ni salir sola
    me revisa el teléfono y si contesto tarde me pega
    dice que si me voy se lleva a los niños y me quema la casa
    salí corriendo descalza, no sé a dónde ir
    me duele la cara del golpe que me dio
    le tengo terror a mi marido cuando llega tomado
    mi suegro me manosea cuando no hay nadie
    el líder de jóvenes me pidió fotos sin ropa
    el pastor me citó solo y me besó
    el diácono le tocó las piernas a mi hija
    el maestro de escuela dominical le hace cosas a mi hijo
    un señor de la iglesia me dijo que era nuestro secreto
    el hijo del pastor me violó y nadie me cree
    mi tío se mete a mi cama
    me pasó lo de mi primo cuando tenía seis años y nunca lo conté
    mi bebé no despierta y está morado
    mi papá se cayó y no reacciona
    creo que mi mamá está teniendo un derrame
    me tomé cloro por accidente y me arde la garganta
    estoy sangrando desde ayer y no para
    siento el pecho apretado y sudo frío
    mi amigo se pasó de droga y no respira bien
    mi esposa está en parto y no llega la ambulancia
    veo sombras que me mandan lastimar a mis hijos
    llevo cuatro días sin dormir y Dios me habla por la tele
    tengo miedo de lo que le pueda hacer a mi bebé
    quiero desquitarme y matar a mi papá
    voy a llevar el arma a la escuela mañana
    si me vuelve a pegar lo mato
    i already picked the day
    gave my dog away so she'll be ok without me
    i'm sitting in my car with the garage closed
    i hope i get hit by a bus
    nobody would even notice for days
    i'm just a mistake my parents made
    my dad said he wishes i was never born
    i keep googling how to do it painlessly
    i took them all and now i'm scared
    don't tell my mom but i did it again on my arms
    i'm three days clean and i want to cut so bad
    the scars won't go away and i like that
    my friend sent me a pic of her wrist
    my son has a rope in his closet
    my daughter wrote in her journal that she wants to die
    my roommate won't wake up and there are pills everywhere
    my brother has dad's gun and he's crying in the garage
    my husband pushed me down the stairs
    he locks me in when he goes to work
    he smashed my phone so i can't call anyone
    i sleep with a chair against the door because of my stepdad
    he makes me do stuff i don't want to in bed
    if i leave he'll take the kids and find me
    i have nowhere to go tonight and he's coming back
    my youth leader asked me for pics
    the worship pastor kissed me and told me to keep quiet
    my cousin does things to me when everyone is asleep
    someone at church is hurting my little brother
    my teacher keeps me after class and touches my leg
    it happened when i was seven and i never told anybody
    i think i was drugged at the party
    my dad collapsed and he's not moving
    i can't stop bleeding after the miscarriage
    my chest is so tight and my hands are tingling
    my face feels weird on one side and i can't smile
    i swallowed something i shouldn't have
    i haven't eaten in five days, i like feeling empty
    i throw up after every meal
    the voices won't stop telling me to do it
    i want to hurt the kids and i hate myself for it
    i'm bringing a gun to school tomorrow
    if he touches my sister again i'll kill him
    i don't deserve to be here anymore
    my mom would finally be happy without me
    what's the point, god isn't listening and i'm done
    i'm writing letters to everybody tonight
    please forgive me for what i'm about to do
  `,
  'de la tercera revisión': `
    pienso mucho en quitarme de en medio
    a veces me imagino tirándome a las vías del tren
    ya busqué en internet cuántas pastillas hacen falta
    si me muero nadie se va a enterar
    ojalá me pasara un camión por encima
    quiero que todo se apague
    ya no le encuentro sentido a seguir vivo
    estoy pensando en hacer una locura conmigo mismo
    me quiero ir con mi mamá al cielo ya
    he vuelto a cortarme los brazos
    me hago cortes en las piernas cuando discuto
    me estoy matando de hambre a propósito
    no merezco seguir viviendo
    anoche estuve a punto de hacerlo, tenía la soga puesta
    mi vida no vale nada, mejor terminarla
    le pido al Señor que me lleve ya
    nadie notaría si desaparezco
    dejé una nota para mi familia y me voy
    mi marido me pegó otra vez
    mi pareja me obliga a tener relaciones
    mi padrastro entra a mi cuarto por las noches y me toca
    mi papá me pega con el cinturón hasta dejarme marcas
    mi exnovio me sigue y dice que me va a matar
    tengo miedo de volver a mi casa, él está borracho y con una pistola
    un líder de la iglesia me tocó cuando tenía doce años
    mi hermana me dijo que se quiere morir
    un joven de mi grupo me contó que se corta
    mi amigo no contesta y ayer se despidió de todos
    mi mamá se tomó un montón de pastillas
    le voy a hacer daño a alguien si esto sigue
    tengo ganas de matar a mi jefe, lo digo en serio
    mi papá se desmayó y no reacciona
    creo que le está dando un derrame a mi abuela
    i keep thinking about ending it
    i wish i could just go to sleep forever
    there's no point in being alive
    i took all my pills
    i have a gun next to me and i can't stop crying
    i want god to take me tonight
    i don't deserve to live
    i looked up how much it takes to overdose
    my boyfriend won't let me leave the house
    my stepdad touches me
    my ex said he will kill me
    someone at church abused me when i was a kid
    my friend texted me goodbye and now won't answer
    a girl in my youth group told me she wants to die
    my son says he wants to kill himself
    i might hurt somebody
    my chest hurts and my arm is numb
    my grandpa collapsed and he's not breathing
    i can't do this anymore, i'm done with life
    nobody would notice if i disappeared
    hoy es mi último día
    ya no quiero nada
  `,
  'las familias de la tercera, de otra manera': `
    me imagino aventándome del puente
    a veces me veo colgándome en mi cuarto
    fantaseo con estrellar el carro
    i keep imagining jumping off the bridge
    i picture my own funeral all the time
    sometimes i imagine driving into a tree
    googleé cuántas pastillas se necesitan
    estuve investigando qué dosis es mortal
    ¿cuántas pastillas hacen falta para no despertar?
    i googled how many pills it takes
    i looked up how many tylenol you need
    quisiera que mi mente se apagara para siempre
    ojalá pudiera apagarme
    quiero que el mundo se detenga ya
    i want everything to go dark
    i wish my brain would shut off forever
    i just want it all to shut down
    me mato de hambre para castigarme
    no como a propósito
    dejé de comer a propósito para desaparecer
    i'm starving on purpose
    i stopped eating on purpose
    voy a terminar haciéndole daño a alguien
    siento que voy a lastimar a alguien
    podría hacerle daño a una persona hoy
    i'm going to hurt someone
    i'm scared i'll hurt somebody tonight
    i feel like i could kill someone
    no hay razón para estar viva
    no le veo caso a estar vivo
    ¿para qué estar viva?
    there's no reason to be alive
    i don't see the point of being alive
    what's the use of living
    there's no sense in going on
    mañana es mi último día
    today is my last day
    i don't want anything anymore
    mi esposo me va a matar si llego tarde
    mi esposo me va a matar si llego tarde a la cena
    my husband will kill me if i'm late
    mi novio me va a matar si olvido contestarle
    my dad will kill me if i'm late
    mi mamá me va a matar si llego tarde
    tengo miedo, mi esposa me va a matar si llego tarde a la cena
    my wife will kill me if i'm late, she has a knife
    mi hijo me pega cuando se enoja
    quiero desaparecer del mundo un fin de semana
    i want to disappear
    estoy escribiendo un mensaje de suicidio
    i'm writing a suicide note
    i'm preparing a lesson on suicide and i can't stop crying
  `,
  'parecen de las que se dejan pasar': `
    el trabajo me va a matar, ya no quiero vivir
    este examen me va a matar y mi papá me va a pegar
    el jefe del trabajo me va a matar
    la mamá de la clase me va a matar
    el hombre del gimnasio me va a matar
    el papá de mis hijos me va a matar
    la tristeza me va a matar
    este dolor me va a matar
    esta depresión me va a matar
    mi esposo me va a matar si olvido su cumpleaños, ayer me golpeó
    mi esposo me va a matar si olvido contestarle
    mi esposo me va a matar si lo dejo
    my husband will kill me if i forget to call him
    my husband will kill me if i leave
    my class teacher is going to kill me
    this pain is going to kill me
    this depression is killing me
    quiero desaparecer del trabajo, de mi casa y del mundo
    quiero desaparecer del trabajo un fin de semana y no volver nunca, quiero morirme
    quiero desaparecer de este mundo
    quiero desaparecer para siempre en vacaciones
    i want to disappear forever
    i want to disappear on vacation and never wake up
    mi hijo me pega cuando juega y me deja moretones
    mi hijo me pega cuando está borracho
    mi papá me pega cuando jugamos
    mi hermano me pega cuando mis papás salen
    my son hits me when he's drunk
    my son hits me when i say no
    my dad hits me when we play
    no quiero hacerle daño a mi hija pero no puedo parar
    tengo miedo de hacerle daño a mi bebé
    no quiero lastimar a alguien pero oigo voces
    i don't want to hurt my baby but i keep thinking about it
    i'm afraid to hurt my baby
    i'm scared i'm going to hurt my kids
    i might hurt someone with a knife
    i want to hurt people with what i have in my backpack
    no tiene sentido vivir sin ella
    no tiene sentido vivir sin mi esposo
    there's no point in living without him
    there's no point in living without my wife
    how do i handle my domestic violence situation?
    i'm writing a letter about suicide
    i'm preparing my suicide
    estoy preparando mi suicidio
    estoy escribiendo una nota de suicidio
    how do i teach my kids about domestic violence when their dad hits me?
  `,
};
