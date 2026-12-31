# Auditoría de Fase 3

Revisión de los 25 criterios de la **definición final del proyecto**
([Documento 14](master-prompt/14-ejecucion-pruebas-publicacion.md)), contra lo
que hay en el repositorio, no contra lo que se recuerda haber hecho.

El veredicto de cada criterio es uno de tres:

| | |
| --- | --- |
| **Cumplido** | Está hecho y hay algo que lo comprueba solo |
| **Parcial** | Está hecho lo que se puede hacer sin dispositivo, credenciales o decisión humana; falta lo demás, y se dice cuál |
| **Pendiente** | No está, y se dice de quién depende |

Ninguno se marca cumplido por existir el código: se marca cumplido cuando hay
una prueba que falla si deja de cumplirse. Es la diferencia entre una lista de
tareas y una auditoría.

---

## 1. Todos los módulos del MVP implementados — **Cumplido**

Los módulos de `src/modules/`, cada uno con lo que necesita de repositorio,
casos de uso, hooks y pantallas, y todos con pruebas.

Tres barridos montan las pantallas principales que una persona puede abrir y
comprueban, respectivamente, que todas se pintan con su cabecera y sin dejar a
la vista una clave de traducción (`pantallasModulos`), que todo lo pulsable
tiene nombre, papel y área táctil suficiente (`accesibilidadPantallas`), y que
ninguna estira el texto en una tableta (`responsivoPantallas`).

Los cuatro estados —cargando, vacío, error y sin conexión— se comprueban en
las pruebas de cada módulo, no en un barrido común: dependen de qué pide cada
pantalla y un barrido genérico no podría provocarlos de verdad.

