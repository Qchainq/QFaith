# La especificación aprobada: seis espacios, la franja y «+ Añadir»

> Aprobada por el dueño del proyecto el 1 de enero de 2027. Manda sobre el Documento 10 y sobre
> las láminas en todo lo que diga aquí. Se construye por etapas: la tabla del final dice qué está
> hecho. **Lo que aún no está hecho sigue como lo cuenta el [Documento 10](../master-prompt/10-mapa-de-pantallas.md).**

Cada pantalla tiene un código. Su dibujo está en [`bocetos/`](bocetos/) con ese nombre: `H1.webp`,
`P10.webp`. Los datos de los dibujos son inventados.

## Seis espacios

| Espacio | Responde a | Qué entra | Secciones |
| --- | --- | --- | --- |
| **Hoy** | ¿Qué me toca ahora? | Solo lo de hoy, venga de donde venga. No guarda nada | — |
| **Agenda** | ¿Cuándo? | Lo que tiene hora, día o plazo | Día · Semana · Mes · Tareas, y Organizar |
| **Biblia** | ¿Qué dice la Palabra? | Leerla, seguirla con un plan, prepararla y guardar lo que se escucha | Leer · Planes · Sermones |
| **Oración** | ¿Por qué y por quién oro? | Orar y las peticiones | — |
| **Personas** | ¿Con quién camino? | Lo que se hace con otros | Uno a uno · Grupos · Iglesia |
| **Lo mío** | ¿Cómo voy yo? | Lo que nadie más ve y no es tiempo, ni Palabra, ni oración, ni otras personas | Lo que escribo · Lo que cuido · Lo que administro |

Los cinco primeros van en la barra, en ese orden. *Lo mío* se abre arriba a la derecha, junto a la foto.
*Ajustes* es de toda la aplicación: una sola pantalla (M10), con puerta en la esquina de *Lo mío* y en Buscar.

## Reglas para todas las pantallas

1. **Una casa.** Cada cosa se guarda en un solo sitio. Puede tener más puertas, y todas abren ese sitio.
2. **La barra** lleva a la portada del espacio, nunca a una pantalla de dentro. Personas se abre por la
   sección que se usó la última vez; la primera, por donde haya algo.
3. **La franja** (Buscar y «+ Añadir») va encima de la barra en portadas y secciones. Dentro de algo
   queda la barra sola. Al leer, al escribir, con algo en marcha o con el teclado abierto, nada.
4. **Lo mío** siempre en el mismo sitio. Con la flecha se vuelve a donde se estaba.
5. **Las secciones** son pestañas bajo el título. Nunca más de cuatro.
6. **El dorado** dice por dónde se empieza: como mucho un botón dorado por pantalla.
7. **Crear en una lista** va a la derecha de su título, con la palabra escrita. Ninguna cabecera lleva otro «+».
8. **Quién lo ve.** Donde hay otras personas, una línea bajo las pestañas lo dice.
9. **Tres niveles** como mucho, y toda pantalla tiene salida a la vista. Ningún gesto es la única forma.
10. **Los nombres internos no cambian:** ni rutas, ni tipos de registro, ni claves guardadas. Un aviso
    puesto antes de actualizar tiene que abrir lo suyo.
11. **Ni Agenda, ni Biblia, ni Oración, ni Personas tienen pila propia:** apagaría el gesto de volver del
    iPhone (`gestoDeVolver.ts`). Cambian de vista por dentro.

### La franja y la pantalla

| Dónde se está | Franja | Barra |
| --- | --- | --- |
| Portada o sección | Sí | Sí |
| Dentro de algo: una ficha, un grupo, un plan, Ajustes, la reunión | No | Sí |
| Escribir, leer un capítulo, orar una a una, el púlpito, preparar la semana, el teclado abierto | No | No |

Con menos de **660 puntos de alto** la franja se aparta al bajar y vuelve al subir o al tocar el espacio
en el que ya se está; con el lector de pantalla no se mueve. Ahí mismo, «Comenzar» va antes de los tres
pasos. Tumbado, la franja se pone en la línea de la barra. Desde 900 de ancho, la barra pasa a un lado (T1).

## «+ Añadir»

Una hoja desde abajo, sin formularios propios: **cada botón abre el mismo que su lista** y al cerrarlo se
vuelve a donde se estaba. Cabecera: «Añadir», «Tengo un código» y cerrar. Debajo, «Estás en…» con lo de
esa pantalla, y cuatro categorías siempre en el mismo orden, una abierta a la vez. No mira lo que se
escribe ni lo que más se usa. Lo que no se puede crear no sale, y quien decide es el servidor.

