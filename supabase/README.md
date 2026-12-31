# Esquema de Supabase

RLS forzado en todas las tablas personales y ningún privilegio para el rol
anónimo. La
regla base es única: cada usuario alcanza solo las filas cuyo `user_id`
coincide con `auth.uid()`. **No existe ninguna política que permita a líderes,
pastores, mentores ni administradores leer contenido privado, y no debe
añadirse ninguna.**

## Archivos

| Ruta | Para qué |
| --- | --- |
| `migrations/000*.sql` | Fuente. Se aplican en orden. |
| `esquema-completo.sql` | Generado. Todas las migraciones concatenadas, para una base **vacía**. Regenerar con `npm run sql:combinar`. |
| `migraciones-pendientes.sql` | Generado. Solo de una migración en adelante, para una base que ya tiene parte aplicada. Regenerar con `npm run sql:pendientes 0006`. |
| `biblia/` | La Reina-Valera 1909 y lo que la carga. Los pasos, en [`docs/poner-la-biblia.md`](../docs/poner-la-biblia.md). |
| `correos/` | Plantillas para pegar en el panel de Supabase. |
| `tests/00_sustituto_auth.sql` | Sustituto local del esquema `auth`. Solo para PostgreSQL local: **nunca se aplica a un proyecto real.** |
| `tests/01_…` en adelante | Baterías de aislamiento, eliminación de cuenta, papelera, dispositivos retirados, compartir en la iglesia, dejar de recibir y leer en grupo, entre otras. |
| `tests/ejecutar-pruebas.sh` | Recrea una base limpia, aplica las migraciones y corre las baterías. |

## Aplicar el esquema

**Antes de pegar nada, mira en qué migración está la base:**

```sql
select version from public.schema_migrations order by version;
```

- **Si la tabla no existe o la base está vacía** → `esquema-completo.sql`.
- **Si ya hay migraciones aplicadas** → genera solo lo que falta:
  `npm run sql:pendientes 0006` produce `migraciones-pendientes.sql` con la
  0006 en adelante.

`migraciones-pendientes.sql` mira cada migración antes de aplicarla y se salta la
que ya está puesta: quien pegó la entrega anterior puede pegar la nueva sin
regenerar nada. Si están todas, lo dice y no toca nada.

Con `esquema-completo.sql`, o con el archivo de una migración suelta, es distinto:
se ejecutan **una sola vez**. Las migraciones no son idempotentes —los
`create type` y los `create policy` no admiten `if not exists`—, así que volver a
pegar algo ya aplicado falla en la primera sentencia repetida:

```
ERROR: 42710: type "account_status" already exists
```

Ese error no rompe nada. El editor de Supabase ejecuta todo lo pegado en una
única transacción, así que si una sentencia falla **no se aplica nada** y la
base se queda exactamente como estaba. Es una molestia, no una avería.

Al final de cada archivo generado se registra lo aplicado en
`public.schema_migrations`. Va al final a propósito: si algo falla antes, la
transacción se deshace entera y el registro no puede mentir. La tabla no tiene
políticas ni privilegios para `anon` ni `authenticated`; es información de
operación, no del usuario.

## Corregir el texto de una Biblia

Basta con cambiar los versículos o los libros. Desde la 0029 eso cambia también la
fecha de su traducción, y los teléfonos que la tienen descargada la bajan de nuevo en
un día como mucho. Haz todas las correcciones en una sola vez: cada tanda es otra
descarga entera para todo el mundo.

## Traducciones de API.Bible

