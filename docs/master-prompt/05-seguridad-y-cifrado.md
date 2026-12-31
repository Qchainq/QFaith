# Documento 5 — Seguridad y Cifrado

> Versión 1.0

## Objetivo

Construir una aplicación donde la privacidad del usuario sea prioritaria. La
empresa nunca deberá poder acceder al contenido espiritual de los usuarios. La
seguridad siempre tendrá prioridad sobre la comodidad.

## Filosofía

Todo dato pertenece exclusivamente al usuario. La empresa únicamente
proporciona el servicio. Nunca será propietaria de la información.

## Principios

1. Zero Knowledge.
2. End-to-End Encryption.
3. Least Privilege.
4. Privacy by Design.
5. Secure by Default.

## Zero Knowledge

La empresa nunca podrá leer: diario, oraciones, notas, memorial, reflexiones,
conversaciones privadas, archivos personales.

## Cifrado

Todo contenido privado será cifrado **en el dispositivo** antes de enviarse al
servidor. El servidor únicamente almacenará información cifrada.

### Datos que se cifran

Diario espiritual. Peticiones. Memorial. Notas bíblicas. Objetivos. Finanzas, también qué es cada
cosa: ni el servidor sabe si alguien tiene deudas o si diezma.
Reflexiones. Fotografías, también la de perfil. Audios. Documentos. Archivos personales.

### Datos que NO se cifran

Correo electrónico. Idioma. Tema. Configuración. Zona horaria. Identificador
del usuario. Versión de la aplicación.

## Claves

- Las claves nunca deberán almacenarse en texto plano.
- Nunca enviar claves al servidor.
- Nunca registrar claves.

### Generación de claves

Las claves deberán generarse localmente. Cada usuario tendrá una clave maestra.
De ella derivarán las demás claves necesarias.

### Almacenamiento local

Las claves se almacenarán utilizando el almacén seguro del sistema operativo
(Keychain / Keystore). Nunca utilizar almacenamiento normal.

## Biometría

Compatible con Face ID, Touch ID, huella y PIN.

**La biometría únicamente desbloqueará la clave local.**

Se pide al abrir la aplicación y tras un minuto sin usarla, salvo que se cambie. El diálogo
del teléfono no sale solo: espera a que se pulse «Abrir» (decisión del propietario del
producto).

### Mientras se lee

Quien predica con el bosquejo delante, o lee en voz alta, pasa minutos sin tocar la
pantalla. Puede elegir que no se apague ni se bloquee mientras lee: de entrada está
apagado, se elige en cada teléfono y no quita el bloqueo. Se espera una hora desde el
último toque, solo con la lectura delante. Al salir de ella o de la aplicación vuelve a
contar el plazo que hubiera.

## Recuperación

El usuario podrá recuperar su información con su correo y su contraseña. No hay
frase ni clave de recuperación aparte (decisión del propietario del producto).

De la contraseña salen, en el dispositivo, dos llaves independientes: una sirve
para iniciar sesión y es lo único que recibe el servidor; la otra cierra la
clave maestra y nunca sale. La contraseña misma no se envía a ningún sitio.

Si olvida la contraseña puede cambiarla con un código que llega a su correo. En
un dispositivo que ya tenía la clave no pierde nada; en uno nuevo hará falta
también la anterior. Si no la recuerda y no conserva ningún dispositivo, la
empresa no podrá descifrar los datos privados.

## Contraseñas

Nunca almacenar contraseñas. Toda autenticación será gestionada mediante
Supabase Auth.

Se puede cambiar desde el Perfil, y para eso hay que escribir la actual. Se
cierra la sesión en los demás dispositivos, que conservan lo que tenían. Un corte
a mitad no puede dejar el contenido cerrado con una contraseña que no es la suya.

También se puede cambiar el correo. Hace falta la contraseña y un código que llega
al correo nuevo. La contraseña sigue siendo la misma, pero las llaves salen también
del correo, así que se vuelven a hacer en el dispositivo. Un corte a mitad se
termina solo la próxima vez que se abre la aplicación.

