# Documento 11 — Desarrollo Funcional de Todos los Módulos

> Versión 1.0

## Objetivo

Definir el comportamiento funcional de cada módulo de QFaith. Toda pantalla
deberá seguir exactamente este documento.

**No modificar funciones sin autorización.**

## Módulo 1 — Inicio

Será la pantalla más utilizada. Debe cargar en **menos de dos segundos**. Debe
mostrar únicamente información importante. Nunca saturar al usuario.

**Componentes,** en este orden: saludo personalizado, «Tu semana», versículo del día, tus
metas, lo siguiente que se tiene y el resto del día (citas, tareas, oraciones y lo de los
sermones; de lo que no cabe se dice cuánto es), la lectura de hoy, los hábitos, Pulso
Espiritual y accesos rápidos, con la Biblioteca de Vida entre ellos.

**Mientras carga** se guarda el sitio de la semana, del versículo y de las metas, y nada salta
al llegar. Si una parte no se puede leer, esa no sale y las demás siguen.

**Acciones:** apuntar en la agenda, marcar lo hecho, leer devocional, registrar hábito, iniciar oración, abrir Biblia,
abrir IA, crear nota, agregar oración.

## Módulo 2 — Biblia

**Objetivo:** permitir estudiar la Biblia sin complicaciones.

**Funciones:** lectura, búsqueda, marcadores, favoritos, notas, audio, planes,
historial, comparación de traducciones, modo lectura, modo nocturno, descarga
offline.

**Acciones:** subrayar, guardar nota, compartir versículo, copiar texto,
escuchar audio, agregar favorito, memorizar.

## Módulo 3 — Oración

**Objetivo:** administrar toda la vida de oración.

**Funciones:** nueva oración, editar, eliminar, categorías, recordatorios,
respuesta recibida, memorial, compartir.

**Categorías:** Personal · Familia · Iglesia · Trabajo · Salud · Finanzas ·
Amigos · Ministerio

**Acciones:** marcar respondida, agregar actualización, agregar fotografía,
agregar audio, compartir, archivar.

## Módulo 4 — Hábitos

**Objetivo:** crear constancia espiritual.

**Funciones:** crear hábito, editar, eliminar, calendario, historial,
estadísticas.

**Tipos:** diario · semanal · mensual · personalizado

**Ejemplos:** orar, leer Biblia, ayunar, servir, gratitud, memorizar,
evangelizar.

## Módulo 5 — Diario Espiritual

**Objetivo:** guardar la historia espiritual del usuario.

**Funciones:** nueva entrada, editar, eliminar, calendario, etiquetas,
búsqueda, fotografías, audio.

**Tipos:** reflexión · testimonio · aprendizaje · sueño · gratitud · confesión
privada

## Módulo 6 — Biblioteca de Vida

**Objetivo:** organizar automáticamente toda la información espiritual, para que cada uno
vuelva a ver su propio camino.

**Funciones:** clasificación, búsqueda, filtros, cronología, temas, versículos,
respuestas.

**De dónde sale:** diario, peticiones con sus avances y su respuesta, Memorial, notas de sermón,
notas de la Biblia y lo que se escribe al leer un plan. Lo del Arca no entra, y en cuanto algo se
guarda en ella deja de verse. Las predicaciones que se preparan tienen su propio sitio.

**Siempre al día.** No se guarda una copia de nada: se mira lo que hay cada vez que se entra. Lo
que se borra, se cambia o se guarda en el Arca se corrige en el momento. La fecha es la de lo que
se cuenta, y no la de cuándo se escribió.

**De qué trata cada cosa** se reconoce en el teléfono, por palabras enteras y frases, en español y
en inglés. Se equivoca a veces, y se cambia a mano desde cualquier texto: lo elegido manda para
siempre, aunque el texto cambie. Con dos teléfonos se juntan los temas de los dos, sin preguntar.

