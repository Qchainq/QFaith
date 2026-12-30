// Con qué palabras se habla de cada tema, en español y en inglés.
//
// Sin tildes y en minúsculas, separadas por comas. Con asterisco vale por el principio:
// «perdon*» es «perdonar», «perdoné» y «perdonada». Sin él, la palabra entera: «fe» no es
// «febrero», y «ama» no es «llama». Varias seguidas son una frase, y tienen que ir así.
//
// Una palabra que suele decir otra cosa se pone acompañada («mi padre», que solo es
// también «Padre celestial») o se le quitan en `NO_ES` los usos que no son.
import type { Tema } from './biblioteca';

const lista = (...renglones: readonly string[]): readonly string[] =>
  renglones.flatMap((renglon) => renglon.split(', '));

export const PALABRAS_DE_TEMA: Readonly<Record<Tema, readonly string[]>> = {
  perdon: lista(
    'perdon*, disculp*, reconcili*, rencor*, resentimiento*, resentid*, hacer las paces, hicimos las paces',
    'forgiv*, forgave, reconcil*, grudge*, resentment, resentful, apology, apologies, apologiz*, apologis*, made peace with, make peace with',
  ),
  fe: lista(
    'fe, confia*, confio, confie, confien, confies, confiemos, fiarme de dios, fiarme de ti, fiel, fieles, fielmente, fidelidad, creyente*, incredul*',
    'creo en, creer en, creemos en, crei en, creia en, creyo en, creyendo en, creyeron en, cree en',
    'faith*, trust, trusts, trusted, trusting, believer*, believe in, believes in, believed in, believing in, unbelief',
  ),
  esperanza: lista(
    'esperanz*, promesas, su promesa, tu promesa, no todo esta perdido, nuevo comienzo, volver a empezar, salir adelante',
    'espero en dios, espero en el senor, espero en ti, espero en cristo, espero en jesus, espero en su palabra',
    'esperar en dios, esperar en el senor, esperar en ti, esperamos en dios, esperamos en el senor, esperando en dios, esperando en el senor',
    'hope, hopes, hopeful*, hope in, hoping in, hope again, gave me hope, gives me hope, give me hope, gave us hope, his promise*, your promise*, god s promise*, promises of god, new beginning, fresh start',
  ),
  familia: lista(
    'familia, familias, familiar, familiares, madre, madres, padres, mi padre, tu padre, su padre, nuestro padre, ser padre, como padre, un padre, padre de familia, dia del padre',
    'mi mama, tu mama, su mama, mi papa, tu papa, su papa, mami, papi, hijo, hijos, hija, hijas, hijito*, hijita*, hermano, hermanos, hermana, hermanas, hermanito*, hermanita*',
    'esposo, esposa, esposos, marido, mi mujer, matrimonio*, casados, abuel*, nieto, nietos, nieta, nietas, sobrin*, suegr*, cunad*, nuera, yerno, mi bebe, nuestro bebe',
    'mi tio, mi tia, mis tios, mis tias, mi primo, mi prima, mis primos, mis primas, hijastr*, padrastro, madrastra, padrino, madrina',
    'family, families, mother, mothers, mom, moms, mum, mommy, mummy, dad, dads, daddy, parent, parents, parenting, my father, your father, his father, her father, their father, our father, father s day',
    'my son, our son, her son, your son, my sons, our sons, daughter*, child, children, kids, my baby, our baby, brother, brothers, sister, sisters, siblings, husband*, wife, wives, marriage*, spouse',
    'grandma*, grandpa*, grandmother*, grandfather*, grandson*, granddaughter*, grandkid*, grandchild*, aunt, aunts, auntie, uncle, uncles, cousin, cousins, niece, nieces, nephew, nephews, in laws, mother in law, father in law',
  ),
  servicio: lista(
    'servir*, sirvo, sirviendo, servimos, siervo, siervos, sierva, siervas, servicio, al servicio de, servicio a los demas, servicio en la iglesia, voluntari*, ministerio*',
    'ayudar a, ayudar al, ayudar en, ayudando a, ayudando al, ayudando en, ayudamos a, ayudamos al, ayudamos en, ayude a, ayude al, ayudo a, ayudo al, ayudo en, echar una mano, echamos una mano',
    'donar, donacion, donaciones, donativo*, repartir comida, repartimos comida, repartir alimentos, repartimos alimentos, comedor social, banco de alimentos, necesitados, visitar enfermos, visitar a los enfermos',
    'serve, serves, served, serving, servant*, acts of service, act of service, service to others, community service, in service to, in service of, volunteer*, ministry, ministries',
    'help others, helping others, helped others, helping at, help at, helping with, helped with, helping out, help my neighbor*, help my neighbour*, helping my neighbor*, helping my neighbour*, food bank, soup kitchen, donate*, donating, donation*',
  ),
  ansiedad: lista(
    'ansied*, ansios*, angusti*, miedo*, temor*, me asusta*, asustad*, preocup*, nervios*, agobi*, estres*, abrumad*, inquietud*, inquieto, inquieta, panico',
    'insomnio, no puedo dormir, no pude dormir, no podia dormir, no duermo, sin poder dormir, noche sin dormir, me quita el sueno',
    'anxi*, afraid, scared, fear, fears, fearful, worr*, stress*, overwhelm*, panic, panicked, panicking, nervous*, restless*, can t sleep, cannot sleep, couldn t sleep, sleepless*',
  ),
  gozo: lista(
    'gozo, gozos*, gozar*, gozamos, goza, gozando, alegr*, feliz, felices, felicidad*, contento, contenta, contentos, contentas, regocij*, jubilos*',
    'gratitud, agradec*, agradez*, gracias dios, gracias senor, gracias padre, gracias jesus, gracias a dios, doy gracias, dar gracias, damos gracias, dando gracias, darle gracias, darte gracias, di gracias, dimos gracias',
    'joy, joys, joyful*, joyous, rejoic*, happy, happier, happiness, happily, glad, gladness, gratitude, grateful*, thankful*, give thanks, giving thanks, gave thanks',
    'thank god, thank you lord, thank you god, thank you jesus, thank you father, thanks to god',
  ),
  amor: lista(
    'amor, amores, amar, amarte, amarlo, amarla, amarle, amarlos, amarlas, amarles, amarnos, amarme, amarse, amoros*, amando, amado, amada, amados, amadas, amaba, amamos',
    'te amo, lo amo, la amo, le amo, los amo, las amo, les amo, amo a, me ama, te ama, nos ama, los ama, dios ama, ama a, me aman, nos amo, me amo',
    'te quiero, los quiero, las quiero, querer a, quererte, quererlo, quererla, quererlos, querernos, quererme, me quieren, enamor*, carino, carinos*, ternura, compasi*, misericordi*',
    'love, loves, loved, loving, lovingly, beloved, love the lord, love god, love you, compassion*, kindness, mercy, mercies, merciful, cherish*, tenderness',
  ),
  liderazgo: lista(
    'lider*, dirigir, dirijo, dirigiendo, dirigi, dirigimos, mi equipo, nuestro equipo, equipo de trabajo, equipo de alabanza, equipo de servicio, equipo de voluntarios, equipo de jovenes, equipo de ninos',
    'pastorear*, pastoreando, delegar, delego, delegue, discipul*, mentor, mentora, mentores, mentoria*, guiar al grupo, guiar a otros, guiar a mi grupo, estoy a cargo',
    'leader*, leading, i lead, to lead, lead a, lead the, led a, led the, my team, our team, delegat*, mentor*, disciple*, discipling, shepherding, in charge of',
  ),
  evangelismo: lista(
    'evangelio*, evangelic*, evangeliz*, evangelis*, testimoni*, dar testimonio, testifi*, compartir la fe, compartir mi fe, compartir nuestra fe, comparti mi fe, comparto mi fe, mision, misiones, misioner*, ganar almas',
    'hablar de jesus, hablar de dios, hablar de cristo, hablarle de jesus, hablarle de dios, hablarles de jesus, hablarles de dios, hable de jesus, hable de dios, hable de cristo, hablamos de jesus',
    'invitar a la iglesia, invite a la iglesia, invitarla a la iglesia, invitarlo a la iglesia, acepto a cristo, acepto a jesus, recibio a cristo, recibio a jesus, conocer a cristo, conocer a jesus',
    'gospel, testimon*, witness, witnessing, witnesses, share my faith, shared my faith, sharing my faith, share our faith, sharing our faith, missionar*, missions, mission trip, mission field',
    'about jesus, accepted christ, accepted jesus, came to christ, come to christ, came to faith, invited her to church, invited him to church, invited them to church',
  ),
};

