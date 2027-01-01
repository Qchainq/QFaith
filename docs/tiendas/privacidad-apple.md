# «Privacidad de la app» en App Store Connect

Se contesta en *App Store Connect → Privacidad de la app*. Es lo que sale en la ficha con el nombre
de «Privacidad de la app», y **tiene que decir lo mismo que la
[política](../legal/politica-de-privacidad.md)**. Está sacado del código: `MAPEO_ENTIDADES`
(`src/shared/services/supabase/puertoRemotoSupabase.ts`) y las tablas de `supabase/migrations/`.

Para Apple, un dato «se recoge» si sale del teléfono y se guarda más tiempo del que hace falta para
contestar en el momento ([definición](https://developer.apple.com/app-store/app-privacy-details/)).
No hace una excepción para lo que va cifrado y no podemos abrir. Por eso **se declara también**, que
es lo prudente: la política explica que está cifrado.

## Las primeras preguntas

| Pregunta | Respuesta |
| --- | --- |
| ¿Recogen datos desde esta aplicación? | **Sí** |
| ¿Se usan para rastrear? | **No**, ninguno. No hay publicidad, ni datos que se crucen con los de otras empresas |
| Dirección de la política | `https://[dominio]/privacidad.html` |
| Dirección para elegir sobre los datos (opcional) | `https://[dominio]/eliminar-cuenta.html` |

## Qué se marca

En todos: **para qué**, «Funcionalidad de la app»; **¿va unido a la persona?**, sí; **¿se usa para
rastrear?**, no.

| Tipo de Apple | Qué es aquí | Apartado de la política |
| --- | --- | --- |
| **Información de contacto → Nombre** | El del perfil y el que se pone para la iglesia. Los dos, si se quiere | 3 y 6 |
| **Información de contacto → Correo electrónico** | El de la cuenta | 3 |
| **Información sensible** | Las creencias: versículos subrayados y capítulos leídos, categorías de las oraciones, hábitos como el ayuno, y a qué iglesia se pertenece | 3, 5 y 6 |
| **Información financiera → Otra información financiera** | Lo que se apunta en «Mis finanzas»: ingresos, gastos, saldos, deudas y ahorros. Cifrado: nosotros no lo vemos, pero Apple pide declararlo igual | 2 |
| **Contenido del usuario → Fotos o vídeos** | Las que se añaden a lo escrito y las de los recibos. Cifradas | 2 |
| **Contenido del usuario → Datos de audio** | Las notas de voz. Cifradas | 2 |
| **Contenido del usuario → Otro contenido** | Lo que se escribe, cifrado. Lo que publica una iglesia y el título, los objetivos y los nombres elegidos de una lectura en grupo, sin cifrar | 2, 3 y 6 |
| **Identificadores → ID de usuario** | El de la cuenta | 3 |
| **Identificadores → ID del dispositivo** | Un número al azar de cada instalación. No es el de publicidad | 3 |
| **Datos de uso → Otros datos de uso** | Cuándo se conectó cada dispositivo por última vez | 3 |
| **Otros datos** | País, año de nacimiento, idioma, ajustes y modelo del teléfono. Los avisos de abuso | 3 y 6 |

**Para decidir con el profesional: «Salud y forma física → Salud».** El estado de ánimo que se elige
y la categoría «salud» de una oración llegan sin cifrar, y la política dice que pueden contar algo de
la salud. Propuesta: **marcarlo**, con las mismas respuestas. Declarar de más no trae problemas;
declarar de menos, sí.

## Qué no se marca, y por qué

| Tipo de Apple | Por qué no |
| --- | --- |
| Teléfono, dirección postal | No se piden |
| Información de pago, información de crédito, compras | No hay nada que comprar. No se piden tarjetas ni números de cuenta, y no se conecta con ningún banco |
| Ubicación, precisa o aproximada | No se pide. De las fotos se quita el lugar antes de guardarlas. El país lo escribe la persona |
| Contactos | No se lee la agenda del teléfono. Las personas que se apuntan van dentro de lo cifrado |
| Correos o mensajes de texto | No hay chat. Lo que se comparte está en «Otro contenido» |
| Atención al cliente | Se escribe desde el correo de cada persona, no desde la aplicación |
| Historial de navegación | No hay navegador |
| Historial de búsqueda | Al buscar en una traducción sin descargar, las palabras llegan al servidor, contesta y no se guardan en la cuenta. Lo demás se busca en el teléfono |
| Interacción con el producto, datos de publicidad | No hay estadísticas de uso: el código está, sin nada conectado |
| Diagnósticos | No se envían errores. Los informes que Apple da por su cuenta no cuentan |

El servicio donde se guarda todo anota la dirección IP y qué se pidió en cada conexión, para
funcionar y protegerse. Apple pide declarar la IP según para qué se use: aquí no se saca de ella ni
el lugar ni quién es.

## Si algo cambia

| Si… | Hay que marcar además |
| --- | --- |
| Se enciende el Acompañante | «Otro contenido» sigue igual, pero deja de ir todo cifrado: lo que se le escribe lo lee su proveedor. Apple pide además permiso antes de enviarlo a una IA de otra empresa ([regla 5.1.2](https://developer.apple.com/app-store/review/guidelines/#data-use-and-sharing)) |
| Se encienden las estadísticas | «Interacción con el producto», para «Análisis» |
| Se encienden las compras | «Historial de compras» |