**Un día como hoy:** lo escrito en esta fecha otros años, un año cada vez. Si no hay nada, algo de
hace tiempo para volver a leer. **Nunca lo que duele:** ni lo que habla de pérdidas, enfermedad,
rupturas o ansiedad, ni una confesión, ni una petición sin responder. Está en su fecha y en su
tema para quien lo busque. Ante la duda, se calla.

**Lo que no hace:** no cuenta rachas, no compara unas épocas con otras y no saca conclusiones sobre
la persona.

**Temas:** perdón, fe, esperanza, familia, servicio, ansiedad, gozo, amor,
liderazgo, evangelismo.

## Módulo 7 — IA

**Objetivo:** acompañar al usuario.

**Funciones:** responder preguntas, explicar Biblia, crear devocionales, crear
planes, organizar notas, explicar contexto.

**Nunca:** dar profecías, hablar como Dios, emitir doctrina absoluta, sustituir
consejería pastoral.

## Módulo 8 — Iglesia

**Objetivo:** que quien lidera tenga a su gente reunida en cinco minutos, y que quien participa
sepa qué hay y decida qué comparte. Pertenecer a una iglesia es opcional.

**Funciones:** crear la iglesia e invitar, solicitudes, encargos, grupos, eventos, sermones y
peticiones de oración compartidas. Los cursos y las noticias, después del lanzamiento.

**Crearla** pide su nombre, y si se quiere la ciudad: con eso ya tiene código. El código sale del
nombre, se comparte de un toque y se puede cambiar; el anterior deja entonces de servir. Nadie
entra sin que alguien lo acepte. Una persona puede crear hasta tres.

**Entrar** vale con el código como se dicta («Del Olivo») o pegando la invitación entera. Mientras
se espera, la pantalla se entera sola de que han contestado. «No aceptar» se pregunta antes.

**Organizar** lo ve solo quien tiene algún encargo, y a cada uno le sale lo que puede hacer (la
tabla está en el Documento 8). La aplicación esconde lo que no se puede; quien lo impide es el
servidor. Quien lleva un grupo ve lo de su grupo y nada más.

**Personas.** Su nombre, su encargo y desde cuándo está. Cada encargo dice en una
frase qué permite, y que ninguno deja ver lo privado de nadie. Antes de sacar a alguien se
pregunta, contando qué pasa con lo suyo.

**Grupos.** Con el nombre basta; los días, la hora, el lugar y quién lo lleva se ponen cuando se
quiera. Cerrar uno cancela los eventos que tuviera por delante.

**Eventos.** De toda la iglesia o de un grupo, sueltos o cada semana. El día y la hora son los del
lugar, aunque se miren desde otro país. Se cancelan sin borrarlos: quien se apuntó lo ve cancelado
en vez de que desaparezca. Cuando el evento es hoy, y hasta una semana después, se marca de un
toque quién ha venido.

**Sermones.** Se guardan como borrador o se publican. «Traerlo de mis predicaciones» copia el
título, la fecha y los pasajes, y pone el nombre de quien predica: **el bosquejo y las notas no
salen nunca.**

**Los eventos sin conexión.** Los que ya se han visto se quedan en el teléfono, cifrados, y salen
en la Agenda y en la iglesia con un aviso de que son de la última vez. Tocar uno en la Agenda lo
abre en su iglesia. Al salir de la iglesia o cerrar la sesión se quitan.

**Dos personas cambiando lo mismo.** Se junta lo que cambió cada una. Si las dos cambiaron el
mismo dato, se dice antes de guardar, y quien está escribiendo decide.

**Avisar de un abuso** se puede desde la iglesia, un grupo, un evento, un sermón y una petición
compartida. Llega de qué es, por qué y quién avisa; a nadie de la iglesia se le dice quién fue.

**Mientras el servidor no tenga la migración 0039,** lo nuevo dice que todavía no está disponible,
y unirse, compartir y apuntarse siguen como estaban.

## Módulo 9 — Perfil

**Funciones:** información personal, privacidad, seguridad, suscripción, progreso (con «Tus
metas»), dispositivos.

