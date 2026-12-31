# Textos legales: borradores

> **Son BORRADORES y no tienen validez hasta que los revise un abogado.** No se publican así.

| | Español | Inglés |
| --- | --- | --- |
| Política de privacidad | [politica-de-privacidad.md](politica-de-privacidad.md) | [privacy-policy.md](privacy-policy.md) |
| Condiciones de uso | [condiciones-de-uso.md](condiciones-de-uso.md) | [terms-of-use.md](terms-of-use.md) |
| Eliminar la cuenta | [eliminar-la-cuenta.md](eliminar-la-cuenta.md) | [delete-your-account.md](delete-your-account.md) |

Lo que dicen de los datos está sacado del código, para que el profesional parta de lo que la
aplicación hace de verdad. **Si cambia qué se cifra, qué se guarda o con quién se comparte, hay
que cambiarlo aquí**: lo que va en claro está en `MAPEO_ENTIDADES`
(`src/shared/services/supabase/puertoRemotoSupabase.ts`).

La primera versión sale con el Acompañante apagado, así que aquí no se nombra. Lo que se decía de
él está en [si-se-enciende-el-acompanante.md](si-se-enciende-el-acompanante.md).

## Los huecos

Se llaman igual en los seis documentos, para rellenarlos con buscar y reemplazar.

| Hueco | Qué va |
| --- | --- |
| `[fecha de publicación]` | La del día en que se publican |
| `[responsable]`, `[dirección]`, `[país]` | La persona o empresa que responde de la aplicación |
| `[correo]` | Uno que alguien lea. Conviene que sea el de la Ayuda |
| `[proveedor de correo]` | El que se ponga en Supabase para enviar los códigos |
| `[región]` | La del proyecto de Supabase: *Project Settings → General* |
| `[plazo de los registros técnicos]`, `[plazo de las copias]` | Los del plan de Supabase contratado |
| `[autoridad de protección de datos]` | La del país |
| `[plazo de lo de una iglesia]` | Se decide: ver debajo |
| `[edad mínima]`, `[ley aplicable]`, `[tribunales]`, `[plazo…]` | Se deciden: ver debajo |

Las frases largas entre corchetes son avisos para quien lo redacta. Al terminar no puede quedar
ninguno: `npm run paginas` enseña los que faltan.

## Lo que decide el dueño

- **La edad mínima**, de 13 a 18. Al crear la cuenta hay que confirmar que se tiene, y nada más la
  comprueba. Si hace falta el permiso de los padres, hay que programarlo.
- **La ley y los tribunales**, y en qué países se ofrece.
- **Si puede cumplir lo que se promete**: revisar los avisos de abuso en un plazo, decir por qué
  se quita la posibilidad de compartir y avisar antes de los cambios. Todo eso se hace a mano.
  Un aviso que nadie revisa no se borra nunca: el año empieza a contar al revisarlo.
- **Cuánto se guarda lo de una iglesia.** Hoy no se borra nada: ni sus eventos pasados, ni quién fue,
  ni una iglesia cerrada. De quien elimina su cuenta sí se borra lo suyo. Si se promete un plazo, hay
  que programarlo.

## Lo que decide el profesional

- **La base jurídica.** La fe es una categoría especial de datos (artículo 9 del RGPD). Al crear la
  cuenta hay dos casillas sin marcar: una para las condiciones, con la edad, y otra aparte para
  que se guarden los datos sobre la fe y el ánimo. **Que revise lo que dicen** (`legal`, en
  `src/shared/i18n/locales/`) y si hay que guardar constancia: hoy no se apunta, pero sin
  marcarlas no se puede crear una cuenta.
- **Lo que va en claro y es delicado**: el estado de ánimo, la categoría de una oración (una es
  «salud») y los versículos que se subrayan. Hay que justificarlo o cifrarlo.
- **La responsabilidad**, los derechos de los consumidores y los acuerdos con Supabase, el
  proveedor de correo y el de IA: encargo del tratamiento y salida de datos de Europa.
- **Qué papel tiene cada iglesia.** Quien la dirige ve nombres, grupos y asistencia. Puede ser
  responsable de esos datos junto a nosotros, y entonces hace falta un acuerdo con cada una.
- **Si hace falta una evaluación de impacto**, por tratar datos de religión.
- **Las condiciones de Apple.** Se puede usar su contrato estándar o el propio, que tiene que
  llevar unas cláusulas mínimas. En los foros de Apple cuentan rechazos por no pedir que se
  acepten las condiciones con un gesto claro.

## Cómo se publican

1. Con los huecos rellenos y la revisión hecha, quita los avisos de borrador. Comprueba en
   Supabase que las tareas diarias de borrado están en marcha: los plazos que promete la
   política (30 días, un año) dependen de ellas.
2. Haz las páginas con `npm run paginas` y súbelas a un sitio `https` que se abra sin iniciar
   sesión: [cómo](../publicar.md). Salen en `paginas-web/para-publicar/`, cada una con los dos
   idiomas, porque la aplicación guarda **una dirección por documento**. Mientras quede un hueco,
   un aviso de borrador o una mención del Acompañante, no las hace y dice qué falta. Para verlas
   antes, marcadas como borrador: `npm run paginas -- --vista-previa`.
3. Pon las dos direcciones y la edad en las variables del proyecto en
   [expo.dev](https://expo.dev), en el entorno `production`:

   ```sh
   eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_URL_PRIVACIDAD --value "https://…"
   eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_URL_CONDICIONES --value "https://…"
   eas env:set --environment production --visibility plaintext --name EXPO_PUBLIC_EDAD_MINIMA --value "…"
   ```

4. Vuelve a compilar. Al crear la cuenta salen los enlaces y una casilla por documento, y en
   **Ayuda**, los enlaces. Mientras falte una dirección, de ese documento no se dice nada en la
   aplicación.
5. Pon la de privacidad también en las fichas de App Store y de Google Play, y rellena allí qué
   datos se recogen. Tiene que decir lo mismo que la política.
6. Google Play pide además [una dirección web para eliminar la cuenta](https://support.google.com/googleplay/android-developer/answer/13327111)
   sin tener la aplicación. Es `eliminar-cuenta.html`. Dice lo mismo que los apartados 9 y 10 de la
   política: si cambian, hay que cambiarla.