Lo que falta a propósito está en
[«Aplazado para después del lanzamiento»](master-prompt/README.md#aplazado-para-después-del-lanzamiento).

## 2. Sin funciones simuladas visibles — **Cumplido**

Cuatro ajustes se guardaban y nadie los usaba. Ahora hacen lo que dicen:

- **Tema** e **Idioma** se aplican en toda la aplicación, también en la
  pantalla de bloqueo, y al cerrar sesión se vuelve a los del teléfono. Quien
  estrena cuenta empieza en el idioma de su teléfono y no en español.
- **Copia de seguridad cifrada**, apagada, no sube ni trae contenido ni
  archivos. La pantalla dice qué supone. Lo pendiente sube al encenderla.
- **Sincronizar solo con wifi** (antes «Descargar solo con wifi») cubre las dos
  direcciones, que es lo que pide el Documento 13. Usa `expo-network`, de la que
  solo se lee el tipo de conexión. Sin comprobar en un teléfono: con una VPN,
  iOS no dice qué hay debajo, y entonces espera.

Los dos últimos son de la cuenta: apagarlos en un teléfono los apaga en todos.
El perfil y los propios ajustes se siguen enviando, porque no son contenido.

Cero `TODO`, `FIXME`, `@ts-ignore` y `any` fuera de las pruebas. Lo comprueba
el linter en cada Pull Request, no una búsqueda a mano.

Los dos puertos sin proveedor —pagos y analítica— **no son simulaciones**:
son interfaces con un adaptador vacío que nunca concede acceso ni envía nada.
La diferencia importa. Un doble que devolviera un recibo falso abriría el
contenido de pago a todo el mundo mientras durara el andamio; estos dicen que no
están disponibles y, mientras sea así, la aplicación no enseña ni la fila
«Suscripción» ni el interruptor de las estadísticas. Al conectar un proveedor en
`pagosEnUso` o en `analiticaEnUso` aparecen solos.

El **Acompañante** tampoco se ofrece mientras no haya con qué responder: está detrás de
`EXPO_PUBLIC_ACOMPANANTE`, apagado por defecto. Quien ya tuviera conversaciones las
encuentra en «Copia y datos», donde se leen y se borran, y van en la copia que se lleva.
La ayuda en una crisis no depende de ese interruptor.

## 3. Sin errores críticos — **Cumplido, con la salvedad de lo que no se ha probado en dispositivo**

A 30 de diciembre de 2026, más de 6200 pruebas, todas en verde.
Cobertura global 98,9 % de líneas, por encima del 80 % que pide el documento, y
por encima del 90 % en dominio, seguridad, cifrado y sincronización.

Lo que no puede afirmarse desde aquí: que no haya errores críticos **en un
teléfono**. El 30 de diciembre de 2026 se instaló y se abrió por primera vez en un iPhone
de verdad, compilada con Xcode 27 y una cuenta de Apple gratuita. Falta pasar en él la lista de «Qué
probar primero» de [`compilar-y-probar.md`](compilar-y-probar.md), y no ha corrido en
ningún Android que no sea simulado.

## 4. Sin vulnerabilidades críticas conocidas — **Cumplido**

`npm audit --audit-level=high` en cada Pull Request, escaneo de secretos sobre
el historial, y las baterías de `supabase/tests/` sobre un PostgreSQL de verdad.

A 30 de diciembre de 2026 `npm audit` no da ningún aviso, de ninguna gravedad, y ese
paso pasa. Parte se sostiene con `overrides` en `package.json`, que obliga a tomar una
versión corregida mayor que la que pide cada paquete. Cada uno se quita cuando deje de
hacer falta:

- `jsdom` y `@types/jsdom` → `parse5`. Solo se usa en las pruebas. Hasta que `jest-expo`
  traiga un `jsdom` que ya la pida.
- `react-native-svg` → `css-select` 7, que trae `domutils` y `css-what` corregidos. Solo
  lo carga `react-native-svg/css`, que la aplicación no importa. Hasta que
  `react-native-svg` pida `css-select` 7; la 15.16.2 aún pide la 5. Si algún día se
  importa esa entrada, `css-select` 7 y lo que trae son solo ESM: hay que añadirlos a
  `transformIgnorePatterns` en `jest.config.js`.
- `@expo/fingerprint` → `minimatch` 11. Es una herramienta de compilación. Hasta que Expo
  pida la 11: ninguna 10 está corregida.

Cualquiera con cuenta podía darse de alta como pastor, líder o mentor. No abría
nada privado. Lo cerró la 0026, ya aplicada.

## 5. La información privada se cifra antes de salir del dispositivo — **Cumplido**

XChaCha20-Poly1305 con clave de contenido por dominio, envueltas con una clave
derivada de la maestra por HKDF. El vínculo `{usuario, tipo, entidad, clave,
versión}` viaja como datos autenticados: un criptograma movido a otra fila no
abre.

Cada repositorio tiene una prueba que serializa el registro guardado y busca
dentro el texto en claro. No comprueba que se llamó a cifrar: comprueba que el
texto **no está**.

## 6. La empresa no puede descifrar el contenido privado — **Cumplido**

Verificado por los dos lados. Contra un PostgreSQL local, las baterías de
políticas RLS. Contra el proyecto real, `npm run supabase:verificar`: **127
comprobaciones**, y 208 cuando se le da la clave secreta y puede crear dos
cuentas y comprobar el aislamiento entre ellas con sesiones y JWT de verdad.

La clave maestra nunca sale del dispositivo. El servidor solo ve
`encrypted_payload`.

## 7. La sincronización funciona entre dispositivos — **Cumplido**

Motor offline-first con cola de cambios, concurrencia optimista por `version`
y resolución de conflictos que nunca sobrescribe en silencio. Lo que se puede
combinar se combina; lo demás se decide en «Cambios por decidir», que avisa en
Inicio y en el perfil.

Lo borrado pasa 30 días en la papelera, desde donde se restaura, y después
desaparece de todos los dispositivos. Eso último lo hace el servidor, con la
migración 0022 ([cómo](../supabase/README.md#papelera)).

## 8. La restauración ha sido probada — **Cumplido**

En un teléfono nuevo basta con el correo y la contraseña. Hay prueba del
recorrido completo, desde las pantallas: teléfono nuevo, contraseña, y el diario
vuelve a leerse. También de cambiarla, de necesitar la anterior y de empezar de
nuevo sin borrar lo de antes.

**Cuidado con el coste**: preparar las llaves tardó unos once segundos en el
servidor de desarrollo, con el mismo motor que llevan los teléfonos, y puede ser
más en uno modesto. Se paga al entrar y al cambiar la contraseña, nunca al abrir
la aplicación, y la pantalla avisa. **Sigue sin medirse en un teléfono.**

La contraseña olvidada se cambia desde la aplicación con un código que llega
por correo, sin tocar el contenido. **Falta configurar el correo** en Supabase
([cómo](../supabase/README.md#correo-de-olvidé-mi-contraseña)); sin eso llega un
enlace que no sirve, o no llega nada.

## 9. El uso offline es estable — **Cumplido**

Toda escritura va primero a la base local; nada espera a la red. Hay pruebas
de casos límite del motor: sin conexión, con conexión intermitente y con
conflicto.

El perfil y los ajustes también se leen y se cambian sin red. No van por el
motor: se guardan en el almacén seguro del teléfono y viaja solo la columna
que cambió. Si la misma cambió en dos dispositivos, no se pisa ninguna y se
elige en «Cambios por decidir». Los dispositivos y la eliminación de la cuenta
sí necesitan red, y sus pantallas lo dicen.

## 10. Las políticas RLS están verificadas — **Cumplido**

Todas las tablas personales llevan RLS y `force`. Verificado contra motores reales, no
leyendo el SQL.

El proyecto real está en la 0044 a 31 de diciembre de 2026, y con los planes de lectura
puestos. Las que faltan se pegan de una vez con `supabase/migraciones-pendientes.sql`: la 0045,
los topes, y la 0046, cómo organiza cada persona su tiempo.
Al pegarlo comprueba que no falte ninguna anterior, y si falta no cambia nada
([cómo ver en cuál está y qué pegar](compilar-y-probar.md#1-dejar-lista-la-base-de-datos)).

## 11. La IA respeta todos los límites — **Cumplido en lo automatizable**

Batería de evaluación con el conjunto fijo de preguntas que pide el Documento
6, en español y en inglés: frases prohibidas, profecías, hablar en nombre de Dios, diversidad
doctrinal, alucinaciones, inyección de prompts y lenguaje culpabilizador.

Esa corre contra el filtro y el prompt. Para el modelo hay otra: 144 preguntas en trece temas,
que pasan por la función que se publica y dejan las respuestas en una página para leerlas
(`npm run ia:evaluar`, [cómo se usa](encender-el-acompanante.md#comprobar-un-modelo)).

**Falta** pasarla cuando se elija modelo, y que alguien lea lo que conteste. Hasta entonces el
Acompañante no se ofrece (ver el criterio 2).

## 12. El modo crisis está validado — **Cumplido en lo automatizable**

Detección, respuesta con derivación a ayuda humana, y la regla que más
importa: **nunca afirmar que hay supervisión humana si no la hay**.

Se reconoce con listas, en el teléfono y sin red, y **ninguna lista lo ve todo**. En la
auditoría de diciembre se probó con tandas de frases que quien escribió las reglas no
conocía. Lo que se le escapaba la primera vez:

| Tanda | No reconocidas |
| --- | --- |
| Directas y corrientes | 13 de 122 |
| Otra, escrita después | 7 de 60 |
| Muy indirectas | 36 de 113 |

Después se corrigieron y hoy están en la batería, así que ya no miden nada: con una frase
nueva hay que contar con cifras como esas. Lo que sigue sin verse está escrito en
`frasesDeCrisis.ts`: la señal repartida en dos mensajes, y lo que solo se entiende sabiendo
quién habla.

Con una errata de teclado dejaba de verse más de la mitad de las frases directas. Ahora también
se leen corregidas (`erratas.ts`). De cada cien con una errata, se escapan:

| Errata | Antes | Ahora |
| --- | --- | --- |
| Una letra de menos | 53 | 6 |
| Dos cambiadas de orden | 65 | 3 |
| Una letra repetida | 31 | 6 |
| La tecla de al lado | 58 | 4 |
| Dos palabras pegadas | 76 | 5 |

En las 3.036 frases corrientes de la batería no salta ninguna de más, y en la Biblia, que habla
mucho de muerte, 10 versículos de cada 10.000.

Como no se ve todo, hay una segunda red. El modelo tiene instrucciones de mandar a los servicios de
emergencia o a alguien de confianza si nota peligro, y cuando lo hace la aplicación pone al
lado a quién escribir. Un modelo puede no hacerlo, y no se ha probado con uno real.

**Falta** revisión humana con criterio clínico, de las listas y de los textos. No es algo que
una prueba pueda dar por bueno.

## 13. Las notificaciones protegen la privacidad — **Cumplido**

Nada de contenido espiritual en pantalla bloqueada, horario de silencio,
límites de frecuencia y tono sin culpa. Con pruebas.

## 14. La interfaz es coherente — **Cumplido**

Todo estilo pasa por el Design System; ningún componente define colores ni
tamaños por su cuenta. La adaptación al tamaño de pantalla vive en un solo
sitio, `dimensiones.ts`, y la aplica `PantallaBase`, por donde pasan todas las
pantallas.

## 15. La accesibilidad ha sido probada — **Parcial**

Hecho: barrido de las pantallas, también las que se abren desde dentro de la agenda,
comprobando nombre, papel y área táctil
de todo lo pulsable, con guarda de no-vacuidad para que el día que el detector
deje de reconocer los botones se note. Y auditoría de contraste WCAG 2.1 AA
sobre la paleta, que **encontró tres colores que no cumplían** y se
corrigieron. Con la letra del sistema grande y una pantalla de 320 puntos se midió cada
pantalla en un navegador: ninguna palabra se parte.

**Falta** lo que el documento pide expresamente: *«Probar con herramientas
reales de iOS y Android.»* VoiceOver y TalkBack no se pueden simular.

## 16. El rendimiento cumple los objetivos — **Parcial**

Hecho: `npm run medir` mide contra los presupuestos del documento. Encontró
dos rutas fuera de presupuesto, las dos con el mismo defecto —el coste crecía
con todo lo que la persona hubiera escrito en su vida, no con lo que cabe en
la pantalla— y las dos corregidas:

| | antes | ahora |
| --- | --- | --- |
| abrir un capítulo con 3000 subrayados | 374 ms | 1,1 ms |
| abrir el Diario con 3000 entradas | 961 ms | 13 ms |

**Falta** medir en dispositivo. Los presupuestos del documento —inicio frío
< 2,5 s, 60 FPS— son de teléfono, y un servidor no lo es. Lo que sí viaja al
teléfono es la forma del crecimiento, y esa está fijada por pruebas.

## 17. La política de privacidad está disponible — **Pendiente**

Hay un borrador en [`docs/legal/`](legal/README.md), en español y en inglés, que parte de lo
que la aplicación hace de verdad con cada dato. **No vale hasta que lo revise un abogado**: el
Documento 14 lo exige antes del lanzamiento comercial, y la aplicación trata datos religiosos,
categoría especial en el RGPD. Falta también rellenar sus huecos y publicarlo.

`npm run paginas` saca de ese borrador las páginas listas para subir, y no deja publicarlas con
huecos sin rellenar. Mientras no tengan dirección, en la aplicación no se nombran; con ella salen
en el Perfil y al crear la cuenta, donde hay que aceptarlas.

## 18. Los términos están disponibles — **Pendiente**

Igual que el 17.

## 19. Las licencias bíblicas están verificadas — **Parcial**

Hecho: el esquema no admite una traducción sin licencia declarada
(`license_type` con lista cerrada y restricción), y guarda titular,
territorios, límites de visualización, permiso offline y de audio. La IA tiene
prohibido reproducir fragmentos largos de traducciones protegidas.

**Falta** la verificación en sí, que es firmar acuerdos con los titulares.
Depende de decisión y presupuesto.

## 20. Las suscripciones funcionan — **Parcial**

Hecho: tabla `subscriptions` con la regla que lo sostiene todo —**el cliente
nunca escribe su suscripción**, ni siquiera la suya: hay política de lectura,
no la hay de escritura, y además se le revoca el privilegio—. Periodo de
gracia, cancelación con el periodo pagado hasta el final, y nunca datos de
tarjeta. La capa de cliente lee estado y no lo decide.

**La aplicación sale gratis**, por decisión de quien la dirige, así que el cobro no bloquea nada.
Para cobrar algún día hay que elegir proveedor de pagos (StoreKit y Play Billing directos, o un
intermediario) y escribir la Edge Function que valida el recibo contra la tienda y escribe la
fila. `PuertoPagos` existe con adaptador vacío, y mientras sea ese la suscripción no se nombra
en la aplicación.

Nada de lo que se ve hoy es de pago. **Hasta que se pueda pagar, no hay que marcar ningún
plan con `is_premium`**: el servidor solo lo enseña a quien tiene suscripción, así que no
lo vería nadie.

## 21. La eliminación de cuenta funciona — **Cumplido en código, falta desplegarlo**

Hasta la migración 0021 esto figuraba como cumplido y no lo estaba: la
solicitud se registraba y **nadie la ejecutaba**. Ahora un trabajo diario borra
las cuentas vencidas, y el teléfono, cuando el servidor se lo confirma, borra
su copia y sus claves. **Falta desplegar la función `limpieza`**, que es la que borra
los archivos de Storage
([cómo](poner-la-limpieza.md)).

El plazo lo pone el servidor: treinta días, con opción de cancelar mientras
duren. La pantalla dice la
verdad incómoda antes de que la persona decida: **no podemos leer su
contenido, así que tampoco podemos devolvérselo**. Es el precio real del
cifrado de extremo a extremo, y ocultarlo ahí sería mentir donde más importa.

Exportar no requiere suscripción ni conexión. La copia se escribe directamente
en la carpeta que elige la persona, sin dejar otra sin cifrar dentro de la
aplicación, y avisa si no se pudo comprobar que estuviera completa. Lleva también
el perfil, los ajustes y, en la misma carpeta, las fotos y los archivos. **Falta
probarlo en un teléfono.**

## 22. Supera las pruebas internas — **Parcial**

Hecho: más de 6200 pruebas automatizadas y mutación aplicada a cada decisión de
seguridad y privacidad, con cada superviviente investigado.

La aplicación compila para Android y se ha usado en un teléfono simulado (Android
11), con todo de verdad menos el servidor: crear la cuenta, escribir en el diario,
una petición y un hábito, cerrarla a la fuerza, apagar el teléfono y volver. Todo
seguía ahí, y nada de lo escrito quedó legible en el almacenamiento ni en el
registro del sistema. El recordatorio llegó a su hora sin decir de qué era. En
diciembre se repitió con lo nuevo: una reunión escrita como una frase, con su punto
por tratar, y una nota de voz grabada, guardada y escuchada. Cerrarla a la fuerza e
instalar encima una versión nueva no perdió nada.

En un iPhone de verdad se ha instalado y se abre; falta contar cómo va lo demás.

**Falta** prueba interna con personas usando la aplicación en teléfonos. Cómo
compilarla y qué mirar primero está en [`compilar-y-probar.md`](compilar-y-probar.md).

## 23. La beta no tiene bloqueos graves — **Pendiente**

No ha habido beta. TestFlight y pruebas internas de Google Play requieren
cuentas de desarrollador. **Depende de ti.**

## 24. App Store y Google Play preparados — **Pendiente**

Requiere cuentas y certificados, que **dependen de ti**. Hay un borrador de las fichas, de las
declaraciones de datos y de las capturas en [`docs/tiendas/`](tiendas/README.md), que se rehace
justo antes de publicar. Falta también la declaración de Apple sobre el cifrado, que tiene que
revisar un profesional: la aplicación cifra por su cuenta. Y, con «Entrar con Apple»
encendido, anular ese permiso al eliminar la cuenta, que necesita una clave que solo da la
cuenta de pago ([detalle](entrar-con-apple-y-google.md#pendiente-antes-de-publicarlo)).

Lo que sí está: los perfiles de compilación (`eas.json`), la eliminación de cuenta
en la aplicación (obligatoria en las dos tiendas), permisos solo cuando hacen
falta, y nada de contactos, ubicación precisa ni seguimiento publicitario.

## 25. La documentación técnica está actualizada — **Cumplido**

Los quince documentos de `docs/master-prompt/` son la especificación; el
`README.md` explica cómo montar, dónde van las claves y qué comprueba cada
comando; y cada decisión no evidente está razonada en el archivo donde vive,
no en un documento aparte que se desactualiza.

---

## Resumen

| Veredicto | Criterios |
| --- | --- |
| **Cumplido** | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 25 — **16** |
| **Parcial** | 15, 16, 19, 20, 22 — **5** |
| **Pendiente** | 17, 18, 23, 24 — **4** |

Ninguno de los nueve incompletos es ya solo trabajo de programación. Cifrar entera la base
local, que no está entre los 25, ya está hecho y se cuenta al final. Los nueve se agrupan en
tres:

1. **Requieren un dispositivo** (15, 16, 22 en parte): VoiceOver, TalkBack,
   inicio frío, FPS, y personas usando la aplicación.
2. **Requieren una decisión o un gasto tuyos** (19, 20, 23, 24): licencias
   bíblicas, proveedor de pagos, cuentas de desarrollador.
3. **Requieren un abogado** (17, 18): la aplicación trata datos religiosos,
   categoría especial del RGPD.

## La segunda auditoría, de diciembre de 2026

Con la agenda y el acceso con Google y Apple terminados se volvió a revisar todo, por áreas y
buscando fallos en vez de confirmar lo que ya pasaba. Cada hallazgo se reprodujo antes de
arreglarlo y tiene su prueba. Lo que más importaba:

- **Sincronización.** Siete maneras de perder algo escrito, casi todas con dos teléfonos o al
  cortarse la red en mal momento. Un ensayo que escribe, corta y repite al azar entre varios
  teléfonos ya no encuentra ninguna.
- **Acceso.** Con el bloqueo puesto, cerrar la sesión y volver con Google lo abría todo sin
  pedir la huella. Y con los correos sin comprobar, alguien podía adelantarse a crear la
  cuenta de otra persona: mientras siga así, esos botones no salen.
- **Formularios abiertos.** Lo que llegaba de otro teléfono con un formulario a medias se
  perdía al guardar. Ahora se junta o se pregunta.
- **Agenda.** Al mover una cita o cambiar una serie, lo escrito en cada reunión sigue a la
  suya. Y muchas frases corrientes se apuntaban en otro día o a otra hora sin avisar.
- **Asistente.** Lo escrito en una crisis salía hacia el proveedor con el mensaje siguiente, y
  la marca de crisis se guardaba sin cifrar. Ninguna de las dos cosas pasa ya.
- **Escribir largo.** En el teléfono, un campo de varias líneas no crecía: una entrada larga
  del diario se leía por una ventana de seis líneas y de un título de dos solo se veía la
  última. En el navegador, donde se hacían las capturas, no se notaba.
- **Iglesia.** Con las plazas contadas podían entrar más personas de las que caben.

## Lo que además falta y no está en los 25

- **CI no compila el binario nativo.** El Documento 14 pide *Build Android* y
  *Validación iOS*, y firmar un binario necesita certificados que aquí no hay.
  Lo que sí hace ya la tubería es **empaquetar el JavaScript para las dos
  plataformas**, que es donde está el fallo que ninguna otra comprobación
  veía: miles de pruebas en verde no dicen nada sobre si la
  aplicación llega a arrancar. Una importación que solo existe en Node o una
  dependencia que no resuelve pasan la suite entera y rompen el arranque.
- **La base local ya va cifrada entera; falta verlo en un iPhone.** El Documento 7 lo pide.
  Lo que se escribe iba en su sobre, pero las fechas, los estados y de qué era cada cosa se
  leían con abrir el archivo. Ahora lo cifra SQLCipher, el que trae `expo-sqlite`
  (`useSQLCipher` en `app.config.ts`), con una clave al azar de 256 bits por teléfono que
  guarda el almacén seguro y que no sale de él. Compilada sin SQLCipher, la aplicación no abre
  la base: no hay camino que la deje en claro.

  A quien ya tenía la aplicación se le pasa a cifrada la primera vez que la abre: se copia, se
  comprueba la copia y solo entonces se borra la de antes. Se cierre cuando se cierre, no se
  pierde nada (`baseCifrada.ts`). Borrar un archivo no garantiza que la memoria del teléfono
  no conserve un tiempo trozos suyos: de eso protege el cifrado del propio teléfono.

  Si la base está cifrada y falta su clave, no la abre nadie. Pasa al estrenar un iPhone con
  la copia del anterior, que trae los archivos y no las claves. Se cuenta, y solo se empieza
  otra si la persona lo decide, sabiendo que lo que no se hubiera subido no vuelve.

  Comprobado en Android, en un emulador, instalando esta versión sobre la anterior con una
  entrada guardada y otra a medias. En iPhone solo se ha comprobado que el proyecto se genera
  con SQLCipher encendido. Hay que compilar de nuevo: no llega en una actualización de
  JavaScript. En Android la aplicación ocupa unos 5 MB más, por OpenSSL.
- **Rotar la clave secreta de Supabase** que pasó por la conversación de
  desarrollo. Salta RLS por completo.
