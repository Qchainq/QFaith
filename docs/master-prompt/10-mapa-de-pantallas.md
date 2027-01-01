# Documento 10 — Mapa de Pantallas y Flujo de Navegación

> Versión 3.0. **Hacia dónde va** está en la [especificación aprobada](../especificacion/README.md): seis
> espacios (Hoy · Agenda · Biblia · Oración · Personas, y Lo mío arriba), la franja con Buscar y
> «+ Añadir», y el dibujo de cada pantalla con su código. Se construye por etapas, y manda sobre este
> documento en lo que ya esté hecho. **Lo de aquí abajo es lo que la aplicación hace hoy**, y se cambia
> en el mismo commit que la pantalla.

## Objetivo

Definir toda la navegación de la aplicación.

**Ninguna pantalla podrá desarrollarse sin estar incluida en este documento.**
Toda nueva pantalla deberá respetar la estructura aquí definida.

## Filosofía

La navegación deberá ser simple, intuitiva, consistente, elegante y rápida.

Nunca esconder funciones importantes. Nunca obligar al usuario a navegar más de
tres niveles para encontrar una función.

## Flujo general

```
Arranque → Bienvenida → Crear cuenta / Iniciar sesión → Inicio
```

Quien entra en un teléfono nuevo con la contraseña cambiada pasa antes por «Abre lo que
ya tenías». Con el bloqueo puesto, que es como viene, cada vez que se abre sale «Tu agenda
está cerrada» y hay que pulsar **Abrir** e identificarse: no se abre sola. Ahí mismo se
puede cerrar la sesión, que se pregunta antes.

## Navegación principal

Una barra flotante: **Inicio · Agenda · (+) · Biblia · Oración**

- El **«+»** crea algo desde cualquier sitio: apuntar en la agenda, preparar una
  predicación, añadir una persona, escribir en el diario, añadir una petición, empezar un
  hábito, ponerse una meta, guardar un recuerdo o anotar un sermón. Ninguna cabecera lleva otro «+»,
  salvo las listas de «Organizar», donde se crea lo que es de toda la iglesia; las listas vacías,
  un botón para empezar. *Mis finanzas* va en él con su nombre y se abre desde ahí, con Gasto e Ingreso
  dentro: sueltos entre lo demás no decían que aquí se llevan las cuentas.
- El **Perfil** se abre desde el retrato de Inicio, arriba a la derecha.
- La barra se quita al escribir, al leer un capítulo y en el momento de orar.

### 1. Inicio

Inicio no es un catálogo: acompaña el día. Contesta a «¿qué es lo más importante que puedo hacer
hoy?», y **no todo lo que existe sale en él**. De arriba abajo:

1. **El encuentro con Dios** — Fecha, saludo, buscar y retrato, y una sola tarjeta de la Biblia: el
   versículo del día, con guardar, compartir y *Reflexionar sobre este versículo*.
2. **Tu camino de hoy** — Lo principal. Hasta tres pasos (*Lee*, *Ora*, y *Reflexiona* o a quien se
   acompaña), cuántos minutos son y «Comenzar», a la vista sin deslizar. Sale de lo que cada quien ha
   elegido: su plan de lectura, cómo está su corazón, con quién se ve hoy o lo que marcó como
   importante. Nada inventado. De esos pasos, el que empieza en menos de una hora va el primero. Las
   demás citas están en *Tu día en orden*.
   Las metas también cuentan: la que hoy está por hacer propone su propio paso («Tu meta»), con
   varios planes toca el que es su meta, y cada paso dice para qué meta suma, si de verdad suma. Por
   una meta que ya llegó esta semana no se propone nada.
   Al pie, y sin estorbar, lo que quedó a medio escribir y una sola pregunta cada vez: primero «¿En
   qué quieres que te acompañe?» y después, si aún no hay metas, «¿Qué te gustaría cuidar?». Un toque
   la guarda, y ya es parte del camino.
