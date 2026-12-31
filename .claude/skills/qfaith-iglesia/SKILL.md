---
name: qfaith-iglesia
description: >-
  Módulo Iglesia y comunidad de QFaith: los seis roles, qué nunca podrá ver una
  iglesia, compartición voluntaria y revocable de peticiones, permisos
  limitados del mentor, grupos, eventos, sermones publicados frente a notas
  privadas, estadísticas permitidas y donaciones. Úsala SIEMPRE que trabajes en
  este módulo o en cualquier función que comparta información de un usuario con
  otra persona u organización. Actívala si se menciona iglesia, pastor, líder,
  mentor, discipulado, grupo, ministerio, evento, membresía, compartir una
  petición o permisos de terceros en QFaith.
---

# Módulo Iglesia y Comunidad

Fuente: [Documento 8](docs/master-prompt/08-modulo-iglesia-comunidad.md).

> La iglesia acompaña. La aplicación facilita. **El usuario decide.** La
> privacidad siempre prevalece.

## Quién decide qué

| | |
| --- | --- |
| **Opus aprueba** | Toda política RLS de compartición, el modelo de permisos de mentor, y el cifrado dirigido a destinatarios (`prayer_shares`) |
| **Sonnet implementa** | Pantallas de iglesia, grupos, eventos, inscripciones, sermones, membresías y las pruebas de aislamiento |
| **Haiku** | Textos y datos ficticios de iglesias de prueba |

Compartir información entre usuarios es una operación de seguridad, no una
función social: **si tocas quién ve qué, escala a Opus.**

**Skill relacionada:** `qfaith-seguridad` para las políticas RLS.

## Roles

`visitor` · `member` · `mentor` · `leader` · `pastor` · `administrator`

Cada rol recibe **únicamente los permisos necesarios**. Un rol nunca concede
acceso a contenido espiritual privado — ni siquiera `administrator`.

## Lo que la iglesia NUNCA podrá ver

Diario · oraciones privadas · notas personales · memorial · conversaciones con
IA · reflexiones · Biblioteca de Vida · finanzas: ni cuánto diezma, ofrenda o
dona alguien, ni si lo hace.

Esto no es configurable. No existe un ajuste, un rol ni una política que lo
habilite.

> Al escribir RLS: **nunca una política general que permita a líderes,
> pastores o administradores leer contenido privado.**

## Lo que el usuario SÍ puede compartir — siempre opcional

Solicitud de oración · participación en grupos · inscripción a eventos ·
asistencia · cursos · objetivos compartidos · notas voluntarias.

## Compartición de peticiones

El usuario elige con quién **en cada petición**: quien le acompaña (`mentor`), el
equipo pastoral (`pastor`), un grupo (`group`) o toda la iglesia (`church`).

`prayer_shares` implementa la compartición (migración 0026):

- **Una copia por persona**, cifrada en el dispositivo con la clave pública de esa
  persona. No hay clave de grupo ni de iglesia. Sin clave no se le envía, y se dice.
- `shared_via` + `shared_via_id` dicen por dónde llega. El permiso es que los dos
  sigan ahí: `fn_llega_por` lo comprueba al enviar **y** al leer.
- Salir de la iglesia o del grupo, terminar la mentoría, borrar la petición o pedir
  la eliminación de la cuenta retiran las copias solas. Retirar borra el contenido.
- La copia lleva título y texto, que se pueden cambiar antes de enviar. Nunca las
  personas apuntadas, los avances ni las fotos.
- Las recibidas viven solo en memoria: no se guardan ni se exportan ni se buscan.

### No querer recibir (migración 0027)

Quien recibe puede quitar una petición de su lista, dejar de recibir de una
persona o avisar de un abuso. Cualquier función nueva que enseñe a alguien lo que
escribe otra persona necesita estas tres cosas: las tiendas las exigen.

- **Quien envía no se entera.** Se filtra al leer, nunca al enviar: un destinatario
  menos ya lo diría.
- El aviso lleva quién, por dónde y por qué. **Nunca el texto**, ni con permiso de
  quien avisa: el texto es de otra persona.
- La pantalla dice que esto no es un servicio de urgencias. No prometas que alguien
  va a acudir ni en cuánto tiempo se mira.
- Compartir una petición **no concede acceso al diario ni a ningún otro
  contenido**.

### Leer la Biblia en grupo (migración 0038)

Qué lee el grupo es vida de la iglesia y va en claro; lo de cada persona, no.

- **Participar es lo único que deja ver a los demás.** Quien lidera y no participa ve la ficha y
  cuántas personas hay, para poder retirar una inapropiada. Nada más, y no se amplía.
- El avance existe solo si se comparte: apagarlo borra las marcas. **Nunca enseñes quién falta**,
  ni a quien organiza: el servidor no lo dice, y deducirlo restando es lo mismo.
- «Lo que me llevo» es una copia sellada por persona, como una petición. Un pensamiento por
  lectura, sin respuestas: no es un chat.