## Módulo 10 — Configuración

**Funciones:** tema, idioma, notificaciones, biometría, backups,
sincronización, eliminar cuenta.

## Módulo 11 — Agenda

**Objetivo:** que apuntar algo cueste lo mismo que decirlo, y que el día se vea
entero en un solo sitio.

**Funciones:** citas y tareas, vista por día, semana y mes, lista de tareas,
repeticiones, avisos antes de cada cita, personas, lugar y notas.

**Apuntar.** Se escribe una frase, «Café con Marta mañana a las 5», y los datos se
rellenan solos, **en el teléfono**: sin conexión y sin IA. Debajo se ve lo que se ha
entendido y se cambia ahí mismo. Lo que se cambia a mano ya no lo mueve la frase.

**Lo que se repite.** Cada día, semana, mes o año, cada cuántos, qué días, el primer
domingo o el último, y hasta cuándo. Al cambiar o borrar se pregunta si es solo ese
día o también los siguientes. Los que ya pasaron no se tocan: desde uno pasado, cambian
ese y los de hoy en adelante. Los días sueltos que se borran no van a la papelera, y se
pueden deshacer justo después.

**Lo de otros sitios.** Hábitos, oraciones con aviso, lo que uno se propone en un
sermón y los eventos de su iglesia aparecen en su día. No se copian: se leen de donde
viven, se abren allí, y al cerrarlos se vuelve a la agenda.

**Una tarea de otro día** se puede pasar a hoy o a mañana. Nunca se dice que esté
atrasada ni se cuenta cuántas quedan sin hacer.

**Privacidad.** Se cifra entera, también el día y la hora. Ni la iglesia ni la empresa
pueden leerla, y nadie puede ver la agenda de otra persona.

## Módulo 12 — Tu semana y tus metas

**Objetivo:** que quien abre la aplicación vea lo que ya va haciendo y hacia dónde quiere ir,
y que le den ganas de seguir.

**Tu semana**, en Inicio: los siete últimos días y hasta tres cosas de las que sí ha hecho
(hábitos, lectura, personas, tareas, oraciones respondidas, diario). Lo que no se ha hecho no
sale, ni siquiera con un cero. La semana entera abre Tu progreso, y cada cosa, su módulo. Los días
son los mismos en los dos sitios, y lo que se apunta en una meta también cuenta.

**La primera vez,** sin nada hecho ni ninguna meta, no hay semana: solo el paisaje, y «¿Qué te
gustaría cuidar?» con tres ideas que abren la meta ya rellena.

**Tus metas:** hasta cinco en marcha, y tres en Inicio. Puede ser leer unos días por semana,
cuidar un hábito, ver a las personas que se acompaña, escribir, terminar un plan, preparar una
predicación, o algo propio que se apunta a mano. Las demás se cuentan solas, en el teléfono, con
lo que ya hay en cada módulo. La que se apunta a mano lleva su «Hoy sí» en Inicio: un toque lo
pone y otro lo quita. La que se cumple se queda ese día en Inicio, con su sol.

Con más de tres, en Inicio van antes las que se apuntan a mano, que son las que hay que tocar, y se
dice cuántas hay. En «Acompañar a alguien» cuentan las citas con alguien y lo que se apunte; el
mismo encuentro, en la agenda y a mano, es uno.

**Ponerla** cuesta dos toques desde una sugerencia, y se lee siempre como una frase: «Leer la
Biblia 4 días por semana». La que es de un hábito, un plan o una predicación se elige entre los
que hay; si después se borran, la meta lo dice y se elige otro.

**Dejarla por ahora** la guarda aparte con lo que lleva, y se retoma cuando se quiera. **La
cumplida** se puede guardar en el Memorial, y desde ella se vuelve a su recuerdo.

**Lo que no hace.** No hay rachas que se pierdan, ni porcentajes, ni rojo, ni «te falta». Una
semana floja no borra nada: se cuenta la de ahora. Orar no se mide, y cómo está el corazón
tampoco. No avisa de una meta sin cumplir.

