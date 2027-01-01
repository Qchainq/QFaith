# Compilar Agenda de Líder y probarla en un teléfono

La aplicación compila para Android y se ha usado en un teléfono simulado, y en un iPhone de
verdad se ha instalado y se abre. En un Android de verdad no ha corrido todavía. Esta guía
explica cómo compilarla y qué mirar primero.

> **Usa solo datos inventados** mientras pruebas: un correo de pruebas y textos de
> mentira. Nada de oraciones ni de diarios reales, ni tuyos.

## Qué hace falta

| | Android | iPhone |
| --- | --- | --- |
| Un ordenador con [Node.js](https://nodejs.org) 22 y [Git](https://git-scm.com) | Sí | Sí |
| Cuenta de [Expo](https://expo.dev/signup), gratuita | Sí | Sí |
| Cuenta de desarrollador de Apple, 99 USD al año | No | Sí, salvo con [una cuenta gratuita y un Mac](#con-una-cuenta-gratuita-y-un-mac) |

**Empieza por Android** si puedes: es más rápido y no cuesta nada. La compilación se
hace en los servidores de Expo, así que el ordenador puede ser cualquiera. El plan
gratuito incluye unas cuantas compilaciones al mes ([precios](https://expo.dev/pricing)).

## 1. Dejar lista la base de datos

En el panel de Supabase, y en este orden:

1. **Cambia la clave secreta** si ha pasado por un chat, un correo o una captura:
   *Project Settings → API*.
2. **Aplica las migraciones que falten.** Son los cambios de la base de datos, y van
   numerados. Para ver en cuál está la tuya, abre *SQL Editor*, pega esto y pulsa **Run**:

   ```sql
   select max(version) as la_ultima from public.schema_migrations;
   ```

   | Lo que contesta | Qué hacer |
   | --- | --- |
   | Empieza por **0047**, **0048** o **0049** | Abre [`migraciones-pendientes.sql`](../supabase/migraciones-pendientes.sql), que trae de la 0048 en adelante y se salta las que ya estén. Cópialo entero, pégalo en *SQL Editor* y pulsa **Run**, una sola vez |
   | Empieza por otro número | Ese archivo no te sirve: [saca el tuyo](#si-tu-base-está-en-otro-número) |
   | Que `schema_migrations` no existe, o nada | Si el proyecto es nuevo y está vacío, lo mismo con [`esquema-completo.sql`](../supabase/esquema-completo.sql), que las trae todas |

   El panel puede avisar de que hay una «operación destructiva»: se acepta. Al terminar tiene
   que decir «LISTO», también si ya lo habías hecho antes: pegarlo dos veces no cambia nada.
   **Con cualquier otro error no se ha cambiado nada:** vuelve a mirar en qué número estás.
3. **Configura los correos** de
   [confirmar una cuenta nueva](../supabase/README.md#correo-para-confirmar-una-cuenta-nueva),
   de [«Olvidé mi contraseña»](../supabase/README.md#correo-de-olvidé-mi-contraseña) y de
   [cambiar el correo](../supabase/README.md#cambiar-el-correo-desde-el-perfil). Puedes
   dejarlo para después, pero hasta entonces las dos últimas cosas no funcionan, y al crear
   una cuenta llega un enlace en vez de un código.
   Si el panel no te deja editar las plantillas, antes hace falta un
   [servicio de correo propio](../supabase/README.md#correo-para-confirmar-una-cuenta-nueva).
4. **Pon la Biblia.** La aplicación no la trae dentro, y sin ella esa pantalla sale vacía. Son
   unos minutos: [estos son los pasos](poner-la-biblia.md). Los planes de lectura sí van dentro, y
   no hay que cargar nada.

El correo que trae Supabase de fábrica solo llega a los miembros del proyecto. Para la
primera prueba, crea la cuenta con el mismo correo con el que entras en Supabase.

Si entras en Supabase con GitHub o con un correo oculto de Apple, puede que no te llegue.
Para probar, apaga *Authentication → Sign In / Providers → Email → Confirm email*, y
**vuelve a encenderlo antes de que entre nadie más**: apagado, cualquiera puede crear una
cuenta con un correo que no es suyo.

Para que se pueda entrar con Google o con Apple hay que
[configurarlo aparte](entrar-con-apple-y-google.md). No hace falta para empezar.

### Si tu base está en otro número

Hace falta el proyecto en el ordenador ([paso 2](#2-preparar-el-ordenador)). Súmale uno al
número que te ha salido: si es la 0030, la primera que te falta es la **0031**. Ponla en esta
línea, en la Terminal del Mac:

```sh
cd ~/QFaith && git pull && npm run -s sql:pendientes 0031 && pbcopy < supabase/migraciones-pendientes.sql && git checkout -- supabase/migraciones-pendientes.sql
```

Deja copiadas las que faltan, desde esa hasta la última. Pégalas en *SQL Editor* y pulsa
**Run**, una sola vez.

- Si dice «No hay migraciones desde la…», no te falta ninguna.
- Si al pegarlas sale «Antes de esto falta aplicar la migración…», el número era más bajo.
  No se ha cambiado nada: repítelo con el que dice ahí.

## 2. Preparar el ordenador

Una sola vez. En una terminal:

```sh
git clone https://github.com/Qchainq/QFaith.git
cd QFaith
git checkout claude/skills-setup-token-optimization-tjze3p
npm ci
npm install --global eas-cli
eas login
eas init
```

`eas init` crea el proyecto en tu cuenta de Expo y guarda su identificador en
`app.json`. No es secreto. **Sube ese cambio** para no tener que repetirlo:

```sh
git add app.json
git commit -m "build: enlazar el proyecto de Expo"
git push
```

## 3. Dar a Expo las dos variables públicas

También una sola vez. Los dos valores están en Supabase, en *Project Settings → API*.
Cambia lo que va entre comillas:

```sh
eas env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value "https://tu-proyecto.supabase.co"
eas env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "la clave publishable o anon"
```

> **Nunca la clave secreta** (`sb_secret_…` o `service_role`): quedaría dentro de la
> aplicación, en el teléfono de cada persona. Si te equivocas, la compilación se para y
> te lo dice; aun así, cámbiala en Supabase.
>
> No uses `eas env:push` con `.env.local`: subiría también la secreta, si la tienes ahí.

Si quieres que la pantalla de Ayuda ofrezca escribir un correo, añade igual
`EXPO_PUBLIC_CORREO_AYUDA`.

## 4. Compilar e instalar

### Android

```sh
eas build --platform android --profile preview
```

La primera vez pregunta si crea una clave de firma (*keystore*): di que sí. Al terminar
da un enlace y un código QR. Ábrelo en el teléfono, descarga el archivo e instálalo.
Android pedirá permiso para instalar aplicaciones del navegador; es normal, porque no
viene de la tienda.

### iPhone

```sh
eas device:create
eas build --platform ios --profile preview
```

El primer comando da un enlace para registrar tu iPhone; ábrelo en él. El segundo pide
entrar con tu cuenta de Apple.

Si pregunta *«iOS app only uses standard/exempt encryption?»*, responde que **no**, y
confírmalo. Es una declaración para Apple y la aplicación cifra por su cuenta, así que esa
respuesta la tiene que revisar un profesional antes de publicar. Para probar no cambia
nada.

#### Con una cuenta gratuita y un Mac

No hacen falta ni la cuenta de Expo ni la de pago. A cambio, **deja de abrirse a los 7
días** y hay que volver a instalarla; lo escrito no se pierde.

Una sola vez, en el Mac, con unos 10 GB libres en el disco:

1. **Xcode** 26.4 o más nuevo, de la App Store. Ábrelo una vez y deja que instale lo que
   pida, con iOS marcado.
2. [**Node.js**](https://nodejs.org), la versión que pone LTS.
3. [**Homebrew**](https://brew.sh/es), y con él CocoaPods: `brew install cocoapods`.

Después, en la Terminal, con la dirección y la clave pública de Supabase entre las
comillas:

```sh
git clone --branch claude/skills-setup-token-optimization-tjze3p https://github.com/Qchainq/QFaith.git ~/QFaith
cd ~/QFaith
npm ci
EXPO_PUBLIC_SUPABASE_URL="https://tu-proyecto.supabase.co" EXPO_PUBLIC_SUPABASE_ANON_KEY="la clave publishable" npm run iphone
```

Al terminar se abre Xcode. Solo la primera vez:

1. *Xcode → Settings → Accounts*: añade tu cuenta de Apple.
2. En la columna de la izquierda, toca el nombre del proyecto, el primero de la lista. En
   *Signing & Capabilities*, elige en **Team** el que lleva tu nombre y «(Personal Team)».
3. Conecta el iPhone con el cable, desbloquéalo y di que confías en el ordenador.
4. En el iPhone: *Ajustes → Privacidad y seguridad → Modo de desarrollador*. Se reinicia.

Y para instalarla:

1. Arriba, en el centro de Xcode, elige tu iPhone y pulsa **▶**. La primera vez tarda.
2. Si el iPhone dice que el desarrollador no es de confianza: *Ajustes → General → VPN y
   gestión de dispositivos*, toca tu cuenta, confía en ella y vuelve a pulsar ▶.

También se puede sin abrir Xcode, con el iPhone conectado y desbloqueado:

```sh
cd ~/QFaith && npm run iphone:instalar
```

Elige tu iPhone en la lista y pulsa Intro. Para que no lo pregunte más, dile una vez cuál es
con `npm run iphone:instalar -- "iPhone de Ana"` (vale su nombre o su número). Para volver a la
lista, porque es otro iPhone o le has cambiado el nombre: `npm run iphone:instalar elegir`. Si el
Mac pide la contraseña para usar el llavero, es la de entrar en el Mac: escríbela y pulsa
*Permitir siempre*. Si falta algo, lo dice. No uses `expo run:ios` a secas: compila sin las variables, y la aplicación no sabría a
qué servidor conectarse.

Si Xcode propone *«Update to recommended settings»*, di que no: bloquea la compilación de
React Native. Los dos comandos lo deshacen si ya lo aceptaste.

Cuando caduque, repite ese comando o pulsa ▶. Para instalar una versión nueva es siempre esta
línea:

```sh
cd ~/QFaith && git pull && npm run iphone:instalar
```

Aprovecha lo ya compilado. Si la versión trae piezas nuevas las instala antes, y esa vez tarda
más, casi como la primera; las siguientes vuelven a ser rápidas. `npm ci` y `npm run iphone` no
hay que repetirlos. Si se corta a la mitad, repite la misma línea: la dirección, la clave pública
y la cuenta de Apple quedan guardadas en `.expo/`, que no se sube.

Antes de empezar mira el sitio que queda. Con piezas nuevas lo recomendable son unos 10 GB; si hay
menos, borra lo que Xcode compiló de la versión anterior de esta aplicación, que ya no sirve, y
nada de otros proyectos. No borres tú los archivos temporales de Xcode (`DerivedData`) si no te
falta sitio: ahí está lo que ahorra tiempo.

En el teléfono aparecerá como **Agenda de Líder (staging)**. Puede convivir con la de la tienda.

## 5. Qué probar primero

Por orden: si falla uno de los primeros, lo demás no se puede juzgar.

| | Qué hacer | Qué tiene que pasar |
| --- | --- | --- |
| 1 | Abrirla | Se abre, con la letra y los colores de las capturas |
| 2 | **Crear cuenta y cronometrar** | Tarda unos segundos: ahí se hacen las llaves. Apunta cuántos |
| 3 | Confirmar el correo con el código que llega | Se entra sin volver a escribir la contraseña. Si llega un enlace, falta la plantilla del paso 1: ábrelo, aunque acabe en una página en blanco, vuelve y toca «Ya lo he confirmado». Si cierras la aplicación antes de escribirlo, entra con el mismo correo y la misma contraseña y te lo vuelve a pedir. Si habías creado la cuenta dos veces con contraseñas distintas, con la segunda no se entra todavía: toca «Crear cuenta» otra vez y usa el código nuevo |
| 4 | Escribir en el diario, cerrar la aplicación del todo y abrirla | Pide huella o cara, y lo escrito sigue ahí |
| 5 | Dejarla abierta y cambiar a otra aplicación | En la lista de aplicaciones abiertas no se lee nada tuyo |
| 6 | Modo avión: escribir, cerrar, abrir, quitar el modo avión | No se pierde nada, y al volver la red se sube solo |
| 7 | **Entrar con la misma cuenta en otro teléfono** | Aparece todo. Es el criterio de salida de la Fase 1 |
| 8 | Poner un recordatorio para dentro de dos minutos y bloquear el teléfono | Suena, y en la pantalla bloqueada no dice de qué es |
| 9 | Añadir al diario una foto de la cámara y otra de la galería | Se ven al volver a entrar, también sin conexión |
| 10 | En Android, ir atrás con el gesto o el botón desde varias pantallas | Vuelve a la anterior; no cierra la aplicación ni pierde lo escrito |
| 11 | Copiar y compartir un versículo, y escribir desde Ayuda | Solo si ya hay una Biblia cargada y un correo de ayuda |
| 12 | Cambiar la contraseña, «Olvidé mi contraseña» y cambiar el correo | Necesitan los correos del paso 1 |
| 13 | Exportar todo desde el Perfil | Deja en la carpeta que elijas un archivo que se puede leer, con las fotos |
| 14 | Subir al máximo la letra del teléfono y activar TalkBack o VoiceOver | Nada se corta, y cada botón dice lo que es |
| 15 | En Iglesia, «Crear el espacio de mi iglesia» y compartir la invitación. Con otra cuenta, pegarla entera y pedir entrar | Del texto pegado se queda con el código. La petición sale en «Organizar» y en el Inicio de quien organiza; al aceptarla, la otra persona se entera sin hacer nada y ya ve los grupos y los eventos. Si dice que todavía no está disponible, falta la migración 0039 (paso 1) |
| 16 | Poner un evento desde «Organizar», verlo en la Agenda de la otra cuenta y dejarla en modo avión | El evento sigue ahí, y al tocarlo se abre en su iglesia |
| 17 | Preparar una predicación: en el estudio, abrir el pasaje y escribir con el teclado fuera. Después, «Predicar» en modo avión y con el teléfono tumbado | El teclado no tapa lo que se escribe, la pantalla no se apaga y al terminar pregunta cómo fue |
| 18 | Eliminar la cuenta | Dice cuándo se borrará y deja cancelarlo |

**Lo que hoy estará vacío o no responderá**, y no es un fallo: la Biblia
si aún no la has puesto (punto 4 del paso 1), la IA, la suscripción y los avisos enviados
desde el servidor (faltan los proveedores). La iglesia empieza sin nadie, pero ya no hay que
crearla a mano: se crea desde la propia aplicación.

## 6. Cómo contar un fallo

Con esto suele bastar: modelo del teléfono y versión del sistema, qué tocaste, qué
esperabas y qué pasó. Una captura ayuda si solo salen datos inventados. **Nunca mandes
contraseñas ni claves.**

## 7. Compilar para las tiendas

El perfil está preparado, pero **todavía no**: antes hace falta lo siguiente.

- **Un proyecto de Supabase aparte para producción**, con sus propias claves, para no
  mezclar las pruebas con las personas de verdad (Documento 12). Sus dos variables van
  como en el paso 3, con `--environment production`.
- **La cuenta de Google Play**, además de la de Apple. Si es personal y nueva, Google
  exige antes [una prueba cerrada con 12 personas durante 14 días
  seguidos](https://support.google.com/googleplay/android-developer/answer/14151465).
- **La política de privacidad y los términos**, y la declaración sobre el cifrado, con
  un profesional.
- **La limpieza de archivos**, que borra los de las cuentas eliminadas:
  [cómo se pone](poner-la-limpieza.md).
- **Los avisos desde el servidor**, si se quieren en la primera versión: necesitan las
  claves de Apple y de Google, que se ponen con `eas credentials`.

Cuando esté todo:

```sh
eas build --platform all --profile production
eas submit --platform all --latest
```

El número de compilación sube solo. La versión que ve la gente (`0.1.0`) se cambia en
`app.config.ts`.
