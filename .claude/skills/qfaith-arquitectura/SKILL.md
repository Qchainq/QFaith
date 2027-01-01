---
name: qfaith-arquitectura
description: >-
  Reglas de arquitectura de QFaith: Clean Architecture, capas, estructura de
  carpetas, organización por módulos, estado global con Zustand, React Query,
  repositorios, navegación de cuatro pestañas, i18n, servicios únicos y política
  de dependencias. Úsala ANTES de crear un archivo, carpeta, módulo, pantalla,
  hook, servicio o repositorio nuevo; antes de decidir dónde vive un trozo de
  código; antes de instalar cualquier dependencia; y al revisar si un cambio
  respeta las capas. Actívala si se menciona estructura del proyecto, capas,
  Clean Architecture, módulos, Zustand, React Query, navegación, tabs,
  repositorio, caso de uso o dónde colocar código en QFaith.
---

# Arquitectura de QFaith

Fuente: [Documento 2](docs/master-prompt/02-arquitectura-general.md) y
[Documento 9](docs/master-prompt/09-backend-y-api.md).

## Quién decide qué

| | |
| --- | --- |
| **Opus decide** | Capas, límites entre módulos, contratos de los servicios únicos, alta de cualquier dependencia nueva, cambios de estructura |
| **Sonnet implementa** | Pantallas, componentes, hooks, servicios, repositorios, casos de uso y navegación **dentro** de la estructura ya aprobada |
| **Haiku** | No toma decisiones de arquitectura. Solo mueve, renombra o formatea sobre una estructura ya definida |

Si eres Sonnet o Haiku y la tarea exige crear un módulo nuevo, cambiar una
capa, añadir un servicio transversal o instalar una dependencia: **para y
escala a Opus.** Cualquier otra cosa dentro de la estructura, adelante sin
preguntar.

## Capas (Clean Architecture)

```
Presentación → Aplicación → Dominio ← Datos ← Infraestructura
```

El **Dominio** no importa nada de las otras capas. La **Presentación** nunca
toca Datos directamente. Si un import cruza capas hacia arriba, el diseño está
mal.

Flujo obligatorio de una lectura de datos:

```
Pantalla → hook de React Query → caso de uso → repositorio → fuente (local | Supabase)
```

**Nunca** llames a Supabase desde una pantalla, un componente o un store.

## Estructura

```
src/
  app/            # arranque, acceso a la cuenta, navegación raíz y proveedores
  modules/        # un directorio por módulo de negocio
  shared/
    components/   # Design System; el catálogo está en `qfaith-design-system`
    theme/        # tokens, tema, tono del módulo, contraste y tamaño de pantalla
    services/     # servicios únicos: analitica, audio, auth, contenido, crypto, ia,
                  # keys, notificaciones, red, seguridad, storage, supabase,
                  # suscripcion, sync
    database/     # almacén local (SQLite y en memoria), tipos y paginación
    state/        # Zustand: sesión, sincronización y tema
    navigation/   # tipos de navegación y a dónde vuelve cada pantalla
    errores/      # ErrorApp y su clasificación
    i18n/         # español e inglés
    constants/    # configuración
    testing/      # utilidades de prueba y medición; nunca código de producto
modules/          # código nativo propio (Expo lo enlaza solo). No son los de negocio
```

Escribir código nativo es el último recurso: solo cuando ni Expo ni una biblioteca mantenida
lo resuelven, y con el porqué escrito en el propio archivo.

Un módulo se divide en `models/`, `repositories/`, `use-cases/`, `hooks/`
(React Query), `screens/` y `__tests__/`. Crea solo las que necesite.
`components/` y `services/` son la excepción: componentes propios del módulo y
proveedores de contexto, respectivamente.

Módulos:

- **Contenido de la persona:** `agenda` · `personas` · `predicaciones` · `diario` ·
  `oracion` · `habitos` · `metas` · `finanzas` · `memorial` · `pulso` · `reflexion` · `biblia` · `planes` ·
  `sermones` · `biblioteca-vida` · `archivos`
- **Resto de pantallas:** `inicio` · `camino` (el recorrido de «Tu camino de hoy») · `busqueda` · `ia` · `iglesia` · `perfil` (incluye la
  configuración) · `progreso` · `suscripcion` · `exportacion` · `papelera` · `ayuda` ·
  `sincronizacion` (cambios por decidir) · `autenticacion`
- **Sin pantalla propia:** `borradores` · `notificaciones` · `analitica`

Cada módulo es independiente. **Nunca módulos gigantes.** Si un módulo crece
demasiado, divídelo antes de seguir añadiendo.

## Estado

- **Zustand** solo para estado verdaderamente global (sesión, tema, bloqueo
  biométrico, estado de conexión y sincronización).
- Todo lo demás vive dentro de su módulo o en React Query.
- Los datos del servidor **no se duplican** en Zustand: son de React Query.

## Servicios únicos

Existe exactamente **uno** de cada, en `shared/services/`:

| Servicio | Regla |
| --- | --- |
| Autenticación | La app nunca llama a Supabase Auth directamente |
| Notificaciones | Ningún módulo programa notificaciones por su cuenta |
| IA | Proveedor intercambiable sin tocar el resto del sistema |
| Sincronización | Independiente de los demás módulos |
| Criptografía | Único punto de cifrado/descifrado y derivación de claves |
| Biometría | Face ID, Touch ID, huella, PIN |
| Red (`red`) | Toda petición lleva límite de tiempo. Nadie llama a `fetch` por su cuenta |
| Audio (`audio`) | Grabar y escuchar. Lo grabado se cifra y el temporal se borra, también si se corta |
| Contenido cifrado (`contenido`) | El repositorio común de lo que va entero cifrado (`encounters`, `people`, `teachings`) y `cifrarConservando` |
| Archivos (`storage`) | Se cifran en el dispositivo y se suben **ya cifrados**, siempre por este servicio y nunca desde una pantalla |

Duplicar cualquiera de estos es un error de arquitectura, no un atajo.

## Backend

Cada módulo tiene su propio servicio en el backend y **nunca accede
directamente a módulos ajenos**.

**Dónde vive la lógica de negocio.** Lo que necesita leer contenido privado, o
tiene que funcionar sin conexión, vive en el dispositivo, en los casos de uso:
el servidor solo ve `encrypted_payload`, así que no podría hacerlo. En el
servidor vive lo que el cliente no puede decidir por sí mismo: permisos, RLS,
membresías, límites, suscripción y borrado de cuenta.

El Documento 9 pide poner todas las reglas en el backend y no subir archivos
desde el cliente. En eso prevalecen el cifrado de extremo a extremo (Documento
5), offline-first (Documento 7) y el Documento 12, que exige cifrar el archivo
antes de subirlo.

- Todo endpoint requiere autenticación salvo registro, login y recuperación.
- Toda respuesta devuelve: estado, mensaje, datos, y código de error si aplica.
- APIs versionadas (`v1`, `v2`). No romper compatibilidad sin migración.
- Toda consulta grande se pagina. Rate limit siempre.
- Caché solo para contenido público. Nunca contenido privado en caché
  compartida.
- Nunca confiar en datos del cliente: validar usuario, permisos, propiedad del
  recurso y estado de la sesión en cada acceso.

## Navegación

**Hacia dónde va** lo manda la
[especificación aprobada](docs/especificacion/README.md): seis espacios, la franja con
Buscar y «+ Añadir», y su tabla de etapas, que dice qué está hecho. Antes de tocar una
pantalla, mira su dibujo por su código. Dos reglas que no se ven en el dibujo: **los nombres
internos de las rutas y las claves guardadas no cambian** (los avisos ya puestos llevan el
suyo), y **ni Agenda, ni Biblia, ni Oración, ni Personas tienen pila propia** (apagaría el
gesto de volver del iPhone). Lo que sigue es lo que hay hoy.

Una barra flotante con cuatro pestañas y el «+» de crear en medio: **Inicio · Agenda
· (+) · Biblia · Oración**. No se añade otra: con seis cosas se amontonaba. El Perfil se
abre desde el retrato de Inicio, y los demás módulos, desde **Explorar**, la búsqueda y el
cuadro de accesos rápidos que cada quien elige. Todo lo demás es navegación interna. Están en
`src/app/BarraDePestanas.tsx`, `MenuCrear.tsx` y `NavegacionRaiz.tsx`; las rutas, en
`src/shared/navigation/tipos.ts`.

**Un módulo nuevo se da de alta en `src/modules/inicio/models/modulos.ts`**, con su categoría.
No se añade a Inicio: Inicio acompaña el día, y no todo lo que existe debe aparecer en él.

**Lo que crea algo se añade al menú «+»**, no a la cabecera del módulo.

Ninguna función a más de tres niveles de profundidad. Toda pantalla tiene forma de
volver, título y, si la hay, una acción principal. Las pinta `PantallaBase`: en una
pila vuelve sola (`ProveedorVolver`), y un formulario pasa su `alVolver`, porque su
«atrás» es la lista y no la portada.

El mapa completo de pantallas está en el
[Documento 10](docs/master-prompt/10-mapa-de-pantallas.md).
**Ninguna pantalla se desarrolla si no está en ese documento.**

## Textos y configuración

- Ningún string literal en un componente: todo pasa por i18n (es/en en el MVP).
- Ningún valor de configuración escrito en el código: todo centralizado.

## Dependencias

Antes de instalar cualquier librería, comprueba: mantenimiento activo,
popularidad, seguridad, compatibilidad con Expo y licencia. Si la duda persiste
o la librería toca criptografía, es decisión de Opus.

## Errores

Todo error se captura y se clasifica (validación, autenticación, permisos,
servidor, sincronización, conectividad). Nunca mostrar errores técnicos, stack
traces, SQL, tokens ni rutas internas al usuario.

Ninguna acción ni lectura falla callada. Todo pasa por `shared/errores/fallos.ts`:

- `useIntento` en los formularios: guardar, eliminar y cambiar de estado. El
  error se enseña junto al botón y lo escrito se queda. Con `useFormulario` se le
  pasan los `valores`: lo que faltaba deja de pedirse en cuanto se corrige.
- `falloDeLoUltimo` en los contenedores, para lo que va por `mutate`. Se pinta con
  la prop `fallo` de `PantallaBase`, y se limpia con `reset()` al salir.
- `cargaFallida` para lo que se lee, con `PantallaConError` o `AvisoDeCarga`. Lo
  que no se ha podido abrir nunca se enseña como vacío.

Una pantalla nueva entra en `src/app/__tests__/fallos.test.tsx`.