## Entrar con Google o con Apple

Google y Apple dicen quién es la persona. No abren nada: una cuenta es siempre un correo y
una contraseña, y ellos son otra puerta a la misma.

La primera vez se elige la contraseña con la que se cierra lo que se escriba. En un
dispositivo que ya tiene la clave se entra sin escribirla, pasando por el bloqueo si está
puesto. Hay que escribirla en uno nuevo, si se le retiró el acceso, o si la contraseña o el
correo han cambiado desde la última vez que se escribió en él: quien los cambia espera que
los demás dispositivos se queden fuera. Entonces se entra igual que con el correo, y al
servidor le llega el mismo secreto de siempre, nunca la contraseña.

Solo se ofrecen si el proyecto comprueba los correos. Si no, alguien podría crear antes una
cuenta con el correo de otra persona y quedarse dentro de la suya.

## Sesiones

Cada dispositivo tendrá su propia sesión. El usuario podrá cerrar sesión,
eliminar dispositivos y revocar accesos.

En un mismo dispositivo pueden entrar varias personas, y cada una tiene en él su clave. Al
cerrar sesión la clave se queda, que es lo que permite recuperar lo escrito a quien olvide la
contraseña; en un dispositivo prestado se puede pedir que se quite.

**El bloqueo no se puede rodear cerrando la sesión.** Si lo que abre el contenido al volver a
entrar es la clave del dispositivo y no la contraseña, hay que identificarse antes, y hasta
entonces no se cambia nada en el servidor.

## Comunicaciones

Toda comunicación utilizará HTTPS/TLS. Nunca transmitir datos sensibles sin
cifrado.

**Certificados:** validar certificados. No permitir conexiones inseguras.

**Tokens:** nunca guardar tokens en almacenamiento inseguro. Renovación
automática. Revocación inmediata.

## Protección contra ataques

SQL Injection · XSS · CSRF · Replay · Brute Force · MITM · Session Hijacking ·
Token Theft

## Limitación de accesos

Todos los servicios deberán validar: usuario, permisos, propiedad del recurso,
estado de la sesión.

## Row Level Security

Todas las tablas utilizarán RLS. Un usuario únicamente podrá acceder a su
propia información.

## Registros

**Nunca registrar:** contraseñas, claves, oraciones, diarios, reflexiones,
notas privadas.

## Backups

Los respaldos también permanecerán cifrados. Nunca crear copias sin cifrado.

## Eliminación

Cuando un usuario elimine información: eliminar copia local, copia remota,
caché y archivos temporales.

## Dispositivos

El usuario podrá visualizar dispositivos activos, fecha, sistema operativo,
última conexión, y cerrar sesión remotamente.

Al retirar el acceso a un dispositivo se cierra su sesión, el servidor deja de
contestarle y, en cuanto se conecta, borra la clave que guarda. Mientras siga sin
conexión solo lo protege el bloqueo del teléfono.

## Modo sin Internet

La aplicación continuará funcionando. Toda la información permanecerá cifrada.
La sincronización se realizará posteriormente.

## Seguridad de la IA

- La IA nunca almacenará información privada fuera del sistema autorizado.
- Nunca utilizar conversaciones privadas para entrenamiento.
- Nunca compartir información entre usuarios.

## Notificaciones

Nunca mostrar información privada en la pantalla bloqueada.

| | Ejemplo |
| --- | --- |
| ❌ Incorrecto | «Tu oración por Juan fue respondida.» |
| ✅ Correcto | «Tienes una actualización en QFaith.» |

## Auditoría

**Registrar únicamente:** errores, intentos de acceso, eventos críticos.

**Nunca registrar contenido espiritual.**

## Dependencias

Utilizar únicamente librerías de seguridad ampliamente auditadas. Evitar
librerías sin mantenimiento.

## Actualizaciones

Toda vulnerabilidad crítica deberá corregirse inmediatamente.

## Objetivo final

Construir una aplicación donde el usuario tenga la certeza de que nadie, ni
siquiera la empresa desarrolladora, puede acceder a su información espiritual
privada.
