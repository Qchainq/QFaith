# Edad y permisos

## La edad

Las condiciones dicen que hace falta tener `[edad mínima]` años. **Las dos tiendas tienen que decir la
misma o una mayor**: si las condiciones piden más edad que la que calcula Apple, Apple obliga a
subirla a mano ([cómo](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating)).

### App Store: el cuestionario

| Pregunta | Respuesta | Por qué |
| --- | --- | --- |
| Controles parentales | No | No tiene |
| Comprobación de la edad | No | Al crear la cuenta hay que confirmar que se tiene la edad, pero nada lo comprueba. El año de nacimiento es opcional y no limita nada |
| Acceso a la web sin límites | No | Los enlaces se abren en el navegador del teléfono |
| Contenido generado por usuarios | **Sí** | Oraciones, pensamientos y lo que publica una iglesia |
| Mensajes y chat | **Sí**, por prudencia | No hay respuestas ni conversaciones, pero lo que se comparte llega a otras personas |
| Red social | No | No hay un muro ni manera de difundir lo de otra persona |
| Publicidad | No | |
| **Ubicación compartida** | No | Pregunta nueva, obligatoria desde el 12 de enero de 2027 |
| **Citas y relaciones** | No | Pregunta nueva, obligatoria desde el 12 de enero de 2027. Son citas de pareja: las de la Agenda no cuentan |
| Lenguaje soez, humor vulgar | Nunca | |
| Terror o miedo | Nunca | |
| Alcohol, tabaco o drogas | Nunca | |
| Temas de salud o bienestar | No | No da consejos de salud |
| Información médica o tratamientos | Nunca | |
| Temas para adultos o insinuantes | Nunca, `[por confirmar]` | La Biblia cuenta guerras y crímenes. Es texto, y nada de eso lo añade la aplicación |
| Desnudos o contenido sexual | Nunca | |
| Violencia, armas | Nunca | |
| Apuestas, concursos, cajas sorpresa | No | |

Saldrá de las más bajas. Después, en *Categorías de edad y cambio*, elige **«Cambiar a una edad
superior»** y pon la que toque: 4+, 9+, 13+, 16+ o 18+. No marques «Hecha para niños».

### Google Play: el cuestionario

En *Contenido de la aplicación → Clasificación de contenido*. La categoría es **utilidad,
productividad, comunicación u otras**.

| Pregunta | Respuesta |
| --- | --- |
| Violencia, miedo, sexo, lenguaje soez, sustancias, apuestas | No |
| ¿Pueden comunicarse o intercambiar contenido las personas que la usan? | **Sí** |
| ¿Se puede bloquear a alguien o avisar de lo que comparte? | **Sí**, las dos cosas |
| ¿Se comparte la ubicación con otras personas? | No |
| ¿Se pueden comprar cosas? | No |

Al lado de la edad saldrá probablemente que «las personas usuarias interactúan». En *Público
objetivo*, elige solo los tramos de `[edad mínima]` en adelante. Si se marca uno de menos de 13 se
aplican [las normas para familias](https://support.google.com/googleplay/android-developer/answer/9893335),
que esta aplicación no está preparada para cumplir.

### Para el profesional

- **En Europa**, según el país, por debajo de los 13 a 16 años hace falta el permiso de los padres. La
  aplicación no lo pide. Poner 16 lo evita en todos; poner 18 es lo más prudente.
- **En Estados Unidos** hay leyes estatales nuevas sobre la edad en las tiendas (Texas, Utah,
  Luisiana, Alabama). Apple y Google pasan a las aplicaciones un tramo de edad, y puede haber que
  usarlo. [Fuentes](fuentes.md#edad).

## Los permisos

Salen de `app.config.ts` y de las bibliotecas que usa la aplicación. Todos se piden cuando hacen falta,
y sin ellos lo demás funciona. Es lo que dice el apartado 8 de la política.

### iPhone y iPad

| Permiso | Qué lee la persona | Para qué |
| --- | --- | --- |
| Cámara | «Agenda de Líder guarda, cifradas, las fotos que hagas desde aquí.» | Añadir una foto a lo que se escribe o al perfil |
| Fotos | «Agenda de Líder guarda, cifradas, las fotos que elijas.» | Lo mismo, con una que ya se tiene. Se elige en la ventana del teléfono y solo llega esa |
| Micrófono | «Agenda de Líder guarda, cifradas, las notas de voz que grabes desde aquí.» | Grabar una nota de voz |
| Face ID | «Agenda de Líder usa Face ID para desbloquear tu contenido privado.» | Abrir la aplicación y el Arca |
| Notificaciones | El aviso del sistema | Los recordatorios que pone la persona |

### Android

| Permiso | Para qué |
| --- | --- |
| `CAMERA`, `RECORD_AUDIO` | Fotos y notas de voz |
| `POST_NOTIFICATIONS`, `VIBRATE` | Los recordatorios |
| `SCHEDULE_EXACT_ALARM` | Que un recordatorio suene a su hora. Lo concede la persona en los ajustes, y no pide declaración. El que sí la pide, `USE_EXACT_ALARM`, no se usa |
| `RECEIVE_BOOT_COMPLETED` | Volver a poner los recordatorios al encender el teléfono |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | Abrir la aplicación con el rostro o la huella |
| `MODIFY_AUDIO_SETTINGS` | Oír las notas de voz |
| `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` | Solo en Android 12 y anteriores, para elegir una foto |
| `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE` | Sincronizar, y saber si hay conexión |

No pide `READ_MEDIA_IMAGES`, que tiene su propia declaración, ni ubicación, ni contactos, ni el
calendario del teléfono, ni el identificador de publicidad.

**Al subir el primer archivo, compara esta lista con la que enseña Play Console** (*Explorador de App
Bundles → Permisos*). Si sale uno de más, viene de una biblioteca y hay que mirarlo antes de enviar.
