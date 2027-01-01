# Documento 8 — Módulo Iglesia y Comunidad

> Versión 1.0

## Objetivo

Permitir que iglesias, ministerios y grupos de discipulado utilicen QFaith para
fortalecer el acompañamiento espiritual sin invadir la privacidad del usuario.

**La iglesia nunca tendrá acceso automático a la información privada del
usuario.**

## Filosofía

La iglesia acompaña. La aplicación facilita. El usuario decide. La privacidad
siempre prevalece.

## Tipos de usuario

Visitante · Miembro · Mentor · Líder · Pastor · Administrador

Cada rol tendrá únicamente los permisos necesarios.

## Iglesias

Cada iglesia podrá crear su propio espacio dentro de QFaith, con: nombre, logo,
descripción, ubicación, horarios, redes sociales, información de contacto.

**La crea cualquiera desde la aplicación**, y queda administrándola. Una persona administra tres
como mucho, y no crea más de tres en un día. Las iglesias no se pueden listar: se encuentran por su
código, que se puede cambiar. El de antes deja de valer en ese momento y ninguna otra lo puede
coger, porque sigue en carteles y mensajes viejos.

**Cerrarla** es cosa de quien la administra y no tiene vuelta atrás: sale todo el mundo, se
retira lo que se hubiera compartido en ella y se cancela lo que quede por delante.

## Unión a una iglesia

El usuario podrá: buscar iglesia, ingresar mediante código, aceptar invitación,
escanear QR, y abandonar la iglesia cuando lo desee.

## Permisos

### La iglesia NO podrá acceder a

Diario. Oraciones privadas. Notas personales. Memorial. Conversaciones con IA.
Reflexiones. Biblioteca de Vida.

Toda esa información seguirá siendo privada.

### Lo que SÍ podrá compartir el usuario

Solicitud de oración. Participación en grupos. Inscripción a eventos.
Asistencia. Cursos. Objetivos compartidos. Notas voluntarias.

**Todo será opcional.**

## Quién puede hacer qué

Lo decide el servidor, no la aplicación (migración 0039). Nada de esta tabla deja ver algo
privado de nadie: de una persona se ve el nombre que puso para esa iglesia, su encargo, desde
cuándo está, en qué grupos y a qué eventos se apuntó. Nunca su correo.

De la iglesia, quien solo ha pedido entrar ve su nombre, su ciudad y lo que cuenta de sí. La
dirección, el correo y la web, cuando le aceptan (migración 0042).

| | administra | pastor | líder | lleva un grupo | miembro |
| --- | --- | --- | --- | --- | --- |
| Datos de la iglesia y código | sí | sí | — | — | — |
| Dar y quitar encargos | todos | mentor y líder | — | — | — |
| Sacar a alguien de la iglesia | sí, salvo a quien también administra | sí, salvo a quien administra y a otro pastor | — | — | — |
| Aceptar a quien pide entrar | sí | sí | sí | — | — |
| Grupos: crear, cerrar, nombre y quién lo lleva | sí | sí | sí | — | — |
| Grupos: descripción, horario, aceptar y sacar | sí | sí | sí | el suyo | — |
| Eventos, su lista y quién vino | sí | sí | sí | los de su grupo | — |
| Sermones: publicar, cambiar, retirar | sí | sí | sí | — | — |
| Cerrar la iglesia | sí | — | — | — | — |

- Cualquiera puede dejar su propio encargo, y salir cuando quiera sin pedirlo.
- **Siempre queda quien administre, mientras haya a quien pasárselo.** Quien es la única persona
  no puede dejarlo sin nombrar antes a otra. Si se va o pide eliminar su cuenta, pasa a quien
  lleve más tiempo de pastor y, si no hay, de líder. A quien no tiene ningún encargo, nunca:
  entonces la iglesia sigue sin quien la administre, y se dice a sus miembros.
- Quien vuelve a una iglesia vuelve como cualquiera, sin el encargo ni el grupo que llevaba.
- Quien tiene suspendido compartir no publica nada en la iglesia. Sí puede quitar lo que esté mal.

## Panel de la iglesia

