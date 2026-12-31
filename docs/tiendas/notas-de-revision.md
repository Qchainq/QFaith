# Notas para quien revisa la aplicación

Apple y Google abren la aplicación con una cuenta que les damos. Si no pueden entrar, o no ven
cómo se avisa de un abuso, la rechazan. Lo de abajo se pega tal cual, en inglés, porque es lo que
leen.

## Antes: la cuenta de prueba

1. **Créala desde la propia aplicación**, en la versión de las tiendas, con un correo tuyo que solo
   sirva para esto. Las que se crean en el panel de Supabase no valen: la contraseña no llega allí,
   llega otra clave que saca de ella el teléfono.
2. Escribe el código que llega al correo. Quien revisa no podrá abrir ese buzón, así que la cuenta
   tiene que quedar confirmada.
3. Ponle **solo textos inventados**: una entrada en el diario, dos peticiones, una reunión, una
   predicación a medias y un plan empezado.
4. Con otra cuenta tuya, crea el espacio de una iglesia de prueba, acepta en él a la primera y
   compártele una petición. Así pueden ver cómo se recibe, cómo se avisa de un abuso y cómo se deja
   de recibir.
5. Entra con ella en un teléfono nuevo y comprueba que se abre todo solo con el correo y la
   contraseña.
6. Mientras la aplicación esté en las tiendas, no la elimines ni le cambies la contraseña: la usan en
   cada revisión.

**El correo y la contraseña de esa cuenta no se escriben aquí**, que esto es público. Van en App
Store Connect (*Información para la revisión → Es necesario iniciar sesión*) y en Play Console
(*Contenido de la aplicación → Acceso a la aplicación*).

## Notas para Apple

Caben 4.000 bytes. Cambia lo que va entre corchetes.

```text
HOW TO SIGN IN
Tap "I already have an account" and use the demo account provided above. No code is needed. If the device has Face ID, Touch ID or a passcode, the app asks for it each time it opens (tap "Open").
The account has sample content, all invented, and belongs to a demo church. The app follows the device language: English or Spanish.

WHAT IT IS
A private journal, prayer list, Bible reader, calendar and sermon planner for Christians who lead or serve in a church. It is free. This version has no in-app purchases, ads, analytics, tracking or AI features.

ENCRYPTION
What people write (journal, prayers, notes, meetings, sermons, photos, voice notes) is encrypted on the device with a key opened by their password. We cannot read it or recover it. Some data is not encrypted this way because the app needs it: dates, categories, reminders, the mood a person selects, the verses they highlight, and what a church publishes. The privacy policy lists it all.

ACCOUNT DELETION
Home > portrait at the top right > Your account > Delete account > Request deletion. It is deleted 30 days later, and can be cancelled until then. Without the app: https://[dominio]/eliminar-cuenta.html

CONTENT PEOPLE SHARE
There is no public feed, no search for people and no open chat. People can only share inside a church they joined with a code, once someone who runs it accepts them.
They can share a prayer request or a short thought about a group Bible reading, encrypted for each person who receives it. A church can publish its name, groups, events and sermons, which are not encrypted.
- Terms: accepted with a checkbox when creating the account. They forbid threats, harassment, hate, sexual content, scams and sharing other people's private matters.
- Report: "Report abuse" is on every prayer, thought or group reading received, and on every church, group, event and sermon. To try it: Home > Church > Requests, and open the prayer shared with the demo account.
- Block: "Stop receiving from this person", in the same place. It works both ways and can be undone in Church > Who you don't receive from.
- What we do: a person reviews reports within [plazo]. We can stop someone from sharing, remove what a church publishes, or close its space.
- Filtering: text is checked on the phone before it is shared, for insults, slurs and threats, in English and Spanish. What a church publishes, and the names people use, cannot be posted with them. In a prayer or thought, which are end-to-end encrypted and go only to people of one's own church, the writer is warned first. To try it: use any swear word as the name of a church group.

PERMISSIONS
Asked only when needed; the app works without them. Camera and photos: add a picture to an entry or to the profile. Microphone: record a voice note. Notifications: reminders the person sets, scheduled on the device, with no private text on the lock screen. Face ID: open the app.

BIBLE TEXT
Reina-Valera 1909, in the public domain.

CONTACT
[correo]
```

### Qué dice

Lo mismo que la política y las condiciones: cómo entrar, qué va cifrado y qué no, dónde se elimina
la cuenta, qué se comparte y con quién, cómo se avisa y qué hacemos, y para qué es cada permiso.

Si al publicarla se puede entrar con Google o con Apple, o se usa API.Bible, hay que añadirlo.

## Notas para Google

En *Acceso a la aplicación*, el nombre de usuario, la contraseña y esto:

```text
Tap "I already have an account" and sign in with the email and password above. No code is needed. If the phone has a screen lock, the app asks for it each time it opens (tap "Open"). The account has sample content, all invented, and belongs to a demo church: Home > Church. The app follows the device language: English or Spanish.
```

## Lo que puede dar problemas

- **Un filtro de contenido.** Apple pide a las aplicaciones donde se comparte algo un método para
  filtrar lo que no debe estar, además de avisar, bloquear y dar un contacto
  ([regla 1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content)).
  Se mira en el teléfono, al enviar: lo que ve toda la iglesia no sale con insultos ni amenazas, y
  en una oración, que va cifrada, se avisa y decide quien la escribe. Es una lista de palabras
  (`src/shared/services/contenido/loQueHiere.ts`) y no lo encuentra todo: no mira fotos, que no se
  pueden compartir, ni entiende el tono.
- **El plazo.** Si se escribe «24 horas», alguien tiene que mirar los avisos todos los días:
  [cómo se miran](../../supabase/README.md#avisos-de-abuso).
