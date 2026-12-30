# Entrar con Google y con Apple

La aplicación ya sabe hacerlo, pero viene **apagado**: hacen falta datos que solo puede
crear el dueño del proyecto. Mientras no estén puestos, los botones no salen y se entra con
el correo, como siempre.

- **Google** es gratis y funciona también en un iPhone con cuenta gratuita de Apple.
- **Apple** necesita la cuenta de pago (99 USD al año). Déjalo para cuando la tengas.

No tienes que cambiar nada en el código, y lo de Google no obliga a volver a compilar.

## Qué cambia para quien la usa

Google o Apple dicen **quién es**. Lo que escribe sigue cerrado con una contraseña que ellos
no conocen, así que la primera vez se le pide que elija una. Después, en ese teléfono, entra
sin escribirla. En un teléfono nuevo hay que escribirla una vez, y también en los demás si la
cambia en uno. Si tiene puesto el bloqueo, al volver a entrar se le pide la huella o el PIN.

Es la misma cuenta: puede entrar unas veces con Google y otras con su correo y su contraseña.

## 1. Antes de encender ninguno

En el panel de Supabase, *Authentication → Sign In / Providers → Email*:

1. **Enciende «Confirm email».** Apagado, cualquiera podría crear una cuenta con el correo de
   otra persona y esperar a que su dueño entrara con Google: los dos acabarían en la misma.
   Por eso, **mientras esté apagado los botones no salen**, aunque lo demás esté bien.
2. **Borra las cuentas de prueba** que se crearan con esa opción apagada, en *Authentication
   → Users*. Sus correos no los comprobó nadie. La que hiciste con tu propio correo puedes
   dejarla: sabes que es tuyo.
3. **Deja apagada «Require current password when updating»**, que es como viene. Encendida,
   quien se quede a mitad al elegir su contraseña tendría que pasar por «Olvidé mi
   contraseña».

