// Configuración de la aplicación. Todos los valores que cambian entre
// entornos llegan por variables de entorno; ninguno se escribe aquí en duro.
// Este archivo nunca debe contener secretos: solo la clave pública anónima de
// Supabase, que está pensada para vivir en el cliente y va acompañada de RLS.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';
import {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withEntitlementsPlist,
  type ConfigPlugin,
} from 'expo/config-plugins';

type Entorno = 'development' | 'test' | 'staging' | 'production';

const entorno = (process.env.EXPO_PUBLIC_ENTORNO ?? 'development') as Entorno;

const sufijoPorEntorno: Record<Entorno, string> = {
  development: ' (dev)',
  test: ' (test)',
  staging: ' (staging)',
  production: '',
};

const identificadorPorEntorno: Record<Entorno, string> = {
  development: 'com.qchainq.agendadelider.dev',
  test: 'com.qchainq.agendadelider.test',
  staging: 'com.qchainq.agendadelider.staging',
  production: 'com.qchainq.agendadelider',
};

// La pone `npm run iphone`, que instala la aplicación con una cuenta de Apple gratuita.
// Lleva identificador propio: el que se registra con una cuenta gratuita puede quedar
// atado a ella, y el de verdad hará falta con la de pago.
const conCuentaGratuita = process.env.QFAITH_APPLE_GRATUITA === '1';

const identificadorDeIos = conCuentaGratuita
  ? `${identificadorPorEntorno[entorno]}.gratuita`
  : identificadorPorEntorno[entorno];

// La cuenta que se eligió en Xcode, para no tener que elegirla otra vez.
const equipoDeApple = process.env.QFAITH_APPLE_EQUIPO;

// «Continuar con Apple» también necesita un permiso, y tampoco se puede firmar con una cuenta
// gratuita. Va apagado hasta que haya una de pago (`docs/entrar-con-apple-y-google.md`). La
// misma variable llega a la aplicación, que sin ella no enseña el botón.
const entrarConApple = !conCuentaGratuita && process.env.EXPO_PUBLIC_ENTRAR_CON_APPLE === '1';

// Lo que Apple no deja firmar, y con uno de más se niega a firmar nada:
// - Los avisos del servidor, con una cuenta gratuita. Los recordatorios los programa el
//   teléfono: no lo usan.
// - Entrar con Apple, si no se ha pedido. Expo lo pone solo por estar instalada la
//   biblioteca, aunque no esté en `plugins`.
const PERMISOS_DE_MAS = [
  ...(conCuentaGratuita ? ['aps-environment'] : []),
  ...(entrarConApple ? [] : ['com.apple.developer.applesignin']),
];

const sinPermisosDeMas: ConfigPlugin = (config) =>
  withEntitlementsPlist(config, (conPermisos) => {
    for (const cual of PERMISOS_DE_MAS) delete conPermisos.modResults[cual];
    return conPermisos;
  });

// La imagen en color de los avisos en Android, a la derecha del texto. `expo-notifications` sabe
// enseñarla, pero su complemento solo pone la de un color.
const imagenDeLosAvisos: ConfigPlugin<string> = (config, ruta) =>
  withDangerousMod(
    withAndroidManifest(config, (conManifiesto) => {
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(
        AndroidConfig.Manifest.getMainApplicationOrThrow(conManifiesto.modResults),
        'expo.modules.notifications.large_notification_icon',
        '@drawable/aviso_grande',
        'resource',
      );
      return conManifiesto;
    }),
    [
      'android',
      (conCarpeta) => {
        const { projectRoot, platformProjectRoot } = conCarpeta.modRequest;
        const dibujos = join(platformProjectRoot, 'app/src/main/res/drawable-nodpi');
        mkdirSync(dibujos, { recursive: true });
        copyFileSync(join(projectRoot, ruta), join(dibujos, 'aviso_grande.png'));
        return conCarpeta;
      },
    ],
  );