La iglesia podrá administrar: eventos, cursos, escuela bíblica, grupos,
ministerios, noticias, calendario, biblioteca, materiales.

## Eventos

Crear. Editar. Cancelar. Inscripciones. Recordatorios. Control de asistencia.

Son de toda la iglesia o de un grupo. «Cada semana» crea hasta veintiséis de una vez, a la misma
hora de allí aunque por medio cambie la hora. Al cambiar o cancelar uno se elige si es solo ese o
ese y los siguientes, y a los siguientes les llega solo lo que se ha cambiado.

**La lista.** Quien organiza el evento ve quién se apuntó y marca quién ha venido. Quien anuló su
plaza no sale. A la semana la lista se cierra y ya solo dice quién vino: **quién no vino no se
enseña a nadie.** Los demás ven cuántas plazas quedan.

## Grupos

Cada iglesia podrá crear: grupos pequeños, mentorías, discipulados, escuelas,
ministerios.

Cada uno dice qué días se reúne, a qué hora y dónde, y quién lo lleva. Al cerrar un grupo se
retira lo que se había compartido en él y se cancelan sus eventos. Quienes estuvieran leyendo la
Biblia juntos pueden terminar.

## Leer la Biblia en grupo

Unas personas de la misma iglesia eligen qué leer, lo empiezan el mismo día y cada quien lo
lleva en su teléfono, a su ritmo.

**Con quién.** Un grupo, y lo propone cualquiera que pertenezca a él; toda la iglesia, y lo
propone quien la lidera; o las personas a las que se dé un código de ocho letras, que puede
crear cualquier miembro. El código solo vale en esa iglesia: a quien no está en ella se le dice
cuál es, para que se una antes.

**Lo que ven las demás personas que participan:** el nombre que se usa en esa iglesia. Lo que se
va leyendo, solo si se enciende, y se puede apagar cuando se quiera. Un ánimo, de una lista
cerrada. Y «lo que me llevo», una frase voluntaria que se cifra para cada una.

**Lo que no ve nadie:** quién falta por leer, ni quién ha elegido no compartirlo. No se enseña a
quien organiza, ni a quien lidera, ni existe una consulta que lo diga. **Quien lidera la iglesia
y no participa** ve qué se lee y cuántas personas hay. Ni quiénes son, ni por dónde van, ni lo
que han escrito.

**No es un chat.** Un pensamiento por lectura y persona, sin respuestas ni hilos. Se puede
quitar de la lista, dejar de recibir de alguien y avisar de un abuso, igual que con las
peticiones. Quien lo escribió no lo sabe. Terminada la lectura, lo escrito se puede leer, avisar
de ello y quitarlo; escribir más, no.

**Un plan guiado también se sigue en grupo.** Se elige entre los que trae la aplicación, y cada día
tiene la misma lectura, preguntas, oración y acción para todas las personas, cada quien en su idioma.
Lo que se contesta es de quien lo escribe: el grupo no lo ve.

**El objetivo de la semana.** Lo trae el plan, y quien organiza puede poner otro, también al leer
capítulos. Va en claro, como el título, y **solo lo ve quien participa**, ni siquiera quien lidera la
iglesia. Quien lo cumple lo cuenta si quiere, con el mismo permiso que lo que se va leyendo, y se borra
al dejar de compartirlo. Se dice quiénes lo cumplieron, nunca cuántas personas faltan ni quiénes. De un
objetivo que no deba estar se puede avisar, como de un título.

**Sin iglesia también.** Un matrimonio, una familia o unos amigos siguen el mismo plan con un código,
estén o no en alguna (0050). Se propone desde la ficha del plan, y caben treinta personas: más ya es
un grupo, y esos son de una iglesia. Cada quien dice **cómo quiere que le vean**, porque ahí no hay
iglesia que lo diga; lo ve solo quien participa, se puede cambiar y se borra al salir. Quien organiza
puede sacar a alguien, y con eso cambia el código, para que no se vuelva con el de antes. **Un código
no junta a quienes se han separado:** si una de las dos personas ha dejado de recibir de la otra, para
ella no existe, y no se le dice por qué. Ninguna iglesia sabe que esa lectura existe.