- Salir, por donde sea, acaba en un solo disparador (`fn_al_dejar_una_lectura`), que borra,
  retira y pasa la organización. Lo que se añada al irse va ahí.
- **La de toda la iglesia la organiza solo quien lidera** (0044), y puede quedarse sin nadie:
  `organizer_user_id` vacío y en marcha. Con la iglesia suspendida no entra gente nueva ni cambia un
  título; quien ya leía sigue, y quien lidera retira.

## Mentores

`mentor_relationships`. La pide quien será acompañado; la acepta quien acompaña.
`permissions` existe pero **no se consulta**: el permiso es cada copia compartida.

El mentor ve solo: información autorizada, solicitudes compartidas y objetivos
compartidos. **Nunca acceso completo.** El usuario puede revocar los permisos
en cualquier momento.

### Participar en el propio proceso (migración 0047)

Vale con iglesia o sin ella: quien acompaña da un código en mano y la otra persona acepta.

- **Una hoja por lado, sellada para la otra persona** (`acompanamiento/models/hojas.ts`). Cada
  quien escribe solo en la suya. Lo que no está en esos dos esquemas no sale, y no se añade nada
  ahí sin que lo decida Opus. Nunca notas, avances ni balance de quien acompaña.
- La última palabra de un objetivo es de la persona. «Ahora no» se enseña tal cual, sin insistir.
- Lo que cuenta la persona se comparte de uno en uno, y por defecto se queda para ella.
- **Las dos pantallas enseñan qué ve la otra**, tal como lo recibe. Si cambia una hoja, cambia esa
  vista.
- Dejar de compartir, terminar, dejar de recibir y avisar de un abuso están siempre a mano, y a la
  otra parte no se le dice que se ha avisado. Al terminar, las dos hojas se borran.
- Ni chat, ni «visto», ni estadísticas. Las etapas son nombres: ni números ni porcentajes, y se
  puede ir y volver.
- Las notas protegidas se abren identificándose cada vez, y no salen en búsqueda, Inicio, avisos
  ni conflictos.

## Unión a una iglesia

Buscar iglesia · código de acceso · aceptar invitación · escanear QR. El
usuario puede **abandonar la iglesia cuando quiera**.

`church_memberships` es `UNIQUE(church_id, user_id)`. Se pide y la acepta quien
lidera: el servidor ignora el rol y el estado que mande el cliente. Lo mismo en los
grupos.

Quien solo ha pedido entrar no ve la dirección ni el correo de la iglesia: los da
`ficha_de_iglesia` a quien está dentro (0042). Una columna nueva de `churches` no la lee nadie
hasta que se dé permiso para ella, y ahí se decide si la ve quien espera.

## Panel de la iglesia

Administra: eventos, cursos, escuela bíblica, grupos, ministerios, noticias,
calendario, biblioteca, materiales.

**Eventos:** crear, editar, cancelar, inscripciones, recordatorios, control de
asistencia (`church_events`, `event_registrations`).

**Grupos:** grupos pequeños, mentorías, discipulados, escuelas, ministerios
(`church_groups`, `group_memberships`).

## Sermones

La iglesia publica: título, predicador, pasajes, resumen, audio, video, PDF,
presentaciones (`sermons`).

Las **notas del sermón del usuario** (`sermon_notes`) y sus acciones prácticas
(`sermon_actions`) son **privadas y cifradas**, aunque el sermón sea
institucional. Puede escribir, dibujar, grabar audio, añadir fotos y crear
tareas.

## Estadísticas

La iglesia puede conocer: número de miembros, participación en eventos,
asistencia, inscripciones.

**Nunca estadísticas espirituales privadas.** Nada de "cuántos miembros están
ansiosos" o "quién no ha orado esta semana".

## Notificaciones

Eventos, sermones, cursos, cambios de horario, recordatorios.

Las iglesias deben respetar consentimiento, frecuencia, horario de silencio y
preferencias del usuario. El usuario puede desactivarlas por iglesia, grupo o
evento. **Sin anuncios masivos sin límite.**

## Chat

**No existe chat grupal público.** Las conversaciones privadas usarán QChat
cuando esté disponible; hasta entonces, solo mensajes básicos relacionados con
la iglesia.

## Donaciones

Opcional, mediante pasarelas de pago, con historial y comprobantes. **La
aplicación nunca retiene fondos.** No bloquea el lanzamiento del MVP.

## Calendario y servicio

Sincronización opcional con Google Calendar y Apple Calendar. Los usuarios
pueden inscribirse como voluntarios; cada ministerio gestiona sus equipos.

## Regla al implementar

Toda información compartida usa **permisos específicos**. Nunca asumas permisos
por defecto: si no hay un registro de permiso activo y no revocado, el acceso
se deniega.

## Pruebas de aislamiento obligatorias

- Una iglesia no puede acceder al diario de un miembro.
- Un mentor no puede leer datos no compartidos.
- Un administrador técnico no puede descifrar contenido privado.
- Un identificador adivinado no concede acceso.