**Privacidad.** Van cifradas enteras, también de qué clase son y si se cumplieron. Ni la iglesia
ni la empresa las ven, y no se comparan con las de nadie.

## Módulo 13 — Predicaciones y enseñanzas

**Objetivo:** acompañar a quien va a hablar desde la hoja en blanco hasta el púlpito. Quien la
usa lidera, muchas veces sin seminario, prepara cuando puede y predica con el teléfono en la mano.

**Empezar** cuesta una frase: «¿De qué vas a hablar?», un pasaje o un tema. El día, los minutos y
el título se pueden dejar para otro momento. «Apuntar solo la idea» guarda lo que se ocurre en un
autobús.

**El camino** tiene cinco paradas, y se entra por la que se quiera:

1. **El pasaje.** Se elige y se lee ahí mismo. Debajo, lo que la persona ya tiene de él: sus notas,
   sus subrayados, sus favoritos, las notas de sermón que lo citan y lo que ya predicó. Tocar algo
   lo lleva a los apuntes, y tocarlo otra vez lo saca.
2. **El estudio.** Observa, Entiende y Aplica: unas preguntas en cada uno, y sitio para los apuntes.
   El pasaje se abre abajo mientras se contesta arriba, y tocar un versículo lo lleva a los apuntes.
3. **La idea.** Dos preguntas que ayudan a encontrarla, la idea en una frase, y para qué: que
   quien escuche sepa, sienta y haga.
4. **El bosquejo.** Por partes, que se añaden, se mueven, se duplican, se parten y se quitan. Vacío,
   ofrece formas para arrancar. Arriba, lo que durará, con lo que se tarda en leer cada pasaje. Lo
   que sigue a una parte se puede llevar a otra predicación.
5. **El ensayo.** En voz alta y con el cronómetro. Al acabar se ve lo que duró cada parte.

**Los pasos** son la lista de lo que hay que hacer antes. Se reparten de un toque entre hoy y el
día, salen en la Agenda y se marcan desde ella. De los días que ya pasaron no se dice nada.

**El púlpito.** Una parte por pantalla, en letra muy grande: se toca a un lado para seguir y al
otro para volver, sin mirar. Los pasajes se abren encima, con su texto. El tiempo se ve pequeño, y
pasarse no enciende nada. Si se cierra la aplicación, al volver se está en la misma parte. Las
partes que no se llegaron a escribir salen con su nombre, y antes de empezar se pueden quitar.

**Después** se puede contar cómo fue, poner una cita con alguien o guardarlo en el Memorial. La
que se usa otra vez se lleva la historia de las veces que se dio, y mientras se prepara enseña lo
que duró y lo que se cambiaría de la última.

**Series e ilustraciones.** Las de una serie se ven en orden, y otra nace con lo que comparten. Las
historias sueltas se apuntan cuando se oyen, y se traen al bosquejo cuando hacen falta.

**Se guarda solo,** cada parada por su lado: dos teléfonos que cambian paradas distintas no chocan.

**Lo que no hace.** No dice qué predicar ni valora lo escrito. Las preguntas se pueden dejar en
blanco, y no hay notas, porcentajes ni «te falta». No usa la IA, y no pone ningún versículo que no
salga de la Biblia que se lee.

**Privacidad.** Va cifrada entera, y ni la iglesia ni la empresa pueden leerla. Compartir el
bosquejo es decisión de quien lo escribió, y antes se le dice que sale sin cifrar.

## Módulo 14 — Planes de lectura

**Objetivo:** que leer la Biblia sea algo que se puede, y que cambie algo. Se elige una vez y, desde
ahí, cada día se abre lo que toca.

Hay de dos clases, y se llevan igual: los **guiados**, que vienen escritos, y los que cada quien
**hace a su medida**.

### Los guiados

Cincuenta y cinco planes, en español y en inglés, dentro de la aplicación: se empiezan, se leen y se
terminan sin conexión, y el servidor no sabe cuál sigue nadie.

