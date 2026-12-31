# Documento 7 — Arquitectura Offline y Sincronización

> Versión 1.0

## Objetivo

Garantizar que QFaith pueda utilizarse completamente sin conexión a Internet,
manteniendo la seguridad de los datos y sincronizando automáticamente cuando
exista conectividad.

La aplicación nunca deberá depender permanentemente de Internet para funcionar.

## Filosofía

**Offline First.** Toda acción del usuario deberá ejecutarse primero
localmente. La nube será utilizada únicamente para sincronizar y realizar
copias de seguridad.

## Regla principal

El usuario nunca deberá notar si tiene o no conexión. La aplicación deberá
seguir funcionando normalmente.

## Información disponible offline

Biblia descargada. Devocionales descargados. Diario espiritual. Notas.
Oraciones. Memorial. Hábitos. Perfil. Configuración. Planes bíblicos
descargados. Versículos favoritos. Notas de sermones. Biblioteca de Vida.

## Información que requiere Internet

Inicio de sesión inicial. Recuperación de cuenta. Sincronización. Descarga de
nuevos contenidos. Actualización de planes. Comunicación con IA. Contenido
enviado por la iglesia.

## Almacenamiento local

Toda la información importante tendrá copia local. Nunca depender únicamente
del servidor.

## Sincronización

La sincronización será: automática, silenciosa, incremental, segura,
inteligente.

### Sincronización automática

Se ejecutará: al abrir la aplicación, al volver a ella, al recuperar Internet,
periódicamente, antes de cerrar sesión, después de restaurar un respaldo.

Si una falla, o queda algo por subir, se vuelve a intentar a los quince segundos y cada vez con
más espera. No se deja para la siguiente de las periódicas: quien acaba de recuperar la red está
mirando la pantalla.

### Cola de cambios

Toda modificación realizada sin Internet quedará almacenada en una cola local.
Cuando exista conexión, la cola será enviada automáticamente.

### Orden de sincronización

1. Eliminar registros pendientes.
2. Actualizar registros existentes.
3. Crear nuevos registros.
4. Descargar cambios del servidor.

## Control de versiones

Cada registro tendrá: `version`, `updated_at`, `device_id`, `sync_status`,
`checksum`.

### Estados

Nuevo · Modificado · Sincronizado · Pendiente · Eliminado · En conflicto

## Conflictos

Si dos dispositivos modifican el mismo elemento:

1. Intentar combinar cambios automáticamente.
2. Si no es posible: mostrar ambas versiones y permitir al usuario decidir.

Hay cosas que nunca se preguntan, porque no se escriben: qué capítulos de una lectura van
marcados, por ejemplo. Quedan fuera de la huella con la que se comparan dos versiones, y quien
conoce el contenido le dice al motor cómo juntarlas (`juntarSobre`), para que no se pierda lo que
se marcó en cada teléfono.

**Y no hay nada que elegir si en una de las dos no se escribió nada.** Marcar un capítulo crea el
registro de ese día en blanco. Si en otro teléfono, o en la misma pantalla que ya estaba abierta, se
escribe la nota de ese día sin haber visto el registro, las dos versiones no tienen de dónde partir en
común. Quien conoce el contenido dice cuál está en blanco (`sinNadaEscrito`), y el motor la toma como
punto de partida: queda lo escrito y también lo marcado. Con algo escrito en las dos, o si alguna está
borrada, se pregunta como siempre.

**Nunca sobrescribir información silenciosamente.** Tampoco al decidir: si mientras se elige
llega otra versión, se enseña y se vuelve a preguntar.

## Borrado

Cuando un usuario elimine información: marcar como eliminada, sincronizar,
eliminar definitivamente cuando todos los dispositivos estén sincronizados.

Si un dispositivo que estuvo mucho tiempo sin conexión había seguido escribiendo en algo que
ya se eliminó definitivamente, eso vuelve, con todo lo que llevaba dentro. Entre recuperar
algo borrado y perder algo escrito, se recupera.

## Respaldos

Automáticos, cifrados e incrementales. Nunca bloquearán la aplicación.

## Cambio de dispositivo

1. Instalar.
2. Iniciar sesión.
3. Verificar identidad.
4. Descargar respaldo cifrado.
5. Reconstruir la base de datos local.
6. Continuar utilizando la aplicación.

Mientras no ha llegado todo, un teléfono nuevo **no dice que no hay nada**: dice por qué falta lo
que ya se tenía. Está llegando, se cortó y se sigue intentando, la copia está apagada, o espera al
wifi. Lo dicen Inicio, el perfil y las pantallas de lo que se escribe. Se recuerda en el teléfono
que ya se trajo todo una vez, y desde entonces una pantalla vacía es que de verdad no hay nada.

## Recuperación

Si el dispositivo se pierde, el usuario podrá restaurar toda su información
desde la copia de seguridad cifrada.

## Optimización

Nunca descargar nuevamente información que ya exista. Descargar únicamente
diferencias.

## Archivos

Las imágenes, audios y documentos se descargarán únicamente cuando el usuario
los necesite. Después podrán permanecer disponibles sin conexión.

## Notificaciones

Si el dispositivo está sin Internet, las notificaciones pendientes se
programarán localmente.

## IA

Si no existe conexión, la IA mostrará un mensaje indicando que requiere
Internet. La aplicación seguirá funcionando normalmente. Nunca bloquear el
resto del sistema.

## Biblia

El usuario podrá descargar versiones completas, planes y comentarios
autorizados. Todo funcionará sin conexión.

Aunque no se haya descargado ninguna, se guardan los nombres de las traducciones y de sus libros
la última vez que llegaron (`bible_catalog`, en `descargas`): así la Biblia se abre al momento
con la red lenta, y sin red se puede ir a lo suyo. No lleva texto bíblico, y no se sube.

## Sermones

Las notas siempre estarán disponibles localmente.

## Seguridad

**Toda la base de datos local permanecerá cifrada.** Nunca almacenar datos
privados sin protección.

## Rendimiento

La sincronización nunca deberá ralentizar la aplicación. Siempre ejecutarse en
segundo plano.

## Indicadores

Mostrar discretamente: sincronizando, pendiente, sin conexión, sincronizado.
Nunca interrumpir al usuario.

## Objetivo final

El usuario deberá sentir que QFaith funciona exactamente igual con o sin
Internet. La sincronización deberá ser completamente transparente, segura y
confiable, permitiendo cambiar de dispositivo o recuperar la información en
cualquier momento sin perder datos.
