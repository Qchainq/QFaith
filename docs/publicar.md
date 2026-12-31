# Publicar Agenda de Líder

De tenerla en tu teléfono a que esté en las tiendas. Los pasos van en orden: **haz uno, compruébalo
y pasa al siguiente**. Donde ya hay una guía, se enlaza.

Esta primera versión sale gratis, sin compras y con el Acompañante apagado.

> **Lo que más tarda no es técnico**: la revisión del abogado, las cuentas de las tiendas y la prueba
> de 14 días de Google. Empieza por los pasos 1 a 3 aunque lo demás no esté.

## Antes de empezar

- [ ] La aplicación funciona en tu teléfono, y has hecho
      [las pruebas de la guía](compilar-y-probar.md#5-qué-probar-primero) en un iPhone **y en un
      Android de verdad**.
- [ ] Has leído [lo que solo puedes decidir tú](tiendas/README.md#lo-que-solo-puedes-decidir-tú) y lo
      tienes apuntado.
- [ ] Está hecho [lo que hay que arreglar antes](tiendas/README.md#lo-que-hay-que-arreglar-antes), los
      punto 1 como mínimo.

## 1. Abre las cuentas de las tiendas

1. **Decide quién publica: tú o una organización.** Conviene una organización (una empresa, una
   asociación, tu iglesia si puede):
   - Apple dice que las aplicaciones que piden información sensible, como la fe, las envíe una entidad.
   - Con cuenta de particular, tu nombre legal sale en la tienda.
   - En Google, la prueba de 14 días con 12 personas solo se la piden a las cuentas personales
     nuevas.

   Una organización necesita un número **D-U-N-S**, que es gratis y puede tardar. Pídelo ya.
2. **Apple.** Date de alta en [el programa de desarrolladores](https://developer.apple.com/programs/enroll/):
   99 USD al año. Hay exención para entidades sin ánimo de lucro.
3. **Google.** Abre la cuenta en [Play Console](https://play.google.com/console/signup). Se paga una vez.
   Te pedirá comprobar quién eres.

**Listo cuando** puedes entrar en [App Store Connect](https://appstoreconnect.apple.com) y en
[Play Console](https://play.google.com/console).

## 2. Lleva los textos legales a revisar

1. Dale al profesional los seis documentos de [`docs/legal/`](legal/README.md) y su lista de
   «Lo que decide el profesional».
2. Dale también [la hoja del cifrado](tiendas/cifrado.md) y la de
   [la edad](tiendas/edad-y-permisos.md#para-el-profesional).
3. Con lo que diga, rellena los huecos con buscar y reemplazar y, al final, quita los avisos de
   borrador.

**Listo cuando** `npm run paginas`, en la Terminal, dice «✓ 5 páginas». Mientras falte algo, dice
qué.

## 3. Consigue un dominio y un correo

1. Compra un dominio, por ejemplo con el nombre de la aplicación.
2. Crea en él un buzón para la ayuda. **Léelo a menudo**: ahí llegan las dudas, y quien quiera eliminar
   su cuenta sin tener la aplicación.
3. Contrata un servicio que envíe correos (los llaman SMTP). Es el que manda los códigos al crear una
   cuenta y al olvidar la contraseña. El que trae Supabase no sirve: solo escribe a los miembros del
   proyecto.

**Listo cuando** puedes enviar y recibir desde ese buzón.

## 4. Crea el servidor de verdad

El de ahora es el de pruebas. Las personas de verdad van en otro.

1. En Supabase, crea **otro proyecto**. Elige la región con cuidado: no se puede cambiar, y la
   política dice cuál es.
2. **Ponlo en un plan de pago.** El gratuito [se para si no se usa en una
   semana](https://supabase.com/docs/guides/platform/free-project-pausing) y [no guarda copias de
   seguridad](https://supabase.com/docs/guides/platform/backups).
3. Pon la base de datos: [paso 1 de la guía](compilar-y-probar.md#1-dejar-lista-la-base-de-datos), con
   el archivo completo, porque está vacía.
4. En los correos, configura el servicio del paso 3 y pega las tres plantillas. Van enlazadas ahí
   mismo.
5. Comprueba que **«Confirm email» está encendido**.
6. Pon [la Biblia](poner-la-biblia.md). Los planes de lectura van dentro de la aplicación: no se
   cargan, pero alguien de confianza tiene que haberlos leído antes de publicarla.
7. Pon [la limpieza de archivos](poner-la-limpieza.md). Sin ella no se cumple lo que promete la
   política al eliminar una cuenta.
8. Si se va a poder entrar con Google o con Apple, [sigue su guía](entrar-con-apple-y-google.md). Si
   no, sáltatelo.

**Listo cuando**, en *SQL Editor*, esto enseña las tareas diarias con `active` en `true`:

```sql
select jobname, schedule, active from cron.job;
```

## 5. Sube las páginas web

1. En la Terminal, mira primero cómo quedan:

   ```sh
   cd ~/QFaith && git pull && npm run paginas -- --vista-previa && open paginas-web/borrador/index.html
   ```

2. Con los textos revisados, haz las definitivas:

   ```sh
   npm run paginas && open paginas-web/para-publicar
   ```

   Si se puede entrar con Google o con Apple: `npm run paginas -- --con-google-y-apple`.
3. Sube **la carpeta `para-publicar`** a un sitio de alojamiento. Vale cualquiera que sirva archivos tal
   cual. Uno gratuito es [Cloudflare Pages](https://developers.cloudflare.com/pages/):
   se arrastra la carpeta y se le pone tu dominio. **No enciendas sus estadísticas**: las páginas no
   llevan ninguna, y la política lo dice.

   Nunca subas la carpeta `borrador`.

**Listo cuando** abres estas cuatro en el teléfono, sin haber entrado en ningún sitio:

- `https://tu-dominio/privacidad.html`
- `https://tu-dominio/condiciones.html`
- `https://tu-dominio/ayuda.html`
- `https://tu-dominio/eliminar-cuenta.html`

## 6. Dile a la aplicación dónde está todo

En la Terminal, uno por uno, cambiando lo que va entre comillas:

```sh
eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value "https://tu-proyecto.supabase.co"
eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "la clave publishable"
eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_CORREO_AYUDA --value "el correo del paso 3"
eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_URL_PRIVACIDAD --value "https://tu-dominio/privacidad.html"
eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_URL_CONDICIONES --value "https://tu-dominio/condiciones.html"
eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_EDAD_MINIMA --value "la edad que dicen las condiciones"
```

Las dos primeras son las del proyecto **nuevo**, el del paso 4. **Nunca la clave secreta.** No pongas
la del Acompañante: así sale apagado.

**Listo cuando** `eas env:list --environment production` enseña las seis.

## 7. Compila

```sh
eas build --platform all --profile production
```

Es [el paso 7 de la guía de compilar](compilar-y-probar.md#7-compilar-para-las-tiendas). Si falta una
variable o has puesto la clave secreta, se para y lo dice. Avisa de que el Acompañante y entrar con
Apple están apagados: es lo que se quiere.

Si pregunta por el cifrado, contesta lo que haya dicho [el profesional](tiendas/cifrado.md).

**Listo cuando** en [expo.dev](https://expo.dev) salen las dos terminadas.

## 8. Pruébala en iPhone con TestFlight

1. `eas submit --platform ios --latest`. Pide tu cuenta de Apple y crea la ficha si no existe. Si el
   nombre está cogido, no elijas otro sobre la marcha: sale en la aplicación, las páginas y los textos.
2. En App Store Connect, *TestFlight*, crea un grupo **interno** contigo e instálala desde la aplicación
   TestFlight.
3. Repite [las pruebas](compilar-y-probar.md#5-qué-probar-primero). Esta vez es contra el servidor de
   verdad: crea la cuenta desde cero.
4. Crea aquí [la cuenta de prueba para quien revisa](tiendas/notas-de-revision.md#antes-la-cuenta-de-prueba).
5. Si quieres más gente, crea un grupo **externo**. Apple revisa la primera versión antes de dejarles
   entrar.

**Listo cuando** la has usado unos días sin fallos, también sin conexión y en un segundo teléfono.

## 9. Pruébala en Android con la prueba cerrada

1. En Play Console, crea la aplicación: gratis, en español.
2. Descarga de expo.dev el archivo `.aab` y súbelo en *Pruebas → Prueba interna*
   ([cómo, paso a paso](https://docs.expo.dev/submit/android-manual/)). Pruébala tú.
3. Contesta todo lo de *Contenido de la aplicación*. Las respuestas están en
   [la ficha](tiendas/ficha-google-play.md#lo-demás-que-pide-play-console).
4. Crea la **prueba cerrada**. Si tu cuenta es personal y nueva, Google pide **12 personas apuntadas 14
   días seguidos** ([la norma](https://support.google.com/googleplay/android-developer/answer/14151465)):
   - Invita a **15 o más**: si alguien se sale y quedan menos de 12, la cuenta se para.
   - Tienen que aceptar la invitación con su cuenta de Google, instalarla y no salirse.
   - Pídeles que la usen y que te cuenten qué falla. Apúntalo: Google pregunta qué cambiaste.
5. A los 14 días, pulsa **Solicitar acceso a producción** y contesta. Suele tardar una semana.

**Listo cuando** Google te da acceso a producción.

## 10. Rellena las fichas

1. Repite las capturas de las pantallas que hayan cambiado y súbelas, con la imagen destacada de
   Google. [La primera tanda](tiendas/README.md#las-imágenes-para-después) ya está hecha.
2. Copia los textos de [App Store](tiendas/ficha-app-store.md) y de
   [Google Play](tiendas/ficha-google-play.md). Si cambias uno, `npm run fichas` te dice si cabe.
3. Contesta [la privacidad de Apple](tiendas/privacidad-apple.md),
   [los datos de Google](tiendas/seguridad-de-datos-google.md) y
   [la edad](tiendas/edad-y-permisos.md).
4. Pega [las notas para quien revisa](tiendas/notas-de-revision.md) y la cuenta de prueba.
5. Elige los países. Si no está la declaración francesa, quita Francia.

**Listo cuando** ninguna de las dos tiendas enseña nada pendiente.

## 11. Envíala

1. En App Store Connect, elige la compilación, marca **«Publicar esta versión manualmente»** y pulsa
   **Enviar a revisión**.
2. En Play Console, enciende primero la [publicación
   administrada](https://support.google.com/googleplay/android-developer/answer/9859654): así, al
   aprobarla, no sale hasta que tú digas. Después, *Producción → Crear versión*, con la misma que se
   probó. La primera sale para todo el mundo a la vez: ir por partes
   [solo se puede con las siguientes](https://support.google.com/googleplay/android-developer/answer/6346149).
3. Si la rechazan, no pasa nada: es corriente en la primera. Lee qué regla dice, corrígelo o explícalo
   en el mismo sitio, y vuelve a enviarla.

**Listo cuando** las dos dicen que está aprobada. Publícalas y descárgala tú de cada tienda.

## Después

**Cada día**, mira [si alguien ha avisado de un abuso](../supabase/README.md#avisos-de-abuso) y el
buzón de ayuda.

**Si alguien pide por correo que elimines su cuenta:**

1. Contesta a la dirección **de la cuenta**, no a la que te escribe si es otra, y espera a que lo
   confirme. No le pidas la contraseña.
2. En Supabase, *SQL Editor*, con su correo:

   ```sql
   insert into public.account_deletion_requests (user_id)
     select id from auth.users where email = lower('su-correo@ejemplo.com')
   on conflict do nothing;

   select r.scheduled_for as se_eliminara
     from public.account_deletion_requests r join auth.users u on u.id = r.user_id
    where u.email = lower('su-correo@ejemplo.com') and r.status = 'pendiente';
   ```

   Si sale una fecha, está pedido. Es lo mismo que hace el botón de la aplicación, y durante 30 días lo
   puede cancelar desde ella. Si no sale nada, no hay ninguna cuenta con ese correo.
3. Dile la fecha.

**Con cada versión nueva**, repite los pasos 7, 8 y 11, y escribe las novedades. Si cambia qué se guarda
o con quién se comparte, cambia antes la política, las páginas y lo que se contestó en las tiendas.
