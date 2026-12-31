---
name: qfaith-offline-sync
description: >-
  Arquitectura offline-first y sincronización de QFaith: base local cifrada,
  cola de cambios, orden de sincronización, revisiones incrementales, los seis
  estados de un registro, resolución de conflictos sin sobrescribir, borrado en
  dos fases, respaldos cifrados y restauración en un dispositivo nuevo. Úsala
  SIEMPRE que trabajes en persistencia local o en el servicio de
  sincronización, y cuando escribas cualquier operación de crear, editar o
  borrar que deba funcionar sin conexión. Actívala si se menciona offline, sin
  conexión, sincronizar, sync, cola, conflicto, restaurar, respaldo, backup o
  migrar de dispositivo en QFaith.
---

# Offline y sincronización

Fuente: [Documento 7](docs/master-prompt/07-offline-y-sincronizacion.md).

## Quién decide qué

| | |
| --- | --- |
| **Opus diseña** | El protocolo de sincronización, el esquema de revisiones, la estrategia de resolución de conflictos, el formato de respaldo y el flujo de restauración |
| **Sonnet implementa** | El servicio de sync, la cola, la persistencia local, la interfaz de conflictos y todas las pruebas offline |
| **Haiku** | Nada de esta área |

Escala a Opus si la tarea te lleva a cambiar el orden de sincronización, la
semántica de `version`/`sync_revision`, o a resolver conflictos sin preguntar
al usuario.

**Skills relacionadas:** `qfaith-datos` (campos de sincronización) y
`qfaith-seguridad` (la base local va cifrada).

## Regla principal

**El usuario nunca debe notar si tiene conexión o no.**

Toda acción se ejecuta primero en local. La nube solo sirve para sincronizar y
respaldar. Nada bloquea la interfaz esperando la red.

## Qué funciona sin Internet

Biblia descargada · devocionales descargados · diario · notas · oraciones ·
memorial · hábitos · perfil · configuración · planes descargados · versículos
favoritos · notas de sermones · Biblioteca de Vida.

## Qué requiere Internet

Login inicial · recuperación de cuenta · sincronización · descarga de contenido
nuevo · actualización de planes · IA · contenido enviado por la iglesia.

Cuando falta conexión para uno de estos, se informa de esa función concreta y
**el resto de la app sigue funcionando con normalidad**.

## Base local

Toda información importante tiene copia local. **La base local está cifrada.**
Nunca almacenar datos privados sin protección, ni siquiera "temporalmente".

La cifra entera SQLCipher, con una clave por teléfono (`shared/database/baseCifrada.ts` y
`keys/claveDeLaBase.ts`). Se abre **solo** con `crearEjecutorExpo`: otra conexión que no diga
la clave no lee nada, y una segunda base iría en claro. Si no se abre, nunca se borra ni se
empieza otra por cuenta propia: lo cuenta `PantallaSinBase`, y decide la persona.

### Descargas

El contenido público que se necesita sin red —hoy, los planes de lectura que se
siguen— va en la tabla local `descargas`, no en `registros`: no es de la persona,
no tiene versiones y no se sube. También se cifra, porque haberlo bajado dice qué
está leyendo alguien. Una copia que no se abre cuenta como que no está.

De la Biblia se guarda además, sin descargarla, **qué traducciones y qué libros había la última
vez** (`bible_catalog`): con la red lenta la portada sale al momento, y sin red no se queda en
blanco. Es solo la lista, nunca texto.

La pantalla lee siempre la copia. La red solo la trae o la pone al día
(`traerPlanes`), y de fondo respeta «solo con wifi» y la copia en la nube
(`usePuedeSincronizar`).

### Borradores

Lo que se está escribiendo y aún no se ha guardado se copia **cifrado** en la
base local (`modules/borradores`). Un formulario largo nuevo usa
`FormularioAbierto` + `useFormulario`, nunca un guardado propio.

- **No se sube**, no llega a otros dispositivos ni sale en la exportación.
- Solo lo borra una decisión de la persona: guardar, eliminar o salir sin
  guardar. Que la pantalla desaparezca no es una decisión.
