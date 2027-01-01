---
name: qfaith-design-system
description: >-
  Design System de QFaith según las once láminas: filosofía visual, un color por
  módulo (marino, azul, oliva, arcilla, dorado), tipografía Inter y Source Serif 4,
  formas de pantalla, cabeceras, botones, campos, tarjetas, efecto cristal,
  espaciado, animaciones, modo oscuro diseñado aparte, iconografía, ilustraciones y
  accesibilidad. Úsala ANTES de escribir cualquier estilo, componente visual,
  pantalla, tema, color, animación o icono. Actívala si se menciona diseño,
  estilo, UI, tema, dark mode, colores, tipografía, tarjeta, botón, cristal,
  glass, blur, animación, espaciado o cualquier ajuste de apariencia en QFaith.
---

# Design System — Liquid Glass

Fuente:
[Documento 3](docs/master-prompt/03-design-system-liquid-glass.md) y las once láminas
de `docs/diseno/`, que son la referencia visual. Lo que se cambió de ellas y por qué está
en [REVISION.md](docs/diseno/REVISION.md): **léelo antes de «corregir» algo para que se
parezca más a la lámina.** La portada de la Biblia, sus libros y sus capítulos siguen la 12, que
es posterior.

Desde enero de 2027 manda la [especificación aprobada](docs/especificacion/README.md): un
color por **espacio**, siete tamaños de letra, iconos Phosphor, el dorado solo para empezar lo
que toca, y el dibujo de cada pantalla. Donde su tabla de etapas diga que algo está hecho,
prevalece sobre las láminas.

> Todo estilo sale del Design System. **Ningún componente lleva estilos
> propios.** Si necesitas algo que no existe, se añade al sistema, no al
> componente.

## Quién decide qué

| | |
| --- | --- |
| **Sonnet es el dueño** | Construye y mantiene el Design System, los tokens y los componentes. Es el modelo principal de esta área |
| **Opus** | Solo interviene si un cambio visual afecta a rendimiento, accesibilidad o a la arquitectura de componentes |
| **Haiku** | Ajustes mecánicos: renombrar tokens, formatear, corregir textos. No crea componentes ni decide estilos |

Añadir un token o una variante al sistema es decisión de Sonnet y no requiere
consulta. Lo que **nunca** se hace es resolver una necesidad puntual con un
estilo suelto en un componente.

**Skill relacionada:** `qfaith-textos` para el contenido que va dentro de los
componentes.

## Filosofía

La app debe sentirse **moderna, elegante, minimalista, premium, tranquila y
humana** — nunca religiosa de forma exagerada.

**Prohibido como decoración:** cruces gigantes, nubes, rayos de luz, palomas,
ángeles, fondos recargados, imágenes religiosas permanentes.

Referencias: Apple Human Interface · Liquid Glass · Notion · NordPass · Monarch
Money · Wallet de Apple. Material Design 3 solo como referencia de
accesibilidad.

## Color

Cada módulo tiene su tono, que pone `ProveedorTono` y llevan su cabecera, su botón
principal y sus fichas (`acento`):

| Tono | Significa | Módulos |
| --- | --- | --- |
| `marino` | Lo demás, y lo de la persona | Biblia, Acompañante, Perfil, cuenta, configuración |
| `azul` | Lo que se escribe y se organiza | Diario, Sermones, Agenda |
| `oliva` | Lo que crece | Hábitos, Planes, Progreso |
| `arcilla` | Orar y estar con otros | Oración, Iglesia |
| `dorado` | Lo que se guarda | Memorial, Biblioteca de Vida |

Fondo azul muy pálido con tarjetas blancas; de noche, azul noche con su paleta. Un
`tinte` es una mancha y el color de lo que lleva encima: **siempre en pareja**. `vivo`
es para lo que no lleva nada encima, un punto o una raya.

**Estados:** éxito oliva · advertencia ámbar · error rojo suave · información azul. El
interruptor encendido es oliva en toda la aplicación.

