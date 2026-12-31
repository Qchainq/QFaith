// Configuración centralizada. Ningún otro archivo lee `process.env`
// directamente: si un valor hace falta en algún sitio, se añade aquí y se
// valida al arrancar, de modo que un entorno mal configurado falla de
// inmediato y no a mitad de una operación del usuario.
import { z } from 'zod';

const esquemaEntorno = z.enum(['development', 'test', 'staging', 'production']);

const esquemaConfiguracion = z.object({
  entorno: esquemaEntorno,
  supabase: z.object({
    url: z.string().url(),
    claveAnonima: z.string().min(1),
  }),
  // Apple solo deja firmar el permiso con una cuenta de pago, así que se decide al compilar.
  // La misma variable lo pide en `app.config.ts`.
  entrarConApple: z.boolean(),
  // El Acompañante necesita un proveedor contratado y la función `asistente` publicada. Hasta
  // entonces no se enseña ninguna puerta a él: llevaría a algo que no contesta.
  acompanante: z.boolean(),
  idiomas: z.object({
    soportados: z.array(z.string()).nonempty(),
    porDefecto: z.string(),
  }),
  cifrado: z.object({
    // Versión del esquema de cifrado con la que se escriben los registros
    // nuevos. Las versiones anteriores se siguen pudiendo descifrar.
    versionActual: z.number().int().positive(),
  }),
  red: z.object({
    // Cuánto se espera una respuesta antes de cortar y dejarlo para otro rato.
    limiteMs: z.number().int().positive(),
    // Bajar un lote trae mucho más que cualquier otra petición, y con poca cobertura
    // tarda. Cortarlo antes de tiempo sería empezar siempre de cero.
    limiteDeLoteMs: z.number().int().positive(),
    // Lo más despacio que puede ir un archivo sin que se dé por cortado.
    bytesPorSegundo: z.number().int().positive(),
  }),
  sincronizacion: z.object({
    intervaloMs: z.number().int().positive(),
    // Cuánto se espera después de escribir, para subir junto lo que se escribe seguido.
    trasEscribirMs: z.number().int().positive(),
    // Si queda algo por subir se prueba otra vez pasado esto, y el doble la siguiente. Como
    // mucho, `intervaloMs`.
    reintentoMs: z.number().int().positive(),
    // Al cerrar la sesión se intenta subir lo que falte. No más de esto: hay quien cierra
    // porque presta el teléfono, y está esperando.
    ultimaRondaMs: z.number().int().positive(),
    tamanoLote: z.number().int().positive(),
    reintentosMaximos: z.number().int().positive(),
  }),
  descargas: z.object({
    // Cuánto vale una copia de contenido público antes de volver a pedirla.
    vigenciaMs: z.number().int().positive(),
    // Tras un corte se espera esto, y el doble la vez siguiente.
    esperaMs: z.number().int().positive(),
    // Y si aun así no vuelve la red, cada cuánto se prueba.
    insistirMs: z.number().int().positive(),
    // Cada cuánto, como mucho, se pregunta si fuera hay traducciones nuevas.
    preguntarPorNuevasMs: z.number().int().positive(),
  }),
  biblia: z.object({
    // Quien sirve las traducciones que no están en la base de datos. Su plan pide que se
    // diga dentro de la aplicación, y con el enlace.
    enlaceDeApiBible: z.url(),
  }),
  ayuda: z.object({
    // A dónde escribe quien necesita ayuda. Sin él, no se ofrece escribir.
    correo: z.email().nullable(),
  }),
  legal: z.object({
    // Dónde se leen. Las tiendas los piden dentro de la aplicación, y para publicar son
    // obligatorios; sin dirección no se enseña un enlace que no lleva a nada.
    privacidad: z.url({ protocol: /^https$/ }).nullable(),
    condiciones: z.url({ protocol: /^https$/ }).nullable(),
    // Los años que piden las condiciones. Se pregunta al crear la cuenta, junto a ellas.
    edadMinima: z.number().int().min(13).max(18).nullable(),
  }),
  iglesia: z.object({
    // Quien ha pedido entrar y tiene la pantalla delante, cada cuánto ve si le han contestado.
    esperandoMs: z.number().int().positive(),
  }),
  borradores: z.object({
    // Lo que se escribe tarda como mucho esto en quedar a salvo.
    esperaMs: z.number().int().positive(),
  }),
});

export type Configuracion = z.infer<typeof esquemaConfiguracion>;
export type EntornoEjecucion = z.infer<typeof esquemaEntorno>;

// En desarrollo y pruebas se admiten valores de marcador para que el proyecto
// arranque sin un backend real. En staging y producción, la validación exige
// credenciales verdaderas.
const URL_MARCADOR = 'http://localhost:54321';
const CLAVE_MARCADOR = 'clave-anonima-local';

function leerConfiguracion(): Configuracion {
  const entorno = esquemaEntorno.parse(process.env.EXPO_PUBLIC_ENTORNO ?? 'development');
  const esEntornoLocal = entorno === 'development' || entorno === 'test';

  return esquemaConfiguracion.parse({
    entorno,
    supabase: {
      url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? (esEntornoLocal ? URL_MARCADOR : ''),
      claveAnonima:
        process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? (esEntornoLocal ? CLAVE_MARCADOR : ''),
    },
    entrarConApple: process.env.EXPO_PUBLIC_ENTRAR_CON_APPLE === '1',
    acompanante: process.env.EXPO_PUBLIC_ACOMPANANTE === '1',
    idiomas: {
      soportados: ['es', 'en'],
      porDefecto: 'es',
    },
    cifrado: {
      versionActual: 1,
    },
    red: {
      limiteMs: 30 * 1000,
      limiteDeLoteMs: 2 * 60 * 1000,
      bytesPorSegundo: 40_000,
    },
    sincronizacion: {
      intervaloMs: 5 * 60 * 1000,
      trasEscribirMs: 5 * 1000,
      reintentoMs: 15 * 1000,
      ultimaRondaMs: 10 * 1000,
      tamanoLote: 100,
      reintentosMaximos: 5,
    },
    descargas: {
      vigenciaMs: 24 * 60 * 60 * 1000,
      esperaMs: 1000,
      insistirMs: 60 * 1000,
      preguntarPorNuevasMs: 5 * 60 * 1000,
    },
    biblia: { enlaceDeApiBible: 'https://api.bible' },
    ayuda: {
      // Una variable sin rellenar llega vacía.
      correo: process.env.EXPO_PUBLIC_CORREO_AYUDA || null,
    },
    legal: {
      privacidad: process.env.EXPO_PUBLIC_URL_PRIVACIDAD || null,
      condiciones: process.env.EXPO_PUBLIC_URL_CONDICIONES || null,
      edadMinima: Number(process.env.EXPO_PUBLIC_EDAD_MINIMA) || null,
    },
    iglesia: { esperandoMs: 20 * 1000 },
    borradores: {
      esperaMs: 1000,
    },
  });
}

export const configuracion: Configuracion = leerConfiguracion();
