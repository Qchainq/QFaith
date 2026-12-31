# Poner la limpieza de archivos

Cuando alguien elimina su cuenta, o vacía la papelera, la base de datos borra las fichas sola.
Los archivos —fotos, audios, documentos— están en otro sitio de Supabase y no se pueden borrar
desde ella. Lo hace una función pequeña, `limpieza`, que se pone una vez y se ejecuta cada noche.

**No corre prisa mientras la uses tú para probar, y tiene que estar antes de publicar.** Sin ella,
de una cuenta eliminada quedarían los archivos, cifrados y sin la clave que los abre.

## 1. Publicar la función

1. En la Terminal del Mac, esto la deja copiada:

   ```bash
   cd ~/QFaith && git pull && cat supabase/functions/limpieza/index.ts supabase/functions/_shared/archivosSinCuenta.ts supabase/functions/_shared/clavesDeServicio.ts | grep -v "^import .*_shared/" | pbcopy
   ```

2. En Supabase, _Edge Functions → Deploy a new function → Via Editor_. De nombre, `limpieza`,
   todo en minúsculas.
3. Borra lo que trae de ejemplo, pega y pulsa **Deploy function**.
4. En esa función, pestaña _Settings_, **apaga «Verify JWT with legacy secret»** y guarda. No la
   deja abierta: solo atiende a quien trae la clave secreta del proyecto, y lo comprueba ella.

## 2. Que se ejecute cada noche

1. En Supabase, _Project Settings → API Keys_, copia la clave **secreta**, la que empieza por
   `sb_secret_`. **No la pegues en ningún otro sitio que el del paso siguiente**: ni en un chat,
   ni en un correo, ni en el código.
2. _Integrations → Cron → Create job_. Si pide activar la extensión, actívala.
3. Rellena:

   | Campo | Valor |
   | --- | --- |
   | Nombre | `limpieza` |
   | Horario | `47 3 * * *` |
   | Tipo | _Supabase Edge Function_ |
   | Función | `limpieza` |
   | Método | `POST` |
   | Cabecera | De nombre, `apikey`. De valor, la clave que has copiado |

4. Guarda. Si más adelante cambias la clave secreta, cámbiala también aquí.

## 3. Comprobar que va

Al día siguiente, en _Edge Functions → limpieza → Invocations_:

| Lo que sale | Qué pasa |
| --- | --- |
| **200** | Va bien, aunque no hubiera nada que borrar |
| **401** | «Verify JWT» sigue encendido: paso 1, punto 4 |
| **403** | La cabecera no se llama `apikey`, o la clave no es la secreta de este proyecto |
| **500** | No acabó. Vuelve a intentarlo sola la noche siguiente |