3. **Accesos rápidos** — Un cuadro con dos partes, que cada quien cambia desde él mismo («Cambiar»).
   *A dónde ir*: cuatro, los que encajan con para qué se quiere Inicio o los que elija; no se mira cuáles
   usa más. *Qué apuntar*: hasta cuatro, o ninguno; se abre el formulario derecho y al cerrarlo se vuelve
   a Inicio. **Gasto e Ingreso salen solos en cuanto alguien lleva aquí sus cuentas, y antes ni se
   ofrecen.** Nunca enseñan una cifra, y con la llave de Finanzas puesta la piden. «Ver todos» abre
   *Explorar*. Va detrás del camino, que es lo primero: al final de la pantalla no serían rápidos.
4. **¿Cómo está tu corazón hoy?** — Paz, gratitud, ansiedad o más respuestas. Tocar una ya es
   responder: se guarda y lleva a la lectura. Allí, «Cambiar mi respuesta» y «Contar algo más». Lo
   que ya se hubiera contado hoy no se pierde.
5. **Tu día en orden** — Lo próximo, lo que más importa y con quién se tiene algo. Sin nada, no sale.
   A quien lidera, además, lo que predica en los siete días que vienen y por dónde va.
6. **Tu semana** — Hasta tres columnas, lo que queda por hacer hoy, y *Tu reflexión de la semana*.
   Van antes las metas elegidas. En el sitio que dejan, la lectura, la oración o el diario, y lo
   demás. De la oración se cuentan las peticiones escritas y las respondidas, nunca cuánto se ora.

Lo que ya es un paso del camino no se repite más abajo.

Lo que espera una decisión (cambios por decidir, personas que esperan respuesta, el permiso de los
avisos) va en líneas finas bajo el camino.

**Las personas**: solo dice que se ven mañana (las citas a solas, no las de grupo), que cumplen años
o que quizá sea buen momento para escribirles. Nunca por qué: Inicio se tiene abierto con alguien al
lado. Se pueden quitar desde *Mi Inicio* y desde Personas.

**El camino, por dentro** — Un paso cada vez, a pantalla completa: el pasaje · la oración, momento a
momento, y las peticiones propias · la persona o la tarea, y un momento para orar por ello · la
reflexión · y el final, con el versículo y lo siguiente del día. Cualquier paso se salta y se sale
cuando se quiere. Al terminar una lectura abierta desde aquí se vuelve al camino. No se guarda qué
días se anduvo: no hay racha que perder.

**Reflexionar** — ¿Qué me enseña? · ¿Qué puedo aprender? · ¿Cómo lo aplico hoy?, las tres opcionales.
O la de la semana: ¿Qué has aprendido durante estos días? Quedan en el Diario.

**Explorar** — Todos los módulos, por categorías: Mi fe · Mi crecimiento · Mi liderazgo · Mi
comunidad · Mi organización · Mi mayordomía.

**Mi Inicio** — Para qué se quiere (*Mi vida espiritual*, *Mi crecimiento y discipulado* o *Mi vida
de liderazgo*), qué pasos lleva el camino, con cuánta calma, y si salen las
personas. Lleva también a los accesos rápidos. Es la misma aplicación para todos: cambia el orden. Se abre desde Explorar, desde el camino
y desde el Perfil. Sin elegir, se propone la que encaja con lo que se usa.

| | Debajo del camino | Líneas en el día | Sin nada elegido, el camino acaba en |
| --- | --- | --- | --- |
| *Mi vida espiritual* | Corazón, día, semana | 2 | *Reflexiona* |
| *Mi crecimiento y discipulado* | Corazón, día (primero las personas), semana | 3 | A quien toca ver |
| *Mi vida de liderazgo* | Día, corazón, semana | 4 | Lo que hoy pide atención |

**Tus metas** — Las que tienes en marcha, las que has dejado por ahora y las cumplidas · Nueva
meta (qué, y cuánto) · Una meta (cómo va, sus días y por qué la quieres). Se abren desde Inicio,
el «+», el buscador, Explorar y Tu progreso.