- Al recuperarlo sobre algo que cambió mientras tanto, se combina campo a campo
  y se avisa si los dos tocaron lo mismo.
- Inicio dice que hay algo a medias, nunca qué.
- La clave dice de qué es: el registro, el día o el capítulo. Lo de ayer no puede
  aparecer en lo de hoy.
- Se ve aunque ya no se pueda guardar —un plan retirado, algo que no se abre— y
  aunque falte la red.

## Cola de cambios

Toda modificación hecha sin conexión entra en una cola local y se envía
automáticamente al recuperar red.

### Orden de sincronización — estricto

1. Eliminar registros pendientes
2. Actualizar registros existentes
3. Crear nuevos registros
4. Descargar cambios del servidor

### Cuándo se sincroniza

Al abrir la app · al volver a ella · al recuperar Internet · periódicamente ·
antes de cerrar sesión · después de restaurar un respaldo. Si falla o queda algo por
subir, se reintenta a los 15 s y doblando (`ritmoDeRondas`).

Siempre en segundo plano, automática, silenciosa e incremental.

## Control de versiones

Cada registro sincronizable lleva:

`version` · `updated_at` · `device_id` (`last_modified_device_id`) ·
`sync_status` · `checksum`

`sync_change_log` guarda la revisión incremental por usuario: `entity_type`,
`entity_id`, `operation`, `revision`, `device_id`, `changed_at`. **Nunca
contenido privado** — solo identificadores.

La sincronización incremental se hace pidiendo cambios con `revision >` la
última conocida.

**Las revisiones salen en orden** (migración 0033). Cada persona tiene un turno:
una revisión no se ve hasta que se ven todas las anteriores. Sin eso, un teléfono
que pregunta mientras otro escribe pasaría de largo un cambio y no lo pediría
nunca más.

### La marca de lo que se abrió

Un formulario puede estar abierto un buen rato, y mientras tanto llegar otra
versión. Al guardar se dice sobre cuál se escribía, o lo que llegó se pisa sin que
nadie lo sepa.

1. El borrador del módulo extiende `ConMarca` y el hook que guarda se tipa con
   `DesdeFormulario<…>` (`@shared/database/tipos`): sin la marca no compila.
2. `FormularioAbierto` da la `marca`; el contenedor la entrega y el repositorio la
   pasa a `motor.registrarCambioLocal({ …, marca })` **sin mirarla**.
3. `undefined` es «no viene de un formulario» (marcar una casilla, un favorito);
   `null` es «al abrir no había nada».
4. Cada formulario nuevo añade su fila en
   `modules/borradores/__tests__/formulariosDePrueba.ts`.

### Lo que esta versión no entiende

Un teléfono sin actualizar puede corregir algo escrito por otro más nuevo. Lo que no
conoce **se conserva**, no se borra: se cifra con `cifrarConservando`
(`shared/services/contenido/conservar.ts`), y los datos en claro de lista cerrada
pasan por `conservando`. Un campo opcional que se quita se dice con `null`: si solo
falta, se entiende que esta versión no lo conoce y vuelve el de antes.

## Estados de un registro

Nuevo · Modificado · Sincronizado · Pendiente · Eliminado · En conflicto

## Conflictos

Si dos dispositivos modifican el mismo elemento:

1. Intentar combinar los cambios automáticamente.
2. Si no es posible: mostrar ambas versiones y **dejar decidir al usuario**.

> **Nunca sobrescribir información silenciosamente.** No hay "last write wins"
> en este producto.

**Lo que no se escribe no se pregunta.** Qué capítulos van marcados o si ya está en el
Memorial queda fuera de la huella (`loQueNadieEscribe`), y quien conoce el contenido le
dice al motor cómo juntar las dos versiones: `juntarSobre`, con un juntador por tipo
(`planes/use-cases/juntarLoApuntado.ts`). Quien monte un motor en una prueba con planes
se los tiene que dar, como `sincronizacionDePrueba.ts`.

