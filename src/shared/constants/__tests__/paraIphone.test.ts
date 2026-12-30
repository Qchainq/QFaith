// Lo que hace falta para instalarla en un iPhone con una cuenta de Apple gratuita.
//
// Aquí no hay Xcode, así que se mira lo que se le entrega: un permiso de más y se niega
// a firmar; una variable de menos y la aplicación se cierra al abrirse.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = join(__dirname, '../../../..');
const GUION = join(RAIZ, 'scripts/preparar-iphone.mjs');

interface Configuracion {
  readonly ios: {
    readonly bundleIdentifier: string;
    readonly appleTeamId?: string;
    readonly entitlements: Record<string, unknown>;
    readonly infoPlist: Record<string, unknown>;
  };
}

/** La configuración tal como se la encuentra Xcode, con los complementos ya aplicados. */
function configuracionCon(variables: Record<string, string>): Configuracion['ios'] {
  const { stdout } = spawnSync(
    process.execPath,
    ['node_modules/expo/bin/cli', 'config', '--type', 'introspect', '--json'],
    {
      cwd: RAIZ,
      encoding: 'utf8',
      env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', ...variables },
    },
  );
  return (JSON.parse(stdout) as Configuracion).ios;
}

/** Lo que devuelve una función del guion. Es un módulo de Node: Jest no lo puede importar. */
function delGuion(funcion: string, ...argumentos: readonly unknown[]): unknown {
  const codigo = `
    import * as guion from ${JSON.stringify(pathToFileURL(GUION).href)};
    let sale;
    try { sale = { da: guion[${JSON.stringify(funcion)}](...${JSON.stringify(argumentos)}) }; }
    catch { sale = { da: 'FALLA' }; }
    process.stdout.write(JSON.stringify(sale));
  `;
  const { stdout } = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], {
    encoding: 'utf8',
  });
  return (JSON.parse(stdout) as { da?: unknown }).da;
}

describe('la configuración de iPhone', () => {
  const normal = configuracionCon({ EXPO_PUBLIC_ENTORNO: 'staging', QFAITH_APPLE_GRATUITA: '' });
  const gratuita = configuracionCon({
    EXPO_PUBLIC_ENTORNO: 'staging',
    QFAITH_APPLE_GRATUITA: '1',
    QFAITH_APPLE_EQUIPO: 'ABCDE12345',
  });

  it('con una cuenta gratuita no pide avisos del servidor, y con la de pago sí', () => {
    expect(gratuita.entitlements).not.toHaveProperty('aps-environment');
    expect(normal.entitlements).toHaveProperty('aps-environment');
  });

  it('no gasta el identificador de verdad', () => {
    expect(normal.bundleIdentifier).toBe('com.qchainq.agendadelider.staging');
    expect(gratuita.bundleIdentifier).toBe('com.qchainq.agendadelider.staging.gratuita');
  });

  it('conserva la cuenta que se eligió en Xcode', () => {
    expect(gratuita.appleTeamId).toBe('ABCDE12345');
    expect(normal).not.toHaveProperty('appleTeamId');
  });

  it('lleva lo que pide iOS 27 para no cerrarla al abrirse', () => {
    expect(normal.infoPlist).toHaveProperty('UIApplicationSceneManifest');
    expect(gratuita.infoPlist).toHaveProperty('UIApplicationSceneManifest');
  });
});

describe('lo que se le deja a Xcode', () => {
  it('las variables, y ninguna más', () => {
    const variables = {
      EXPO_PUBLIC_ENTORNO: 'staging',
      EXPO_PUBLIC_SUPABASE_URL: ' https://ejemplo.supabase.co ',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "con'comilla",
      EXPO_PUBLIC_CORREO_AYUDA: '',
      OTRA_COSA: 'no',
    };
    expect(delGuion('entornoParaXcode', variables, '/usr/local/bin/node')).toBe(
      "export NODE_BINARY='/usr/local/bin/node'\n" +
        "export EXPO_PUBLIC_ENTORNO='staging'\n" +
        "export EXPO_PUBLIC_SUPABASE_URL='https://ejemplo.supabase.co'\n" +
        "export EXPO_PUBLIC_SUPABASE_ANON_KEY='con'\\''comilla'\n",
    );
  });

  it('el botón ▶ instala la aplicación entera, no la que depende del Mac', () => {
    const esquema = (cual: string) =>
      `<TestAction\n   buildConfiguration = "Debug">\n<LaunchAction\n   buildConfiguration = "${cual}"\n`;

    expect(delGuion('queSeInstaleEntera', esquema('Debug'))).toBe(esquema('Release'));
    expect(delGuion('queSeInstaleEntera', esquema('Release'))).toBe(esquema('Release'));
    expect(delGuion('queSeInstaleEntera', '<Otra/>')).toBe('FALLA');
  });

  it('instalarla desde la terminal lee antes esas variables: Expo solo no las lee', () => {
    const { scripts } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(scripts['iphone:instalar']).toMatch(/^\. ios\/\.xcode\.env\.local && expo run:ios /);
    expect(scripts['iphone:instalar']).toContain('--configuration Release');
  });

  it('encuentra la cuenta de la vez anterior', () => {
    expect(delGuion('cuentaElegida', '\t\tDEVELOPMENT_TEAM = ABCDE12345;\n')).toBe('ABCDE12345');
    expect(delGuion('cuentaElegida', '\t\tDEVELOPMENT_TEAM = "";\n')).toBeUndefined();
  });

  it.each([
    ['Xcode 26.3\nBuild version 17C1', false],
    ['Xcode 26.4\nBuild version 17E1', true],
    ['Xcode 27.0.1\nBuild version 18A1', true],
    ['Xcode 27\nBuild version 18A1', true],
    ['Xcode 16.4\nBuild version 16F6', false],
    ['otra cosa', false],
  ])('«%s»: ¿sirve? %s', (dice, sirve) => {
    expect(delGuion('sirveEsteXcode', dice)).toBe(sirve);
  });
});
