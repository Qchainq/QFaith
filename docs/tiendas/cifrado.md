# La declaración sobre el cifrado

> **Esto lo decide un profesional**, no esta guía ni quien programa. Es una declaración ante la ley de
> exportación de Estados Unidos, y la firma quien tiene la cuenta. Aquí está lo que necesita saber.

Una aplicación que cifra se considera material que se exporta, aunque sea gratis. Al subir cada
versión, App Store Connect pregunta qué cifrado usa. Google Play no lo pregunta, pero al publicar se
acepta cumplir la misma ley.

## Qué usa la aplicación

| Para qué | Con qué | Lo pone |
| --- | --- | --- |
| Hablar con el servidor | TLS | El teléfono |
| Cifrar lo que se escribe y los archivos | XChaCha20-Poly1305 | La aplicación (`@noble/ciphers`) |
| Sacar las claves de la contraseña | Argon2id, HKDF y HMAC con SHA-2 | La aplicación (`@noble/hashes`) |
| Cifrar para otra persona lo que se le comparte | X25519 | La aplicación (`@noble/curves`) |
| Cifrar la base de datos del teléfono | AES-256 | La aplicación (SQLCipher) |

- Son métodos **públicos y conocidos**. No hay ninguno propio.
- **No son solo los del teléfono**: van dentro de la aplicación. Es lo que cambia la respuesta.
- El cifrado protege lo que la persona escribe. No es solo para entrar en la cuenta.

## Lo que va a preguntar App Store Connect

| Lo que se conteste | Lo que pide Apple |
| --- | --- |
| Solo el cifrado que trae el teléfono | Nada |
| **Métodos conocidos, además o en lugar de los del teléfono** | Una declaración francesa, **si se ofrece en Francia** |
| Métodos propios o no reconocidos | Una clasificación de Estados Unidos (CCATS), y la declaración francesa |

([Fuente](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/).)
Por lo que usa, **parece el segundo caso**. Que lo confirme el profesional.

Expo hace la misma pregunta con otras palabras al compilar para iPhone (*«iOS app only uses
standard/exempt encryption?»*). Las dos respuestas tienen que coincidir.

## Lo que tiene que decidir

1. **Qué se contesta** en App Store Connect, y si el código tiene que quedar clasificado de alguna
   manera por estar publicado.
2. **Si hay que enviar un informe anual** al gobierno de Estados Unidos (*self-classification report*,
   a principios de año).
3. **Francia.** O se prepara la declaración ante su agencia de seguridad (ANSSI), o se quita Francia de
   los países de la primera versión. Quitarla es lo más rápido, y se puede añadir después.
4. **Otros países** con reglas propias sobre el cifrado, si se van a marcar todos.

## Cuando esté decidido

La respuesta se puede dejar escrita en `app.config.ts` (`ios.config.usesNonExemptEncryption`) para que
no lo pregunte con cada versión. **Hoy no está puesta, a propósito**: sería contestar por quien tiene
que decidirlo.
