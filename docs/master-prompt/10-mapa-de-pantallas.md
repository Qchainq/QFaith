# Documento 10 — Mapa de Pantallas y Flujo de Navegación

> Versión 2.0 — según las once láminas de [`docs/diseno/`](../diseno/REVISION.md).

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
  un botón para empezar.
- El **Perfil** se abre desde el retrato de Inicio, arriba a la derecha.
- La barra se quita al escribir, al leer un capítulo y en el momento de orar.

### 1. Inicio

Saludo, buscar y retrato · tu semana · versículo del día · tus metas (la primera vez, «¿Qué
te gustaría cuidar?») · la agenda de hoy · tus personas · la lectura de hoy · hábitos de hoy ·
cómo está tu corazón · accesos a Personas, Predicaciones, Acompañante, Diario, Planes, Memorial,
Sermones, Iglesia y Biblioteca de Vida, y a Mi proceso si alguien acompaña a quien la usa. También
lo que está a medias: algo sin terminar de escribir, cambios por decidir.

**Tus personas**: tres como mucho, y se pueden quitar de ahí. Solo dice que se ven hoy o mañana
(las citas a solas, no las de grupo), que cumple años o que quizá sea buen momento para escribirle.
Nunca por qué: Inicio se tiene abierto con alguien al lado.

**Tus metas** — Las que tienes en marcha, las que has dejado por ahora y las cumplidas · Nueva
meta (qué, y cuánto) · Una meta (cómo va, sus días y por qué la quieres). Se abren desde Inicio,
el «+», el buscador y Tu progreso.

**Tu progreso** — 7 días, 30 días o todo. Se abre desde «Tu semana» y desde el Perfil. Cada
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
conversación, que pasa a los puntos de la cita. **De su proceso** — Empezar · Su etapa, con ideas de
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
- Se vuelve de uno en uno y cada pantalla está donde se dejó. Tocar otra vez la pestaña lleva a
  la portada. Lo que se abre desde fuera (un pasaje, el versículo del día, el buscador) va
  derecho a la lectura, y al volver se está donde estaba el enlace, y la pestaña como se dejó.
- **Sin conexión**, los libros y las traducciones son los de la última vez, y se dice.
- **Traducciones**: la que se lee, arriba; después, las del teléfono, las que se pueden descargar
  y las que piden conexión, cada una empezando por las del idioma de la persona.

### 4. Oración

Peticiones (activas, respondidas, archivadas) · Momento de orar · Petición · Nueva y
editar · Anotar un avance · Compartir con mi iglesia

### 5. Acompañante, desde Inicio

Presentación y permiso, la primera vez · Conversación · Conversaciones anteriores

## Desde Inicio

| Módulo | Pantallas |
| --- | --- |
| **Buscar** | Todo, o solo un módulo |
| **Mi proceso**, desde Personas, Iglesia y Perfil | Tengo un código: de quién es, tus derechos y aceptar · Quién te acompaña: sus palabras, lo que te propone y qué contestas · Proponer algo · Contar un avance · Qué ve de mí · Dejar de compartir, terminar, dejar de recibir y avisar de un abuso · Lo de antes |
| **Pulso** | Cómo está tu corazón · Lo que se propone después |
| **Diario** | Entradas · Nueva y editar · Calendario · Etiquetas · Arca |
| **Hábitos** | Los de hoy · Nuevo y editar, con ideas para empezar · El mes de un hábito · Cómo fue un día |
| **Memorial** | Recuerdos por fecha · Recuerdo · Nuevo y editar |
| **Biblioteca de Vida** | Un día como hoy, los temas y lo último · Un tema, de lo último o desde el principio · De qué trata algo · Fechas: años y meses · Respuestas: lo pedido, cuánto pasó y qué vino · Pasajes · Un pasaje: su texto y dónde se citó. Cada texto abre lo que se escribió, en su sitio |
| **Sermones** | Tus notas, lo que te propusiste y los de tu iglesia · Un sermón de tu iglesia · Nota (tema, frases, pasajes, propósitos) · Propósito · Avisar de un abuso |
| **Planes** | Los tuyos, por descubrir y los que ya leíste, con dos puertas arriba · Crear mi plan: qué leer, en cuánto tiempo y así queda · Un plan por dentro: la lectura de hoy, esta semana y lo que llevas · Una lectura · Todas las lecturas · Ajustar el plan · Al terminarlo |
| **Leer en grupo**, desde Planes y desde un grupo de la iglesia | Las lecturas de tu iglesia · Proponer una: qué, en cuánto tiempo y con quién · Tengo un código · Unirse, y qué verán las demás personas · Hoy el grupo lee: quién la ha leído, un ánimo y lo que se llevan · Quiénes participan · Contárselo al grupo · Lo que comparto · Preparar la reunión, que va a la Agenda · Semanas de descanso, título, invitar y terminarla, quien organiza · Lo leyeron juntos, al acabar · Lo que se dejó a medias, si ya no hay dónde enviarlo · Avisar de un abuso |
| **Iglesia, sin estar en ninguna** | Dos puertas: Tengo un código · Crear el espacio de mi iglesia (nombre, ciudad y cómo te verán) · Invitar: el código, compartirlo y qué hacer después |
| **Iglesia, dentro** | Peticiones, grupos y eventos · Un evento · Un grupo: cuándo se reúne y quién lo lleva · Sobre la iglesia: quién la administra, dónde está y salir · Cómo te ven · De quién no recibes, también sin iglesia · Avisar de un abuso |
| **Iglesia, organizar** | Solicitudes · Personas: buscar, encargo y sacar · Grupos: crear, cambiar, quién está y cerrar · Eventos: crear, cambiar, quién viene, quién ha venido y cancelar · Sermones: borradores, publicados y retirados, y traer uno de mis predicaciones · Datos y código · Cerrar la iglesia |
| **Cambios por decidir** | Lista · Las dos versiones |

## Desde el Perfil

| Pantalla | Dentro |
| --- | --- |
| **Editar perfil** | Nombre, idioma, país y año de nacimiento |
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
discutible; y al leer en grupo, clasificaciones, comentarios con respuestas y grupos con gente de
fuera de la iglesia. De la
iglesia: cursos, donaciones, voluntarios, noticias, biblioteca de materiales, entrar con un
código QR y el panel web. De los
avisos quedan también posponer, el resumen a una hora elegida, los que mandaría el servidor,
el calendario del teléfono y los widgets: están explicados, cada uno en su sección, en el
[Documento 13](13-notificaciones-y-tareas-fondo.md). **No se desarrollan sin volver a
ponerlas arriba.**

## Búsqueda global

Permitirá buscar: agenda, personas, predicaciones, diario, oraciones, hábitos, metas, memorial,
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