// Lo que dice iOS al pedir cada permiso. Lo enseña el sistema, así que no puede
// salir de los textos de la aplicación.
const PERMISOS = {
  es: {
    NSFaceIDUsageDescription: 'Agenda de Líder usa Face ID para desbloquear tu contenido privado.',
    NSPhotoLibraryUsageDescription: 'Agenda de Líder guarda, cifradas, las fotos que elijas.',
    NSCameraUsageDescription: 'Agenda de Líder guarda, cifradas, las fotos que hagas desde aquí.',
    NSMicrophoneUsageDescription:
      'Agenda de Líder guarda, cifradas, las notas de voz que grabes desde aquí.',
  },
  en: {
    NSFaceIDUsageDescription: 'Agenda de Líder uses Face ID to unlock your private content.',
    NSPhotoLibraryUsageDescription: 'Agenda de Líder encrypts and keeps the photos you choose.',
    NSCameraUsageDescription: 'Agenda de Líder encrypts and keeps the photos you take here.',
    NSMicrophoneUsageDescription:
      'Agenda de Líder encrypts and keeps the voice notes you record here.',
  },
};

// Todos salen de los dibujos de `docs/diseno/marca/`.
const ICONOS = './assets/icono';

const FUENTES = 'node_modules/@expo-google-fonts';
const INTER_NORMAL = `${FUENTES}/inter/400Regular/Inter_400Regular.ttf`;
const INTER_SEMINEGRITA = `${FUENTES}/inter/600SemiBold/Inter_600SemiBold.ttf`;
const SERIF_NORMAL = `${FUENTES}/source-serif-4/400Regular/SourceSerif4_400Regular.ttf`;
const SERIF_SEMINEGRITA = `${FUENTES}/source-serif-4/600SemiBold/SourceSerif4_600SemiBold.ttf`;

