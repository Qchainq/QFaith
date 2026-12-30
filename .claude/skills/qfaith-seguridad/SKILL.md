---
name: qfaith-seguridad
description: >-
  Modelo de seguridad y cifrado de QFaith: zero-knowledge, cifrado extremo a
  extremo en el dispositivo, clave maestra y claves derivadas, sobres de claves
  por dispositivo, clave de recuperación, Keychain/Keystore, biometría, Row
  Level Security, tokens, protección contra ataques y qué se puede y no se
  puede registrar en logs. Úsala SIEMPRE que el trabajo toque cifrado, claves,
  autenticación, login, recuperación de cuenta, biometría, PIN, sesiones,
  dispositivos, políticas RLS, Storage, permisos, logs, analítica o cualquier
  dato del usuario que pueda ser privado. Actívala también antes de escribir
  cualquier consulta que lea o escriba contenido del usuario, y ante cualquier
  duda sobre si algo puede salir del dispositivo sin cifrar.
---

# Seguridad y cifrado de QFaith

Fuente: [Documento 5](docs/master-prompt/05-seguridad-y-cifrado.md).

## Quién decide qué — léelo antes de escribir una sola línea

| | |
| --- | --- |
| **Opus diseña y aprueba** | Esquema de cifrado, derivación y rotación de claves, sobres por dispositivo, flujo de recuperación, autenticación, políticas RLS, modelo de amenazas, pagos, modo crisis |
| **Sonnet implementa** | El diseño **ya aprobado**, sin alterarlo. Puede escribir pruebas de seguridad y corregir errores que no cambien el modelo |
| **Haiku** | Nada de esta área. No aprueba ni modifica seguridad, cifrado, recuperación ni pagos |

> **Ningún cambio en cifrado, autenticación, recuperación, pagos o modo crisis
> se da por terminado sin revisión de Opus.** Si eres Sonnet o Haiku y la tarea
> te obliga a inventar un esquema criptográfico, cambiar una política RLS o
> tocar el flujo de recuperación: **para y escala a Opus.**

Si dudas de si algo es "de seguridad", lo es. Escala.

## Principios

Zero Knowledge · End-to-End Encryption · Least Privilege · Privacy by Design ·
Secure by Default.

La seguridad tiene prioridad sobre la comodidad y sobre la velocidad de
desarrollo. Nunca se elimina una protección para simplificar código.

## Qué se cifra y qué no

| Se cifra en el dispositivo | No se cifra |
| --- | --- |
| Diario espiritual | Correo electrónico |
| Peticiones de oración | Idioma |
| Memorial | Tema |
| Notas bíblicas | Configuración |
| Reflexiones y objetivos | Zona horaria |
| Fotografías, audios, documentos | Identificador del usuario |
| Mensajes y conversaciones de IA | Versión de la aplicación |

Regla práctica: si el usuario lo escribió o lo grabó, se cifra. El servidor
almacena `encrypted_payload` y nunca lo interpreta.

## Claves

- Se generan **localmente**. Nunca viajan al servidor. Nunca se registran.
- Cada usuario tiene una **clave maestra**; de ella derivan las demás.
- Se guardan en el almacén seguro del sistema operativo (Keychain / Keystore).
  Nunca en `AsyncStorage` ni almacenamiento normal.
- `user_key_envelopes` guarda solo claves **envueltas**. La empresa no puede
  desenvolverlas.
- `recovery_configurations` guarda solo el contenedor cifrado y los parámetros
  de KDF (que no son secretos, pero deben validarse). **Nunca la contraseña
  ni la llave que sale de ella.**
- Cada dispositivo nuevo recibe únicamente las claves autorizadas, usando su
  `public_key`.

## Biometría

Face ID · Touch ID · huella · PIN.

**Sin nada de eso en el teléfono, no hay bloqueo por inactividad ni al abrir:** no habría
qué pedir, y la aplicación se cerraría y se abriría sola. Se comprueba cada vez que se
vuelve a ella (`sePuedePedirIdentificarse`), y si el teléfono no contesta, se bloquea.

**La entrada no se abre sola:** espera a que se pulse «Abrir». El Arca sí lo pide al
aparecer, porque ya se ha pulsado algo que lo anuncia (`useIdentificarse`, `alAparecer`).