Nunca colores extremadamente saturados. Ningún estado depende solo del color:
siempre acompaña con icono o texto.

## Tipografía

- **Inter** — todo el producto.
- **Source Serif 4** (`serif` en `Texto`) — titulares, y lo que se lee despacio.

Jerarquía: título principal · título secundario · subtítulo · texto · nota ·
pie de página.

**Nunca más de dos familias tipográficas.** El texto escala con el teléfono: hasta el
doble lo que se lee, y menos los titulares (`letraMaximaDe`). Donde el sitio es fijo lleva
su `maxFontSizeMultiplier`; donde van dos cosas en una línea, con `esLetraGrande` va una
debajo de la otra. **Ninguna palabra se parte.** Se mira con la letra a 1,6.

Si algo cabe en un renglón **se mide**, con `anchoEscrito` o `letraQueCabe`
(`theme/anchoDeLetra`): contar letras falla justo con las palabras largas. Y el resultado se
calcula, no se deja a `adjustsFontSizeToFit`, que en una web o en una foto no hace nada.

## Formas de pantalla

`PantallaBase` tiene cuatro, en `forma`: `color` (la cabecera del módulo), `formulario`
(«×», título y «Guardar», sin barra), `clara` (leer o conversar) y `centrada` (un momento
a solas). No se inventa una quinta.

Donde se viene a leer, `cabeceraSeVa`: la cabecera baja con lo demás y arriba quedan sus
botones. Fija, con la letra grande se lleva media pantalla.

## Efecto Liquid Glass

Solo **lo que flota**: la barra, los botones redondos de una cabecera, la mancha de un
botón (`Relleno`) y lo que se abre encima. Las tarjetas son opacas: en ellas se lee.

**Nunca exagerar el efecto.** Donde el sistema no desenfoca, `barraNitida`.

## Componentes

**Botones** — tres tipos: primario, secundario, texto; sobre un paisaje, el secundario es
`cristal`. Comparten altura, radio, tipografía y animación. Nunca crear otro tipo ni dos
estilos para la misma función. Un primario por pantalla.

**Campos de texto** — borde que se distinga, fondo blanco, icono opcional y la etiqueta
encima. Estados: normal, activo, error, deshabilitado.

**Tarjetas** — opacas, sombra ligera, esquinas de 24, espaciado amplio. Las filas de una
misma lista van en una sola tarjeta con una raya entre ellas.

**Bordes** — todo redondeado. Nunca esquinas completamente rectas.

**Iconos** — lineales, mismo estilo en todo el producto. Nunca caricaturescos
ni religiosos exagerados.

## Espaciado

Cuadrícula consistente en todo el sistema. La aplicación debe respirar: nunca
componentes demasiado juntos.

## Movimiento

Animaciones lentas, naturales, suaves, elegantes. Nunca llamativas.

Transiciones permitidas: fade, slide, scale. **Nunca rebotes exagerados.**

Microinteracciones: los botones responden con animación pequeña, las tarjetas
reaccionan suavemente al tocarse, las cargas muestran indicadores elegantes.

**Nunca bloquear completamente la interfaz.** Respetar «reducción de
movimiento» del sistema.

## Modo oscuro

**No inviertas colores.** El modo oscuro se diseña específicamente, con su
propia paleta. Los paisajes no cambian: un amanecer es un amanecer.

## Ilustraciones e imágenes

Ilustraciones minimalistas, modernas, de colores suaves. Nunca infantiles. Están en
`src/shared/components/dibujos/`, y se reutilizan. El sol y su arco vienen del icono: son la
firma de la aplicación.

Imágenes solo cuando aporten valor real. Evitar fotografías genéricas.

## Accesibilidad

Obligatorio: etiquetas para lectores de pantalla · orden lógico de navegación ·
tamaños táctiles suficientes · contraste adecuado · texto adaptable · alto
contraste · reducción de movimiento · mensajes de error comprensibles.

Probar con las herramientas reales de iOS y Android, no solo a ojo.

## Responsivo

