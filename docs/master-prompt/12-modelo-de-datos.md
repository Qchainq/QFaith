# Documento 12 — Modelo de Datos y Relaciones

> Versión 1.0. **Este documento prevalece sobre el Documento 4** en todo lo
> relativo al esquema.

## Objetivo

Definir el modelo de datos oficial de QFaith: tablas, campos, relaciones,
restricciones, índices, propiedad de los datos, reglas de privacidad, reglas de
sincronización, eliminación y restauración.

La implementación deberá respetar este modelo. No crear tablas o campos
duplicados. No almacenar contenido privado sin cifrado.

## Principios generales

1. PostgreSQL será la base de datos principal.
2. Supabase Auth administrará las identidades.
3. Todos los identificadores serán UUID.
4. Todas las fechas se almacenarán en UTC.
5. Todo registro perteneciente a un usuario incluirá `user_id`.
6. Todas las tablas expuestas tendrán Row Level Security.
7. Los contenidos privados se cifrarán en el dispositivo.
8. El servidor almacenará solamente contenido cifrado y metadatos mínimos.
9. La eliminación normal será lógica mediante `deleted_at`.
10. La eliminación permanente se realizará después del periodo de papelera.
11. Los registros sincronizables incluirán información de versión.
12. No se almacenarán claves maestras ni claves privadas abiertas.

## Campos comunes

Las tablas sincronizables deberán incluir, cuando corresponda:

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
sync_revision           BIGINT NOT NULL DEFAULT 0
```

Las tablas con contenido cifrado incluirán:

```sql
encrypted_payload   TEXT NOT NULL
encryption_version  SMALLINT NOT NULL
key_id              UUID NOT NULL
nonce               TEXT NOT NULL
content_hash        TEXT NULL
```

**El servidor no interpretará `encrypted_payload`.**

`spiritual_pulses`, `bible_highlights`, `bible_bookmarks` y `life_library_items` tienen
como clave primaria `(user_id, id)`: su identificador sale del día, del versículo o de lo
que guardan, y el de una persona no puede ocupar el sitio del de otra. En las demás es
aleatorio y basta con `id`.

## Enumeraciones principales

| Enum | Valores |
| --- | --- |
| `account_status` | active · suspended · pending_deletion · deleted |
| `device_status` | active · revoked · lost · inactive |
| `visibility_level` | private · trusted_person · group · church |
| `sync_operation` | create · update · delete |
| `sync_status` | pending · processing · synced · failed · conflict |
| `prayer_status` | active · answered · archived |
| `habit_frequency` | daily · weekly · monthly · custom |
| `journal_type` | reflection · testimony · learning · gratitude · dream · private_confession · general |
| `church_role` | visitor · member · mentor · leader · pastor · administrator |
| `notification_channel` | push · email · local |

---

## 1. `auth.users`

Administrada por Supabase Auth. Responsabilidad: identidad, correo, proveedores
de acceso, verificación, recuperación de contraseña, sesiones de autenticación.

No duplicar contraseñas en tablas propias.

`auth.users.id` será la referencia principal de `user_id`.

## 2. `profiles`

```sql
id                   UUID PRIMARY KEY REFERENCES auth.users(id)
display_name         TEXT
avatar_path          TEXT NULL
language_code        VARCHAR(10) NOT NULL DEFAULT 'es'
timezone             TEXT NOT NULL
country_code         VARCHAR(2) NULL
birth_year           SMALLINT NULL
account_status       account_status NOT NULL DEFAULT 'active'
onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE
created_at           TIMESTAMPTZ NOT NULL
updated_at           TIMESTAMPTZ NOT NULL
deleted_at           TIMESTAMPTZ NULL
```

**Reglas:** un usuario tendrá un solo perfil. No almacenar fecha de nacimiento
completa si no es necesaria. El correo se obtendrá desde Auth. El perfil no
contendrá información espiritual privada.

`avatar_path` **no se usa**: apuntaría a un archivo que el servidor puede abrir. La foto de perfil
va cifrada en `agenda_plans` (61).

**Índices:** `account_status`, `created_at`

Cada persona escribe su perfil, pero no `account_status` ni las fechas (migración
0028).

## 3. `user_settings`

```sql
id                     UUID PRIMARY KEY
user_id                UUID UNIQUE NOT NULL
theme                  VARCHAR(20) NOT NULL DEFAULT 'system'
accent_preference      VARCHAR(30) NULL
font_scale             NUMERIC(3,2) NOT NULL DEFAULT 1.00
bible_translation_id   UUID NULL
notifications_enabled  BOOLEAN NOT NULL DEFAULT TRUE
analytics_enabled      BOOLEAN NOT NULL DEFAULT FALSE
biometric_lock_enabled BOOLEAN NOT NULL DEFAULT FALSE
auto_lock_seconds      INTEGER NOT NULL DEFAULT 60
cloud_backup_enabled   BOOLEAN NOT NULL DEFAULT TRUE
wifi_only_downloads    BOOLEAN NOT NULL DEFAULT FALSE
muted_notification_categories TEXT[] NOT NULL DEFAULT '{}'
created_at             TIMESTAMPTZ NOT NULL
updated_at             TIMESTAMPTZ NOT NULL
```

**Reglas:** solo el propietario puede leer o modificar. Los ajustes sensibles
no deben contener PIN, claves ni secretos.

`muted_notification_categories` son los tipos de aviso que la persona ha apagado,
de una lista cerrada; vacío, los recibe todos. `seguridad` no se puede apagar
(migración 0035).

## 4. `devices`

```sql
id               UUID PRIMARY KEY
user_id          UUID NOT NULL
device_public_id TEXT NOT NULL
device_name      TEXT
platform         VARCHAR(20) NOT NULL
os_version       TEXT NULL
app_version      TEXT NULL
public_key       TEXT NULL
status           device_status NOT NULL DEFAULT 'active'
last_seen_at     TIMESTAMPTZ
revoked_at       TIMESTAMPTZ NULL
session_id       UUID NULL
created_at       TIMESTAMPTZ NOT NULL
updated_at       TIMESTAMPTZ NOT NULL
```

**Restricciones:** `UNIQUE(user_id, device_public_id)`

**Reglas:** nunca almacenar identificadores publicitarios. `public_key` podrá
utilizarse para compartir claves cifradas entre dispositivos. Un dispositivo
revocado no podrá sincronizar: al revocarlo se cierra su sesión —`session_id`, que
pone el servidor— y toda tabla con RLS lleva la política `dispositivo_autorizado`.
Revocar no tiene vuelta atrás; quien vuelve a entrar en él estrena otro.

**Índices:** `user_id`, `status`, `last_seen_at`

## 5. `user_key_envelopes`

Contenedores cifrados de claves.

```sql
id                UUID PRIMARY KEY
user_id           UUID NOT NULL
device_id         UUID NULL
key_id            UUID NOT NULL
key_type          VARCHAR(30) NOT NULL
encrypted_key     TEXT NOT NULL
encryption_method VARCHAR(50) NOT NULL
key_version       SMALLINT NOT NULL
created_at        TIMESTAMPTZ NOT NULL
revoked_at        TIMESTAMPTZ NULL
```

**Reglas:** `encrypted_key` siempre contendrá una clave envuelta o cifrada.
Nunca almacenar la clave maestra abierta. La empresa no deberá poder descifrar
este contenido. Cada nuevo dispositivo recibirá únicamente las claves
autorizadas.

**Índices:** `user_id`, `device_id`, `key_id`

## 6. `recovery_configurations`

```sql
id                          UUID PRIMARY KEY
user_id                     UUID UNIQUE NOT NULL
recovery_method             VARCHAR(30) NOT NULL
encrypted_recovery_envelope TEXT NOT NULL
kdf_algorithm               VARCHAR(30) NOT NULL
kdf_parameters              JSONB NOT NULL
recovery_version            SMALLINT NOT NULL
configured_at               TIMESTAMPTZ NOT NULL
updated_at                  TIMESTAMPTZ NOT NULL
```

**Reglas:** `recovery_method` es `contrasena`. No almacenar la contraseña ni la
llave que sale de ella. El servidor conservará únicamente el contenedor cifrado. Los parámetros de derivación no
son secretos, pero deben validarse.

## 7. `habits`

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
title_encrypted         TEXT NOT NULL
description_encrypted   TEXT NULL
category_code           VARCHAR(40) NULL
frequency               habit_frequency NOT NULL
schedule_config         JSONB NOT NULL
start_date              DATE NOT NULL
end_date                DATE NULL
reminder_enabled        BOOLEAN NOT NULL DEFAULT FALSE
reminder_time           TIME NULL
is_active               BOOLEAN NOT NULL DEFAULT TRUE
sort_order              INTEGER NOT NULL DEFAULT 0
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
```

**Reglas:** el título personalizado deberá cifrarse. `category_code` podrá usar
categorías generales no sensibles. `schedule_config` definirá días y reglas de
repetición. **No usar rachas punitivas.**

**Índices:** `user_id` · `user_id, is_active` · `user_id, updated_at`

