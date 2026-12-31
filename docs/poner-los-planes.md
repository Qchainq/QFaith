# Poner los planes de lectura

La aplicación no trae los planes dentro: los lee de la base de datos. Mientras no se carguen,
en **Planes** solo están los que se prepara cada persona.

Hay 18 escritos, en español y en inglés. Cada quien ve los de su idioma:

| Plan | Días |
| --- | --- |
| Ansiedad, perdón, matrimonio, familia, servicio, evangelismo, liderazgo, juventud, sabiduría, fe y esperanza | 7 cada uno |
| La semana de la Pascua | 8 |
| Para empezar a leer la Biblia | 14 |
| Servir a quienes diriges | 14 |
| El Evangelio de Marcos | 16 |
| Camino a la Navidad | 24 |
| Un salmo cada día | 30 |
| Proverbios, un capítulo al día | 31 |

## Ponerlos

Es un solo archivo y no hace falta ninguna clave.

1. En la Terminal del Mac, trae lo último y déjalo copiado:

   ```bash
   cd ~/QFaith && git pull && pbcopy < supabase/planes/cargar-planes.sql
   ```

2. En Supabase, abre **SQL Editor**, pega y pulsa **Run**. Tiene que decir «LISTO», con 18
   planes en español, 18 en inglés y 428 días.
3. En el teléfono, cierra del todo la aplicación, ábrela con conexión y entra en **Planes**.

Si dice que faltan migraciones, primero va el
[paso 1 de la guía de compilar](compilar-y-probar.md). No se ha cambiado nada.

Los pasajes salen de la traducción que lea cada persona, así que hace falta tener
[una Biblia puesta](poner-la-biblia.md). Sin ella, el plan se ve, pero la lectura no se abre.

**Se puede repetir cuantas veces haga falta.** No duplica ni borra nada, y quien ya esté
leyendo un plan sigue en su día, con lo que haya escrito.

## Corregir un texto

Cámbialo en `supabase/planes/cargar-planes.sql`, no en el panel: la próxima vez que se pegue el
archivo, volvería a quedar lo de aquí. Después, repite los pasos de arriba. A quien ya esté
leyendo ese plan le llega en un día como mucho.

En un plan publicado no se cambia el orden de los días ni se quita ninguno: a quien vaya por el
sexto le tocaría otra lectura. Un plan nuevo se añade al final, con el número siguiente. Una
prueba del proyecto avisa si algo de esto se mueve, si un pasaje no existe o si falta un idioma.

En la aplicación salen agrupados por temas. El de cada plan está en
`src/modules/planes/models/temas.ts`, por su número: al añadir uno hay que ponerlo también ahí, y
otra prueba lo recuerda. A quien tenga una versión de antes le sale al final, en «Otros planes».

## Retirar un plan

En **Table Editor**, tabla `reading_plans`, busca el plan y pon `is_published` en `false`. Hay
una fila por idioma. Aunque se vuelva a pegar el archivo, sigue retirado.

Deja de ofrecerse. A quien lo esté leyendo se le conserva lo que escribió, pero en un día como
mucho deja de tener los días por leer. Para que vuelva, ponlo en `true`. **No borres la fila.**

## Qué son y qué no

Cada día trae un título, unas frases que sitúan el pasaje y dos preguntas abiertas. No llevan
versículos copiados, ni explican lo que cada iglesia entiende de forma distinta. Los de ansiedad y
perdón recuerdan que hablar con alguien de confianza o con un profesional es parte del camino.

**Antes de publicar la aplicación, que los lea alguien de la iglesia**, y el inglés, alguien que lo
hable de siempre. Se han comprobado con la Reina-Valera 1909, pero no los ha revisado ninguna
persona.