| Estás en | Sale primero |
| --- | --- |
| Hoy | Cita · Tarea · Petición · Diario, y Gasto o ingreso si ya se llevan cuentas |
| Agenda | Cita · Tarea · Reunión |
| Biblia | Nota de sermón · Plan de lectura, y en Sermones, Predicación |
| Oración | Petición |
| Uno a uno | Persona · Encuentro · Reunión, y Grupo si se dirige la iglesia |
| Grupos | Reunión primero |
| Iglesia | Evento de iglesia primero, si se puede crear |
| Lo mío | Diario · Hábito · Meta · Gasto o ingreso; en Finanzas, Gasto o ingreso y Pago de deuda |

| Categoría | Qué lleva |
| --- | --- |
| Personal | Diario · Hábito · Meta · Gasto o ingreso · Recuerdo · Finanzas |
| Espiritual | Petición · Nota de sermón · Plan de lectura · Predicación |
| Personas | Persona · Encuentro · Reunión · Grupo · Evento de iglesia |
| Organización | Cita · Tarea · Pago de deuda |

«Pago de deuda» sale siempre: si solo saliera con deudas, lo contaría a quien mire el teléfono.

## El mapa

- **Hoy** `H1`–`H6` — El versículo · Tu camino · Alguien espera tu respuesta (cuántos, nunca quiénes) ·
  A mano · Tu día · Tus personas · ¿Cómo está tu corazón? · Tu semana.
- **Agenda** — Día `A1` · Semana `A2` · Mes `A3` · Tareas `A4` · Organizar `A5`: preparar mi semana,
  preparar mañana, repasar lo que quedó, lo acordado, un rato libre, en qué se va el tiempo y mi horario.
- **Biblia** — Leer `B1`, un capítulo `B2` · Planes `B3`, con Leer juntos y Mayordomía · Sermones: los que
  preparo `B4` y los que escucho `B5`.
- **Oración** `O1` — Orar ahora · Tus peticiones · ¿Cómo está tu corazón?
- **Personas** — Uno a uno `P1`: una persona `P2`, un encuentro `P17`, cuando ya se vieron `P14`, recién
  llegado `P3`, quien te acompaña `P11` y `P13` · Grupos `P4`, `P15`, `P16`: uno por dentro `P12`, la
  reunión antes `P5`, durante `P6` y después `P7` · Iglesia `P8`, sin iglesia `P9`, dirigir `P10`.
- **Lo mío** `M1`, `M2` — Tu semana y Mirar atrás `M7` · Lo que escribo: Diario `M3` y `M11`, Memorial `M4`
  y Temas · Lo que cuido: Hábitos `M5` y Metas `M6` · Lo que administro: Finanzas `M8`, con llave `M9`.
- **Para toda la aplicación** — «+ Añadir» `G1`, `G5`–`G13` · Buscar `G2` · Tengo un código `G3` · Apuntar
  dinero `G4` · Ajustes `M10`.

## Cada función, su casa y quién la ve

| Función | Casa | Otras puertas | Quién lo ve |
| --- | --- | --- | --- |
| Citas y tareas | Agenda | Hoy, la ficha, la reunión | Solo su dueño |
| Hábitos y Metas | Lo mío › Lo que cuido | Hoy, Añadir; los hábitos, también Agenda | Solo su dueño |
| Diario y Memorial | Lo mío › Lo que escribo | Hoy u Oración, y Añadir | Solo su dueño |
| Tu semana y Mirar atrás | Lo mío | Hoy | Solo su dueño |
| Finanzas | Lo mío › Lo que administro | Añadir, A mano, y los pagos en Agenda | Solo su dueño. Con llave, en Agenda sale «Un pago tuyo» |
| Lectura de hoy | Biblia › Planes | Hoy, Agenda, Leer | Solo su dueño |
| Leer juntos | Biblia › Planes | Personas › Grupos | Quienes leen |
| Mayordomía | Biblia › Planes | Finanzas | Es enseñanza: no lleva nada propio |
| Sermones que se preparan | Biblia › Sermones | Hoy, Agenda, la reunión, Añadir | Solo su dueño |
| Notas de sermones | Biblia › Sermones | Añadir | Solo su dueño |
| Sermones publicados | Biblia › Sermones | Personas › Iglesia | La iglesia |
| Peticiones | Oración | Hoy, la ficha, Añadir | Solo su dueño, hasta compartir una |
| Peticiones compartidas | Personas › Iglesia | El grupo, la ficha | Quien las recibe |
| A quienes se acompaña | Personas › Uno a uno | Hoy, Agenda, Añadir | Solo su dueño, menos lo que envía a quien participa |
| Quien acompaña | Personas › Uno a uno | Hoy | Lo que se le envía, no lo que se guarda |
| Un grupo | Personas › Grupos | Hoy, Agenda | El grupo, quien lo lleva y quien dirige |
| Un encuentro | Su ficha | Agenda, Añadir | Solo su dueño |
| Notas de la reunión | Personas › Grupos | Agenda | Solo su dueño |
| Eventos | Personas › Iglesia | Agenda, Añadir | La iglesia. A cuáles se va, quien los organiza |
| Mi horario | Agenda › Organizar | Ajustes | Solo su dueño |