/** Lo que se parece y no es. Tapa a las palabras de arriba que quedan dentro. */
export const NO_ES: readonly string[] = lista(
  // Fe.
  'el fiel de la balanza, santa fe, buena fe, mala fe, fe de erratas, fe de vida, fe de bautismo, de confianza, confiarse, trust fund',
  // Esperanza.
  'i hope, we hope, they hope, hope you, hope to, hope it, hope he, hope she, hope they, hope we, hope i, hope so, hope not, high hopes',
  // Familia.
  'mi padre celestial, nuestro padre celestial, su padre celestial, tu padre celestial, mi padre dios, mi padre del cielo, nuestro padre que estas, mi padre que esta en',
  'hijo de dios, hija de dios, hijos de dios, hijas de dios, hijo del hombre, hijo unigenito, hijo prodigo, padre hijo y, padre y del hijo, padre al hijo, jesus hijo, madre mia',
  'el hermano, la hermana, los hermanos, las hermanas, hermano en, hermana en, hermanos en, hermanas en, hermanos de la iglesia, hermanas de la iglesia, hermanos de la congregacion',
  'resulta familiar, suena familiar, familiar with, familiar face, familiar place, sound familiar, sounds familiar, look familiar, looks familiar, looked familiar',
  'child of god, children of god, our father in heaven, our father who art, my father in heaven, my father god, god our father, brothers and sisters in, brother in christ, sister in christ, brothers in christ, sisters in christ, prodigal son',
  // Servicio.
  'servicio tecnico, servicio al cliente, servicio militar, servicio postal, servicio a domicilio, servicio a la habitacion, servicio de, estacion de servicio, fuera de servicio, servirse, servir para, servir de, servirme de, servirte de, servirle de',
  'ministerio de hacienda, ministerio de trabajo, ministerio de salud, ministerio de sanidad, ministerio de educacion, ministerio de justicia, ministerio del interior, ministerio publico',
  'me ayude a, me ayude al, me ayudo a, me ayudo al, nos ayude a, nos ayudo a, serve dinner, serve lunch, served dinner, served lunch, serves me right, serving size, previously served',
  // Ansiedad.
  'temor de dios, temor del senor, temor de jehova, temor a dios, temor al senor, sistema nervioso, fear of the lord, fear of god, fear the lord, fear god, no worries, never fear',
  // Gozo.
  'no estoy feliz, no soy feliz, no estoy contento, no estoy contenta, no me alegr*, not happy, not glad, feliz cumpleanos, feliz navidad, feliz ano, felices fiestas, feliz aniversario, happy birthday, happy new year, happy anniversary, happy hour, merry christmas and happy',
  // Amor.
  'amor al arte, por el amor de dios, querido diario, mercy hospital, at the mercy of, love this, love that, love these, love those, love it, love the, loved this, loved that, loved it, loved the, d love to, would love to, love to, d love a, would love a, d love some, would love some',
  // Liderazgo.
  'me dirijo, me dirigi, nos dirigimos, dirigimos a, lider en ventas, los discipulos, sus discipulos, discipulos de jesus, the disciples, his disciples, disciples of jesus, leading to, leading up to, lead a hand',
  // Evangelismo.
  'mision imposible, mision de la empresa, mission impossible, evangelio de, evangelio segun, iglesia evangelica, iglesias evangelicas, evangelical church, gospel of, gospel according, gospel music, gospel choir, witnessed a, witness an, eye witness',
);