La función Edge `Biblia`, con mayúscula, las pone en el catálogo y sirve su texto, que no se guarda aquí. La
guía está en [`docs/poner-la-biblia.md`](../docs/poner-la-biblia.md#apibible).

Una traducción es de API.Bible si su `code` tiene la forma del identificador que se le da allí
(`592420522e16049f-01`). La función es quien las crea, las retira con `is_active` y las vuelve a
poner: no las toques a mano, porque al ponerse al día desharía el cambio.

## Escribir un plan de lectura

**Los que trae la aplicación no están aquí.** Van dentro de ella, en
[`src/modules/planes/contenido/`](../src/modules/planes/contenido): funcionan sin conexión, y el
servidor no sabe cuál sigue nadie. Los vigila
`src/modules/planes/__tests__/contenidoDeLosPlanes.test.ts`. No hay que cargar nada.

Si cargaste los dieciocho de antes, déjalos donde están. Quien siga alguno lo lee ya de la
aplicación, y una versión que no se haya actualizado todavía los necesita.

Lo de abajo es para los planes de una iglesia, que sí se guardan en la base. Las lecturas de cada día van en `reading_plan_days.bible_references`:

```json
[{ "libro": "MAT", "capitulo": 6, "versiculoInicial": 25, "versiculoFinal": 34 }]
```

El libro se escribe con su código internacional (USFM): `GEN`, `PSA`, `MAT`,
`JHN`, `1CO`… La lista completa está en `biblia.libros`, dentro de
`src/shared/i18n/locales/es.json`. La aplicación pone el nombre en el idioma de
la persona. Un código que no esté en la lista se enseña tal cual. Los versículos
son opcionales.

## Correo para confirmar una cuenta nueva

Con «Confirm email» encendido, que es como tiene que estar, no se entra hasta demostrar que
el correo es de quien crea la cuenta. La aplicación también pide un **código**. En
**Authentication**:

1. **Emails → Templates → Confirm signup.** Pega
   [`correos/confirmar-correo.html`](correos/confirmar-correo.html) como cuerpo y pon de
   asunto «Tu código para Agenda de Líder · Your Agenda de Líder code». Lo que importa es
   `{{ .Token }}`: es el código.
2. El servicio de correo propio y la caducidad de 3600 segundos son los mismos que en
   [«Olvidé mi contraseña»](#correo-de-olvidé-mi-contraseña). Sin el primero, a nadie de
   fuera del proyecto le llega el código y no puede entrar.

**Si el panel no deja editar la plantilla,** primero va el servicio de correo propio. En los
proyectos gratuitos creados desde el 3 de junio de 2026, Supabase no permite cambiar ninguna
plantilla mientras se use su correo de fábrica. Con uno propio en *SMTP Settings*, o con un
plan de pago, se desbloquean las tres.

Mientras no esté pegada llega el correo de fábrica, con un enlace que puede acabar en una
página que no existe. El correo queda confirmado igual: se vuelve a la aplicación y se toca
«Ya lo he confirmado».

Entre un correo y el siguiente a la misma persona, Supabase hace esperar un rato (*Minimum
interval per user*). La aplicación no lo cuenta como fallo, porque solo pasa cuando la cuenta
existe y lo delataría.

## Correo de «Olvidé mi contraseña»

La aplicación pide un **código**, no un enlace. Supabase manda un enlace si no
se le dice otra cosa, así que sin estos pasos a la persona le llega un correo
que no le sirve. Se hacen una vez por proyecto, en **Authentication**:

1. **Emails → Templates → Reset password.** Pega
   [`correos/restablecer-contrasena.html`](correos/restablecer-contrasena.html)
   como cuerpo y pon de asunto «Tu código para Agenda de Líder · Your Agenda de Líder code». Lo
   que importa es `{{ .Token }}`: es el código.
2. **Emails → SMTP Settings.** Configura un servicio de correo propio. El que
   trae Supabase es para pruebas: solo entrega a los miembros del equipo del
   proyecto y manda muy pocos correos por hora.
3. **Sign In / Providers → Email.** Deja la caducidad del código en 3600
   segundos, que es lo que dice el correo. El código puede tener de 6 a 10
   cifras.

En un teléfono que ya usaba Agenda de Líder, cambiarla no pierde nada. En uno nuevo se
pide también la anterior, que es la que cierra lo que ya estaba escrito.

## Cambiar la contraseña desde el Perfil

No necesita configurar nada: funciona con las opciones «Secure password change»
y «Require current password when updating» encendidas o apagadas. Al cambiarla,
Supabase cierra las demás sesiones de esa persona.

Conviene encender el aviso por correo, que es el que exige el Documento 13: en
**Authentication → Emails → Security**, activa **Password changed**. Así, si
alguien la cambia sin ser su dueño, este se entera.

En los metadatos de cada usuario aparece `sobre`. Dice con qué sobre de
`recovery_configurations` va su contraseña, no es secreto y no hay que tocarlo:
es lo que permite terminar un cambio que se cortó a mitad.

## Cambiar el correo desde el Perfil

También va con código. En **Authentication**:

1. **Emails → Templates → Change email address.** Pega
   [`correos/cambiar-correo.html`](correos/cambiar-correo.html) como cuerpo y pon
   de asunto «Confirma tu correo en Agenda de Líder · Confirm your Agenda de Líder email».
   **Sin este paso no se puede cambiar**: el correo que trae Supabase lleva un
   enlace en vez del código.
2. **Sign In / Providers → Email → Secure email change.** Viene encendida, y
   entonces hacen falta dos códigos: el del correo nuevo y el del de ahora. La
   aplicación los pide uno detrás de otro. Apagada, basta con el del nuevo. Así
   puede cambiarlo quien ya no entra en su correo de antes, pero también podría
   quedarse con la cuenta quien robara una sesión abierta, sin saber la
   contraseña. Lo escrito le seguiría cerrado.
3. **Emails → Security.** Activa **Email address changed**, además de **Password
   changed**. Al cambiar el correo le llegan las dos: por dentro se cambia también
   el secreto con el que se entra. La aplicación lo avisa.

## Entrar con Google y con Apple

Los pasos están en [su guía](../docs/entrar-con-apple-y-google.md). Los botones no salen
mientras «Confirm email» esté apagado, y es a propósito.

## Lo que Supabase llama «contraseña» no lo es

La aplicación nunca envía la contraseña de la persona. Envía un secreto que saca
de ella en el teléfono (`src/shared/services/crypto/contrasena.ts`), porque con
la contraseña y el sobre que guarda `recovery_configurations` el servidor podría
abrir el contenido. Tiene consecuencias en el panel:

- **No se puede poner una contraseña a mano** desde Authentication → Users:
  nadie podría entrar con ella. Lo mismo con las cuentas de
  `supabase:verificar`, que entran por la API: no sirven para la aplicación.
- **Las reglas del panel miran el secreto**, que siempre las cumple. La longitud
  y las contraseñas comunes las comprueba la aplicación
  (`src/modules/autenticacion/use-cases/validacion.ts`). La comprobación de
  contraseñas filtradas de Supabase no sirve de nada aquí.
- **No cambies el correo de una cuenta desde el panel**: el secreto depende de él,
  y esa persona no podría entrar en un teléfono nuevo hasta pasar por «Olvidé mi
  contraseña». Desde la aplicación sí se puede, porque vuelve a hacer las llaves.

## Probar en local

```sh
PGURL=postgres://postgres@localhost:5432/qfaith_test ./supabase/tests/ejecutar-pruebas.sh
```

La base indicada se recrea entera. Nunca apuntarlo a un entorno con datos
reales.

El sustituto de `auth.uid()` reproduce **las dos ramas** de la implementación
de Supabase: el «sub» suelto en `request.jwt.claim.sub` y el JSON completo en
`request.jwt.claims`. Las versiones actuales de PostgREST usan la segunda, así
que una prueba que solo cubriera la primera estaría validando un camino
distinto al de producción.

## Verificar contra el proyecto real

Las pruebas locales no confirman que `auth.uid()` se comporte igual con JWT
emitidos por Supabase. Eso lo hace:

```sh
EXPO_PUBLIC_SUPABASE_URL=... EXPO_PUBLIC_SUPABASE_ANON_KEY=... \
  npm run supabase:verificar
```

Corre en dos fases:

- **Anónima** — siempre. Comprueba que las tablas existen y que el rol
  anónimo no puede leer ni escribir en ninguna. No necesita cuentas. La lista
  incluye las tablas de Fase 2: una tabla nueva que se olvide de revocar el
  acceso anónimo es justo el descuido que esa comprobación existe para
  detectar.
- **Autenticada** — solo si hay dos cuentas de prueba. Comprueba el
  aislamiento real entre dos usuarios sobre las quince tablas personales
  —incluidas oraciones, hábitos, notas bíblicas, conversaciones con la IA y
  el memorial—, el sellado de revisiones por el trigger, que la bitácora no
  contiene criptogramas, que el borrado físico está prohibido y que los
  parámetros de Argon2id no se pueden rebajar.

  Que la política sea idéntica sobre el papel no basta: un `force row level
  security` que se olvide, o un `grant` de más, solo se ve ejecutándolo
  contra un JWT emitido por Supabase.

- **Iglesia** — con la clave de administración. Da de alta una iglesia de
  prueba, hace a A miembro y a B pastor, y comprueba lo más importante que
  promete el proyecto: **el pastor de tu iglesia no puede leer tu diario.**
  Nueve tablas de contenido privado, cero filas, con A viendo las suyas en
  todas para que la prueba no sea vacía. También que el pastor no puede
  sustituir la clave pública de compartición de A, que sería la forma de
  hacer que lo que A comparta con otro acabe llegándole a él.

Antes de mirar lo que ve el usuario B, el script siembra contenido de A en
cada tabla y comprueba que A sí lo ve. Sin eso, «B ve cero filas» en una tabla
vacía pasaría igual con RLS desactivado y la comprobación no valdría nada.

Para la segunda fase, o bien dos cuentas ya creadas:

```sh
QFAITH_USUARIO_A=correo:clave QFAITH_USUARIO_B=correo:clave
```

o bien la clave secreta, y el script las crea y confirma por sí mismo:

```sh
QFAITH_SUPABASE_SECRET=sb_secret_...
```

Las cuentas deben ser desechables. Nunca credenciales de una persona real
(invariante 15). La clave secreta se pasa por línea de órdenes en el momento;
no se guarda en `.env` ni en el repositorio.

Detrás de un proxy corporativo hace falta `NODE_USE_ENV_PROXY=1`: el `fetch`
integrado de Node no lee `HTTPS_PROXY` por su cuenta. Si el proxy responde en
lugar del servidor, el script aborta en vez de dar por buenas esas respuestas
—un 403 a todo haría pasar cualquier comprobación del tipo «denegado, luego
correcto».

## Eliminación de cuentas

Se ejecuta sola: la migración 0021 programa con `pg_cron` un trabajo diario,
`qfaith-eliminar-cuentas`, que borra las cuentas cuyo plazo de 30 días ha
vencido. Todas las tablas personales cuelgan de `auth.users` con `on delete
cascade`, así que no hay que tocar nada al añadir una; la batería 09 falla si
una tabla nueva se olvida.

```sql
-- ¿Está programado? ¿Cómo fueron las últimas veces?
select jobname, schedule, active from cron.job;
select status, return_message, start_time from cron.job_run_details
 order by start_time desc limit 5;
```

**Los archivos necesitan un paso a mano, una sola vez.** Supabase no deja
borrarlos de Storage con SQL, así que lo hace la función Edge `limpieza`, que
llama una tarea programada: [`docs/poner-la-limpieza.md`](../docs/poner-la-limpieza.md).

Vale la clave de servicio de siempre, en `Authorization`, y también las
secretas nuevas, en `apikey`. Se publica sin el filtro de la plataforma, que las
nuevas no las entiende: `npx supabase functions deploy limpieza --no-verify-jwt`.

Mientras no se haga, de una cuenta eliminada quedarían sus archivos cifrados
sin la clave que los abre: las fotos, audios y documentos que se adjuntan al
escribir.

## Asistente

Está apagado hasta que se contrate un proveedor de IA. Todo lo que hay que hacer, con lo que
va antes, está en [`docs/encender-el-acompanante.md`](../docs/encender-el-acompanante.md).

La función Edge `asistente` pregunta a la base de datos si quien escribe puede y
cuántas veces lleva hoy. **Primero la migración 0032 y después la función**: al revés no
contesta a nadie hasta que esté la migración. Desde el panel se publica en un solo archivo,
con la orden de la guía. Con la herramienta de Supabase, en los tres que son:

```bash
npx supabase functions deploy asistente --no-verify-jwt
```

Sin `--no-verify-jwt` la plataforma solo deja pasar las sesiones firmadas a la antigua. La
función comprueba la sesión ella misma.

La clave va en `x-api-key` si `IA_URL` es la de Anthropic, y si no como `Authorization: Bearer`.

El tope son 50 preguntas por persona y día (en UTC). Se cambia sin tocar el
código:

```bash
npx supabase secrets set IA_TOPE_DIARIO=80
```

Con `0` no contesta a nadie: es la manera de pararlo sin publicar otra versión.

De lo que se pregunta no se guarda nada: `assistant_usage` tiene una fila por
persona con el día y cuántas van. La ayuda en una crisis no gasta ni depende de
esto: la da el teléfono, sin red.

Desde la 0036, de una respuesta mala se puede avisar. Llega el motivo, la fecha y la versión
de las instrucciones, nunca el texto. **Alguien tiene que mirarlos**, y
[la guía dice cómo](../docs/encender-el-acompanante.md#7-probarlo).

## Topes

Desde la migración 0045, una sola cuenta no puede gastar lo de todas:

| Qué | Tope por persona |
| --- | --- |
| Consultas a API.Bible | 100 al día (`API_BIBLE_AL_DIA`) |
| Códigos de iglesia probados | 60 al día |
| Lo que se escribe en la base | 20 MB al día, y 2 MB cada registro |
| Archivos | 1 GB entre todos, y 50 MB cada uno |

Están muy por encima de lo que gasta nadie. Lo que no cabe se queda en el teléfono y se vuelve
a intentar. `daily_usage` guarda solo el número de hoy, sin decir de qué.

**Una columna nueva que se pueda escribir desde la aplicación necesita su tope, y una tabla
nueva, su disparador** `…_medida`; la batería 45 falla si se olvida. Para ver si alguien llega
a un tope:

```sql
select kind, count(*) as personas, max(amount) as lo_mas
  from public.daily_usage
 where usage_date = (now() at time zone 'utc')::date group by kind;
```

## Dispositivos retirados

La migración 0024 cierra la sesión de un dispositivo al retirarlo y añade a toda
tabla con RLS la política `dispositivo_autorizado`. **Una tabla nueva necesita la
suya**; la batería 11 falla si se olvida.

Compruébalo una vez en el proyecto real, después de retirar un dispositivo de
prueba. Si la segunda consulta devuelve algo, la plataforma no deja borrar
sesiones desde una migración: las tablas se le cierran igual, pero su sesión
sigue viva y hay que cerrarla desde el panel.

```sql
select id, session_id, revoked_at from public.devices where status = 'revoked';
select s.id from auth.sessions s join public.devices d on d.session_id = s.id
 where d.status = 'revoked';
```

## Iglesias

Desde la 0039 **una iglesia la crea cualquiera desde la aplicación**, y quien la crea reparte los
encargos y lleva los grupos, los eventos y los sermones. No hace falta el panel. Hasta que la
migración está puesta, la aplicación dice que esa parte aún no está disponible.

**Aplícala a la vez que publicas la aplicación nueva.** Las versiones de antes buscan las iglesias
en la tabla, que ya no se puede listar, y no encuentran ninguna por su código. Quien ya está en
una no nota nada.

Si una iglesia se queda sin nadie con encargo, nadie desde la aplicación puede coger el mando. Se
da aquí, después de comprobar por otro medio que esa persona es de allí:

```sql
update public.church_memberships set role = 'administrator'
 where church_id = '…' and user_id = '…' and membership_status = 'active';
```

Lo que cabe en cada campo lo exige la tabla también desde el panel, pero solo a lo que se escribe
desde ahora. Para encontrar lo que se escribió antes y no cumple, `validate constraint` sobre
`churches_textos_caben`, `churches_web_valida`, `church_groups_horario_valido` y las demás: no
cambia nada, y falla si queda algo.

**Aplica la migración 0026 antes de dar a nadie el código de una iglesia.** Hasta
ella, cualquiera con cuenta podía darse de alta como `pastor` y `active`. No abría
nada privado, pero sí dejaba escribir eventos y sermones en nombre de la iglesia,
y ver quién pertenece a ella. Si ya hay membresías, revisa quién tiene un rol que
nadie le dio:

```sql
select church_id, user_id, role, membership_status, created_at
  from public.church_memberships where role not in ('visitor', 'member');
```

La 0026 programa otro trabajo diario, `qfaith-limpiar-comparticiones`, que borra
las copias caducadas. Desde la 0038 borra también lo que ya no hace falta de las lecturas en
grupo.

### Avisos de abuso

Desde la 0027, quien recibe una oración puede avisar de un abuso. **Alguien tiene
que mirarlos**, y pronto: al revisar una aplicación, Apple suele pedir que se
atiendan en 24 horas. La aplicación no los enseña en ningún sitio. Hasta que haya un panel, se miran aquí:

```sql
-- Lo que falta por mirar. Varias personas avisando de la misma es lo que más dice.
select r.reported_user_id, m.display_name, count(distinct r.reporter_user_id) as avisan,
       array_agg(distinct r.content_type) as de_que, array_agg(distinct r.reason) as motivos,
       min(r.created_at) as desde
  from public.abuse_reports r
  left join public.church_memberships m
    on m.user_id = r.reported_user_id and m.membership_status = 'active'
 where r.reviewed_at is null and r.reported_user_id is not null
 group by 1, 2 order by avisan desc, desde;

-- Que deje de poder compartir. Lo que ya compartió deja de verse. Con
-- `suspended_until` vacío, hasta que se quite la fila. Nada de lo suyo se toca.
insert into public.sharing_suspensions (user_id, suspended_until)
  values ('…', now() + interval '30 days');

-- Ya está mirado.
update public.abuse_reports set reviewed_at = now()
 where reported_user_id = '…' and reviewed_at is null;
```

No se puede ver el texto: está cifrado para quien lo recibió. Si hace falta saber
más, hay que preguntárselo a quien avisó.

Desde la 0038, `content_type` dice de qué es el aviso: una oración (`prayer`), algo escrito en
una lectura en grupo (`reading_thought`) o **el título de una** (`group_reading`). El título sí se
ve, porque va en claro, y si no debe estar se retira la lectura entera. Con eso se borra también
lo que compartieron quienes participaban; el plan de cada persona sigue en su teléfono.

```sql
select r.created_at, r.reason, l.id, l.title, l.deleted_at is not null as ya_retirada
  from public.abuse_reports r join public.group_readings l on l.id = r.prayer_id
 where r.content_type = 'group_reading' and r.reviewed_at is null;

update public.group_readings set deleted_at = now() where id = '…';
```

Una lectura retirada se borra a los treinta días, salvo que haya un aviso sin mirar.

Desde la 0039 también se avisa **de una iglesia, un grupo, un evento o un sermón**. Esos no
señalan a nadie y se miran aparte. Lo que publican va en claro, así que se puede leer:

```sql
select r.created_at, r.reason, r.content_type, i.id as iglesia, i.name, i.status,
       coalesce(g.name, e.title, s.title, i.name) as que, e.description, s.public_summary
  from public.abuse_reports r
  join public.churches i on i.id = r.shared_via_id
  left join public.church_groups g on g.id = r.prayer_id
  left join public.church_events e on e.id = r.prayer_id
  left join public.sermons s on s.id = r.prayer_id
 where r.reviewed_at is null and r.reported_user_id is null
 order by r.created_at;

-- Parar una iglesia entera: nadie la encuentra, deja de verse y nadie organiza nada en ella.
-- Con `active` vuelve a como estaba. Quienes ya leían la Biblia juntos pueden seguir (0044): para
-- eso no hay más que retirar la lectura, como más arriba.
update public.churches set status = 'suspended' where id = '…';

-- O solo eso.
update public.church_events set status = 'cancelled', deleted_at = now() where id = '…';
update public.sermons set publication_status = 'archived' where id = '…';

update public.abuse_reports set reviewed_at = now()
 where prayer_id = '…' and reviewed_at is null;
```

## Papelera

Lo que se borra se marca con `deleted_at` y espera 30 días. La migración 0022
programa otro trabajo diario, `qfaith-purgar-papelera`, que borra lo que ya los
ha cumplido y lo anota en `purged_records` para que los demás dispositivos
quiten su copia. La fecha la pone siempre el servidor.

Si alguien guarda algo en el mismo instante en que se purga lo suyo, Postgres puede cortar una
de las dos cosas (`deadlock detected` en el registro). No hay que hacer nada: el teléfono lo
vuelve a mandar a los pocos segundos, y la purga sigue la noche siguiente.

Al aplicarla, **lo que ya estuviera en la papelera empieza a contar desde ese
día**: hasta entonces no había dónde recuperarlo. La primera purga llega un mes
después.

Los archivos de las fichas purgadas los borra la misma función `limpieza` de
arriba; si ya estaba desplegada, no hay que volver a desplegarla por esto.

## Al añadir una tabla

Si se sincroniza, necesita además sus dos disparadores de papelera
(`fn_fechar_papelera` y `fn_anotar_purga`). La batería 10 falla si se olvidan.

Los roles `anon` y `authenticated` no reciben privilegios sobre objetos
futuros: la migración 0004 revoca los permisos por defecto. Cada tabla nueva
tiene que conceder los suyos de forma explícita, para que olvidarse de RLS no
exponga datos por descuido. El patrón a seguir es el de `journal_entries`.