La frase de privacidad del acompañamiento es **una**, igual en todas partes: «{Nombre} ve lo que tú le
envías, no lo que guardas», y detrás «Ver todo».

## Cómo se ve

Un color por espacio, y dice qué clase de cosa es. El dorado no es de ninguno.

| Color | Qué es | Cabecera, tinte y acento | De noche |
| --- | --- | --- | --- |
| Marino | Tu tiempo: Hoy y Agenda | `#13294F` · `#DDE4F0` · `#13294F` | `#14264A` · `#172543` · `#B9CAEC` |
| Azul | Con Dios: Biblia y Oración | `#24508F` · `#DBE6F8` · `#24508F` | `#1F4479` · `#16294B` · `#9DBDF2` |
| Arcilla | Las personas | `#A8432A` · `#FADDD1` · `#8C351B` | `#8F3B24` · `#33201D` · `#F0A78F` |
| Oliva | Lo tuyo | `#4F602B` · `#E2EACD` · `#43552B` | `#47562A` · `#202B1B` · `#BFD08F` |
| Dorado | Por dónde se empieza | `#F2B543` con tinta `#3D2C0A` | `#F2C46B` |

- **Letra:** Inter y Source Serif 4. Siete tamaños: 28/34, 22/28 y 20/32 con remates; 18/24, 16/24, 15/20
  y 13/18 sin ellos. Doce solo en la barra. Todos crecen con la del teléfono.
- **Espacios:** 4, 8, 12, 16, 20, 24, 32 y 48. Entre apartados 24, entre filas 12, margen 20. Radio 24 en
  tarjetas, 12 en iconos, y completo en botones.
- **Jerarquía:** la tarjeta de lo que toca, los apartados con su título y las filas. Una tarjeta de color
  por pantalla; lo demás, líneas finas sobre blanco.
- **Botones:** dorado, empezar lo que toca; del color del espacio, confirmar; con borde, la alternativa;
  solo texto, dentro de una lista.
- **Iconos:** Phosphor, copiados uno a uno. En línea, un sitio; rellenos, donde se está.
- **Franja:** «+ Añadir» es una cápsula `#DDE4F0` con un disco marino de 34; Buscar, gris `#F3F5F9`. Igual en
  todos los espacios.

## Etapas

Cada una deja la aplicación entera funcionando.

| Etapa | Qué | Está bien cuando | Estado |
| --- | --- | --- | --- |
| 0 | Documentos y pruebas con personas | Cada pregunta abierta tiene su respuesta escrita | En marcha |
| 1 | Cimientos: colores, letra, iconos, botones, una tabla de dónde vive cada función y los textos de privacidad | Todas las pruebas pasan sin tocar la navegación | Pendiente |
| 2 | El camino de vuelta: cada salto dice de dónde viene; Personas y Lo mío, espacios sin botón | Volver funciona desde cualquier pantalla, en teléfonos reales | Pendiente |
| 3 | La barra, la franja, «+ Añadir» y un solo «Tengo un código»; ayuda, textos legales y web a la vez | Los 30 encargos salen en los pasos previstos | **Espera la [prueba con seis personas](prueba-con-personas.md)** |
| 4 | Las portadas, «Qué ven otros de mí» y la pausa completa | «Comenzar» se ve sin bajar en los cinco teléfonos medidos | Pendiente |
| 5 | Agenda, Biblia, Buscar y Ajustes | Nada con llave sale en Buscar. Solo entonces se retira Explorar | Pendiente |
| 6 | Mayordomía y la llave de Finanzas | Con la llave puesta, fuera no sale un nombre ni un importe | Pendiente |
| 7 | La reunión del grupo, conectada | Tres reuniones seguidas sin escribir nada dos veces | Pendiente |
| 8 | Tableta, tumbado, letra grande y repaso | Los 30 encargos, con letra grande | Pendiente |

Fuera de este plan: registro de asistencia de la iglesia, avisar al teléfono de todo el grupo, cerrar
reuniones, compartir las notas con otra persona y la segunda etapa de Finanzas.

Lo que pide un teléfono o el servidor de verdad está en [`comprobaciones.md`](comprobaciones.md).
