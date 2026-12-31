# Lo que hay que devolver a los textos legales si se enciende el Acompañante

> **BORRADOR. No tiene validez legal.** Lo tiene que revisar un abogado, como los demás.

La primera versión sale con el Acompañante apagado, y los textos legales no hablan de él: se estaría
explicando algo que nadie ve. Aquí está guardado lo que decían, y de dónde salió cada trozo.

**Antes de encenderlo** ([guía](../encender-el-acompanante.md)):

1. Devuelve cada trozo a su sitio, en los dos idiomas, y vuelve a numerar los apartados.
2. Rellena `[proveedor de IA]` y lo que diga su contrato.
3. Que lo revise un abogado. Avisa también a quienes ya tienen cuenta.
4. Cambia lo que se contestó a [las tiendas](../tiendas/privacidad-apple.md#si-algo-cambia), y haz las
   páginas con `npm run paginas -- --con-acompanante`.

## Español

**Política, «En pocas palabras»:**

```text
- **Si usas el Acompañante, lo que le escribes sí se lee fuera de tu teléfono**, porque sin leerlo
  no se puede contestar. Solo pasa si das permiso.
```

**Política, apartado 2:**

```text
**Tus conversaciones con el Acompañante** también se guardan así. Pero cuando le preguntas algo,
los últimos mensajes de esa conversación pasan por nuestro servidor sin este cifrado, camino de
la inteligencia artificial que contesta. Solo ocurre si das permiso, y nuestro servidor no los
guarda. Está explicado en el apartado 8.
```

**Política, apartado 3, en la tabla:**

```text
| Acompañante | Cuántos mensajes hay, de quién es cada uno y cuántas preguntas haces al día |
```

**Política, apartado 5:**

```text
| Responderte con el Acompañante, si lo permites | La conversación que envías | [por decidir; ver debajo] |
```

**Política, apartado 7, en la fila de Supabase:**

```text
Si usas el Acompañante, también pasa por aquí lo que se le envía, sin ese cifrado y sin guardarse
```

**Política, apartado 7:**

```text
| [proveedor de IA] | Solo si usas el Acompañante y lo permites | La conversación que tienes abierta |
```

**Política, «Tus derechos»:**

```text
| Retirar el permiso al Acompañante | Sal de él: vuelve a preguntar la próxima vez |
```

**Política, apartado propio, después del 7:**

```text
## 8. El Acompañante

[Quitar este apartado, y lo que se dice de él en los demás, si se publica con el Acompañante
apagado.]

El Acompañante responde con inteligencia artificial de [proveedor de IA].

- Te pide permiso cada vez que entras. Sin él no se envía nada.
- Se envían los últimos mensajes de la conversación abierta, 40 como mucho, y unas
  instrucciones que son iguales para todo el mundo. No se envían tu nombre, tu correo, tu
  diario, tus oraciones ni tus notas. Lo que tú escribas en el mensaje sí se envía.
- Si lo que escribes parece una emergencia, tu teléfono te muestra a quién acudir, y ese
  mensaje no se envía. Es un filtro automático y puede fallar.
- Lo que se envía pasa por nuestro servidor, que pide la respuesta y te la devuelve. No lo guarda.
  [Cuánto tiempo lo guarda el proveedor de IA y si lo usa para entrenar, según el contrato.]
- La conversación se guarda cifrada con lo demás. Puedes borrarla con «Borrar toda la memoria».
- Si nos avisas de una respuesta que no está bien, recibimos tu cuenta, el motivo, la fecha y la
  versión del Acompañante. No recibimos la respuesta ni lo que escribiste.
```

**Política, «Cuánto tiempo se guardan»:**

```text
Los avisos de abuso y los de respuestas del Acompañante: un año desde que se revisan. Y al
eliminar la cuenta, los dos se quedan sin decir quién avisó.
```

**Condiciones, apartado 2, tras «No habla en nombre de Dios»:**

```text
Tampoco lo hace el Acompañante.
```

**Condiciones, apartado propio, después del 7:**

```text
## 8. El Acompañante

[Quitar este apartado, y lo que se dice de él en los demás, si se publica con el Acompañante
apagado.]

El Acompañante es una inteligencia artificial, no una persona.

- Sirve para estudiar pasajes y preparar devocionales. **Puede equivocarse**, también al citar
  la Biblia: compruébalo en tu Biblia y habla con tu pastor.
- No da consejo médico, psicológico, legal ni pastoral.
- Trata de reconocer cuándo alguien necesita ayuda urgente y le dice a quién acudir, pero puede
  no darse cuenta. No cuentes con él para una emergencia.
- Si contesta algo que no está bien, puedes avisarnos desde esa misma respuesta.
- Hay un tope de preguntas al día.
- No lo uses para hacer daño ni para saltarte sus límites.
```

## Inglés

**Policy, “In a few words”:**

```text
- **If you use the Companion, what you write to it is read outside your phone**, because it can’t
  be answered without reading it. That only happens if you allow it.
```

**Policy, section 2:**

```text
**Your conversations with the Companion** are saved this way too. But when you ask it something, the
latest messages of that conversation go through our server without this encryption, on their way to
the artificial intelligence that answers. That only happens if you allow it, and our server doesn’t
keep them. Section 8 explains it.
```

**Policy, section 3, in the table:**

```text
| Companion | How many messages there are, who wrote each one and how many questions you ask in a day |
```

**Policy, section 5:**

```text
| Answering you with the Companion, if you allow it | The conversation you send | [to be decided; see below] |
```

**Policy, section 7, Supabase row:**

```text
If you use the Companion, what is sent to it also goes through here, without that encryption and without being kept
```

**Policy, section 7:**

```text
| [proveedor de IA] | Only if you use the Companion and allow it | The conversation you have open |
```

**Policy, “Your rights”:**

```text
| Withdraw the Companion’s permission | Leave it: it will ask again next time |
```

**Policy, its own section, after 7:**

```text
## 8. The Companion

[Remove this section, and what the others say about it, if the app is published with the Companion
turned off.]

The Companion answers with artificial intelligence from [proveedor de IA].

- It asks for your permission every time you go in. Without it, nothing is sent.
- The latest messages of the open conversation are sent, 40 at most, along with instructions that
  are the same for everyone. Your name, your email, your journal, your prayers and your notes are
  not sent. Whatever you write in the message is.
- If what you write looks like an emergency, your phone shows you who to turn to, and that message
  is not sent. It’s an automatic filter and it can fail.
- What is sent goes through our server, which asks for the answer and passes it back to you. It
  doesn’t keep it. [How long the AI provider keeps it and whether it’s used for training, according
  to the contract.]
- The conversation is saved encrypted, like everything else. You can delete it with “Erase all
  memory”.
- If you report an answer that isn’t right, we receive your account, the reason, the date and the
  Companion’s version. We don’t receive the answer or what you wrote.
```

**Policy, “How long it’s kept”:**

```text
Abuse reports and reports about the Companion’s answers: one year after they’re reviewed. When the
account is deleted, both stay without saying who reported.
```

**Terms, section 2, after “It doesn’t speak for God”:**

```text
Neither does the Companion.
```

**Terms, its own section, after 7:**

```text
## 8. The Companion

[Remove this section, and what the others say about it, if the app is published with the Companion
turned off.]

The Companion is an artificial intelligence, not a person.

- It’s for studying passages and preparing devotionals. **It can be wrong**, even when quoting the
  Bible: check it in your Bible and talk with your pastor.
- It doesn’t give medical, psychological, legal or pastoral advice.
- It tries to recognize when someone needs urgent help and tells them who to turn to, but it may
  miss it. Don’t rely on it in an emergency.
- If it answers something that isn’t right, you can report it to us from that same answer.
- There is a daily limit on questions.
- Don’t use it to do harm or to get around its limits.
```