**No se limitan a asignar capítulos.** Cada día tiene su lectura, una reflexión con preguntas, una
oración y una acción pequeña que se puede hacer de verdad. Se contesta a cada pregunta en su sitio, y
la acción se propone, se pasa a la Agenda como tarea o se marca como hecha; al día siguiente se
pregunta cómo fue, una vez. La tarea y la acción son la misma: la que se marca en un sitio queda
marcada en el otro. Cada siete días hay un repaso, con lo que uno mismo escribió esa semana y su
objetivo; también en los planes que no lo traen escrito.

**Para quien es.** Cada plan dice su nivel (para empezar, para seguir, para ir más hondo), cuánto
lleva cada día (5, 10, 15 o 30 minutos, **medidos** por lo que se lee y se contesta, no puestos a ojo)
y para quién: quien acaba de creer, jóvenes, solteros, noviazgo, recién casados, matrimonios, quien cría
sin pareja, familias con hijos pequeños, adolescentes o ya grandes, la mitad de la vida, los años
maduros, un duelo, una separación, líderes y formación para servir. Los de **transformación** son para cambiar algo concreto en 21 días: el primero, una vida de
oración.

**Encontrar el suyo.** Un catálogo por colecciones, con filtros que se suman; y «Encuentra el tuyo»,
tres preguntas y tres propuestas que dicen por qué. Se puede contar la etapa o el momento que se vive,
y entonces va delante el que se escribió para él. Lo que se contesta no se guarda, y cómo está el
corazón no se usa para recomendar nada. Antes de empezar se ve el plan entero: qué se va a trabajar
cada semana, cuánto lleva y un día de muestra.

**Se adaptan a lo que pasa de verdad.** Quien hoy tiene poco tiempo hace lo esencial, y el día cuenta
igual. Quien quiere más tiene «Para ir más hondo». Se puede dejar a medias y seguir, adelantar, volver
a uno de antes, pausar y descansar algunos días. Quien vuelve después de un tiempo encuentra su día
esperando, y nada que diga cuánto hace.

**Lo delicado se trata como tal.** Los días que tocan un duelo, la ansiedad, la violencia o los
conflictos en casa lo dicen antes, y tienen a un toque con quién hablar. Ningún plan aconseja aguantar
un maltrato ni cambiar un tratamiento por una oración.

**Al terminar** se ve lo que se escribió el primer día junto a lo del último, lo que se hizo, y se puede
guardar en el Memorial, quedarse con un hábito o empezar el que sigue: está elegido a mano para cada
plan, y no se repite uno ya hecho.

### A mi medida

**Crear mi plan** cuesta cuatro toques: qué leer (toda, un Testamento, los Evangelios, Salmos y
Proverbios o los libros que se elijan), en cuánto tiempo, y así queda. Se reparte por lo largo que es
cada capítulo y no por cuántos son, sin partir ninguno, y antes de empezar se ve cuánto es cada día y
hacia cuándo se termina. Si sobra tiempo o las lecturas salen de horas, se dice y se arregla de un
toque; nunca se impide. Cuándo se empieza, qué días se lee, el orden, el recordatorio y el nombre ya
van puestos, por si no se quieren pensar.

**El plan avanza cuando se lee, nunca por calendario.** Si pasan días sin leer, espera por la misma
lectura y la fecha se mueve sola. Se puede adelantar, volver a una de antes, seguir desde otra, cambiar
de ritmo, acabar para una fecha, pausarlo, dejarlo y borrarlo.

**En la Biblia,** «Leer» abre el capítulo por el que se va. Al final de cada uno que toca está el paso
al siguiente, y en el último, terminar la lectura. Lo que se da por leído ahí lo está también en la
Biblia, una sola vez. Si se deja a medias, el plan, la lista e Inicio dicen por dónde se iba y cuánto
es lo que queda de ella, y se sigue desde ahí. Lo que uno quiere recordar se escribe antes o después.