**Tu progreso** — 7 días, 30 días o todo. Los 7 días son *Mi semana*: qué estás cultivando, qué has
vivido, qué has aprendido y tu siguiente paso. Se abre desde «Tu semana», Explorar y el Perfil. Cada
cifra de la semana abre lo suyo: Hábitos, la Biblia o el plan que se lee, Personas, la Agenda,
Oración o el Diario.

### 2. Agenda

Día · Semana · Mes · Tareas («Para hoy», «Más adelante» y «Encargadas a otros») ·
Apuntar · Detalle · Cambiar · Reunión (puntos por tratar, lo hablado y acuerdos) · Lo
hablado una vez · Un acuerdo · Notas · Una charla sin cita

**Organizar mi tiempo** — La agenda no solo guarda lo que hay: ayuda a decidir qué cabe. Se abre
desde la Agenda, y cada cosa también cuando le toca, con una tarjeta que se puede dejar.

- *Preparar mi semana*: seis preguntas (compromisos, personas, enseñanza, tiempo con Dios,
  pendientes y familia), la semana que sale, y guardarla entera de una vez, con deshacer.
- *Preparar mañana*: lo que hay, lo que quedó de hoy y hasta tres cosas que más importan.
- *Repasar lo pendiente*: una a una, lo que quedó de otro día.
- *Lo acordado con otros*: lo que salió de las reuniones, lo propio y lo de cada persona.
- *Encontrar un rato libre*: los huecos que hay, para apuntar algo o mandárselos a alguien.
- *En qué se va mi tiempo*: las horas de una semana, por ministerio, familia, personal y trabajo.
- *Mi horario*: con qué horas se cuenta, qué día se descansa y qué avisos se quieren.

En la propia Agenda, un botón arriba deja ver solo una parte (ministerio, familia, personal o
trabajo) y dice siempre cuánto queda sin ver. El día enseña además lo que se junta, los ratos
libres y a qué hora hay que salir.

Nada de esto apunta algo sin enseñarlo antes, ni impide poner dos cosas a la vez: lo dice. Nunca
cuenta días de retraso ni compara semanas.

**Personas** — A quién acompañas: a quién cuidar más ahora, todas o por etapa, y los caminos
terminados · Ficha, en tres partes: *Ahora* (el proceso, la próxima vez que se ven, objetivos,
temas, compromisos y oraciones), *Su historia* y *Sobre ella* · Añadir y editar · Preparar la próxima
conversación, que pasa a los puntos de la cita. Lo que es de un grupo, sea una cita o una tarea, no
cuenta como haberse visto ni como tener algo ya: a quien se ve cada semana en él se le sigue
proponiendo. Lo que es con ella sola, o con su pareja, sí, también si se repite. **De su proceso** —
Empezar · Su etapa, con ideas de
qué hablar · Un objetivo · Temas · Un avance · Tenerle más presente · Notas protegidas · Que participe:
el código, qué ve, así lo ve y las oraciones que comparte · Terminar, y un proceso terminado · Acompañar bien, la guía.
**Predicaciones y enseñanzas** — La
que toca, lo que viene, ideas sin fecha y lo que ya se dio · Empezar una, o apuntar solo la
idea · El camino, con sus cinco paradas: El pasaje · El estudio · La idea · El bosquejo ·
El ensayo · Los pasos · Título, día y lugar · El púlpito · Cómo fue · Leer todo seguido ·
Compartir · Una serie · Tus ilustraciones. Se abren desde la Agenda, desde Inicio y desde
el «+».

### 3. Biblia

Portada · Elige un libro · Elige un capítulo · Lectura · Acciones de un versículo (color,
guardar, nota, copiar, compartir, comparar, memorizar) · Nota · Letra, traducción y que no se
apague · Traducciones · Lo que guardas · Últimas lecturas · Buscar

- **Portada**: la traducción en la que se lee y el buscador, en la cabecera; seguir leyendo (la
  primera vez, por dónde empezar); los dos testamentos; las dos últimas lecturas y lo que se
  guarda. Lo que no hay no ocupa sitio.
