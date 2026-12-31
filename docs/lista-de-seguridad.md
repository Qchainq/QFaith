# Lista de seguridad

Dieciocho cosas que se miran para que no entren en la aplicación, y cómo está cada una el 31 de
diciembre de 2026. Lo que protege el contenido (cifrado, claves, quién ve qué) se explica en
[la auditoría de fase 3](auditoria-fase-3.md); aquí solo va lo que se comprobó y lo que cambió.

**Repásala antes de cada versión para las tiendas.** La columna «Se vigila con» dice qué avisa solo.

| # | Qué | Cómo está | Se vigila con |
| --- | --- | --- | --- |
| 1 | Claves de API | Las de la Biblia y la IA están en Supabase, nunca en la aplicación. La que lleva dentro es la pública, que no abre nada por sí sola | `scripts/comprobar-entorno.mjs` para la compilación si encuentra una secreta |
| 2 | Variables de entorno | Los `.env` no se suben. Tampoco `*.p8`, `*.key` ni `*.jks` | `.gitignore` |
| 3 | Rutas de administrador | No hay ninguna: ni panel, ni pantalla, ni función que lea lo de otra persona | — |
| 4 | Inicio de sesión | Supabase Auth, con el correo confirmado. Los intentos los limita Supabase, y la aplicación lo explica | `src/modules/autenticacion` |
| 5 | Cada persona, lo suyo | RLS en las 64 tablas, también para quien las creó, y sin permisos para quien no ha entrado | `supabase/tests/`, con dos personas |
| 6 | Formularios | Se validan con zod y con máximos, y la base de datos vuelve a medirlos | `supabase/tests/45_topes.sql` |
| 7 | XSS | No hay páginas web dentro de la aplicación, ni `eval`, ni HTML escrito a mano. Las páginas públicas no llevan guiones y su política los prohíbe | `paginasWeb.test.ts` |
| 8 | Límite de peticiones | Biblia, acompañante, escritura, archivos y códigos de iglesia tienen tope por persona | [Topes](../supabase/README.md#topes) |
| 9 | Endpoints | Las funciones comprueban la sesión antes de nada. Sin ella contestan 401 | Pruebas de cada función |
| 10 | CORS | No se abre a ninguna web: solo llama la aplicación, que no lo necesita | — |
| 11 | Cabeceras | `no-store` y `nosniff` en las funciones. CSP y sin `Referer` en las páginas web | `funcionBiblia.test.ts`, `paginasWeb.test.ts` |
| 12 | Depuración | El detalle técnico de un fallo solo se ve al desarrollar | `Rescate.tsx` |
| 13 | Dependencias | Al día. Queda un aviso, [abajo](#el-aviso-que-queda) | `npm audit`, en cada PR |
| 14 | Lo que sobra | Se quitaron dos bibliotecas que nadie usaba. No hay archivos sin usar | `npx knip`, a mano |
| 15 | Archivos expuestos | Los cubos son privados y lo que hay dentro está cifrado | `npm run supabase:verificar` |
| 16 | Base de datos | Sin acceso anónimo: probado contra el proyecto real, tabla por tabla. La del teléfono también va cifrada | `npm run supabase:verificar` |
| 17 | Contraseñas | No salen del teléfono. A Supabase llega un secreto derivado con Argon2id, y él lo vuelve a cifrar | `contrasena.test.ts` |
| 18 | Secretos en Git | Ninguno, tampoco en el historial | gitleaks, en cada PR |

## Lo que se tapó

- **No había topes.** Una sola cuenta podía gastar la cuota de la Biblia de todo el mundo o llenar la
  base de datos. Son la migración `0045_topes` y la función `biblia`: **hay que ponerlas en
  Supabase**.
- **Las funciones contestaban sin cabeceras** que impidieran guardar la respuesta por el camino.
- **La base de datos del teléfono** solo llevaba cifrado lo escrito. Ahora va cifrada entera, también
  las fechas, los estados y los contadores.
- **La integración continua tenía más permisos de los que necesita.** Ahora solo lee.
- **Dos bibliotecas sin usar**, fuera. Las de cifrado se subieron después de comprobar que lo cifrado
  con la versión de antes se abre con la nueva y al revés, en 1.203 casos por sentido.

## El aviso que queda

`npm audit` cuenta 10 avisos moderados, y son el mismo: `glob`, que usan las herramientas de Expo
para compilar. **No va dentro de la aplicación.** Arreglarlo pide una versión mayor que Expo todavía
no usa, y forzarla puede romper la compilación. Se quita cuando Expo la suba.

## Lo que no se hace, y por qué

- **Dependabot.** Expo fija la versión de muchas bibliotecas y cada subida suelta suele romper algo.
  Se suben juntas, a mano, y con las pruebas. `npm audit` para la integración si sale algo grave.
- **Mandar el código a otro modelo para que lo audite.** Es dárselo a otra empresa.

## Lo que hace el dueño

1. Poner la migración y volver a publicar la función: [cómo](../supabase/README.md).
2. Borrar en _Project Settings → API Keys_ cualquier clave secreta que se haya copiado a un chat, un
   correo o una nota.
3. Entrar en Supabase, en GitHub y en las tiendas **con verificación en dos pasos**. Quien entre ahí
   no puede leer lo cifrado, pero sí borrar datos o publicar una versión falsa.