**Preparar la reunión** lo puede hacer cualquiera que participe: una cita en su Agenda, cifrada y
solo suya, con los pasajes de esos días y tres preguntas para conversar. En un plan guiado, en vez de
los pasajes va de qué iban los días, y una de las preguntas es sobre lo que hicieron; lo que cada
quien contestó a solas no se propone para hablarlo. El grupo no se entera.

**Quien organiza** pone descansos, que mueven el calendario de todos, cambia el título y la
termina. Si se va, pasa a quien más tiempo lleva. **La de toda la iglesia la lleva siempre quien
la lidera**: al dejar el encargo pasa a otra persona que lidere y participe, y si no hay ninguna
sigue su calendario sin que la organice nadie, hasta que se una quien lidere. Quien lidera puede
retirar una que no deba estar.

**Lo que me llevo** se escribe de las lecturas a las que ya ha llegado el grupo y hasta dos
semanas por delante, para quien se adelanta. Hay un tope diario, que nadie alcanza leyendo.

**Con la iglesia suspendida** no se propone, no se une nadie y no se cambia un título. Quienes ya
leían siguen, se puede salir, y quien lidera puede retirar.

**Salir** se puede siempre, sin pedirlo. El plan sigue siendo de cada persona. Si se dejó algo a
medio escribir y ya no hay dónde enviarlo, porque se salió o la lectura se retiró, se enseña para
copiarlo antes de descartarlo.

**Sin conexión** se ve lo último que se supo del grupo, se sigue leyendo y se prepara la reunión.
El avance y el ánimo, si se comparten, suben después. Unirse, proponer, escribir a los demás o
cambiar algo de la lectura necesita conexión, y se dice.

## Mentores

Cada usuario podrá elegir un mentor. El mentor únicamente verá: información
autorizada, solicitudes compartidas, objetivos compartidos.

**Nunca tendrá acceso completo.**

## Acompañar a una persona

Quien acompaña lleva el camino de cada persona en Personas: desde cuándo, los objetivos que
acuerdan, los temas, los compromisos, los avances, la próxima vez que se ven y cómo termina. Es
suyo, va cifrado, y sirve igual si la persona no usa la aplicación ni es de ninguna iglesia.

**Las etapas** son seis: Primer contacto · Integración · Fundamentos · Consolidación · Servicio ·
Multiplicación. Ayudan a saber de qué hablar. **No califican a nadie**: ni números, ni porcentajes,
ni niveles completados. Se puede ir y volver, y no decir ninguna.

**La persona puede participar en lo suyo** desde su aplicación, si quiere. Quien acompaña le da un
código de ocho letras, que vale una vez y siete días, y ella ve de quién es y qué implica antes de
aceptar.

| | Lo ve la otra persona |
| --- | --- |
| Objetivos que propone quien acompaña | Siempre. Ella acepta, pide hablarlo o dice que ahora no |
| Etapa, próxima cita y lo que se le encargó | Solo si quien acompaña lo enciende, cada cosa por separado |
| Notas, avances, punto de partida y balance de quien acompaña | Nunca |
| Lo que ella contesta, propone y dice que ya hizo | Sí |
| Los avances que ella cuenta | Solo los que decida, uno a uno. Por defecto, ninguno |
| Las oraciones que ella comparte | Solo las que decida, una a una, y las retira cuando quiera |

Las dos pueden ver en cualquier momento qué ve la otra, tal como lo recibe. No es un chat, no dice
si algo se ha leído y no lleva cuentas.

Las oraciones que comparte se leen en su ficha, dentro de «Que participe», y no hace falta ninguna
iglesia. La ficha dice que las hay hasta que se ore por ellas o se quiten de la lista. A la persona
no se le dice ninguna de las dos cosas.

**La última palabra de un objetivo es de la persona.** Si participa, uno que propone quien acompaña
no queda acordado hasta que ella contesta. Lo que propone ella y se acoge sí lo está.

**Terminar** es parte del camino: se dice por qué, qué deja ese tiempo y unas palabras para la
persona. Se puede retomar. Si participa, su participación acaba sola 30 días después de que su
teléfono vea el final, para que lo que contó no se quede a la vista por olvido. Un camino que
terminó antes de que ella participara no se le enseña.