Teléfonos pequeños y grandes, plegables cuando sea viable, tabletas, vertical
y horizontal en pantallas compatibles. No estirar interfaces móviles sin
adaptar.

## Notificaciones visuales

Discretas, elegantes, no invasivas. **Nunca interrumpir momentos de oración o
lectura.**

## Coherencia

Antes de crear un componente, busca si ya existe. Duplicar un botón o una
tarjeta para una función similar es un error, no una variante.

Lo que hay, en `src/shared/components/`:

| Para… | Componente |
| --- | --- |
| La pantalla entera | `PantallaBase` |
| Lo que se desplaza | `Lista` · `Desplazable`. Nunca `FlatList` ni `ScrollView` sueltos: tapan la barra y cortan las sombras. Con `sitio` se vuelve a donde se estaba, con `abrirPor` o `useAbrirPor` se abre por lo que se busca, y lo que sale al pedirlo, en un `Tramo` con `seTrae`, se trae a la vista |
| Un buscador en una cabecera, que lleva a otra pantalla | `EntradaDeBusqueda` |
| Una tarjeta | `Superficie` · `TarjetaPulsable` si se pulsa entera · `TarjetaDestacada` o `TarjetaConPaisaje`, una por pantalla |
| Filas de ajustes, de menú o de una lista | `GrupoFilas` con `Fila`, `Interruptor` o `FilaDesplegable`, que con `detalle` dice algo más debajo del nombre |
| Elegir una entre pocas | `Opciones` · `Elecciones` si de cada una hay que decir algo más. Nunca un botón que va rotando |
| Elegir un número entre muchos | `RejillaNumeros`: los hechos y el actual, de otro color |
| Cuántas veces, con «−» y «+» | `Contador`: el número también se escribe |
| Cambiar de vista | `Segmentos` · fijo bajo una cabecera baja, `bajoLaCabecera` de `PantallaBase` |
| Filtrar, sugerir, poner etiquetas | `Fichas` con `Ficha` |
| Un día · una hora · varios nombres · una contraseña | `CampoFecha`, `CampoDeDia` · `CampoHora` · `CampoDeNombres` · `CampoContrasena` |
| Dos botones que valen lo mismo | `Pareja`: con la letra grande, uno debajo del otro |
| Marcar algo como hecho · una lista que se escribe y se marca | `Casilla` · `ListaPorMarcar`; con `sinMarcar`, mientras se prepara y no hay nada que marcar |
| Título de una parte de la pantalla · nombre de un campo | `Seccion` · `Rotulo` |
| Nada que enseñar · un hueco pequeño · un aviso · un fallo al leer | `EstadoVacio`, con `loTuyo` si lo habría escrito la persona · `CajaPunteada` · `Aviso` · `ErrorDePantalla` |
| Algo que se abre encima | `HojaInferior`: en el `pie` de `PantallaBase` lo de encima se sigue usando, y con `alto` y `sitio` deja sitio y recuerda por dónde se iba · `MenuDeCabecera` para el «…» |
| Cuánto se lleva de algo que tiene partes | `BarraDeProgreso`; `fina`, en un renglón |
| Leer un pasaje entero | `TextoDelPasaje`, de la Biblia: con `tocar`, cada versículo se pulsa |
| Leer de lejos y con poca luz | `ProveedorAtril`: fondo propio, oscuro o claro, y contraste 7:1 en todo lo que se lee |
| Saber cuánto queda a la vista con el teclado | `useSobreElTeclado` (`theme/`) |
| Preguntar antes de algo sin vuelta atrás | `BotonConPregunta`; con `oTambien`, si hay dos maneras de hacerlo |
| Quién puede leer esto | `NotaPrivada` |
| Icono con su mancha de color · etiqueta pequeña | `Emblema` · `Insignia` |
| Cualquier cosa que se pulse y no sea un botón | `Pulsable`: responde al dedo y respeta «reducir movimiento» |

Un texto puede caer sobre una cabecera, una mancha de color, un subrayado o la barra. `contraste.test.ts` lo comprueba todo: un color nuevo se añade ahí.
