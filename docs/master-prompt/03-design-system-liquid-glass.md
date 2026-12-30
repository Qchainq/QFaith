# Documento 3 — Design System: Liquid Glass

> Versión 2.0 — según las once láminas de [`docs/diseno/`](../diseno/REVISION.md),
> que son la referencia visual. Ante una duda, mandan ellas.

## Objetivo

Crear un sistema visual elegante, moderno, sobrio y consistente que transmita
paz, confianza y cercanía con Dios. Toda pantalla de QFaith deberá seguir este
documento.

## Filosofía de diseño

La interfaz nunca deberá sentirse religiosa de manera exagerada.

**No utilizar:** cruces gigantes, nubes, rayos de luz, palomas, ángeles, fondos
recargados, imágenes religiosas como decoración permanente.

**La aplicación deberá sentirse:** moderna, elegante, minimalista, premium,
tranquila, humana.

## Estilo

Inspiración: Apple Human Interface · Liquid Glass · Notion · NordPass ·
Monarch Money · Wallet de Apple · Material Design 3 (solo como referencia de
accesibilidad).

## Colores

Cada parte de la aplicación tiene el suyo, y su cabecera lo lleva entero:

| Color | Qué significa | Dónde |
| --- | --- | --- |
| **Marino** | Lo demás, y lo que es de la persona | Biblia, Acompañante, Perfil, cuenta, configuración |
| **Azul** | Lo que se escribe y se organiza | Diario, Sermones, Agenda |
| **Oliva** | Lo que crece | Hábitos, Planes, Progreso |
| **Arcilla** | Orar y estar con otros | Oración, Iglesia |
| **Dorado** | Lo que se guarda | Memorial, Biblioteca de Vida |

Los tonos exactos están en `src/shared/theme/tokens.ts`, y ningún componente
escribe un color por su cuenta.

- **Fondo claro:** azul muy pálido, con las tarjetas blancas encima.
- **Fondo oscuro:** azul noche, con su propia paleta. Nunca el claro invertido.
- **Tintes:** cada color tiene una mancha suave con el tono que se lee encima.
  Van siempre en pareja, y es la pareja lo que comprueban las pruebas de contraste.

### Colores de estado

Éxito: oliva · Advertencia: ámbar · Error: rojo suave · Información: azul

Ningún estado depende solo del color: siempre lleva su texto o su icono. Nunca
utilizar colores extremadamente saturados.

## Tipografía

- **Fuente principal:** Inter
- **Fuente para titulares y para lo que se lee despacio** —un versículo, una
  entrada del diario—: Source Serif 4

Jerarquía: título principal · título secundario · subtítulo · texto · nota ·
pie de página.

**Nunca utilizar más de dos familias tipográficas.** El texto crece con el ajuste
del teléfono; donde el sitio es fijo, como la barra o un calendario, tiene un tope.

## Iconografía

Iconos lineales. Nunca caricaturescos. Nunca religiosos exagerados. Todos
deberán compartir el mismo estilo.

## Bordes

Todos los componentes tendrán bordes redondeados. Nunca esquinas completamente
rectas.

## Cabeceras

Hay cuatro formas de pantalla, y no se inventa una quinta:

| Forma | Para qué |
| --- | --- |
| **De color** | Las pantallas de un módulo: título grande sobre su color, con el arco y el sol, y a veces un dibujo |
| **Formulario** | Crear o cambiar algo: «×», título en el centro y «Guardar» |
| **Clara** | Leer o conversar: el Acompañante, un capítulo |
| **Centrada** | Un momento a solas o una explicación: Pulso, Suscripción |

El arco solo sale si no lo pisa el título. En horizontal la cabecera se recoge en
una línea, porque lo escaso ahí es el alto.

## Efecto Liquid Glass

Es para **lo que flota**: la barra de abajo, los botones redondos de una cabecera y
lo que se abre encima. Transparencia moderada, desenfoque, borde fino y sombra
ligera. Donde el sistema no sabe desenfocar, casi opaco: lo de detrás no puede
estorbar a lo que se lee.

**Nunca exagerar el efecto.**

## Botones

Tres tipos: primario, secundario, texto. El primario va del color del módulo, y
hay uno por pantalla. Sobre un paisaje, el secundario es de cristal.

Todos deberán compartir altura, radio, tipografía y animación. Nada que se pueda
tocar mide menos de 44 puntos.

## Campos de texto

Borde que se distinga, fondo blanco e icono opcional. Con la etiqueta encima,
siempre a la vista: un ejemplo dentro del campo no es una etiqueta.

Estados: normal, activo, error, deshabilitado.

## Tarjetas

Fondo entero, sin transparencia, sombra ligera, esquinas de 24 puntos y espaciado
amplio. El texto largo se lee en ellas, y sobre cristal no se leería igual.

Las filas de una misma lista van juntas en una sola tarjeta, separadas por una línea.

## Espaciado

Todo el sistema utilizará una cuadrícula consistente. Nunca colocar componentes
demasiado juntos. La aplicación deberá respirar.

## Animaciones y transiciones

Animaciones lentas, naturales, suaves, elegantes. Nunca llamativas.

Transiciones: fade, slide, scale. Nunca rebotes exagerados.

## Navegación

Barra flotante con cuatro pestañas y el «+» en medio: Inicio · Agenda · **+** ·
Biblia · Oración. Cinco sitios y no más: con seis se amontonan. Es de cristal, y se
quita al escribir y en los momentos de leer u orar sin distracciones.

## Pantalla de inicio

Un amanecer con el saludo, y debajo: el versículo del día, la agenda de hoy, cómo
está el corazón, los hábitos y los accesos a los demás módulos. Lo que no hay no
ocupa sitio. Todo sin saturar la pantalla.

## Modo oscuro

No invertir simplemente colores. Diseñar específicamente para modo oscuro.

## Ilustraciones e imágenes

Ilustraciones minimalistas, modernas, colores suaves. Nunca infantiles. Hay siete, y
se reutilizan: el paisaje con su camino, las piedras del Memorial, el sendero de los
Planes, la noche para orar, el templo de la Iglesia, las dos hojas de un conflicto y
el arco con el sol.

El sol y el arco son la firma de la aplicación y vienen del icono. No son los rayos de
luz que este documento prohíbe: no bajan de ningún sitio ni señalan a nadie.

Imágenes: solo utilizar cuando realmente aporten valor. Evitar fotografías
genéricas.

## Accesibilidad

Compatible con modo oscuro, texto grande, lectores de pantalla y alto
contraste.

## Consistencia

Todos los componentes deberán reutilizarse. Nunca crear dos estilos distintos
para el mismo botón. Nunca crear tarjetas diferentes para funciones similares.

## Microinteracciones

Los botones responderán con pequeñas animaciones. Las tarjetas reaccionarán
suavemente al tocarse. Las cargas mostrarán indicadores elegantes.

Nunca bloquear completamente la interfaz.

## Notificaciones visuales

Discretas, elegantes, no invasivas. Nunca interrumpir momentos de oración o
lectura.

## Objetivo final

El usuario deberá sentir que está utilizando una aplicación premium, moderna y
extremadamente cuidada, donde cada detalle transmite serenidad, confianza y
calidad.