/**
 * De lo que duele. No es un tema ni se enseña en ningún sitio: es para que «Un día como hoy»
 * se calle. Aquí pasarse sale barato —no se recuerda algo que se podía recordar—, y quedarse
 * corto no.
 */
export const DELICADAS: readonly string[] = lista(
  'muert*, muri*, morir*, murio, fallec*, funeral*, entierro*, enterr*, velorio*, velatorio*, luto, duelo, tumba*, cementerio*, difunt*, viud*, huerfan*',
  'ya no esta con, se fue con el senor, se fue al cielo, esta en el cielo, esta con el senor, partio con el senor, partio al cielo, partio a la presencia, su partida, su ausencia, descansa en paz, descanse en paz',
  'que se fue, desde que no esta, sin ti, sin el ya, sin ella ya, nos dejo, me despedi de, el bebe no, no llego a nacer, sin latido, no habia latido, nos rompio, me rompio, corazon roto',
  'uci, cuidados intensivos, ingresad*, ingresaron, ingreso en, biopsia*, metastasis, infarto*, ictus, derrame cerebral, en coma, alzheimer, demencia, paralisis, leucemia, pesadilla*, terapia*, psicolog*, psiquiatr*, medicacion',
  'cancer*, tumor*, enferm*, hospital*, operacion, operaron, operan, operar, quirofano, quimio*, diagnostic*, accidente*, ambulancia*, urgencias, emergencia*, aborto*',
  'perdida, perdimos, perdi a, perdi al, perdi el bebe, divorci*, separacion, separamos, separaron, ruptura*, rompimos, infidel*, engan*, traicion*, abandon*, abus*, violen*, violacion, maltrat*, golpe*, amenaz*',
  'llor*, lagrima*, triste*, dolor*, duele*, sufr*, depre*, deprimid*, soledad, me siento solo, me siento sola, estoy solo, estoy sola, me siento vaci*, desesper*, angusti*, panico, culpa*, verguenza, avergonz*, fracas*, hundid*, herid*, rabia, odio*, pelea*, discuti*, discusion*',
  'me grito, me grita*, le grite, nos gritamos, a gritos, humill*, burlaron, acoso, bullying, robaron, robo, incendio*, se quemo, inundacion*, terremoto*, guerra*, secuestr*, no quiero vivir, quiero desaparecer, lo dejamos, terminamos la relacion, terminamos nuestra relacion, perdi mi, perdi la casa',
  'despid*, desemple*, sin trabajo, sin empleo, me echaron, me dejo, me ha dejado, perdio, deuda*, desahuci*, embargo, carcel, preso, adicci*, recaida*, recai, alcohol*, droga*, suicid*, autolesi*, no puedo mas, ya no puedo, no aguanto, extrano a, echo de menos, te extrano',
  'death*, died, dead, dying, dies, die, funeral*, burial, buried, grief, griev*, mourn*, widow*, orphan*, loss, losing, lost',
  'passed away, pass away, her passing, his passing, with the lord now, in heaven now, went to be with, rest in peace, resting in peace, is gone, was gone, are gone, without you, without him, without her, since he left, since she left, goodbye, put the dog down, no heartbeat',
  'icu, intensive care, biopsy, stroke, heart attack, in a coma, dementia, leukemia, leukaemia, nightmare*, therapy, therapist*, psychiatr*, panic attack*, medication',
  'cancer*, tumour*, sick*, ill, illness*, hospital*, surgery, chemo*, diagnos*, accident*, ambulance, emergency, miscarr*, stillb*',
  'divorc*, separat*, breakup, betray*, abandon*, abus*, violen*, cheated, cry, crying, cried, tears, sad, sadness, sorrow*, pain*, hurt*, suffer*, depress*, lonel*, alone, feel empty, feeling empty, felt empty, so empty, emptiness, hopeless*, despair*, guilt*, ashamed, shame*, failure*, broken, anger, angry, hate*, fight, fighting, fought',
  'yelled, screamed, humiliat*, bullied, bullying, bully, robbed, stolen, house fire, caught fire, burned down, burnt down, flood*, earthquake*, war, want to disappear, broke my heart, broke her heart, broke his heart, heartbr*, broke up',
  'fired, laid off, unemploy*, left me, debt*, evict*, jail, prison, addict*, relaps*, alcoholi*, drug*, suicid*, self harm, can t go on, miss him, miss her, miss you, miss them',
);