## 8. `habit_logs`

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
habit_id                UUID NOT NULL REFERENCES habits(id)
completion_date         DATE NOT NULL
completed               BOOLEAN NOT NULL DEFAULT TRUE
completed_at            TIMESTAMPTZ NULL
encrypted_note          TEXT NULL
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
```

**Restricciones:** `UNIQUE(habit_id, completion_date)`

**Índices:** `user_id, completion_date` · `habit_id, completion_date`

## 9. `spiritual_pulses`

Registro opcional del estado espiritual diario.

```sql
id             UUID PRIMARY KEY
user_id        UUID NOT NULL
pulse_date     DATE NOT NULL
mood_code      VARCHAR(40) NOT NULL
intensity      SMALLINT NULL
encrypted_note TEXT NULL
created_at     TIMESTAMPTZ NOT NULL
updated_at     TIMESTAMPTZ NOT NULL
deleted_at     TIMESTAMPTZ NULL
```

**Restricciones:** `UNIQUE(user_id, pulse_date)`

**Reglas:** `mood_code` usará valores generales. Las explicaciones personales
deberán cifrarse. No utilizar estos datos para publicidad. No convertirlos
automáticamente en diagnósticos médicos. Cómo se siente la persona después (`mejor`, `igual` o
`pesa`) va cifrado, con la nota: no se cuenta ni se compara.

## 10. `prayers`

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
status                  prayer_status NOT NULL DEFAULT 'active'
visibility              visibility_level NOT NULL DEFAULT 'private'
category_code           VARCHAR(40) NULL
encrypted_payload       TEXT NOT NULL
encryption_version      SMALLINT NOT NULL
key_id                  UUID NOT NULL
nonce                   TEXT NOT NULL
reminder_enabled        BOOLEAN NOT NULL DEFAULT FALSE
next_reminder_at        TIMESTAMPTZ NULL
answered_at             TIMESTAMPTZ NULL
archived_at             TIMESTAMPTZ NULL
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
```

**Reglas:** título, descripción, personas y detalles estarán dentro de
`encrypted_payload`. Cambiar a `answered` no elimina la petición. Una oración
respondida puede generar un memorial.

**Índices:** `user_id, status` · `user_id, next_reminder_at` ·
`user_id, updated_at`

## 11. `prayer_updates`

```sql
id                 UUID PRIMARY KEY
user_id            UUID NOT NULL
prayer_id          UUID NOT NULL REFERENCES prayers(id)
encrypted_payload  TEXT NOT NULL
encryption_version SMALLINT NOT NULL
key_id             UUID NOT NULL
nonce              TEXT NOT NULL
created_at         TIMESTAMPTZ NOT NULL
updated_at         TIMESTAMPTZ NOT NULL
deleted_at         TIMESTAMPTZ NULL
version            BIGINT NOT NULL DEFAULT 1
```

**Índices:** `prayer_id, created_at` · `user_id, updated_at`

## 12. `prayer_shares`

Compartición voluntaria de peticiones. Cada fila es **una copia para una persona**
(migración 0026).

```sql
id                       UUID PRIMARY KEY
prayer_id                UUID NOT NULL
owner_user_id            UUID NOT NULL
recipient_user_id        UUID NULL       -- siempre una persona desde la 0026
group_id                 UUID NULL       -- sin uso desde la 0026
church_id                UUID NULL       -- sin uso desde la 0026
shared_via               VARCHAR(20) NULL  -- church | group | mentor | pastor
shared_via_id            UUID NULL       -- iglesia, grupo o mentoría
encrypted_shared_payload TEXT NOT NULL   -- hasta 20.000 caracteres
encrypted_content_key    TEXT NOT NULL   -- clave pública de un solo uso
nonce                    TEXT NOT NULL
permission_level         VARCHAR(30) NOT NULL
expires_at               TIMESTAMPTZ NULL
revoked_at               TIMESTAMPTZ NULL
created_at               TIMESTAMPTZ NOT NULL
```

**Reglas:**

- El contenido se cifra en el dispositivo para cada destinatario, con su clave de
  `user_sharing_keys`. No hay clave de grupo ni de iglesia.
- Una copia sin `shared_via` no la puede insertar ni leer nadie más que su dueño.
- `shared_via` dice por dónde le llega. Solo se puede enviar, y solo se puede
  leer, mientras los dos sigan en ese sitio. Quien entra después no la ve.
- Al salir de la iglesia o del grupo, al terminar la mentoría, al borrar la
  petición o al pedir la eliminación de la cuenta, las copias se retiran solas.
- Retirar borra el contenido de la copia, no solo la marca.
- Compartir no concede acceso al diario ni a otros contenidos.

## 12 bis. `user_sharing_keys`

```sql
user_id    UUID PRIMARY KEY
public_key TEXT NOT NULL
algorithm  TEXT NOT NULL   -- x25519
created_at TIMESTAMPTZ NOT NULL
updated_at TIMESTAMPTZ NOT NULL
```

La clave pública con la que otras personas le sellan una copia. La privada se
deriva de la clave maestra y nunca sale del dispositivo. Cada quien lee solo la
suya: las de los demás las da `destinatarios_de_comparticion`, y solo de aquellas
personas a las que puede compartir.

## 12 ter. No querer recibir, y avisar

De la migración 0027. Las escriben funciones del servidor, nunca la aplicación
directamente, y siempre a partir de una copia recibida.

| Tabla | Qué guarda | Quién la lee |
| --- | --- | --- |
| `user_blocks` | `user_id`, `blocked_user_id`: de quién no se quiere recibir | Solo quien lo decide |
| `hidden_prayer_shares` | `user_id`, `prayer_share_id`: copias quitadas de la lista | Solo quien las quita |
| `abuse_reports` | Quién avisa, de quién, qué es (`content_type`) y cuál, por dónde llegó, motivo y cuándo se revisó. **Nunca el texto** | Solo el panel |
| `sharing_suspensions` | `user_id`, `suspended_until`: quién no puede compartir | Solo el panel |

**Reglas:**

- Dejar de recibir se aplica al leer. Quien envía no lo sabe ni lo puede deducir
  contando a cuántas personas les llega.
- Va en los dos sentidos: tampoco se le envía, lo ya compartido se retira y el
  acompañamiento entre las dos personas termina.
- La persona de la que se avisa la pone el servidor a partir de la copia.
- Suspender afecta solo a compartir. Nunca a lo privado.
- Un aviso revisado se borra al año. Uno sin revisar no se borra.
- Las cuatro valen también para la lectura en grupo (migración 0038). `content_type` es
  `prayer`, `reading_thought` o `group_reading`, y `prayer_id`, el identificador de lo que
  sea. Dejar de recibir de alguien es de la persona: calla sus oraciones y sus lecturas, se
  haga desde donde se haga. Al avisar de un título no se puede pedir: apuntaría aquí quién lo
  escribió, que no se le dice a nadie (0044).
- Desde la 0039, también `church`, `church_group`, `church_event` y `sermon`. Entonces
  `shared_via_id` es la iglesia y `reported_user_id` va vacío, y solo entonces: de lo que publica
  una iglesia responde ella, y no una persona.
- Desde la 0047, también `accompaniment`, y el motivo `control`: quien presiona o controla. De un
  acompañamiento se puede avisar aunque ya haya terminado.

## 13. `memorials`

```sql
id                 UUID PRIMARY KEY
user_id            UUID NOT NULL
prayer_id          UUID NULL REFERENCES prayers(id)
occurred_on        DATE NULL
encrypted_payload  TEXT NOT NULL
encryption_version SMALLINT NOT NULL
key_id             UUID NOT NULL
nonce              TEXT NOT NULL
is_favorite        BOOLEAN NOT NULL DEFAULT FALSE
created_at         TIMESTAMPTZ NOT NULL
updated_at         TIMESTAMPTZ NOT NULL
deleted_at         TIMESTAMPTZ NULL
version            BIGINT NOT NULL DEFAULT 1
```

**Índices:** `user_id, occurred_on` · `user_id, is_favorite`