**En lo demás.** Lo de hoy es un paso de «Tu camino de hoy», y un toque lo abre por donde se iba; un día
guiado abre entero, y ya lleva su oración y su reflexión: el camino no las pide otra vez. En la
Agenda es un renglón más de los días que toca, con la hora del recordatorio si la tiene, y se marca
ahí mismo. De los días que ya pasaron solo se ve lo leído. Cuenta para Tu progreso y para las metas,
y se encuentra al buscar.

**Al terminarlo** se ve lo que se leyó y lo que se escribió, y se puede guardar en el Memorial, una
sola vez y con su recuerdo siempre a un toque, volver a leerlo o crear otro.

**Leer juntos.** Los de las dos clases. Un grupo, la iglesia entera o quien tenga el código leen lo
mismo y empiezan el mismo día, y cada quien lo lleva en su teléfono. **No hace falta
estar en una iglesia:** la pareja, la familia o unos amigos lo hacen con un código, desde la ficha de
cualquier plan, y cada quien dice cómo quiere que le vean. Antes de unirse se dice qué verán las demás
personas: el nombre. Lo que se ha leído, solo si se enciende. Quien va por otra lectura elige ir con el grupo o
seguir a su ritmo. A quien lee acompañado se le puede dejar un ánimo de una lista, y una frase corta
de lo que uno se lleva, que se cifra para cada persona. **Cada semana tiene un objetivo**, el del plan o
el que ponga quien organiza, y quien quiera cuenta que lo cumplió: se dice quiénes, nunca quién falta.
Quien quiera prepara la reunión: una cita en su
Agenda con lo que se ha leído esos días y tres preguntas para conversar, que se quitan o se cambian. Al
terminar un libro se dice, y al terminar la lectura hay un cierre para todas las personas. Proponer una,
escribir lo que uno se lleva y preparar la reunión se pueden dejar a medias y seguir después. A nadie
le llega un aviso de que hay una lectura: se le cuenta al grupo con un mensaje, por donde suelen
hablar. Al borrar el plan de una se pregunta si además se sale, que es lo que quita lo compartido.

**Lo que no hace.** No dice «vas atrasado», no cuenta lo que falta ni quién falta, tampoco a quien
organiza ni a quien lidera. No hay rachas, porcentajes ni clasificaciones, y lo del grupo no es un
chat: no hay respuestas.

**Privacidad.** El plan de cada persona va cifrado entero: cuál es, cada cuánto se lee, lo que se
contesta y lo que se hace. Lo que lee un grupo es de la iglesia, como un evento, y el servidor lo ve; el
objetivo de la semana, solo quien participa. Lo que se lee con la pareja, la familia o unos amigos no
es de ninguna iglesia, y solo lo ve quien tiene el código.

## Módulo 15 — Mis finanzas

**Lema:** «Aprende a administrar con sabiduría lo que Dios ha puesto en tus manos.»

**Objetivo:** acompañar a alguien a administrar mejor: vivir con responsabilidad, ser generoso y decidir
con calma. Es a la vez un cuaderno de cuentas y una escuela, y ninguna de las dos cosas va sola.

**Tres etapas.** Se construyen en orden, y lo de las siguientes no se anuncia dentro de la aplicación:

| Etapa | Qué lleva |
| --- | --- |
| 1 · Finanzas esenciales | Ingresos y gastos, categorías, cuentas y saldos, presupuesto del mes, pagos que vienen, deudas, metas de ahorro, generosidad, los diez temas de mayordomía e informes básicos |
| 2 · Crecer | Escuela por niveles, diagnóstico, los primeros noventa días, finanzas de la familia, cierre del mes, informes en PDF y Excel, reconocer el texto de un recibo y acompañante financiero |
| 3 · Ampliar | Patrimonio con bienes, emprendimientos, simuladores, traer extractos, conciliar con el banco y largo plazo |