**Una versión en blanco no es una de las dos partes.** Un juntador puede decir además
`sinNadaEscrito`: sin base común, si una de las dos no lleva nada escrito el motor la usa
de base (`deLaHojaEnBlanco`, en `fusion.ts`) y no pregunta. Hace falta en todo tipo cuyo
registro se pueda crear sin escribir, como un día de lectura al marcar un capítulo.

Los conflictos se registran en `sync_conflicts` con
`encrypted_local_snapshot` y `encrypted_remote_snapshot` — **cifrados**.

**Solo se decide sobre lo que se ha visto.** Mientras alguien elige puede llegar otra
versión del otro teléfono. `resolverConflicto` pide la `versionRemota` que se enseñó y
devuelve `false`, sin tocar nada, si ya es otra: la pantalla se la enseña y vuelve a
preguntar.

## Borrado

1. Marcar como eliminado (`deleted_at`).
2. Sincronizar la marca.
3. Eliminar definitivamente cuando todos los dispositivos estén sincronizados
   y pase el periodo de papelera (30 días).

### Lo que vuelve después de purgado

Un teléfono puede pasar más de un mes sin conexión, escribiendo en algo que otro borró y
que el servidor ya ha purgado. Lo escrito no se pierde: vuelve a subir como nuevo
(`comoSiNuncaHubieraSubido`).

- **Vuelve entero**, con lo que colgaba de él y sus archivos (`devolverLoSuyo`). Un tipo
  nuevo del que cuelguen otros lo dice en `referencias`; uno que lleve archivos, en
  `TIPO_DEL_DUENO`.
- **Vuelve a la versión 1.** Por eso cada escritura lleva también la revisión de la que
  parte (`revisionBase`): la versión sola casaría con la de un teléfono atrasado.
- Con `revisionRemota` 0, **el servidor no lo ha tenido nunca**, aunque conste
  «sincronizado»: es lo que se borró antes de subirlo. No es base de nada, y lo que
  llegue con su mismo identificador no lo sustituye sin preguntar.

## Respaldos

Automáticos, **cifrados** e incrementales. Nunca bloquean la aplicación. Nunca
existe una copia sin cifrar.

## Cambio de dispositivo

1. Instalar
2. Iniciar sesión
3. Verificar identidad
4. Descargar respaldo cifrado
5. Reconstruir la base local
6. Continuar

Un dispositivo revocado no puede sincronizar. Cada dispositivo nuevo recibe
solo las claves autorizadas (ver `qfaith-seguridad`).

**La restauración no sobrescribe datos recientes sin confirmación.**

**Un teléfono nuevo no dice «no tienes nada» mientras falte por traer.** El almacén
recuerda si ya se trajo todo una vez (`seTrajoTodo`), y `estadoSincronizacion.porTraer`
dice por qué falta: `llegando`, `fallo`, `apagada` o `esperaWifi`. Una pantalla vacía de lo
que escribe la persona lleva `<EstadoVacio loTuyo …>`; si en vez de un hueco ofrece empezar
algo, `<AvisoPorTraer />` encima.

## Optimización

Nunca volver a descargar lo que ya existe: solo diferencias. Los archivos
(imágenes, audios, documentos) se descargan bajo demanda y luego quedan
disponibles offline.

## Tareas en segundo plano

Deben ser **idempotentes**: poder interrumpirse, reintentarse y ejecutarse
varias veces sin duplicar datos. Usa identificadores únicos (`sync_job_id`,
`backup_revision`).

Reintentos con espera progresiva ante: sin conexión, servidor no disponible,
token expirado, error de carga, timeout. No reintentar indefinidamente errores
permanentes.

Registrar el estado **sin contenido privado**.

## Indicadores en la interfaz

Mostrar discretamente: sincronizando · pendiente · sin conexión · sincronizado.

**Nunca interrumpir al usuario** ni notificar cada sincronización exitosa.

## Pruebas mínimas

Inicio sin Internet · crear, editar y eliminar offline · adjuntos pendientes ·
reinicio del teléfono · cierre forzado · recuperación de conectividad ·
conflicto entre dos dispositivos · interrupción durante la sincronización ·
reintento sin duplicados · modo avión prolongado · restauración interrumpida y
reanudada.
