# Lo que piden App Store y Google Play

Los textos y las respuestas para publicar la primera versión: **gratis, sin compras, y con el
Acompañante, la suscripción y las estadísticas apagados**. Los pasos, uno a uno, están en
[Publicar Agenda de Líder](../publicar.md).

## Lo que solo puedes decidir tú

Sale entre corchetes en los demás documentos.

| Hueco | Qué es | Lo que conviene saber |
| --- | --- | --- |
| `[responsable]` | Quién publica: tú o una organización | Es el nombre que verá todo el mundo en las tiendas. Con cuenta de particular, sale tu nombre legal. Apple dice que las aplicaciones que piden información sensible [las envíe una entidad y no un particular](https://developer.apple.com/app-store/review/guidelines/#data-collection-and-storage): la fe lo es |
| `[correo]` | A dónde escribe quien necesita ayuda | Es público. Alguien tiene que leerlo |
| `[dominio]` | La dirección de las páginas web | Por ejemplo, uno propio. Va también en la aplicación |
| `[edad mínima]` | Desde qué edad se puede usar | La misma en las condiciones y en las dos tiendas: [por qué importa](edad-y-permisos.md) |
| `[plazo]` | En cuánto se mira un aviso de abuso, y quién | Apple pide contestar «a tiempo», sin decir cuánto. No llega ningún aviso: hay que entrar a mirar |
| `[año]` | El del copyright | El año en que se publica |
| Países | Dónde se ofrece | Francia pide una [declaración sobre el cifrado](cifrado.md). En la Unión Europea hay que decir si se publica como comerciante |
| Google y Apple | Si se puede entrar con ellos | Lo más sencillo es salir sin ninguno. En iPhone, si está Google tiene que estar Apple, y a Apple [le falta algo](#lo-que-hay-que-arreglar-antes) |
| Biblia en inglés | Si se ofrece alguna | Hoy solo está la Reina-Valera 1909, en español. La ficha en inglés lo dice |

Y lo que decide un profesional: los textos legales, el [cifrado](cifrado.md), y si se declara que el
estado de ánimo es [un dato de salud](privacidad-apple.md#qué-se-marca).

## Los documentos

| | |
| --- | --- |
| [Ficha de App Store](ficha-app-store.md) · [Ficha de Google Play](ficha-google-play.md) | Los textos, en español y en inglés, para copiar y pegar |
| [Imágenes](imagenes/) | Las capturas de cada pantalla y la imagen destacada de Google, en los dos idiomas |
| [Privacidad de Apple](privacidad-apple.md) · [Seguridad de los datos de Google](seguridad-de-datos-google.md) | Qué contestar a cada pregunta, y por qué |
| [Edad y permisos](edad-y-permisos.md) | Los dos cuestionarios de edad, y para qué es cada permiso |
| [Notas para quien revisa](notas-de-revision.md) | La cuenta de prueba y lo que se le cuenta |
| [Cifrado](cifrado.md) | Lo que necesita saber quien firme la declaración |
| [Fuentes](fuentes.md) | De dónde sale cada requisito, y cuándo se miró |

`npm run fichas` comprueba que los textos caben. Ejecútalo cada vez que cambies uno.

## Las imágenes, para después

Hay una primera tanda en [`imagenes/`](imagenes/), hecha el 31 de diciembre de 2026: siete en español,
cinco en inglés y la destacada de Google. **No las subas todavía.** Quedan mejoras por hacer en la
aplicación, y las de las pantallas que cambien habrá que repetirlas justo antes de publicar. Estos
textos también se repasan entonces.

## Lo que hay que arreglar antes

Se vio al comparar la política, la aplicación y lo que piden las tiendas.

**Sin esto, no se debería enviar:**

1. **La versión es la `0.1.0`.** Para publicar, `1.0.0`, en `app.config.ts`.

**Puede hacer que la rechacen:**

2. **Nadie se entera de un aviso de abuso.** Se guarda, pero hay que ir a mirar. Lo que se prometa
   en `[plazo]` pide mirarlo a diario, o programar que llegue un correo.
3. **Entrar con Apple**, si se ofrece: al eliminar la cuenta hay que anular el permiso ante Apple, y
   [no está hecho](../entrar-con-apple-y-google.md#pendiente-antes-de-publicarlo).

**Para que no sorprenda:**

4. **API.Bible gratis es solo para proyectos sin ánimo de lucro.** Si se enciende, mira su contrato.
5. **Quien aloje las páginas web** verá la dirección IP de quien las abra. Pregunta al profesional si
   la política tiene que decirlo.
