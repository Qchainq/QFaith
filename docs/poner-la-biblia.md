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