**Quitar a alguien de Personas** le retira lo que se le enseñaba y anula la invitación abierta. No
termina su participación sin decirlo: se ofrece en ese momento.

### Notas protegidas

Para lo delicado. Se abren identificándose cada vez, y no salen en búsqueda, Inicio, avisos ni en
nada que se comparta. Al escribir una se dice si la persona lo sabe, se recuerda escribir lo mínimo
y se pone una fecha para pensar si todavía hace falta. Nada se borra solo.

### Protección frente a abusos

- La persona puede hacer una pausa, dejar de compartir, terminar, dejar de recibir y avisar, siempre
  y sin dar explicaciones. La pausa se aplica en el momento. Quien acompaña no sabe que se ha
  avisado.
- Si lo que alguien decidió contar puede ser serio, quien acompaña lo lee con una invitación a
  hablar hoy y a pedir ayuda. Se mira en su teléfono, solo al lado de ese texto: no se guarda, no se
  avisa a nadie y no sale en ningún otro sitio.
- Antes de aceptar ve sus derechos: decir que no, parar, pedir otra persona y contárselo a quien
  quiera. Nadie puede pedirle secreto, obediencia ni dinero.
- Se puede avisar de quien presiona o controla, también cuando ya terminó.
- Quien acompaña tiene una guía: límites, confidencialidad, menores, y cuándo pedir ayuda
  profesional o avisar a las autoridades.

## Sermones

La iglesia podrá publicar: título, predicador, pasajes, resumen, audio, video,
PDF, presentaciones.

Se puede guardar un borrador, que solo ve quien lidera, y retirar uno publicado, que se puede
recuperar. El audio y el vídeo son direcciones web, siempre `https`.

### Notas del sermón

El usuario podrá escribir, dibujar, grabar audio, agregar fotografías y crear
tareas. **Todo permanecerá privado.**

## Cursos

La iglesia podrá crear: lecciones, material, evaluaciones, certificados,
seguimiento.

## Biblioteca

Podrá incluir: libros, devocionales, PDF, audios, estudios, guías.

## Solicitudes de oración

El usuario podrá compartir con: privadas, grupo, toda la iglesia, mentor,
pastor.

**Siempre elegirá el nivel de privacidad.**

## Notificaciones

Eventos. Nuevos sermones. Nuevos cursos. Cambios de horario. Recordatorios.

Nunca notificaciones excesivas.

## Chat

No existirá chat grupal público. Las conversaciones privadas utilizarán QChat
cuando esté disponible. Hasta entonces únicamente existirán mensajes básicos
relacionados con la iglesia.

## Estadísticas

La iglesia podrá conocer: cantidad de miembros, participación en eventos,
asistencia, inscripciones, cuántas personas hay en una lectura en grupo. De las que no son suyas,
ni que existen.

**Nunca estadísticas espirituales privadas.**

## Avisar de un abuso

De una iglesia, un grupo, un evento o un sermón se puede avisar igual que de una petición. El
aviso dice cuál es y por qué. No señala a una persona: de lo que publica una iglesia responde
ella.

## Donaciones

Opcional. Integración con pasarelas de pago. Historial. Comprobantes.

La aplicación nunca retendrá fondos.

## Calendario

Sincronización con Google Calendar, Apple Calendar y recordatorios internos.

## Servicio

Los usuarios podrán inscribirse como voluntarios. Cada ministerio administrará
sus propios equipos.

## Seguridad

Toda información compartida utilizará permisos específicos. Nunca asumir
permisos por defecto.

## Privacidad

Todo lo relacionado con diario, oraciones privadas, IA, Biblioteca de Vida y
memorial permanecerá inaccesible para la iglesia.

## Objetivo final

Crear una plataforma donde las iglesias puedan organizar y acompañar mejor a
sus miembros sin invadir la intimidad espiritual de cada persona. QFaith debe
fortalecer la comunidad, pero siempre respetando la privacidad, la libertad y
el control del usuario sobre su información.