- **Elige un libro**: un testamento, por partes, y arriba el cambio al otro. Se abre por el que
  se lleva entre manos. Un libro de un solo capítulo se abre ya en él.
- **Elige un capítulo**: los leídos y por el que se va, de otro color.
- **Lectura**: el capítulo se marca al terminar. Si se leyó otro día, lo que se ofrece es «Leído
  otra vez hoy», y quitar la marca pregunta si solo la de hoy o todas.
- **Si toca en un plan**, al final del texto está cómo seguir: «Leído · seguir con Génesis 2», y en
  el último, «Terminar la lectura de hoy», que lleva al plan. Entre capítulo y capítulo no hay que
  volver a la lista. Abajo, entre las flechas, se dice por cuál se va: «Lectura de hoy · 1 de 3».
  Si es de un día guiado, «Leído · volver a mi día»: leer es su primera parte, y no lo da por hecho.
- Se vuelve de uno en uno y cada pantalla está donde se dejó. Tocar otra vez la pestaña lleva a
  la portada. Lo que se abre desde fuera (un pasaje, el versículo del día, el buscador) va
  derecho a la lectura, y al volver se está donde estaba el enlace, y la pestaña como se dejó.
- **Sin conexión**, los libros y las traducciones son los de la última vez, y se dice.
- **Traducciones**: la que se lee, arriba; después, las del teléfono, las que se pueden descargar
  y las que piden conexión, cada una empezando por las del idioma de la persona.

### 4. Oración

Orar ahora: por las peticiones, una a una, o con una guía si aún no hay ninguna · Con una guía ·
Peticiones (activas, respondidas, archivadas) · Petición · Nueva y editar · Anotar un avance ·
Compartir con mi iglesia

### 5. Acompañante, desde Inicio

Presentación y permiso, la primera vez · Conversación · Conversaciones anteriores

## Mis finanzas, desde Inicio

Tiene identidad propia y acceso directo: su categoría en Explorar, con dos puertas (*Mis finanzas* y
*Mayordomía*), su sitio en el «+», con Gasto e Ingreso, y en Inicio, en cuanto alguien lleva aquí sus
cuentas, su acceso (salvo que haya elegido otros) y los dos botones de apuntar. **La barra de abajo no cambia:** con un sexto sitio
los nombres dejan de caber.

- **Primeros pasos** — En qué moneda · Dónde está tu dinero, y cuánto hay · Qué quieres primero. Se
  puede saltar.
- **Portada** — Lo que queda del mes, lo que entró y lo que salió, lo disponible, ahorros, deudas,
  presupuesto, lo que se ha dado y patrimonio «según lo que has apuntado»; los próximos pagos, lo último y
  una enseñanza. Lo que no hay no ocupa sitio: en su lugar va **un** próximo paso.
- **Movimientos** — La lista por meses, buscar y filtrar · Uno, con sus cambios · Apuntar, con una frase o
  a mano: gasto, ingreso, traspaso, apartar, pagar una deuda.
- **Cuentas** — Todas · Una · Nueva y editar · Cuadrar.
- **Presupuesto** — El mes · Escribirlo · Mover de una categoría a otra.
- **Pagos** — Los próximos treinta días y los que se repiten · Uno, y pagarlo · Nuevo y editar.
- **Deudas** — Todas · Una · Nueva y editar · El plan, con sus dos métodos · Guardar en el Memorial.
- **Ahorros** — Todos · Uno · Nuevo y editar · Guardar en el Memorial.
- **Generosidad** · **Informes**, y guardar los movimientos en una hoja de cálculo · **Mayordomía**, con
  sus diez temas, y un tema.
- **Ajustes** — Moneda, categorías, identificarse para entrar y tapar las cifras.

## Desde Inicio

