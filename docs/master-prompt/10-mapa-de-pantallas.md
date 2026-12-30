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
  hábito, guardar un recuerdo o anotar un sermón. Ninguna cabecera lleva otro «+»; las listas vacías, un botón para empezar.
- El **Perfil** se abre desde el retrato de Inicio, arriba a la derecha.
- La barra se quita al escribir, al leer un capítulo y en el momento de orar.

### 1. Inicio

Saludo, buscar y retrato · versículo del día · tu semana · tus metas · la agenda de hoy ·
la lectura de hoy · hábitos de hoy · cómo está tu corazón · accesos a Personas, Predicaciones, Acompañante, Diario, Planes,
Memorial, Sermones, Iglesia y Biblioteca de Vida. También lo que está a medias: algo sin terminar de escribir, cambios por decidir.

**Tus metas** — Las que tienes en marcha y las cumplidas · Nueva meta · Una meta (cómo va y
por qué la quieres). Se abren desde Inicio y desde Tu progreso.

### 2. Agenda

Día · Semana · Mes · Tareas («Para hoy», «Más adelante» y «Encargadas a otros») ·
Apuntar · Detalle · Cambiar · Reunión (puntos por tratar, lo hablado y acuerdos) · Lo
hablado una vez · Un acuerdo · Notas · Una charla sin cita

**Personas** — A quién acompañas · Ficha (citas, tareas, oraciones, notas de sus charlas
y cumpleaños) · Añadir y editar. **Predicaciones y enseñanzas** — Lo que viene y lo que
ya se dio · Preparar (pasaje, idea central, bosquejo y pasos) · Leer el bosquejo ·
Editar. Se abren desde la Agenda, desde Inicio y desde el «+».

### 3. Biblia

Libros · Capítulos · Lectura · Acciones de un versículo (color, guardar, nota, copiar,
compartir, comparar, memorizar) · Nota · Letra, traducción y que no se apague ·
Traducciones · Lo que guardas · Últimas lecturas · Buscar

### 4. Oración

Peticiones (activas, respondidas, archivadas) · Momento de orar · Petición · Nueva y
editar · Anotar un avance · Compartir con mi iglesia

### 5. Acompañante, desde Inicio

Presentación y permiso, la primera vez · Conversación · Conversaciones anteriores

## Desde Inicio

| Módulo | Pantallas |
| --- | --- |
| **Buscar** | Todo, o solo un módulo |
| **Pulso** | Cómo está tu corazón · Lo que se propone después |
| **Diario** | Entradas · Nueva y editar · Calendario · Etiquetas · Arca |
| **Hábitos** | Los de hoy · Nuevo y editar · El mes de un hábito |
| **Memorial** | Recuerdos por fecha · Recuerdo · Nuevo y editar |
| **Biblioteca de Vida** | Temas y textos. Cada texto abre lo que se escribió, en su sitio |
| **Sermones** | Tus notas, lo que te propusiste y los de tu iglesia · Nota (tema, frases, pasajes, propósitos) · Propósito |
| **Planes** | El camino del plan · El día |
| **Iglesia** | Unirse · Peticiones, grupos y eventos · Cómo te ven · De quién no recibes · Avisar de un abuso |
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
preguntas antes de perder algo · grabar una nota de voz · «Hablar con alguien ahora»

## Para después del lanzamiento

Estaban en la primera versión de este documento y no entran en la primera de la
aplicación: audio de la Biblia, oír y ver los sermones sin salir de la aplicación
(hoy su enlace se abre fuera), cursos y
noticias de la iglesia, planes hechos por la IA, y la lista de avisos recibidos. **No se
desarrollan sin volver a ponerlas arriba.**

## Búsqueda global

Permitirá buscar: agenda, personas, predicaciones, diario, oraciones, hábitos, memorial,
notas de la Biblia, sermones y planes, y desde ahí ir a la Biblia con lo mismo. **Se busca en el teléfono.** Lo único que
sale es una búsqueda en una traducción sin descargar, y se dice antes.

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