## 14. `journal_entries`

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
entry_type              journal_type NOT NULL
entry_date              DATE NOT NULL
encrypted_payload       TEXT NOT NULL
encryption_version      SMALLINT NOT NULL
key_id                  UUID NOT NULL
nonce                   TEXT NOT NULL
is_favorite             BOOLEAN NOT NULL DEFAULT FALSE
is_ark_protected        BOOLEAN NOT NULL DEFAULT FALSE
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
```

**Reglas:** título, contenido y etiquetas privadas estarán cifrados.
`is_ark_protected` exigirá autenticación adicional en el cliente (Modo Arca), cada
vez que se abra. Fuera de ella solo se verá el día: ni en la lista, ni en la
Biblioteca de Vida, ni en una búsqueda aparecerá nada de lo que dice.
El servidor no podrá distinguir el contenido de una confesión privada.

Una reflexión es una entrada más. De qué es —de qué pasaje, o de la semana— va dentro de lo cifrado:
no hay columna que diga qué lee nadie.

**Índices:** `user_id, entry_date` · `user_id, entry_type` ·
`user_id, updated_at`

## 15. `private_media`

Metadatos de imágenes, audios y documentos cifrados.

```sql
id                     UUID PRIMARY KEY
user_id                UUID NOT NULL
owner_type             VARCHAR(30) NOT NULL
owner_id               UUID NOT NULL
storage_path           TEXT NOT NULL
encrypted_file_key     TEXT NOT NULL
file_nonce             TEXT NOT NULL
mime_type              TEXT NOT NULL
encrypted_original_name TEXT NULL
file_size_bytes        BIGINT NOT NULL
content_hash           TEXT NOT NULL
upload_status          VARCHAR(20) NOT NULL
created_at             TIMESTAMPTZ NOT NULL
updated_at             TIMESTAMPTZ NOT NULL
deleted_at             TIMESTAMPTZ NULL
```

**Reglas:** el archivo se cifra antes de subirse. Storage nunca recibirá el
archivo original abierto. No usar URLs públicas. Acceso mediante rutas privadas
y autorización temporal. `owner_type` podrá ser `journal`, `prayer`, `memorial`,
`sermon_note` o `finance` (la foto de un recibo, 0048).

En `encrypted_original_name` va, junto al nombre y dentro del mismo sobre, la
miniatura de las fotos (240 px): así se reconocen en otro dispositivo sin
descargarlas, y el servidor sigue sin ver nada de ellas. Las fotos se reducen a
2048 px antes de cifrarse; los demás archivos se guardan tal cual.

**Índices:** `user_id` · `owner_type, owner_id` · `content_hash`

## 16. `bible_translations`

```sql
id                UUID PRIMARY KEY
code              VARCHAR(20) UNIQUE NOT NULL
name              TEXT NOT NULL
language_code     VARCHAR(10) NOT NULL
publisher         TEXT NULL
license_type      VARCHAR(40) NOT NULL
license_reference TEXT NULL
offline_available BOOLEAN NOT NULL DEFAULT FALSE
audio_available   BOOLEAN NOT NULL DEFAULT FALSE
is_active         BOOLEAN NOT NULL DEFAULT TRUE
created_at        TIMESTAMPTZ NOT NULL
updated_at        TIMESTAMPTZ NOT NULL
```

**Reglas:** no publicar traducciones sin licencia válida. Las restricciones de
cada traducción deberán respetarse.

## 17. `bible_books`

```sql
id             UUID PRIMARY KEY
translation_id UUID NOT NULL
book_code      VARCHAR(20) NOT NULL
book_name      TEXT NOT NULL
testament      VARCHAR(20) NOT NULL
book_order     SMALLINT NOT NULL
chapter_count  SMALLINT NOT NULL
```

**Restricciones:** `UNIQUE(translation_id, book_code)`

## 18. `bible_verses`

```sql
id             UUID PRIMARY KEY
translation_id UUID NOT NULL
book_code      VARCHAR(20) NOT NULL
chapter_number SMALLINT NOT NULL
verse_number   SMALLINT NOT NULL
verse_text     TEXT NOT NULL
search_vector  TSVECTOR GENERATED ALWAYS AS (…) STORED
```

**Restricciones:**
`UNIQUE(translation_id, book_code, chapter_number, verse_number)`

**Índices:** `translation_id, book_code, chapter_number` · `search_vector`
mediante GIN

**Reglas:** solo almacenar texto conforme a la licencia. El contenido bíblico
no pertenece al usuario. Las descargas offline respetarán términos
editoriales.

`search_vector` se calcula solo a partir de `verse_text`: quien carga una
traducción no tiene que rellenarlo. Se busca con la función `buscar_versiculos`
(ver [Búsqueda](#búsqueda)).

## 19. `bible_highlights`

```sql
id              UUID PRIMARY KEY
user_id         UUID NOT NULL
translation_id  UUID NOT NULL
book_code       VARCHAR(20) NOT NULL
chapter_number  SMALLINT NOT NULL
verse_start     SMALLINT NOT NULL
verse_end       SMALLINT NOT NULL
highlight_style VARCHAR(30) NOT NULL
encrypted_note  TEXT NULL
created_at      TIMESTAMPTZ NOT NULL
updated_at      TIMESTAMPTZ NOT NULL
deleted_at      TIMESTAMPTZ NULL
version         BIGINT NOT NULL DEFAULT 1
```

**Índices:** `user_id, translation_id, book_code, chapter_number`

## 20. `bible_notes`

```sql
id                 UUID PRIMARY KEY
user_id            UUID NOT NULL
translation_id     UUID NULL
book_code          VARCHAR(20) NOT NULL
chapter_number     SMALLINT NOT NULL
verse_start        SMALLINT NULL
verse_end          SMALLINT NULL
encrypted_payload  TEXT NOT NULL
encryption_version SMALLINT NOT NULL
key_id             UUID NOT NULL
nonce              TEXT NOT NULL
created_at         TIMESTAMPTZ NOT NULL
updated_at         TIMESTAMPTZ NOT NULL
deleted_at         TIMESTAMPTZ NULL
version            BIGINT NOT NULL DEFAULT 1
```

**Índices:** `user_id, book_code, chapter_number` · `user_id, updated_at`

## 21. `bible_bookmarks`

```sql
id             UUID PRIMARY KEY
user_id        UUID NOT NULL
translation_id UUID NOT NULL
book_code      VARCHAR(20) NOT NULL
chapter_number SMALLINT NOT NULL
verse_number   SMALLINT NULL
created_at     TIMESTAMPTZ NOT NULL
deleted_at     TIMESTAMPTZ NULL
```

Con `verse_number`, un versículo guardado. Sin él, un capítulo leído: **uno por cada día que se
leyó**, que es el de `created_at`. Releer también es leer, y apuntarlo no borra lo de antes.

**Restricciones:** un versículo guardado es uno solo (migración 0043). Que no haya dos lecturas
del mismo capítulo el mismo día lo cuida la aplicación: el servidor no sabe en qué huso está cada
quien.

## 22. `reading_plans`

```sql
id            UUID PRIMARY KEY
creator_type  VARCHAR(20) NOT NULL
creator_id    UUID NULL
title         TEXT NOT NULL
description   TEXT NULL
language_code VARCHAR(10) NOT NULL
duration_days INTEGER NOT NULL
is_premium    BOOLEAN NOT NULL DEFAULT FALSE
is_published  BOOLEAN NOT NULL DEFAULT FALSE
created_at    TIMESTAMPTZ NOT NULL
updated_at    TIMESTAMPTZ NOT NULL
```

Los planes que publica una iglesia. **Los de Agenda de Líder no están aquí: van dentro de la
aplicación**, para que se lean sin conexión y el servidor no sepa cuál sigue nadie. Los dieciocho
primeros sí se publicaron: quien ya seguía uno lo conserva, y se abre con el de dentro.

## 23. `reading_plan_days`

```sql
id                   UUID PRIMARY KEY
plan_id              UUID NOT NULL REFERENCES reading_plans(id)
day_number           INTEGER NOT NULL
title                TEXT NULL
content              TEXT NULL
bible_references     JSONB NOT NULL
reflection_questions JSONB NULL
```

**Restricciones:** `UNIQUE(plan_id, day_number)`

## 24. `user_reading_plans`

Los planes que sigue cada persona: del catálogo, o hechos a medida (migración 0037).

```sql
id                 UUID PRIMARY KEY
user_id            UUID NOT NULL
plan_id            UUID NULL              -- nulo: es a medida, y va entero en el sobre
started_at         DATE NOT NULL
current_day        INTEGER NOT NULL DEFAULT 1
completed_at       DATE NULL
status             VARCHAR(20) NOT NULL
encrypted_payload  TEXT NULL              -- obligatorio si no hay plan_id
encryption_version SMALLINT NOT NULL DEFAULT 1
key_id             UUID NULL
nonce              TEXT NULL
content_hash       TEXT NULL
created_at         TIMESTAMPTZ NOT NULL
updated_at         TIMESTAMPTZ NOT NULL
```

**Contenido cifrado:**

- **Uno de los que trae la aplicación:** cuál es (`guia`), sus lecturas, los días, el aviso, el grupo,
  las semanas cuyo objetivo se cumplió y el recuerdo del Memorial. También va sin `plan_id`: para el
  servidor no se distingue de uno a medida.
- **A medida:** nombre, qué se eligió leer, las lecturas ya repartidas (`GEN 1-3|MAT 1`), el
  orden, los días de la semana, desde cuándo, la hora del aviso, el grupo con el que se lee,
  de qué plan es otra vuelta y en qué recuerdo del Memorial se guardó al terminarlo.
- **Del catálogo:** solo los días de la semana, la hora del aviso y ese recuerdo. Sin nada de
  eso no hay sobre.

**Restricciones:** una sola inscripción viva a un mismo plan del catálogo; a medida se pueden
llevar varios. De uno de los que trae la aplicación, una viva: como el servidor no lo sabe, el
identificador sale de su número, y empezarlo en dos teléfonos sin conexión es empezarlo una vez. Sin `plan_id` tiene que haber sobre, y un sobre lleva su clave y su nonce.

**Reglas:**

- **El plan avanza cuando se lee, nunca por calendario.** Las fechas de lo que falta se
  calculan en el teléfono cada vez, desde hoy, y no se guardan.
- Guarda las lecturas repartidas, y no solo con qué se repartieron: así una versión nueva que
  reparta de otra manera no cambia lo que alguien ya va siguiendo.
- Si el servidor no tiene todavía la 0037, los planes a medida esperan en el teléfono, sin
  perderse, y lo demás se sigue sincronizando.

## 25. `reading_progress`

```sql
id                   UUID PRIMARY KEY
user_id              UUID NOT NULL
user_plan_id         UUID NOT NULL
day_number           INTEGER NOT NULL
completed_at         TIMESTAMPTZ NULL
encrypted_reflection TEXT NULL
created_at           TIMESTAMPTZ NOT NULL
updated_at           TIMESTAMPTZ NOT NULL
```

**Contenido cifrado:** la reflexión, qué capítulos o pasajes del día van marcados (`hechos`), el
ánimo que se dijo al grupo al marcarlo (`animo`) y qué se hizo con la acción de un día guiado
(`practica`). Lo contestado a cada pregunta va en la misma reflexión, debajo de su pregunta: así se
busca, se copia y se compara entre teléfonos como siempre, y se entiende leído fuera.

**Restricciones:** `UNIQUE(user_plan_id, day_number)`

**Reglas:** un día sin `completed_at` está a medias, no leído. Empezado en dos teléfonos sin
conexión, los capítulos marcados en cada uno se suman, y basta con que se acabe en uno. En uno
leído, `hechos` dice qué se leyó de verdad: si en otro teléfono se repartió el plan de otra
manera mientras tanto, el reparto se acomoda a ello y lo que falta va detrás.

## 26. `sermons`

Contenido publicado por iglesias o guardado personalmente.

```sql
id                 UUID PRIMARY KEY
church_id          UUID NULL
owner_user_id      UUID NULL
title              TEXT NULL
speaker_name       TEXT NULL
sermon_date        DATE NULL
public_summary     TEXT NULL
bible_references   JSONB NULL
audio_path         TEXT NULL
video_url          TEXT NULL
publication_status VARCHAR(20) NOT NULL
created_at         TIMESTAMPTZ NOT NULL
updated_at         TIMESTAMPTZ NOT NULL
deleted_at         TIMESTAMPTZ NULL
```

**Reglas:** los sermones institucionales pueden ser públicos para miembros. Los
sermones personales deberán protegerse según su privacidad. Los de una iglesia se escriben con
`guardar_sermon` y `retirar_sermon` (`archived`), nunca en la tabla; llevan título, y sus
direcciones son `https`. `bible_references` es una lista de pasajes como se leen:
`["Mateo 18:21-35"]`, veinte como mucho.

## 27. `sermon_notes`

```sql
id                 UUID PRIMARY KEY
user_id            UUID NOT NULL
sermon_id          UUID NULL
encrypted_payload  TEXT NOT NULL
encryption_version SMALLINT NOT NULL
key_id             UUID NOT NULL
nonce              TEXT NOT NULL
created_at         TIMESTAMPTZ NOT NULL
updated_at         TIMESTAMPTZ NOT NULL
deleted_at         TIMESTAMPTZ NULL
version            BIGINT NOT NULL DEFAULT 1
```

## 28. `sermon_actions`

Aplicaciones prácticas derivadas del sermón.

```sql
id               UUID PRIMARY KEY
user_id          UUID NOT NULL
sermon_note_id   UUID NULL
encrypted_title  TEXT NOT NULL
due_date         DATE NULL
completed_at     TIMESTAMPTZ NULL
reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE
created_at       TIMESTAMPTZ NOT NULL
updated_at       TIMESTAMPTZ NOT NULL
deleted_at       TIMESTAMPTZ NULL
```

## 29. `ai_conversations`

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
encrypted_title         TEXT NULL
conversation_type       VARCHAR(30) NOT NULL
provider_reference_hash TEXT NULL
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
```