| Módulo | Pantallas |
| --- | --- |
| **Buscar** | Todo, o solo un módulo |
| **Mi proceso**, desde Personas, Iglesia y Perfil | Tengo un código: de quién es, tus derechos y aceptar · Quién te acompaña: sus palabras, lo que te propone y qué contestas · Proponer algo · Contar un avance · Qué ve de mí · Dejar de compartir, terminar, dejar de recibir y avisar de un abuso · Lo de antes |
| **Tu camino de hoy** | Un paso cada vez · El final |
| **Reflexionar** | Sobre un versículo · Sobre la semana |
| **Explorar** | Los módulos por categorías |
| **Mi Inicio**, también desde el Perfil | Para qué lo quieres, tu camino, tu ritmo y tus personas |
| **Accesos rápidos**, desde su cuadro y desde *Mi Inicio* | Cómo quedan, qué apuntar de un toque y a dónde ir |
| **Pulso** | Cómo está tu corazón · Un pasaje, una reflexión, una oración guiada y un paso pequeño · Cómo estás ahora |
| **Diario** | Entradas · Nueva y editar · Calendario · Etiquetas · Arca |
| **Hábitos** | Los de hoy · Nuevo y editar, con ideas para empezar · El mes de un hábito · Cómo fue un día |
| **Memorial** | Recuerdos por fecha · Recuerdo · Nuevo y editar |
| **Biblioteca de Vida** | Un día como hoy, los temas y lo último · Un tema, de lo último o desde el principio · De qué trata algo · Fechas: años y meses · Respuestas: lo pedido, cuánto pasó y qué vino · Pasajes · Un pasaje: su texto y dónde se citó. Cada texto abre lo que se escribió, en su sitio |
| **Sermones** | Escribir una nota y las que tienes; detrás, lo que te propusiste y el último de tu iglesia · Un sermón de tu iglesia · Nota (tema, frases, pasajes, propósitos) · Propósito · Avisar de un abuso |
| **Planes** | Los tuyos, los que ya leíste y por descubrir, con «Encuentra el tuyo» y crear uno propio · Explorar: el buscador, los filtros (nivel, minutos, para quién, de qué) y las colecciones · Encuentra el tuyo: la etapa o el momento que se vive, tres preguntas y tres propuestas · La ficha de un plan, antes de empezarlo, a solas o con quien se quiera · Un día guiado: lee, reflexiona, ora y haz · El repaso de la semana · Al terminar uno: antes y después, y qué sigue · Crear mi plan: qué leer, en cuánto tiempo y así queda · Un plan por dentro: la lectura de hoy, esta semana y lo que llevas · Una lectura · Todas las lecturas · Ajustar el plan · Al terminarlo |
| **Leer juntos**, desde Planes, desde la ficha de un plan y desde un grupo de la iglesia | Las lecturas de tu iglesia y las que llevas con tu gente · Proponer una: un plan guiado o qué leer, en cuánto tiempo y con quién · Tengo un código · Unirse, y qué verán las demás personas · Hoy leen juntos: quién la ha leído, un ánimo y lo que se llevan · El objetivo de la semana, quién lo cumplió y, quien organiza, cambiarlos · Quiénes participan, y sacar a alguien quien organiza · Cómo te ven · Contárselo al grupo · Lo que comparto · Preparar la reunión, que va a la Agenda · Semanas de descanso, título, invitar y terminarla, quien organiza · Lo leyeron juntos, al acabar · Lo que se dejó a medias, si ya no hay dónde enviarlo · Avisar de un abuso |
| **Iglesia, sin estar en ninguna** | Dos puertas: Tengo un código · Crear el espacio de mi iglesia (nombre, ciudad y cómo te verán) · Invitar: el código, compartirlo y qué hacer después |
| **Iglesia, dentro** | Lo próximo; debajo, peticiones, grupos y eventos. Quien espera tu respuesta y «Organizar», en dos renglones · Un evento · Un grupo: cuándo se reúne y quién lo lleva · Sobre la iglesia: quién la administra, dónde está y salir · Cómo te ven · De quién no recibes, también sin iglesia · Avisar de un abuso |
| **Iglesia, organizar** | Solicitudes · Personas: buscar, encargo y sacar · Grupos: crear, cambiar, quién está y cerrar · Eventos: crear, cambiar, quién viene, quién ha venido y cancelar · Sermones: borradores, publicados y retirados, y traer uno de mis predicaciones · Datos y código · Cerrar la iglesia |
| **Cambios por decidir** | Lista · Las dos versiones |

