# Poner la Biblia

La aplicación no trae ningún texto bíblico dentro: lo lee de la base de datos. Mientras no
haya ninguna traducción cargada, la pestaña Biblia sale vacía.

Hay dos maneras, y se pueden tener las dos a la vez:

| | Reina-Valera 1909 | API.Bible |
| --- | --- | --- |
| Licencia | Dominio público | La de cada editorial, por el plan contratado |
| Sin conexión | Sí, se descarga en el teléfono | No |
| Coste | Nada | El del plan |
| Qué hace falta | Dos archivos de este proyecto | Una clave, y publicar una función |

## Reina-Valera 1909

Son dos archivos, los dos en `supabase/biblia/`: el que prepara todo (`cargar-rv1909.sql`)
y el texto (`rv1909.csv`). No hace falta ninguna clave.

1. En la Terminal del Mac, trae lo último y deja listos los dos archivos. El primero queda
   copiado, y se abre la carpeta donde está el segundo:

   ```bash
   cd ~/QFaith && git pull && pbcopy < supabase/biblia/cargar-rv1909.sql && open supabase/biblia
   ```

2. En Supabase, abre **SQL Editor**, pega y pulsa **Run**. Contesta «AHORA SUBE EL TEXTO».
3. Abre **Table Editor**, entra en la tabla `aaa_subir_biblia_aqui` y elige **Insert → Import
   data from CSV**. Arrastra `rv1909.csv` y confirma. No lo abras antes con Excel ni con
   Numbers: al guardarlo cambian los acentos.
4. Vuelve a **SQL Editor** y pulsa **Run** otra vez, sobre lo mismo. Tiene que decir «LISTO»,
   con 66 libros y 31102 versículos.
5. Cierra del todo la aplicación en el teléfono y vuelve a abrirla.

El panel puede avisar de que hay una «operación destructiva»: es la tabla de paso, que se
borra al terminar. Se acepta.

Se puede repetir cuantas veces haga falta. Si el texto llega a medias o con los acentos
estropeados, no se cambia nada y el resultado dice qué hacer.

**Qué texto es.** La Reina-Valera de 1909, con su español de entonces («á», «fué», «crió
Dios»). En los Salmos, el título va dentro del versículo 1, como en la edición impresa. Sale
del texto digital de eBible.org, con 18 erratas de la copia corregidas. Está en dominio
público: así la publican eBible.org y el Proyecto Gutenberg. Antes de publicar la aplicación
en las tiendas, que lo confirme quien revise lo legal.

## API.Bible

Sirve muchas traducciones modernas sin guardarlas: cada capítulo se le pide en el momento,
así que **solo funcionan con conexión**. La clave no va en la aplicación, porque cualquiera
podría sacarla de ahí. La tiene Supabase, y una función llamada `Biblia` pregunta por todos.

1. **Guarda la clave.** En Supabase, *Edge Functions → Secrets*, con el nombre
   `API_BIBLE_KEY`. No la mandes por un chat ni la pongas en el código.
2. **Elige las traducciones** en la web de API.Bible, en tu aplicación: *Plan → Additional
   Bibles → Edit Bible Licenses*. Las abiertas entran solas; de las que tienen derechos, el
   plan gratuito deja escoger hasta tres.
3. **Copia la función.** En la Terminal del Mac:

   ```bash
   cd ~/QFaith && git pull && pbcopy < supabase/functions/biblia/index.ts
   ```

4. **Publícala.** En Supabase, *Edge Functions → Deploy a new function → Via Editor*. De
   nombre, `Biblia`, con la primera en mayúscula: si no es igual, la aplicación no la encuentra. Borra lo que trae de ejemplo, pega y pulsa **Deploy function**.
5. En esa función, pestaña *Settings*, **apaga «Verify JWT with legacy secret»** y guarda. La
   función ya comprueba ella que quien pregunta tiene cuenta, y ese interruptor solo deja pasar
   las sesiones firmadas a la antigua: con las de ahora no entraría nadie.
6. Instala la última versión de la aplicación, ábrela con conexión y entra en **Biblia**. Si ya
   tenías otra traducción, toca su nombre: las nuevas salen en «Solo con conexión».

Al cambiar las traducciones en API.Bible no hay que tocar nada: la lista se pone al día sola,
en tres horas como mucho. La que se quite deja de salir, y los favoritos y las notas que tenga se conservan.

Solo se traen las que están en español. Para añadir otros idiomas, crea otro secreto llamado
`API_BIBLE_IDIOMAS` con sus códigos de tres letras: `spa,eng`.

### Lo que hay que saber

- **El plan gratuito es para proyectos sin ánimo de lucro.** Antes de cobrar por la aplicación
  hace falta un plan de pago y la licencia de cada traducción con derechos.
- **Son 5.000 consultas al mes entre todas las personas**, unas 160 al día. Cada capítulo que
  se abre gasta una, y también comparar, el versículo del día y buscar. Al acabarse, esas
  traducciones dejan de leerse hasta que se renueve; la que esté descargada sigue igual.
- **Cada persona puede hacer 100 al día**, para que una sola no gaste las de todas. Se cambia
  con un secreto llamado `API_BIBLE_AL_DIA`. Las cuenta la base de datos desde la migración
  0045; sin ella se lee igual, pero nadie las cuenta.
- **La Reina-Valera 1960 no está en API.Bible.** Se pide a la Sociedad Bíblica Americana.
- A API.Bible le llega qué capítulo o qué palabras se piden, y nunca quién. La aplicación lo
  dice en la pantalla de traducciones y antes de buscar.

### Si no sale

En Supabase, *Edge Functions → Biblia → Logs*. La función escribe por qué ha fallado:

| Dice | Qué hacer |
| --- | --- |
| Nada | No le llega ninguna petición: mira el nombre de la función y «Verify JWT» |
| `sin_configurar` | Falta el secreto, o no se llama `API_BIBLE_KEY` |
| `clave_no_valida` | La clave está mal copiada, o se cambió en API.Bible |
| `cuenta_suspendida` | API.Bible ha parado la cuenta. Escríbeles |
| `sin_permiso_en_la_base` | En *SQL Editor*, ejecuta la orden de debajo de esta tabla |
| `sin_cupo` | Se han gastado las consultas del día o del mes |
| `demasiadas_hoy` | Alguien ha llegado a su tope del día. A las demás personas no les afecta |
| `sin_texto` | Ha contestado de una forma que la función no entiende. Hay que corregirla |
| `api_bible_no_contesta` | Es cosa de ellos. Prueba más tarde |

Los proyectos de Supabase dejan escribir a sus funciones desde que se crean. Si el tuyo no:

```sql
grant select, insert, update on public.bible_translations, public.bible_books to service_role;
```