**Reglas:** no almacenar contenido abierto. No usar conversaciones privadas
para entrenamiento. `provider_reference_hash` no revelará información del
usuario.

## 30. `ai_messages`

```sql
id                 UUID PRIMARY KEY
user_id            UUID NOT NULL
conversation_id    UUID NOT NULL
role               VARCHAR(20) NOT NULL
encrypted_payload  TEXT NOT NULL
encryption_version SMALLINT NOT NULL
key_id             UUID NOT NULL
nonce              TEXT NOT NULL
safety_category    VARCHAR(30) NULL
created_at         TIMESTAMPTZ NOT NULL
deleted_at         TIMESTAMPTZ NULL
```

**Reglas:** el contenido deberá cifrarse en reposo. Para enviar contexto al
proveedor será necesaria autorización y procesamiento temporal. Aplicar
política especial al modo crisis.

`safety_category` se manda siempre `NULL`: que un mensaje fue de una crisis va
dentro de `encrypted_payload`, porque en claro el servidor sabría quién ha pasado
por una y cuándo (invariante 1). La columna se conserva por los mensajes de antes.

## 31. `life_library_items`

Referencias organizadas de la Biblioteca de Vida.

```sql
id                UUID PRIMARY KEY
user_id           UUID NOT NULL
source_type       VARCHAR(30) NOT NULL
source_id         UUID NOT NULL
encrypted_title   TEXT NULL
encrypted_summary TEXT NULL
encrypted_tags    TEXT NULL
occurred_at       TIMESTAMPTZ NULL
is_favorite       BOOLEAN NOT NULL DEFAULT FALSE
created_at        TIMESTAMPTZ NOT NULL
updated_at        TIMESTAMPTZ NOT NULL
deleted_at        TIMESTAMPTZ NULL
version           BIGINT NOT NULL DEFAULT 1
```

**Restricciones:** `UNIQUE(user_id, source_type, source_id)`

**Reglas:** no duplicar el contenido original. Guardar una referencia y
clasificación. Las etiquetas espirituales personales estarán cifradas.

La Biblioteca se ordena en el teléfono, y aquí **solo hay lo que se corrige a mano**: los temas
elegidos, en `encrypted_payload`, que hace las veces de `encrypted_title`, `encrypted_summary` y
`encrypted_tags`. `occurred_at` va siempre `NULL`: la fecha es la del original. El `id` sale de
`source_type` y `source_id`, para que dos teléfonos que corrigen lo mismo sin conexión escriban
la misma fila.

`source_type`: `diario`, `oracion`, `memorial`, `notaSermon`, `notaBiblica`, `lecturaDePlan`
(migración 0040) y `habito`, que ya no se usa.

`source_id` apunta a seis tablas y no puede ser clave ajena. Cuando lo que señala se borra del
todo, un disparador de cada una (`fn_retirar_ficha_de_biblioteca`) borra también su fila. En la
papelera no se toca: quien lo recupera lo encuentra con sus temas.

## 32. `churches`

```sql
id            UUID PRIMARY KEY
name          TEXT NOT NULL
slug          TEXT UNIQUE NOT NULL
description   TEXT NULL
logo_path     TEXT NULL
country_code  VARCHAR(2) NULL
city          TEXT NULL
address       TEXT NULL
timezone      TEXT NOT NULL
contact_email TEXT NULL
website_url   TEXT NULL                  -- solo https
status        VARCHAR(20) NOT NULL       -- active | suspended | closed
retired_slugs TEXT[] NOT NULL DEFAULT '{}'
created_at    TIMESTAMPTZ NOT NULL
updated_at    TIMESTAMPTZ NOT NULL
```

**Reglas** (migración 0039):

- **La iglesia, sus grupos y sus eventos se escriben solo con funciones del servidor**, que miran
  quién llama y qué le toca. Quién puede qué está en el Documento 8.
- No se pueden listar. La ve quien está en ella o lo ha pedido; los demás, con
  `iglesia_por_codigo` y su código.
- `slug` es el código. `retired_slugs` son los diez últimos que dejó: ninguna otra los puede coger.
- `suspended` se pone desde el panel: nadie la encuentra ni organiza nada en ella. `closed` es
  para siempre, y no deja a nadie dentro.
- `timezone` es la hora de sus reuniones: con ella se repite un evento cada semana.

**Y la 0042:**

- La dirección, el correo y la web no se leen en la tabla: los da `ficha_de_iglesia`, y solo a quien
  está dentro. Quien espera respuesta, o ya salió, ve el nombre, el código, la ciudad y la descripción.
- Hay tope, muy por encima de lo que una iglesia necesita: 50 grupos al día y 200 abiertos, 400
  eventos al día y 600 por venir, 100 sermones al día. Al pasarlo responde `PT413` y no se guarda nada.
- A un evento que acabó hace más de un día no se le cambia cuándo fue: volvería a abrir su lista.

## 33. `church_memberships`

```sql
id                UUID PRIMARY KEY
church_id         UUID NOT NULL
user_id           UUID NOT NULL
role              church_role NOT NULL DEFAULT 'member'
membership_status VARCHAR(20) NOT NULL   -- pending | active | inactive | left
display_name      TEXT NULL              -- con qué nombre le ven, 1–80
joined_at         TIMESTAMPTZ NULL
invited_by        UUID NULL
created_at        TIMESTAMPTZ NOT NULL
updated_at        TIMESTAMPTZ NOT NULL
```

**Restricciones:** `UNIQUE(church_id, user_id)`

**Reglas:** un rol no concede acceso a contenido espiritual privado. Los
permisos institucionales se definirán por separado. Quien pide entrar queda
`pending` y `member`, ponga lo que ponga; aceptar es de quien lidera, y nadie se
acepta a sí mismo ni se cambia el rol. El nombre lo escribe cada persona y lo ven
las de su iglesia; al salir se borra.

En la tabla, a otra persona solo se le contesta si sigue `pending`. Los encargos se dan con
`dar_encargo`, que bloquea la iglesia: de dos personas que se lo quitan a la vez, la segunda ya no
puede. Sacar a alguien es `sacar_de_la_iglesia` (`inactive`), y se lleva lo mismo que salir. Al
irse la última persona que administra, un disparador lo pasa a otra con encargo.