**Empezar** son tres preguntas: en qué moneda, dónde está el dinero y cuánto hay, y qué se quiere
primero. Todas se pueden saltar. Quien llega no encuentra apartados vacíos, sino **un** próximo paso.

**Apuntar** cuesta una frase: «Gasté 45.000 pesos en mercado» se entiende en el teléfono, sin conexión y
sin IA, y se enseña antes de guardar. La foto del recibo se guarda cifrada con el gasto.

**Cómo se cuenta.** Son reglas y no gustos: si dos pantallas contaran distinto, no se creería ninguna.

- El saldo de una cuenta es lo que había al empezar, más lo que entra, menos lo que sale.
- Pasar dinero entre cuentas propias, apartarlo para un ahorro o recibir un préstamo no es ingreso ni gasto.
- Lo que se compra con tarjeta cuenta como gasto el día de la compra. Al pagar la tarjeta no se vuelve a contar.
- Los intereses de una cuota no bajan lo que se debe.
- Lo que se paga con lo ahorrado para ello no gasta el presupuesto del mes.
- Monedas distintas nunca se suman: cada una va aparte.
- **Disponible** es lo que hay en las cuentas que no son de ahorro, menos lo que en ellas está apartado.

**Lo apuntado no es lo que dice el banco.** Nunca se llama «verificado» a un saldo: se dice «según lo que
has apuntado». Cuadrar una cuenta es mirar cuánto hay de verdad y escribirlo; si no coincide, se ofrece
buscar el gasto que falta o apuntar la diferencia, y queda a la vista.

**El presupuesto** se escribe una vez y sigue valiendo los meses siguientes. Si una categoría se pasa, se
dice sin rojo y se ofrece mover de otra, solo para ese mes. **No se recomienda ningún porcentaje:** no hay
un reparto que valga para todas las personas.

**Las deudas** se ven con lo que queda, lo que cuestan y cuándo acabarían. Los dos métodos, bola de nieve
y avalancha, se calculan con sus propias deudas y se comparan por tiempo e intereses. Es una estimación y
se dice.

**Dar** se ve por meses y por año, y a qué. No hay meta, ni porcentaje, ni comparación.

**Mayordomía.** Diez temas, cada uno con La Palabra (la referencia, que se lee en la Biblia de la
aplicación), Comprensión, Educación y Aplicación, que acaba en algo que se puede hacer ahí mismo.

**En lo demás.** Los pagos salen en la Agenda y en Inicio, por su nombre y sin cifras. Se apunta con el
«+» y, quien ya lleva sus cuentas, desde los accesos rápidos de Inicio; se encuentra al buscar, se recupera de la papelera y va en la copia. De una deuda se puede hacer una
petición, y una saldada o un ahorro cumplido se puede guardar en el Memorial.

**Lo que no hace.** No mueve dinero, no se conecta con bancos, no recomienda productos, no promete
rentabilidades ni pone nota a nadie. No presenta la prosperidad como prueba de fe ni las dificultades como
falta de ella, y no avergüenza a quien debe.

**Privacidad.** Va cifrado entero, hasta qué es cada cosa. Ni la empresa ni la iglesia pueden saber cuánto
gana, debe o da alguien. Se puede pedir que se identifique para entrar, y entonces fuera del módulo no se
dice nada de lo que hay; y tapar las cifras, para abrirlo delante de otra persona.

## Integraciones

Todos los módulos deberán integrarse entre sí. Por ejemplo:

- La IA podrá leer las notas autorizadas.
- Los hábitos podrán abrir la Biblia.
- Los planes de lectura se leerán en la Biblia, y saldrán en el camino de hoy y en la Agenda. La acción
  de un día guiado podrá ser una tarea, y uno terminado, un hábito o un recuerdo.
- Las oraciones podrán vincular versículos.
- El diario podrá vincular sermones.
- Los sermones podrán guardar tareas.

**Todo deberá estar conectado.**

## Regla general

Ningún módulo funcionará de manera aislada. Toda la aplicación deberá sentirse
como un único sistema.