## Desde el Perfil

| Pantalla | Dentro |
| --- | --- |
| **Tu foto**, al tocar el retrato | Elegir una, hacer una o quitarla, en una hoja. Solo la ve su dueño |
| **Editar perfil** | Nombre, idioma, país y año de nacimiento |
| **Mi Inicio** | El mismo que se abre desde Inicio |
| **Progreso** | 7 días, 30 días o todo |
| **Configuración** | Tema · Avisos · Bloqueo · Copia y datos |
| **Tu cuenta** | Correo · Contraseña · Dispositivos · Cerrar sesión · Eliminar la cuenta |
| **Suscripción** | Estado, y los precios cuando los haya |
| **Llévate lo tuyo** | Preparar la copia y guardarla |
| **Papelera** | Restaurar |
| **Ayuda** | Hablar con alguien ahora · Preguntas · Escribirnos |

## Bienvenida

| Pantalla | Contenido |
| --- | --- |
| 1 | Bienvenida |
| 2 | Lo tuyo es tuyo |
| 3 | A tu ritmo, sin presión |

Se puede saltar, y desde cualquiera de las tres se llega a «Ya tengo cuenta».

## Autenticación

Crear cuenta · Iniciar sesión · Entrar con Apple o con Google (después: elegir la contraseña
que abre el contenido, o escribirla si ya se tenía) · Recupera tu acceso · Abre lo que ya tenías · Desbloquear
· Cambiar el correo · Cambiar la contraseña

## Lo que se abre encima

El menú «+» · las acciones de un versículo · letra y traducción · la fecha y la hora · las
preguntas antes de perder algo · grabar una nota de voz · «Hablar con alguien ahora» · los
Avisos, desde un formulario cuyo aviso no va a sonar · «Tus recordatorios», al tocar un aviso
que llevaba varias cosas a la misma hora

## Para después del lanzamiento

Estaban en la primera versión de este documento y no entran en la primera de la
aplicación: audio de la Biblia, oír y ver los sermones sin salir de la aplicación
(hoy su enlace se abre fuera), planes hechos por la IA, y la lista de avisos recibidos. De los
planes de lectura, también leer la Biblia en orden cronológico, que es una decisión editorial
discutible; y al leer juntos, comentarios con respuestas. De la
iglesia: cursos, donaciones, voluntarios, noticias, biblioteca de materiales, entrar con un
código QR y el panel web. De los
avisos quedan también posponer, el resumen a una hora elegida, los que mandaría el servidor,
el calendario del teléfono y los widgets: están explicados, cada uno en su sección, en el
[Documento 13](13-notificaciones-y-tareas-fondo.md). **No se desarrollan sin volver a
ponerlas arriba.**

## Búsqueda global

Permitirá buscar: agenda, personas, predicaciones, diario, oraciones, hábitos, metas, finanzas, memorial,
notas de la Biblia, sermones y planes, y desde ahí ir a la Biblia con lo mismo. **Se busca en el teléfono.** Lo único que
sale es una búsqueda en una traducción sin descargar, y se dice antes. Desde la Biblia se abre ya
puesta en ella. Con el nombre de un libro («salmos», «corintios») se va a elegir su capítulo.

## Flujo de navegación

Toda pantalla deberá tener: forma de volver, título y una acción principal, si la hay.

**Nunca dejar al usuario sin una forma clara de regresar.**

## Accesibilidad

Toda navegación deberá funcionar mediante toques, lectores de pantalla, texto
grande y modo oscuro.

## Objetivo final

El usuario deberá poder acceder a cualquier función importante de QFaith en
pocos pasos, sin sentirse perdido y manteniendo una experiencia fluida,
consistente y elegante.