## 34. `church_groups`

```sql
id               UUID PRIMARY KEY
church_id        UUID NOT NULL
name             TEXT NOT NULL
description      TEXT NULL
group_type       VARCHAR(30) NOT NULL
leader_user_id   UUID NULL
meeting_schedule JSONB NULL
status           VARCHAR(20) NOT NULL
created_at       TIMESTAMPTZ NOT NULL
updated_at       TIMESTAMPTZ NOT NULL
```

`meeting_schedule` es `{"dias": [2, 4], "hora": "19:30", "lugar": "…"}`: los días, de 1, lunes, a
7, en orden y puede no haber ninguno; la hora y el lugar pueden ser nulos. La hora es la de allí.

**Reglas:** lo lleva `leader_user_id`, que está en el grupo con `role = 'leader'`; se cambia con
`poner_quien_lo_lleva` y se vacía si esa persona sale. En uno `closed` no se entra ni se comparte.

## 35. `group_memberships`

```sql
id         UUID PRIMARY KEY
group_id   UUID NOT NULL
user_id    UUID NOT NULL
role       VARCHAR(20) NOT NULL
status     VARCHAR(20) NOT NULL   -- pending | active | left
joined_at  TIMESTAMPTZ NULL
created_at TIMESTAMPTZ NOT NULL
updated_at TIMESTAMPTZ NOT NULL
```

**Restricciones:** `UNIQUE(group_id, user_id)`

**Reglas:** se pide estando en la iglesia y lo acepta quien lidera el grupo o la
iglesia.

## 36. `church_events`

```sql
id                    UUID PRIMARY KEY
church_id             UUID NOT NULL
group_id              UUID NULL
series_id             UUID NULL                  -- lo comparten los de «cada semana»
title                 TEXT NOT NULL
description           TEXT NULL
location              TEXT NULL
starts_at             TIMESTAMPTZ NOT NULL
ends_at               TIMESTAMPTZ NULL
capacity              INTEGER NULL
registration_required BOOLEAN NOT NULL DEFAULT FALSE
status                VARCHAR(20) NOT NULL
created_at            TIMESTAMPTZ NOT NULL
updated_at            TIMESTAMPTZ NOT NULL
deleted_at            TIMESTAMPTZ NULL
```

## 37. `event_registrations`

```sql
id            UUID PRIMARY KEY
event_id      UUID NOT NULL
user_id       UUID NOT NULL
status        VARCHAR(20) NOT NULL
registered_at TIMESTAMPTZ NOT NULL
checked_in_at TIMESTAMPTZ NULL
```

**Restricciones:** `UNIQUE(event_id, user_id)`

**Reglas:** se apunta quien está en la iglesia, y si el evento tiene `capacity` lo cuenta
el servidor con la fila del evento bloqueada. `plazas_libres` dice cuántas quedan, nunca
quién las ocupa. Al salir de la iglesia se anula lo que quede por delante; lo pasado se
queda. En la tabla cada persona ve solo la suya. Quien organiza el evento ve quién se apunta con
`quien_viene`, y la aplicación lo dice antes de hacerlo; quién ha venido se marca con
`marcar_asistencia`. A la semana del evento `quien_viene` ya solo devuelve a quienes vinieron.
`cuantos_vienen` los cuenta.

## 38. `mentor_relationships`

```sql
id             UUID PRIMARY KEY
church_id      UUID NULL
mentor_user_id UUID NOT NULL
mentee_user_id UUID NOT NULL
status         VARCHAR(20) NOT NULL
permissions    JSONB NOT NULL DEFAULT '{}'
started_at     TIMESTAMPTZ NULL
ended_at       TIMESTAMPTZ NULL
created_at     TIMESTAMPTZ NOT NULL
updated_at     TIMESTAMPTZ NOT NULL
invite_id      UUID NULL            -- la invitación de la que nació (0047)
```

**Reglas:** dentro de una iglesia la pide quien será acompañado y la acepta quien
acompaña. Fuera de ella, o si se prefiere, nace de un código que quien acompaña da en
mano y la otra persona acepta (`accompaniment_invites`): siempre dos actos de dos
personas. La termina cualquiera de los dos. Quien acompaña ve solo lo que se le comparte, una copia
cada vez (`prayer_shares`): nunca el diario, la IA ni el memorial. `permissions`
no se consulta: el permiso es cada copia, y se retira retirándola. Lo que cada uno enseña al otro
de un proceso está en `accompaniment_sheets`.

## 39. `notifications`

```sql
id                  UUID PRIMARY KEY
user_id             UUID NOT NULL
notification_type   VARCHAR(40) NOT NULL
generic_title       TEXT NOT NULL
generic_body        TEXT NULL
action_route        TEXT NULL
action_reference_id UUID NULL
scheduled_at        TIMESTAMPTZ NULL
sent_at             TIMESTAMPTZ NULL
read_at             TIMESTAMPTZ NULL
created_at          TIMESTAMPTZ NOT NULL
```

**Reglas:** no incluir contenido espiritual sensible. Las notificaciones
locales privadas se construirán en el dispositivo.

**Índices:** `user_id, read_at` · `user_id, scheduled_at`

## 40. `subscriptions`

```sql
id                              UUID PRIMARY KEY
user_id                         UUID NOT NULL
provider                        VARCHAR(20) NOT NULL
provider_customer_reference     TEXT NULL
provider_subscription_reference TEXT NULL
plan_code                       VARCHAR(30) NOT NULL
status                          VARCHAR(20) NOT NULL
current_period_start            TIMESTAMPTZ NULL
current_period_end              TIMESTAMPTZ NULL
cancel_at_period_end            BOOLEAN NOT NULL DEFAULT FALSE
created_at                      TIMESTAMPTZ NOT NULL
updated_at                      TIMESTAMPTZ NOT NULL
```

**Reglas:** no almacenar datos completos de tarjetas. Verificar suscripciones
mediante servidor. Mantener historial mínimo para auditoría financiera.

## 41. `sync_change_log`

```sql
id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY
user_id     UUID NOT NULL
entity_type VARCHAR(40) NOT NULL
entity_id   UUID NOT NULL
operation   sync_operation NOT NULL
revision    BIGINT NOT NULL
device_id   UUID NULL
changed_at  TIMESTAMPTZ NOT NULL
```

**Reglas:** no incluir contenido privado. Solo registrar identificadores,
operación y revisión. Servirá para sincronización incremental.

**Índices:** `user_id, revision` · `user_id, changed_at`

## 42. `sync_conflicts`

```sql
id                        UUID PRIMARY KEY
user_id                   UUID NOT NULL
entity_type               VARCHAR(40) NOT NULL
entity_id                 UUID NOT NULL
local_version             BIGINT NOT NULL
remote_version            BIGINT NOT NULL
encrypted_local_snapshot  TEXT NULL
encrypted_remote_snapshot TEXT NULL
status                    VARCHAR(20) NOT NULL
resolved_at               TIMESTAMPTZ NULL
created_at                TIMESTAMPTZ NOT NULL
```

**Reglas:** los snapshots deberán permanecer cifrados. El usuario decidirá
cuando no sea posible una fusión segura.

## 43. `audit_events`

```sql
id         UUID PRIMARY KEY
user_id    UUID NULL
device_id  UUID NULL
event_type VARCHAR(50) NOT NULL
severity   VARCHAR(20) NOT NULL
metadata   JSONB NOT NULL DEFAULT '{}'
ip_hash    TEXT NULL
created_at TIMESTAMPTZ NOT NULL
```

**Nunca registrar:** textos de oración, diario, notas, mensajes de IA, claves,
tokens, contraseñas, nombres de archivos privados.

Aplicar retención limitada.

## 44. `account_deletion_requests`

```sql
id            UUID PRIMARY KEY
user_id       UUID NOT NULL
requested_at  TIMESTAMPTZ NOT NULL
scheduled_for TIMESTAMPTZ NOT NULL
cancelled_at  TIMESTAMPTZ NULL
completed_at  TIMESTAMPTZ NULL
status        VARCHAR(20) NOT NULL
```

**Reglas:** permitir periodo de cancelación. Al completarse, eliminar o
anonimizar los datos según obligaciones legales. El contenido privado deberá
eliminarse permanentemente.

## 45. `agenda_items`