**Mientras se lee** un bosquejo o un capítulo se puede elegir que la pantalla no se apague
ni se bloquee (`shared/services/seguridad/lectura.ts`): apagado de entrada, una hora como
mucho desde el último toque y solo con la lectura delante. Ninguna otra pantalla lo usa.

**La biometría solo desbloquea la clave local.** No es un mecanismo de
autenticación contra el servidor y nunca sustituye al cifrado.

`is_ark_protected` (Modo Arca) exige autenticación adicional en el cliente
antes de descifrar.

## Recuperación

Correo y contraseña, nada más. **No hay frase de recuperación**: el propietario
del producto la descartó. No la vuelvas a proponer.

`crypto/contrasena.ts` saca de la contraseña dos llaves independientes: el
*secreto de acceso*, que es lo que Supabase recibe como contraseña, y la *llave
de sobre*, que cierra la clave maestra y no sale del dispositivo.

- **La contraseña escrita nunca llega al servidor**, a un log ni a un error. El
  tipo `SecretoDeAcceso` impide pasarla por descuido: no lo fuerces con `as`.
- **No cambies los parámetros, las etiquetas ni la sal**: dejaría fuera a todas
  las cuentas. Hay vectores fijos que lo vigilan. Endurecerlos es una versión
  nueva que convive con la anterior.
- Cambiar el correo de una cuenta exige volver a derivar, y lo hace
  `cambiarCorreo.ts`: primero el correo, después el secreto y al final el sobre. Lo
  que falta se guarda en el almacén seguro antes de pedirlo. **La sal con la que se
  entra no la puede dar el servidor**: si diera la misma a todo el mundo, valdría
  un solo diccionario.
- Tras «Olvidé mi contraseña», un teléfono que tiene la clave vuelve a cerrar el
  sobre con la nueva. Uno nuevo necesita también la anterior, o empezar de
  nuevo: lo de antes queda cerrado y no se borra, y vuelve cuando entra un
  teléfono que conserve la clave.

Si olvida la contraseña y no conserva ningún teléfono, **la empresa no puede
descifrar sus datos privados.** Esto es el diseño correcto, no un fallo. Nunca
añadas una puerta trasera para "ayudarle".

## Autenticación y sesiones

- Contraseñas: Supabase Auth guarda el secreto derivado, nunca la contraseña.
- Proveedores: correo, Apple, Google.
- **Google y Apple solo dicen quién es** (`entrarPorPuerta.ts`). Lo escrito lo abre la
  contraseña, que se elige la primera vez y se pide en un teléfono nuevo o retirado. Nada
  de lo que den ellos puede servir para abrir: podrían abrirlo ellos.
- **El correo de una cuenta nueva se confirma con un código** (`confirmarAlta`), y la sesión
  que abre no se guarda. Con ella se pone la contraseña de quien tiene el código: al repetir
  el alta el servidor se queda con la primera, y esa pudo ponerla otra persona. **Hasta que
  esté puesta no se da por confirmado**: si se corta, se repite eso antes de entrar.
- Aquí nunca se dice si un correo ya tenía cuenta, pero **el servidor deja averiguarlo** a
  quien le hable sin la aplicación, con un alta y una entrada. Es un límite conocido.
- **Tener la clave en el teléfono no basta para entrar.** El almacén guarda dos señas de la
  última vez que la contraseña se escribió en él (`guardarContrasenaEscrita`: la marca del
  servidor y el nonce del sobre). Si alguna ha cambiado, se pide. Se apuntan **solo** con la
  contraseña comprobada por el servidor y el sobre cerrado con ella ya subido.
- **La puerta se abre al pulsar, no sola** (`PantallaDesbloqueo`), y quitar el bloqueo pide
  identificarse (`BloqueoContenedor`). En un teléfono sin código no hay con qué pedir nada:
  se dice, y ni el interruptor ni el resumen dan por puesto lo que no protege.
- **Nada que abra la clave guardada se salta el bloqueo** (`porElBloqueo`): ni Google, ni
  volver después de «Olvidé mi contraseña». Se identifica antes de volver a cerrar el sobre;
  al revés, bastaría para abrirlo todo desde otro teléfono.
- La clave del almacén es **una por persona** (`qfaith.clave_maestra.<id>`). La de antes, una
  para todo el teléfono, se sigue leyendo si es suya: no quites esa lectura.
- Quien puede escribir en la base de datos puede cambiar el sobre de recuperación. No abre
  nada con eso, pero deja a un teléfono nuevo sin poder abrir hasta que entre uno que tenga
  la clave. Es un límite conocido.
