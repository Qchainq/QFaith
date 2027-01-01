# «Seguridad de los datos» en Google Play

Se contesta en *Play Console → Contenido de la aplicación → Seguridad de los datos*. **Tiene que decir
lo mismo que la [política](../legal/politica-de-privacidad.md)**, y sale de los mismos sitios que
[la de Apple](privacidad-apple.md).

**Por qué no son iguales las dos.** Google dice que no hace falta declarar lo que va cifrado de
extremo a extremo, si solo pueden leerlo quien lo envía y quien lo recibe
([explicación](https://support.google.com/googleplay/android-developer/answer/10787469)). Apple no
hace esa excepción. Por eso las fotos, las notas de voz y las finanzas salen en la de Apple y no en esta.

## Las preguntas generales

| Pregunta | Respuesta |
| --- | --- |
| ¿Recoge o comparte alguno de los tipos de datos obligatorios? | **Sí** |
| ¿Van cifrados en tránsito todos los datos que recoge? | **Sí** |
| ¿Cómo se crea una cuenta? | **Nombre de usuario y contraseña**. Si al publicarla se puede entrar con Google o Apple, también **OAuth** |
| Dirección para eliminar la cuenta | `https://[dominio]/eliminar-cuenta.html` |
| ¿Se pueden borrar datos sin eliminar la cuenta? | **Sí**, en la misma dirección, apartado «Si solo quieres borrar una parte» |
| ¿Tiene una revisión de seguridad independiente? | **No** |
| ¿Sigue la política para familias? | **No**: no está dirigida a niños |

## Qué se marca

En todos: **se recoge**, sí; **se comparte**, no; **se procesa de forma efímera**, no; **para qué**,
«Funciones de la aplicación».

| Tipo de Google | Qué es aquí | ¿Obligatorio? | Además, para |
| --- | --- | --- | --- |
| **Información personal → Nombre** | El del perfil y el que se pone para la iglesia | Opcional | Gestión de la cuenta |
| **Información personal → Correo electrónico** | El de la cuenta | Obligatorio | Gestión de la cuenta, y seguridad |
| **Información personal → ID de usuario** | El de la cuenta | Obligatorio | Gestión de la cuenta, y seguridad |
| **Información personal → Creencias políticas o religiosas** | Versículos subrayados y capítulos leídos, categorías de las oraciones, hábitos como el ayuno, y a qué iglesia se pertenece | Opcional | |
| **Información personal → Otra información** | Año de nacimiento, país e idioma | Opcional | |
| **Actividad en la aplicación → Otro contenido generado por el usuario** | Lo que publica una iglesia, el título, los objetivos y los nombres elegidos de una lectura en grupo, y los datos sueltos de lo que se escribe: fechas, categorías, tipo y tamaño de los archivos | Opcional | |
| **Actividad en la aplicación → Otras acciones** | Qué hábitos se hicieron, por qué día se va en un plan, a qué eventos se fue y cuándo se conectó el dispositivo | Opcional | |
| **ID del dispositivo u otros ID** | Un número al azar de cada instalación, y el modelo. No es el de publicidad | Obligatorio | Seguridad |

**Para decidir con el profesional: «Salud y forma física → Información sobre la salud».** Por lo mismo
que en la de Apple: el estado de ánimo y la categoría «salud» de una oración. Propuesta:
**marcarlo**, como opcional. Es otra pregunta que la de «Aplicaciones de salud», donde se contesta
que no ofrece funciones de salud.

## Qué no se marca, y por qué

| Tipo de Google | Por qué no |
| --- | --- |
| Fotos y vídeos, audio, archivos | Van cifrados de extremo a extremo. Si quien revise lo legal prefiere decirlo igual, se marca como opcional |
| Mensajes | No hay chat. Una oración compartida va cifrada para cada persona que la recibe |
| Calendario | La agenda es la de la aplicación y va cifrada. No se lee la del teléfono |
| Contactos | No se leen los del teléfono |
| Ubicación, aproximada o precisa | No se pide ni se saca de la IP |
| Información financiera | No hay nada que pagar. Lo que se apunta en «Mis finanzas» va cifrado de extremo a extremo. Si quien revise lo legal prefiere decirlo igual, es «Otra información financiera», opcional |
| Historial de búsqueda en la aplicación | Lo que se busca en una traducción sin descargar se contesta y no se guarda en la cuenta |
| Interacciones con la aplicación, aplicaciones instaladas, navegación | No hay estadísticas de uso |
| Rendimiento: fallos y diagnósticos | No se envían |

## Por qué «no se comparte»

Google no llama compartir a darlo a quien trabaja por cuenta nuestra (Supabase, el servicio de
correo), ni a lo que la persona decide enviar (una oración a su grupo). A API.Bible, si se usa, le
pregunta nuestro servidor sin decir quién es nadie.
