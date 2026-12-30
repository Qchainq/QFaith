# Documento 11 — Desarrollo Funcional de Todos los Módulos

> Versión 1.0

## Objetivo

Definir el comportamiento funcional de cada módulo de QFaith. Toda pantalla
deberá seguir exactamente este documento.

**No modificar funciones sin autorización.**

## Módulo 1 — Inicio

Será la pantalla más utilizada. Debe cargar en **menos de dos segundos**. Debe
mostrar únicamente información importante. Nunca saturar al usuario.

**Componentes:** saludo personalizado, lo siguiente que se tiene, el día completo
(citas, tareas, hábitos, oraciones y lo de los sermones), versículo del día, Pulso
Espiritual, la lectura de hoy, accesos rápidos, resumen semanal («Tu semana»), tus metas,
Biblioteca de Vida.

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

**Objetivo:** organizar automáticamente toda la información espiritual.

**Funciones:** clasificación, búsqueda, filtros, cronología, temas, versículos,
respuestas.

**Temas:** perdón, fe, esperanza, familia, servicio, ansiedad, gozo, amor,
liderazgo, evangelismo.

## Módulo 7 — IA

**Objetivo:** acompañar al usuario.

**Funciones:** responder preguntas, explicar Biblia, crear devocionales, crear
planes, organizar notas, explicar contexto.

**Nunca:** dar profecías, hablar como Dios, emitir doctrina absoluta, sustituir
consejería pastoral.

## Módulo 8 — Iglesia

**Funciones:** eventos, grupos, sermones, cursos, noticias, ministerios,
solicitudes de oración.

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
sale, ni siquiera con un cero.

**Tus metas:** hasta cinco en marcha, y tres en Inicio. Puede ser leer unos días por semana,
cuidar un hábito, ver a las personas que se acompaña, escribir, terminar un plan, preparar una
predicación, o algo propio que se apunta a mano. Las demás se cuentan solas, en el teléfono, con
lo que ya hay en cada módulo.

**Lo que no hace.** No hay rachas que se pierdan, ni porcentajes, ni rojo, ni «te falta». Una
semana floja no borra nada: se cuenta la de ahora. Orar no se mide, y cómo está el corazón
tampoco. No avisa de una meta sin cumplir.

**Privacidad.** Van cifradas enteras, también de qué clase son y si se cumplieron. Ni la iglesia
ni la empresa las ven, y no se comparan con las de nadie.

## Integraciones

Todos los módulos deberán integrarse entre sí. Por ejemplo:

- La IA podrá leer las notas autorizadas.
- Los hábitos podrán abrir la Biblia.
- Las oraciones podrán vincular versículos.
- El diario podrá vincular sermones.
- Los sermones podrán guardar tareas.

**Todo deberá estar conectado.**

## Regla general

Ningún módulo funcionará de manera aislada. Toda la aplicación deberá sentirse
como un único sistema.