- Google va por el navegador del sistema con **PKCE propio** (`puertas.ts`), y no con el del
  SDK: sin WebCrypto manda el verificador a la vista. El código que vuelve solo sirve con el
  verificador guardado, una vez y durante diez minutos. Lo que no se pidió se ignora, y una
  dirección con una sesión puesta también.
- Los botones no salen si el proyecto no comprueba los correos. **No quites esa condición**:
  sin ella se puede ocupar antes la cuenta de otra persona.
- El permiso de Apple lo pone Expo solo por estar instalada la biblioteca, y con una cuenta
  gratuita impide firmar. `app.config.ts` lo quita salvo que se pida.
- Una sesión por dispositivo. El usuario puede cerrar sesión, eliminar
  dispositivos y revocar accesos remotamente.
- Un dispositivo revocado no puede sincronizar.
- Tokens: nunca en almacenamiento inseguro. Renovación automática, revocación
  inmediata.

## Row Level Security

Todas las tablas personales llevan RLS. La política base:

```sql
using (user_id = auth.uid())
```

Para datos compartidos: acceso solo con un permiso **activo y no revocado**.

Para iglesias: el permiso se calcula con membresía activa + rol + propiedad del
recurso + permiso específico.

> **Nunca escribas una política general que permita a líderes, pastores,
> mentores o administradores leer contenido privado.** No existe un caso de uso
> que lo justifique.

## Lo que se comparte

Compartir es sellar una copia para una persona, nunca dar acceso a lo propio
(`crypto/comparticion.ts`: X25519 de un solo uso + HKDF + XChaCha20-Poly1305,
atado a la petición y a quien la envía). El par se deriva de la clave maestra al
pedirlo y se borra al terminar.

Dos límites conocidos, que no se deben presentar como resueltos:

- Las claves públicas las da el servidor. Uno malicioso podría dar la suya y leer
  **lo que se comparta desde entonces**; nunca lo privado.
- El sobre no demuestra quién lo envió: lo dice la fila, que protege RLS.

Cerrarlos exige verificar claves entre personas. Es una decisión de Opus.

## Storage

Cada usuario tiene su espacio y nunca puede acceder al de otro. Los archivos se
cifran **antes** de subirse. Sin URLs públicas: acceso por rutas privadas con
autorización temporal.

## Comunicaciones

HTTPS/TLS siempre. Validar certificados. No permitir conexiones inseguras.

Protecciones exigidas: SQL Injection · XSS · CSRF · Replay · Brute Force · MITM
· Session Hijacking · Token Theft.

## Logs, analítica y errores

**Nunca registrar:** contraseñas, claves, tokens push, oraciones, diarios,
reflexiones, notas privadas, mensajes de IA, nombres de archivos privados,
estado espiritual concreto.

**Sí se puede registrar:** errores (sin contenido), intentos de acceso, eventos
críticos, latencia, disponibilidad, métricas agregadas.

`audit_events` guarda `ip_hash`, nunca la IP en claro.

## Notificaciones

Nunca mostrar contenido privado en la pantalla bloqueada.

| ❌ | ✅ |
| --- | --- |
| «Tu oración por Juan fue respondida.» | «Tienes una actualización en QFaith.» |

## Eliminación

Al eliminar información: borrar copia local, copia remota, caché y archivos
temporales. Al eliminar la cuenta: revocar tokens push, cancelar
notificaciones, desvincular calendarios y eliminar según la política de
retención.

## IA

La IA nunca almacena información privada fuera del sistema autorizado, nunca
usa conversaciones para entrenamiento y nunca comparte información entre
usuarios. Enviar contexto al proveedor requiere autorización explícita y
procesamiento temporal.

## Criptografía

**Nunca inventes algoritmos ni construcciones propias.** Usa bibliotecas
ampliamente auditadas. Evita dependencias sin mantenimiento. Toda
vulnerabilidad crítica se corrige de inmediato.

## Pruebas obligatorias

Están detalladas en `qfaith-calidad`, pero como mínimo: el texto privado nunca
llega abierto al servidor · nonces distintos producen cifrados distintos · una
clave incorrecta no descifra · los datos manipulados fallan de forma segura ·
la rotación de claves mantiene acceso a datos antiguos · el servidor no puede
reconstruir la clave maestra.