// Lo que llega en `config` es `app.json`. Solo existe para que la herramienta de
// Expo pueda guardar ahí el identificador del proyecto (`eas init`): en este
// archivo no sabe escribir. Todo lo demás se decide aquí.
const crearConfiguracion = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Agenda de Líder${sufijoPorEntorno[entorno]}`,
  slug: 'agenda-de-lider',
  version: '0.1.0',
  // iOS y Android, y nada más. Declararlo no es un formalismo: sin esto,
  // `expo export --platform all` intenta empaquetar también para web y falla
  // al resolver el WebAssembly de SQLite, que es un módulo que este proyecto
  // no usa y que nadie va a arreglar porque no hay versión web.
  platforms: ['ios', 'android'],
  // Que decida el dispositivo. Estaba bloqueado en vertical, que es el valor
  // con que nace cualquier proyecto de Expo, y el Documento 14 pide
  // «orientación horizontal en pantallas compatibles». Con `supportsTablet`
  // activado, un iPad bloqueado en vertical es además de las primeras cosas
  // que mira quien revisa la aplicación en la tienda.
  //
  // La adaptación a horizontal existe y está probada —`dimensiones.ts`
  // recorta el margen de arriba, que es lo escaso al girar, y mantiene el de
  // los lados—, así que esto no abre un caso sin cubrir: lo activa.
  orientation: 'default',
  scheme: 'agendadelider',
  userInterfaceStyle: 'automatic',
  icon: `${ICONOS}/icono.png`,
  ios: {
    // El oscuro va sin fondo: lo pone iOS. El tintado, en grises: el color también.
    icon: {
      light: `${ICONOS}/icono.png`,
      dark: `${ICONOS}/icono-oscuro.png`,
      tinted: `${ICONOS}/icono-tintado.png`,
    },
    supportsTablet: true,
    bundleIdentifier: identificadorDeIos,
    usesAppleSignIn: entrarConApple,
    ...(equipoDeApple ? { appleTeamId: equipoDeApple } : {}),
  },
  // En el idioma del teléfono. iOS exige además un texto sin traducir: es el que
  // reciben los complementos, más abajo.
  locales: { es: { ios: PERMISOS.es }, en: { ios: PERMISOS.en } },
  android: {
    package: identificadorPorEntorno[entorno],
    // Cada teléfono lo recorta a su manera, así que el dibujo va aparte del fondo.
    adaptiveIcon: {
      foregroundImage: `${ICONOS}/android-delante.png`,
      backgroundImage: `${ICONOS}/android-fondo.png`,
      monochromeImage: `${ICONOS}/android-un-color.png`,
    },
    // Sin esto Android copia los datos de la aplicación a la cuenta de Google.
    // El contenido va cifrado, pero no las fechas ni los estados, y quien apaga la
    // copia de seguridad en QFaith espera que nada salga de su teléfono.
    allowBackup: false,
    // Viene en la plantilla para las herramientas de desarrollo. Es el permiso de
    // «mostrarse sobre otras aplicaciones», y aquí no hace falta.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
    // Para que «10 minutos antes» no llegue con la cita empezada. Desde Android 14 no se da
    // solo: sin él los avisos salen igual, pero el teléfono puede retrasarlos un poco. El
    // que sí se da solo, USE_EXACT_ALARM, hay que justificarlo ante Google al publicar.
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
  },
  plugins: [
    // Compilada con Xcode 27, iOS 27 cierra al abrir la aplicación que no lo tenga. En
    // Expo 58 ya viene puesto, y entonces sobra.
    ['expo-build-properties', { ios: { enableSceneSupport: true } }],
    [
      'expo-splash-screen',
      {
        // Los fondos claro y oscuro del tema, para que al abrir no haya un salto.
        backgroundColor: '#E2E9F4',
        image: `${ICONOS}/arranque.png`,
        imageWidth: 288,
        dark: { backgroundColor: '#0B1428', image: `${ICONOS}/arranque-oscuro.png` },
      },
    ],
    // Android enseña el icono de un aviso en un solo color. El sonido lo usa
    // `notificacionesExpo`, que lo pide por este nombre.
    [
      'expo-notifications',
      {
        icon: `${ICONOS}/aviso.png`,
        color: '#24508F',
        sounds: ['./assets/sonido/amanecer.wav'],
      },
    ],
    'expo-localization',
    'expo-secure-store',
    // La base del teléfono va cifrada entera: esto compila SQLCipher en lugar de SQLite, en
    // las dos plataformas. Sin él la aplicación no abre la base (`baseCifrada`), porque
    // SQLite a secas no hace caso de la clave y lo guardaría todo a la vista sin avisar.
    ['expo-sqlite', { useSQLCipher: true }],
    [
      'expo-local-authentication',
      {
        faceIDPermission: PERMISOS.es.NSFaceIDUsageDescription,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: PERMISOS.es.NSPhotoLibraryUsageDescription,
        cameraPermission: PERMISOS.es.NSCameraUsageDescription,
        // El de las notas de voz. Con `false`, este complemento quitaría el permiso que
        // pone el de abajo.
        microphonePermission: PERMISOS.es.NSMicrophoneUsageDescription,
      },
    ],
    // Se graba y se escucha con la aplicación delante, y nunca detrás de otra. Sin decirlo
    // aquí, el complemento pide permiso para seguir sonando.
    [
      'expo-audio',
      {
        microphonePermission: PERMISOS.es.NSMicrophoneUsageDescription,
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ],
    // Las dos tipografías del Documento 3, dentro de la aplicación. Sin esto
    // los nombres que usa el tema no existen en el teléfono y todo el texto
    // sale con la letra del sistema. Solo los pesos que el tema usa.
    [
      'expo-font',
      {
        ios: {
          fonts: [INTER_NORMAL, INTER_SEMINEGRITA, SERIF_NORMAL, SERIF_SEMINEGRITA],
        },
        android: {
          fonts: [
            {
              fontFamily: 'Inter',
              fontDefinitions: [
                { path: INTER_NORMAL, weight: 400 },
                { path: INTER_SEMINEGRITA, weight: 600 },
              ],
            },
            {
              fontFamily: 'Source Serif 4',
              fontDefinitions: [
                { path: SERIF_NORMAL, weight: 400 },
                { path: SERIF_SEMINEGRITA, weight: 600 },
              ],
            },
          ],
        },
      },
    ],
  ],
  extra: {
    ...config.extra,
    entorno,
  },
});

// El último en quitar es el primero que se añade: así corre después de `expo-notifications` y
// de `expo-apple-authentication`, que son quienes ponen los permisos.
export default (contexto: ConfigContext): ExpoConfig =>
  sinPermisosDeMas(imagenDeLosAvisos(crearConfiguracion(contexto), `${ICONOS}/aviso-grande.png`));