Las citas y las tareas de la persona. No estaba en la primera versión de este
documento: había hábitos y recordatorios, pero ningún sitio para «Café con Marta el
jueves a las 5».

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
encrypted_payload       TEXT NOT NULL
encryption_version      SMALLINT NOT NULL
key_id                  UUID NOT NULL
nonce                   TEXT NOT NULL
content_hash            TEXT NULL
completed_at            TIMESTAMPTZ NULL
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
sync_revision           BIGINT NOT NULL DEFAULT 0
```

**Reglas:**

- **El día y la hora van cifrados**, a diferencia de otras tablas. El servidor no los
  necesita, porque avisa el teléfono, y un calendario sin títulos sigue contando la
  vida de alguien.
- También va cifrado si es cita o tarea, cómo se repite, qué días se ha saltado y, de
  una tarea que se repite, cuáles se ha hecho.
- Y lo que sirve para organizarse: de qué es (ministerio, familia, personal o trabajo), si es un
  tiempo apartado y para qué, cuánto se tarda en llegar, cuánto corre y cuánto lleva una tarea, a
  qué otras espera, y qué predicación prepara. Que alguien aparte tiempo para su familia, o que no
  lo haga, no lo sabe el servidor.
- De una tarea que salió de un plan de lectura, también qué día de qué plan (`accionDe`). Con eso la
  que se marca en la Agenda queda hecha en el plan, y al revés. Si el plan se deja o se borra, la tarea
  sigue: es de la persona.
- `completed_at` es el único dato suelto. Permite marcar una tarea en un teléfono
  mientras se corrige en otro sin tener que elegir entre las dos versiones.
- Lo que la agenda enseña de otros módulos no se guarda aquí.
- Solo la lee su dueño. No hay política para nadie más.
- Un acuerdo de una reunión es una tarea: de cuál salió y a quién se le encargó van
  dentro de lo cifrado.

## 46. `encounters`

Lo de una vez con alguien: los puntos por tratar y lo que se habló. De una reunión que se
repite hay uno por cada día.

```sql
id                      UUID PRIMARY KEY
user_id                 UUID NOT NULL
encrypted_payload       TEXT NOT NULL
encryption_version      SMALLINT NOT NULL
key_id                  UUID NOT NULL
nonce                   TEXT NOT NULL
content_hash            TEXT NULL
created_at              TIMESTAMPTZ NOT NULL
updated_at              TIMESTAMPTZ NOT NULL
deleted_at              TIMESTAMPTZ NULL
version                 BIGINT NOT NULL DEFAULT 1
last_modified_device_id UUID NULL
sync_revision           BIGINT NOT NULL DEFAULT 0
```

**Reglas** (de esta y de las dos siguientes, que tienen los mismos campos):

- **Nada suelto.** Ni el día, ni la cita de la que es, ni con quién. El servidor solo sabe
  cuántas filas hay. Quien se nombra aquí es otra persona, que no ha aceptado nada.
- Se cifran con la clave de la agenda y solo las lee su dueño.
- El identificador de lo que es «de tal día» sale de un código con clave (HMAC), no de
  una huella: con la huella bastaría probar todos los días de un año.

## 47. `people`

A quién acompaña una persona: nombre, notas y cumpleaños, con el día y el mes y sin el
año. Sus citas, sus tareas y sus oraciones no se guardan aquí ni se enlazan: se buscan en
el teléfono por su nombre.

## 48. `teachings`

Lo que prepara para predicar o enseñar, y las ilustraciones sueltas que guarda para cuando le
hagan falta. Es distinto de `sermons`, que publica una iglesia, y de `sermon_notes`, que son las
notas de quien escucha.

Dentro del sobre: `clase` (`predicacion`, `ensenanza` o `ilustracion`), título, día, hora, aviso,
lugar, serie, minutos, pasajes, estudio (respuestas y apuntes), idea, propósito, bosquejo por
bloques, pasos con su día, ensayos y las veces que se dio. Al usarla otra vez se
lleva las veces anteriores, señaladas con `deAntes`: son su historia, y esta aún no se ha dado.

**Reglas:** en claro no va ni de qué clase es. Lo que se guardó antes de que hubiera bloques lleva
su bosquejo de una pieza, y se lee igual. Un bloque que no se entiende no se abre y se dice: nunca
se da por vacío. Un bosquejo lleva hasta 120.000 letras, más de dos horas hablando: lo que no cabe se
queda en la pantalla y se dice, y lo que cabe se guarda. Cada parada se guarda sobre lo que haya en ese momento, y lo que una versión
anterior de la aplicación no conoce se conserva.

## 49. `assistant_usage`

Cuántas veces ha preguntado hoy alguien al asistente, para que el tope diario lo cuente
el servidor y no el teléfono. Una fila por persona: `user_id`, `usage_date` y
`request_count`. Nada más: ni qué se preguntó, ni a qué hora, ni otros días. Desde la
aplicación no se lee ni se escribe; la escribe `fn_contar_consulta_ia`.

## 50. `ai_response_reports`

Avisos de una respuesta del Acompañante que no está bien.

```sql
id              UUID PRIMARY KEY
user_id         UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL
reason          VARCHAR(20) NOT NULL
prompt_version  SMALLINT NULL
created_at      TIMESTAMPTZ NOT NULL
reviewed_at     TIMESTAMPTZ NULL
```

**Reglas:** nunca el texto, ni el de la respuesta ni el de la pregunta. `reason` es
`offensive`, `harmful`, `false`, `speaks_for_god` u `other`. Se avisa con la función
`avisar_de_una_respuesta`, veinte veces por persona y día como mucho; desde la aplicación no
se lee. Se revisan desde el panel, y un año después de revisados se borran.

## 51. `group_readings`

Leer la Biblia en grupo (Documento 8): qué se lee, desde cuándo y con quién. De la migración
0038, como las cinco siguientes. Va **en claro**, igual que un evento. El plan de cada persona
sigue cifrado en `user_reading_plans`.

```sql
id                    UUID PRIMARY KEY            -- lo pone el teléfono
church_id             UUID NULL REFERENCES churches(id) ON DELETE CASCADE -- vacío: sin iglesia (0050)
group_id              UUID NULL REFERENCES church_groups(id) ON DELETE CASCADE
audience              VARCHAR(20) NOT NULL        -- group | church | invited
organizer_user_id     UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL
title                 TEXT NOT NULL               -- 1 a 80 letras
title_author_user_id  UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL
readings              TEXT[] NOT NULL             -- 1 a 1189, cada una «GEN 1-3|MAT 1»
starts_on             DATE NOT NULL
weekdays              SMALLINT[] NOT NULL         -- 1 lunes … 7 domingo
pauses                JSONB NOT NULL DEFAULT '[]' -- [{desde, hasta}], 12 como mucho
join_code             VARCHAR(8) NULL UNIQUE      -- solo con invitación
status                VARCHAR(20) NOT NULL        -- active | finished
guide_number          SMALLINT NULL               -- cuál de los que trae la aplicación (0049)
created_at, updated_at, finished_at, deleted_at
```

De un plan guiado se guarda su número y sus capítulos, nunca lo que dice: una versión que no lo
conozca sigue pudiendo leer con el grupo.

**Reglas:** la ficha la ve quien participa, las personas del grupo o de la iglesia a las que se
ofrece, y quien lidera la iglesia, que puede retirarla. `join_code` y `title_author_user_id` no
se leen en la tabla: el código se lo da a quien participa la función `lecturas_en_grupo`, y
quién escribió el título solo sirve para saber de quién es un aviso. Las lecturas no cambian
después de creada. Diez en marcha por persona, y quinientas personas en cada una. En una de toda
la iglesia, `organizer_user_id` es siempre alguien que la lidera: si dentro no hay nadie, va vacío
y la lectura sigue en marcha (0044).

**Sin iglesia (0050).** `church_id` vacío, y entonces `audience` solo puede ser `invited`. La ven quienes
participan y quien tiene el código; no hay nadie que la lidere ni que la retire, así que quien organiza
puede sacar a alguien (`sacar_de_lectura`), que además cambia el código. Treinta personas. Se piden
aparte, con `lecturas_sin_iglesia`, porque una versión anterior de la aplicación no sabría leerlas. El
código no lleva a quien ha dejado de recibir de alguien de dentro, ni al revés.

## 52. `group_reading_members`

Quién participa: `reading_id`, `user_id`, `joined_at`, `left_at` y `shares_progress`, falso si
no se dice otra cosa. Sin iglesia, también `display_name`: cómo quiere cada quien que le vean, de 1 a 80
letras y en claro, como el nombre que se tiene en una iglesia; se borra al salir (0050). **Solo la lee
quien participa. Quien lidera la iglesia, tampoco.** Que
alguien no comparta su avance no lo sabe nadie más.

## 53. `group_reading_marks`

Qué ha leído quien ha querido compartirlo: `reading_id`, `user_id`, `reading_number`, `read_on`
y `cheer`, un ánimo de una lista cerrada (`amen`, `did_me_good`, `thanks_for_reading`,
`praying_for_group`). Dejar de compartir **las borra**, no las esconde. No hay forma de pedir
quién falta.

## 54. `group_reading_thoughts`

Lo que alguien se lleva de una lectura, con la misma forma que `prayer_shares`: una copia
sellada en el teléfono para cada persona que participa, también para quien lo escribe.

```sql
id                        UUID PRIMARY KEY
reading_id                UUID NOT NULL REFERENCES group_readings(id) ON DELETE CASCADE
reading_number            INTEGER NOT NULL
author_user_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
recipient_user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
encrypted_shared_payload  TEXT NOT NULL
encrypted_content_key     TEXT NOT NULL
nonce                     TEXT NOT NULL
created_at                TIMESTAMPTZ NOT NULL
revoked_at                TIMESTAMPTZ NULL