Con «Confirm email» encendido hace falta que los correos lleguen. Si todavía no lo has hecho,
[configura el servicio de correo](../supabase/README.md#correo-de-olvidé-mi-contraseña).

## 2. Google

Los menús cambian de nombre de vez en cuando; lo que importa es lo que se escribe en ellos.

**En [Google Cloud](https://console.cloud.google.com):**

1. Arriba, crea un proyecto nuevo. Llámalo «Agenda de Líder».
2. Busca **Google Auth Platform** (o *OAuth consent screen*) y pulsa empezar. Te pide:
   - el nombre: *Agenda de Líder*. Es el que se ve al entrar;
   - un correo de contacto;
   - para quién es: **External**.
3. No añadas permisos (*scopes*) ni logotipo: con logotipo, Google tiene que revisarlo antes.
4. En **Audience**, pulsa **Publish app**. En pruebas solo entran las personas que apuntes a
   mano.
5. En **Clients**, crea uno de tipo **Web application**. Sí, web: quien habla con Google es
   Supabase, no el teléfono. No crees uno de iOS ni de Android.
6. En **Authorized redirect URIs** pega la dirección que da Supabase en *Authentication →
   Sign In / Providers → Google → Callback URL*. Es así, con el nombre de tu proyecto:

   ```
   https://tu-proyecto.supabase.co/auth/v1/callback
   ```

7. Al crearlo salen dos valores: **Client ID** y **Client secret**. El segundo es secreto: no
   lo mandes por un chat ni lo pongas en el código.

**En Supabase:**

8. *Authentication → Sign In / Providers → Google*: enciéndelo, pega los dos valores y guarda.
9. *Authentication → URL Configuration → Redirect URLs*: añade, tal cual,

   ```
   agendadelider://entrar
   ```

10. Cierra la aplicación del todo y ábrela. Debajo del formulario sale «Continuar con Google».

En el iPhone, al pulsarlo, el sistema dice que la aplicación «quiere usar supabase.co» para
iniciar sesión. Es normal: es la dirección de tu proyecto. Se puede cambiar por una tuya con
un dominio propio en Supabase, que es de pago.

### Qué probar

| | Qué hacer | Qué tiene que pasar |
| --- | --- | --- |
| 1 | Pulsar «Continuar con Google» y cerrar la ventana | Sigue donde estaba, sin ningún mensaje |
| 2 | Entrar con una cuenta de Google que no se haya usado | Dice con qué correo y pide elegir una contraseña |
| 3 | Escribir algo, cerrar sesión y volver con Google | Entra sin pedir la contraseña, y lo escrito está |
| 4 | Cerrar sesión y entrar con ese correo y esa contraseña | Es la misma cuenta |
| 5 | Entrar con Google en otro teléfono | Pide la contraseña. Mal escrita, lo dice; bien, aparece todo |
| 6 | Cambiar la contraseña en uno y entrar con Google en el otro | El otro pide la nueva |
| 7 | Con el bloqueo puesto, cerrar sesión y volver con Google | Pide la huella o el PIN antes de abrir nada |

## 3. Apple

> **Es obligatorio para publicar en la App Store.** Apple exige ofrecer su botón, o uno
> equivalente, a las aplicaciones que dejan entrar con Google. En Android no sale.

Con la cuenta de pago:

1. En [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list),
   *Identifiers*, abre el de la aplicación, marca **Sign In with Apple** y guarda. Hazlo en
   los dos: `com.qchainq.agendadelider` y `com.qchainq.agendadelider.staging`, el de
   pruebas. Si todavía no están, los crea Expo al compilar por primera vez.
2. En Supabase, *Authentication → Sign In / Providers → Apple*: enciéndelo y en **Client IDs**
   pon los dos, separados por una coma y sin espacios:

   ```
   com.qchainq.agendadelider,com.qchainq.agendadelider.staging
   ```

   La clave secreta (*Secret Key*) se deja vacía: solo hace falta para entrar desde una web.
3. En *Services → Sign in with Apple for Email Communication* de la web de Apple, añade el
   dominio y el correo desde los que mandas los tuyos. Sin esto, a quien oculte su correo
   **no le llegan los códigos** de «Olvidé mi contraseña».
4. Compila con la opción puesta. Esta vez sí hace falta una versión nueva:

   ```sh
   eas env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_ENTRAR_CON_APPLE --value 1
   eas build --platform ios --profile preview
   ```

   Para la tienda, lo mismo con `production`.

Con `npm run iphone` va siempre apagado, aunque pongas la opción: es para cuentas gratuitas,
y con ese permiso Apple no las deja firmar.

### Pendiente antes de publicarlo

Al eliminar una cuenta, Apple pide que se anule también el permiso que se le dio. Para eso
hace falta una clave de servidor que solo se puede crear con la cuenta de pago, así que
**todavía no está hecho**. Mientras tanto, cada persona puede quitarlo en *Ajustes → su
nombre → Iniciar sesión con Apple*.

## 4. Si no sale o no entra

| Qué pasa | Qué mirar |
| --- | --- |
| No sale ningún botón | «Confirm email» encendido, el proveedor encendido y conexión. Cierra la aplicación del todo y ábrela |
| Sale Google y no Apple | Se compiló con `EXPO_PUBLIC_ENTRAR_CON_APPLE`, y es un iPhone |
| Google dice `redirect_uri_mismatch` | La dirección del paso 6 no es exactamente la que da Supabase |
| Google dice que no se tiene acceso | Falta publicarla (paso 4) |
| Acaba en una página en blanco o en otra web | Falta `agendadelider://entrar` en las direcciones permitidas (paso 9) |
| Con Apple dice que no hemos podido entrar | El identificador de esa versión no está en **Client IDs** |

## Qué guarda Supabase

El correo y un número con el que Google o Apple reconocen a esa persona. Google manda además
su nombre y su foto, sin que se le pidan. La aplicación no los usa y los quita de los datos de
la cuenta cada vez que se entra, pero **Supabase conserva una copia** en la ficha del
proveedor (`auth.identities`), que desaparece al eliminar la cuenta. Tenlo en cuenta en la
política de privacidad.