UNIQUE(reading_id, reading_number, author_user_id, recipient_user_id)
```

**Reglas:** cada cual lee solo su copia, y solo mientras las dos personas participan, quien la
escribió puede compartir y no se ha dejado de recibir de ella. Al retirarla se borra lo que
lleva dentro, y la fila a los treinta días. El sobre va atado a la lectura, al número y a quien
lo escribió: movido de sitio, no abre. Se escribe hasta dos semanas más allá de donde va el grupo,
y un día por los husos: de una más lejana el servidor contesta `PT425`.

## 55. `hidden_reading_thoughts`

`user_id` y `thought_id`: pensamientos que alguien ha quitado de su lista. Como
`hidden_prayer_shares`, solo lo sabe quien lo hace.

## 56. `reading_code_attempts`

Los dos topes diarios de la lectura en grupo, en UTC. Una fila por persona: `user_id`,
`attempt_date`, `failed_count` y `sent_count`. No la lee nadie, y se borra al día siguiente.

- `failed_count`: cuántos códigos de invitación que no existen ha probado hoy, para que no se
  puedan buscar a ciegas. Veinte. Nunca qué códigos.
- `sent_count` (0044): cuántas veces ha enviado lo que se lleva, contando las correcciones, para que
  una sola cuenta no llene la tabla de copias. Sesenta. Nunca de qué lectura.

**Al irse.** Salir de la lectura, del grupo o de la iglesia, y pedir la eliminación de la
cuenta, borran las marcas de esa persona, retiran sus pensamientos y los que había recibido, y
pasan la organización a quien más tiempo lleva. En una de toda la iglesia, solo a quien la lidere,
y también al dejar ese encargo (`church_memberships_lecturas`). Si no queda nadie, se cierra. Se
escribe siempre con funciones del servidor.

## 57. `goals`

Lo que alguien se propone y cuánto quiere hacerlo: «Leer la Biblia cuatro días por semana»,
«Terminar el plan de Juan». Los mismos campos que `encounters`, y ninguno suelto.

**Reglas:**

- **Todo va cifrado**: de qué clase es, de qué hábito, plan o predicación, cuánto, por qué la
  quiere, lo que apunta a mano, si la ha cumplido y en qué recuerdo la guardó. Una columna con la
  clase diría qué le cuesta a cada cual; otra con el día en que se cumplió, si lo consigue.
- **Cuánto lleva no se guarda.** Se cuenta en el teléfono con lo que hay en los demás módulos. Ni
  rachas ni porcentajes: no hay de dónde sacarlos.
- Lo apuntado a mano va dentro de la meta, y no en una tabla de marcas: una fila por cada vez,
  con su `created_at`, sería un registro de cuándo hace cada cosa.
- Se cifra con la clave de los hábitos y solo la lee su dueño.

## 58. `completed_account_deletions`

`request_id` y `completed_at`: prueba de que una eliminación se ejecutó, y nunca de quién era la
cuenta. No la lee nadie. El teléfono de quien la pidió, ya sin sesión, pregunta por la suya con una
función.

## 59. `purged_records`

Lo que ha desaparecido de la papelera, para que los demás dispositivos de la misma persona quiten
su copia: `user_id`, `entity_type`, `entity_id`, `revision` y `purged_at`. Nunca qué decía. Solo la
lee su dueño, y se va con su cuenta.

---

## 60. `daily_usage`

Cuánto lleva hoy cada persona de lo que tiene un tope, para que una sola cuenta no gaste lo de
todas. Una fila por persona y cosa: `user_id`, `kind`, `usage_date` y `amount`.

`kind` es `biblia` (consultas a API.Bible), `codigo` (códigos de iglesia probados) o `escrito`
(bytes guardados). Nada más: ni qué se leía, ni qué se escribió, ni a qué hora, ni otros días.
Desde la aplicación no se lee ni se escribe.

Todo texto que la aplicación escribe en una tabla lleva su tope de tamaño, en bytes de lo
cifrado: 2 MB el contenido, 3 MB cada versión de un conflicto, 200 KB la ficha de un archivo con su
miniatura y 4 KB lo demás (0045).

## 61. `agenda_plans`

Cómo organiza alguien su tiempo (0046): con qué horas cuenta cada día y cuál descansa, las semanas
que ha preparado, lo que más le importa de un día y cómo quiere que le acompañe Inicio (para qué lo
quiere, los pasos de su camino, su ritmo, sus accesos y lo que apunta de un toque). Y su foto de perfil. Los mismos campos que
`encounters`, y ninguno suelto.

**Reglas:**

- **Una tabla para las cinco cosas, y cuál es cada fila va cifrado.** Una columna con la clase
  diría quién prepara su semana y quién no; otra con el día, cuáles.
- Lo de Inicio va aquí y no en `user_settings`, que va en claro: diría quién lidera a otros y quién no.
  Al juntar dos teléfonos no se pregunta: son ajustes, y no hay nada escrito que perder.
- La foto de perfil es un JPEG cuadrado de 256 puntos como mucho, sin lo que la cámara escribió
  dentro. **Solo la ve su dueño**: ni su iglesia, ni quien le acompaña, ni a quienes acompaña. Está
  aquí porque ya va cifrada entera y hay una sola, sin necesitar otra tabla. Si se pone una distinta
  en cada teléfono, se pregunta enseñando las dos; si en uno se quitó, se queda la que hay. En la
  copia que alguien se lleva va como un archivo aparte.
- El identificador sale de un código con clave, como el de `encounters`: dos teléfonos sin conexión
  hablan de la misma semana, y sin la clave no se sabe de cuál.
- Las citas y las tareas que salen de preparar la semana son de `agenda_items`. Aquí no se copian.
- Si dos teléfonos lo cambian a la vez, se junta en el teléfono lo que se puede juntar.
- Se cifra con la clave de la agenda y solo la lee su dueño.

## 62. `accompaniment_records`

Los procesos de las personas a las que alguien acompaña, y el suyo propio si alguien le acompaña a
él (0047). Los mismos campos que `encounters`, y ninguno suelto.

Cada fila es una de estas cosas, y cuál es **va cifrado**:

| Clase | Qué guarda |
| --- | --- |
| `proceso` | Desde cuándo, punto de partida, por qué etapas ha pasado, objetivos, temas y cómo terminó |
| `avance` | Algo que pasó un día: un paso, una decisión, una respuesta de Dios o un momento difícil |
| `nota` | Una nota protegida. **Lo que dice va en otro sobre dentro del suyo**, que solo se abre al identificarse |
| `vinculo` | Con qué invitación o acompañamiento participa la persona, y qué se le enseña |
| `atencion` | Que ahora necesita más, por qué y hasta cuándo |
| `mio` | El proceso propio de quien es acompañado: lo que contesta, propone y cuenta |

**Reglas:**

- Son cosas de otra persona, que quizá no sabe que existe la aplicación. Una columna con la clase
  diría quién guarda notas delicadas de alguien, y cuántas.
- **Solo la lee su dueño.** Ni su iglesia, ni su pastor, ni la persona de quien habla: ella ve la
  hoja que se le manda, y nada más.
- Las etapas son nombres, sin número ni orden que medir. No se guarda ninguna puntuación.
- Los compromisos, las citas y las charlas son de `agenda_items` y `encounters`. Aquí no se copian.
- Menos los avances y las notas, el identificador sale de un código con clave: dos teléfonos sin
  conexión hablan del mismo proceso. Si lo cambian a la vez, se junta en el teléfono.
- Al quitar a la persona se va con ella a la papelera, y con ella vuelve.
- Una nota protegida no sale en la búsqueda, ni en Inicio, ni en los avisos, ni se comparte.

## 63. `accompaniment_invites`

Un código para que la persona participe en lo suyo desde su aplicación: `id`, `mentor_user_id`,
`mentor_name`, `code_hash`, `created_at`, `expires_at` y `used_by`.

- Ocho letras, una sola vez y siete días. Lo hace el teléfono y el servidor guarda su resumen.
- No la lee nadie: se pregunta por un código concreto. Los intentos se cuentan (`daily_usage`).
- El nombre se borra en cuanto alguien la acepta. Quien dejó de recibir de alguien no puede volver
  a él con un código: para quien pregunta, no existe.

## 64. `accompaniment_sheets`

Lo que cada una de las dos personas enseña a la otra: `relationship_id`, `author_user_id`, el sobre
sellado (`encrypted_payload`, `ephemeral_public_key`, `nonce`) y `content_hash`.

- **Una hoja por lado, que solo escribe quien es su autor** y se reemplaza entera. No hay nada que
  los dos puedan cambiar a la vez.
- Va sellada para quien la lee, como una oración compartida. El servidor sabe que dos cuentas
  tienen un acompañamiento y cuándo cambió cada hoja, y no lo que dicen.
- Al terminar, por cualquiera de los dos lados, se borran las dos en ese momento.
- Si quien acompaña cierra el proceso, lo termina el teléfono de quien es acompañado, 30 días
  después de verlo. La pausa y quitar a la persona de la lista retiran la hoja propia.
- Quien acompaña enseña los objetivos, y la etapa, la próxima cita y los encargos solo si quiere.
  Quien es acompañado, lo que contesta y propone, y los avances que decida uno a uno. Nunca las
  notas, los avances ni el balance de quien acompaña.

## 65. `finance_records`

Las finanzas de cada persona (0048): dónde está el dinero, lo que entra y sale, los pagos que se
repiten, el presupuesto, las deudas y lo que se ahorra. Los mismos campos que `encounters`, y ninguno
suelto.

Cada fila es una de estas cosas, y cuál es **va cifrado**:

| Clase | Qué guarda |
| --- | --- |
| `cuenta` | Nombre, de qué tipo es, moneda, lo que había el día que se empezó y las veces que se cuadró |
| `movimiento` | Un ingreso, un gasto, un traspaso o un arreglo: cuánto, qué día, de qué es, de qué cuenta, con quién, etiquetas, nota y los últimos veinte cambios |
| `fijo` | Algo que toca cada tanto: cuánto suele ser, cuándo, con cuánta antelación avisar y qué veces se dejaron pasar |
| `presupuesto` | Lo que se piensa para un mes, por categorías, con lo de ahorrar y lo de dar |
| `deuda` | A quién, cuánto era, cuánto queda, interés, cuota y cuántas |
| `ahorro` | Para qué, cuánto hace falta, para cuándo, cuánto se quiere apartar y en qué cuenta |
| `ajustes` | Moneda, categorías propias o quitadas, si se pide identificarse, si se tapan las cifras y qué temas de mayordomía se leyeron |

**Reglas:**

- **Una columna con la clase diría quién tiene deudas y cuántas; una de categoría, quién diezma.** El
  servidor no necesita saber nada de esto: las cuentas las hace el teléfono, y avisa el teléfono.
- **Solo la lee su dueño.** No hay política para el liderazgo ni debe añadirse ninguna: cuánto diezma,
  ofrenda o dona alguien es suyo. Tampoco una suma, ni un «sí o no».
- **Una fila por movimiento, y no una hoja por mes.** Uno apuntado en cada teléfono son dos apuntes y
  no un desacuerdo.
- **El saldo no se guarda: se calcula.** Guardarlo sería tener dos verdades, y dos teléfonos a la vez
  las harían distintas. Sale de lo que había al empezar y de lo apuntado desde ese día.
- Un traspaso entre cuentas propias es una sola fila, y no cuenta como ingreso ni como gasto.
- Las cantidades son enteros en la unidad más pequeña de su moneda. Monedas distintas nunca se suman.
- El identificador del presupuesto de un mes, el de los ajustes y el de cada vez que se paga algo salen
  de un código con clave: pagar el mismo recibo en dos teléfonos sin conexión lo apunta una sola vez.
- Todo lleva `espacio`, que hoy es siempre `personal`. Está desde el primer día para que lo de una
  familia o un negocio no se mezcle nunca con lo propio.
- Los ajustes y los presupuestos no van sueltos a la papelera. Lo demás, sí, y vuelve con sus recibos.

## 66. `group_reading_goals`

Lo que quien organiza propone al grupo para una semana, en vez de lo que trae el plan (0049):
`reading_id`, `week` desde 1, `goal` (1 a 200 letras), `author_user_id`, `created_at`, `updated_at`,
`deleted_at`. Uno por semana. Solo están los que se cambian.

**Reglas:** va en claro, como el título, porque es del grupo y no de una persona. **Solo lo lee quien
participa: ni la iglesia ni quien la lidera.** Quién lo escribió no se puede leer, y sirve para saber de
quién es un aviso (`abuse_reports`, con `group_goal`). Quitarlo deja la fila treinta días, o hasta que
se mire el aviso. Una semana son siete lecturas en un plan guiado y, en los demás, las que se leen en
una semana: la misma cuenta en el servidor y en `planes/models/guia.ts`, que cambian juntas.

## 67. `group_reading_goal_marks`

Quién ha dicho que cumplió el objetivo de una semana (0049): `reading_id`, `user_id` y `week`, sin
fecha. Se guarda solo si se comparte el avance, y **se borra al dejar de compartirlo o al salir**. De
quien no aparece no se sabe si no lo hizo, no lo dijo o no lo comparte. A quien no recibe de una persona
no se le enseña.

## Relaciones principales

**Un usuario tiene:** un perfil, una configuración, muchos dispositivos, muchos
hábitos, muchos registros de hábitos, muchas oraciones, muchas entradas del
diario, muchos memoriales, muchas citas y tareas, muchos movimientos de dinero, muchas notas bíblicas, muchas conversaciones con IA,
muchas pertenencias a iglesias o grupos.

**Una oración puede tener:** muchas actualizaciones, muchos archivos, varios
destinatarios autorizados, un memorial opcional.

**Una entrada del diario puede tener:** muchos archivos, etiquetas cifradas,
una referencia en Biblioteca de Vida.

**Un sermón puede tener:** muchas notas personales, muchas acciones prácticas.

**Una iglesia puede tener:** muchos miembros, muchos grupos, muchos eventos,
muchos sermones, muchas lecturas en grupo.

**Una persona de la agenda puede tener:** varios procesos, uno detrás de otro, avances, notas
protegidas y, si participa, un acompañamiento con otra cuenta.

**Un acompañamiento tiene:** dos personas y, mientras dura, una hoja de cada una.

**Una lectura en grupo tiene:** quienes participan, lo que cada cual ha querido compartir de su
avance y sus pensamientos sellados.

## Row Level Security

**Datos personales:** el usuario solo podrá seleccionar, crear, modificar o
eliminar registros cuyo `user_id` coincida con `auth.uid()`.

**Datos compartidos:** el usuario podrá acceder únicamente cuando exista un
permiso activo y no revocado.

**Iglesias:** los permisos se calcularán según membresía activa, rol, propiedad
del recurso y permiso específico.

> **Nunca utilizar una política general que permita a líderes o administradores
> leer contenido privado.**

## Reglas de validación

1. Ningún `user_id` podrá ser nulo en contenido personal.
2. Las referencias deberán usar claves foráneas.
3. Los valores enumerados deberán validarse.
4. Las fechas finales no podrán ser anteriores a las iniciales.
5. Los límites de caracteres deberán aplicarse antes del cifrado.
6. Los archivos deberán validar tamaño y tipo.
7. Los identificadores enviados por el cliente nunca serán confiables sin
   verificar propiedad.
8. Las operaciones sensibles deberán ejecutarse en transacciones.

## Índices

Crear índices para: claves foráneas, `user_id`, `updated_at`, `deleted_at`,
estados utilizados frecuentemente, fechas de recordatorio, revisiones de
sincronización, relaciones entre contenidos.

No crear índices innecesarios sobre contenido cifrado.

## Búsqueda

El servidor no realizará búsquedas semánticas sobre contenido privado cifrado.

La búsqueda de la agenda, el diario, oraciones, memorial y Biblioteca de Vida se
realizará **localmente** mediante un índice cifrado o protegido.

Ese índice **solo existe en memoria**: se hace al abrir la búsqueda y se olvida al
cerrarla. Guardarlo sería tener otra copia de todo lo escrito. Lo que está en el
Arca queda fuera, sin abrirlo.

El de la Biblioteca de Vida sí se guarda, para no abrir miles de textos cada vez que se entra:
de cada uno, qué temas y qué pasajes se reconocieron, y ninguna palabra suya. Va cifrado con la
clave de la Biblioteca, no sale del teléfono y se rehace si falta.

La búsqueda bíblica y de contenidos públicos podrá realizarse en PostgreSQL.

- Con una traducción descargada, las palabras se buscan en el teléfono.
- Sin ella hay que enviarlas. Se hace solo si la persona lo pide, para esas
  palabras y no para las que escriba después, y en el cuerpo de la petición: las
  direcciones se quedan en los registros de acceso.
- Los planes y los sermones publicados se buscan en el teléfono, entre los que ya
  se han bajado para enseñarlos.

En los dos sitios valen las mismas reglas: sin tildes ni mayúsculas, por el
principio de cada palabra, y tienen que estar todas.

No enviar el contenido privado completo al servidor para buscarlo.

## Retención de datos

| Elemento | Retención |
| --- | --- |
| Papelera personal | 30 días por defecto |
| Logs técnicos | Periodo limitado definido por la política de privacidad |
| Copias de seguridad | Rotación programada |
| Datos de cuenta eliminada | Eliminar o anonimizar según obligaciones legales |
| Contenido privado | Eliminar permanentemente tras finalizar el periodo de recuperación |

## Migraciones

Toda modificación del esquema deberá realizarse mediante migraciones
versionadas. Cada migración deberá incluir: cambio hacia adelante, estrategia
de reversión cuando sea posible, validación, compatibilidad con aplicaciones
antiguas, prueba en desarrollo, prueba en staging.

**Nunca modificar manualmente producción sin migración.**

## Entornos

Separar completamente: Desarrollo · Pruebas · Staging · Producción

Nunca utilizar datos reales de producción en desarrollo. Nunca copiar contenido
privado de usuarios a entornos de prueba.

## Datos de prueba

Utilizar únicamente información ficticia. Nunca utilizar diarios reales,
oraciones reales, conversaciones reales ni correos personales sin autorización.

## Criterios de aceptación

El modelo de datos se considerará aprobado cuando:

1. Todas las tablas tengan propósito definido.
2. Todas las relaciones estén documentadas.
3. Todas las tablas personales tengan RLS.
4. Ningún contenido privado quede abierto en el servidor.
5. Las claves de cifrado no estén almacenadas en texto plano.
6. La sincronización entre dispositivos pueda realizarse mediante revisiones.
7. La eliminación y restauración estén definidas.
8. Los índices críticos estén creados.
9. Las migraciones se ejecuten correctamente.
10. Las pruebas de aislamiento entre usuarios sean satisfactorias.
11. Un usuario no pueda acceder a registros de otro usuario.
12. Una iglesia no pueda leer el contenido espiritual privado de sus miembros.
13. Los archivos privados no tengan acceso público.
14. El cambio de dispositivo permita restaurar los datos cifrados.
15. La eliminación de cuenta borre correctamente el contenido correspondiente.
