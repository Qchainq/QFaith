// Lo que hace falta para instalarla en un iPhone con una cuenta de Apple gratuita.
//
// Aquí no hay Xcode, así que se mira lo que se le entrega: un permiso de más y se niega
// a firmar; una variable de menos y la aplicación se cierra al abrirse.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { VUELTA } from '@shared/services/auth/puertas';

const RAIZ = join(__dirname, '../../../..');
const PREPARAR = 'preparar-iphone.mjs';
const INSTALAR = 'instalar-iphone.mjs';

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

/** Lo que devuelve una función de un guion. Son módulos de Node: Jest no los puede importar. */
function del(guion: string, funcion: string, ...argumentos: readonly unknown[]): unknown {
  const codigo = `
    import * as guion from ${JSON.stringify(pathToFileURL(join(RAIZ, 'scripts', guion)).href)};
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
  const normal = configuracionCon({
    EXPO_PUBLIC_ENTORNO: 'staging',
    EXPO_PUBLIC_ENTRAR_CON_APPLE: '',
    QFAITH_APPLE_GRATUITA: '',
  });
  const gratuita = configuracionCon({
    EXPO_PUBLIC_ENTORNO: 'staging',
    EXPO_PUBLIC_ENTRAR_CON_APPLE: '',
    QFAITH_APPLE_GRATUITA: '1',
    QFAITH_APPLE_EQUIPO: 'ABCDE12345',
  });

  it('con una cuenta gratuita no pide avisos del servidor, y con la de pago sí', () => {
    expect(gratuita.entitlements).not.toHaveProperty('aps-environment');
    expect(normal.entitlements).toHaveProperty('aps-environment');
  });

  // Expo pone el permiso por su cuenta en cuanto la biblioteca está instalada.
  it('entrar con Apple va apagado, y con una cuenta gratuita aunque se pida', () => {
    const PERMISO = 'com.apple.developer.applesignin';
    const pedido = { EXPO_PUBLIC_ENTORNO: 'staging', EXPO_PUBLIC_ENTRAR_CON_APPLE: '1' };

    expect(normal.entitlements).not.toHaveProperty([PERMISO]);
    expect(gratuita.entitlements).not.toHaveProperty([PERMISO]);
    expect(
      configuracionCon({ ...pedido, QFAITH_APPLE_GRATUITA: '1' }).entitlements,
    ).not.toHaveProperty([PERMISO]);
    expect(configuracionCon({ ...pedido, QFAITH_APPLE_GRATUITA: '' }).entitlements).toHaveProperty(
      [PERMISO],
      ['Default'],
    );
  });

  // Es a donde vuelve Google. No depende del identificador, que con la gratuita es otro.
  it('se abre con la misma dirección, sea con la cuenta que sea', () => {
    for (const { infoPlist } of [normal, gratuita]) {
      const direcciones = infoPlist.CFBundleURLTypes as readonly {
        readonly CFBundleURLSchemes: readonly string[];
      }[];
      expect(direcciones.flatMap((tipo) => tipo.CFBundleURLSchemes)).toContain(
        new URL(VUELTA).protocol.replace(':', ''),
      );
    }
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
      EXPO_PUBLIC_ENTRAR_CON_APPLE: '0',
      OTRA_COSA: 'no',
    };
    expect(del(PREPARAR, 'entornoParaXcode', variables, '/usr/local/bin/node')).toBe(
      "export NODE_BINARY='/usr/local/bin/node'\n" +
        "export EXPO_PUBLIC_ENTORNO='staging'\n" +
        "export EXPO_PUBLIC_SUPABASE_URL='https://ejemplo.supabase.co'\n" +
        "export EXPO_PUBLIC_SUPABASE_ANON_KEY='con'\\''comilla'\n" +
        "export EXPO_PUBLIC_ENTRAR_CON_APPLE='0'\n",
    );
  });

  it('un Node que siga ahí después de actualizarlo con Homebrew', () => {
    const ruta = (de: string) => del(PREPARAR, 'rutaDeNode', de);
    expect(ruta('/opt/homebrew/Cellar/node/25.1.0_1/bin/node')).toBe(
      '/opt/homebrew/opt/node/bin/node',
    );
    expect(ruta('/usr/local/Cellar/node@24/24.9.0/bin/node')).toBe(
      '/usr/local/opt/node@24/bin/node',
    );
    expect(ruta('/usr/local/bin/node')).toBe('/usr/local/bin/node');
  });

  it('el botón ▶ instala la aplicación entera, no la que depende del Mac', () => {
    const esquema = (cual: string) =>
      `<TestAction\n   buildConfiguration = "Debug">\n<LaunchAction\n   buildConfiguration = "${cual}"\n`;

    expect(del(PREPARAR, 'queSeInstaleEntera', esquema('Debug'))).toBe(esquema('Release'));
    expect(del(PREPARAR, 'queSeInstaleEntera', esquema('Release'))).toBe(esquema('Release'));
    expect(del(PREPARAR, 'queSeInstaleEntera', '<Otra/>')).toBe('FALLA');
  });

  it('Xcode no le prohíbe a React Native tocar sus piezas, lo tenga puesto o no', () => {
    const proyecto = (ajuste: string) =>
      `\t\t\tbuildSettings = {\n${ajuste}\t\t\t\tSWIFT_VERSION = 5.0;\n\t\t\t};\n`;
    const apagado = proyecto('\t\t\t\tENABLE_USER_SCRIPT_SANDBOXING = NO;\n');

    expect(del(PREPARAR, 'sinBloqueo', proyecto(''))).toBe(apagado);
    expect(
      del(PREPARAR, 'sinBloqueo', proyecto('\t\t\t\tENABLE_USER_SCRIPT_SANDBOXING = YES;\n')),
    ).toBe(apagado);
    expect(del(PREPARAR, 'sinBloqueo', apagado)).toBe(apagado);
  });

  it('encuentra la cuenta de la vez anterior', () => {
    expect(del(PREPARAR, 'cuentaElegida', '\t\tDEVELOPMENT_TEAM = ABCDE12345;\n')).toBe(
      'ABCDE12345',
    );
    expect(del(PREPARAR, 'cuentaElegida', '\t\tDEVELOPMENT_TEAM = "";\n')).toBeUndefined();
  });

  it.each([
    ['Xcode 26.3\nBuild version 17C1', false],
    ['Xcode 26.4\nBuild version 17E1', true],
    ['Xcode 27.0.1\nBuild version 18A1', true],
    ['Xcode 27\nBuild version 18A1', true],
    ['Xcode 16.4\nBuild version 16F6', false],
    ['otra cosa', false],
  ])('«%s»: ¿sirve? %s', (dice, sirve) => {
    expect(del(PREPARAR, 'sirveEsteXcode', dice)).toBe(sirve);
  });
});

describe('instalarla sin abrir Xcode', () => {
  it('le quita la cuenta al proyecto: con ella puesta, Expo no renueva el permiso', () => {
    const proyecto =
      'a = 1;\n\t\tDEVELOPMENT_TEAM = ABCDE12345;\n\t\tDEVELOPMENT_TEAM = "ABCDE12345";\nb = 2;\n';
    expect(del(INSTALAR, 'sinCuenta', proyecto)).toBe('a = 1;\nb = 2;\n');
  });

  it.each([
    ['  1) 0A1B "Apple Development: prueba@ejemplo.com (ZZ00AABB0A)"\n  1 valid identities', true],
    ['  1) 0A1B "Developer ID Application: Prueba (ZZ00AABB0A)"\n  1 valid identities', false],
    ['     0 valid identities found', false],
  ])('sabe si el Mac puede firmar: %s', (dice, puede) => {
    expect(del(INSTALAR, 'hayCertificado', dice)).toBe(puede);
  });

  it('cambia el Node apuntado por el de ahora, y deja el resto', () => {
    const resto = "export EXPO_PUBLIC_ENTORNO='staging'\n";
    expect(
      del(INSTALAR, 'conEsteNode', `export NODE_BINARY='/ya/no/existe'\n${resto}`, '/bin/node'),
    ).toBe(`export NODE_BINARY='/bin/node'\n${resto}`);
  });

  it('cuenta por qué ha fallado, aunque no ponga «error»', () => {
    const registro = [
      'CompileC a.o',
      ...Array.from({ length: 20 }, (_, i) => `relleno ${i}`),
      'PhaseScriptExecution [Hermes] Script-1.sh',
      '    export CLAVE\\=valor',
      'Script-1.sh: line 9: /ya/no/existe: No such file or directory',
      'Command PhaseScriptExecution failed with a nonzero exit code',
      '',
      '/x/A.swift:1:2: error: no existe',
    ].join('\n');
    const motivo = del(INSTALAR, 'motivoDelFallo', registro);
    expect(motivo).toContain('/ya/no/existe: No such file or directory');
    expect(motivo).toContain('A.swift:1:2: error: no existe');
    expect(motivo).not.toContain('CLAVE');
    expect(motivo).not.toContain('CompileC');
    expect(del(INSTALAR, 'motivoDelFallo', 'todo bien\n')).toBe('');
  });

  it.each([
    ['las mismas piezas', 'a', 'a', false],
    ['otras', 'a', 'b', true],
    // No se sabe con qué se preparó, o se cortó a la mitad: darlo por bueno deja fuera lo nuevo.
    ['sin nada anotado', null, 'b', true],
  ])('con %s solo se repite lo que tarda si hace falta', (_caso, marca, huella, esperado) => {
    expect(del(PREPARAR, 'hayPiezasNuevas', marca, huella)).toBe(esperado);
  });

  it('la huella cambia con una pieza, con la configuración o con un icono, y con nada más', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'piezas-'));
    const escribir = (ruta: string, dice: string) => writeFileSync(join(raiz, ruta), dice);
    const huella = () => del(PREPARAR, 'huellaDe', raiz, ['piezas.json', 'app.config.ts', 'icono']);
    mkdirSync(join(raiz, 'icono'));
    escribir('piezas.json', '1');
    escribir('app.config.ts', '1');
    escribir('icono/icono.png', '1');

    const vistas = [huella()];
    escribir('codigo.ts', 'otro');
    expect(huella()).toBe(vistas[0]);
    for (const ruta of ['piezas.json', 'app.config.ts', 'icono/icono.png', 'icono/otro.png']) {
      escribir(ruta, '2');
      vistas.push(huella());
    }
    expect(new Set(vistas).size).toBe(5);

    // Lo deja el Finder al abrir la carpeta. No es de nadie, y costaría una compilación entera.
    escribir('icono/.DS_Store', '1');
    expect(huella()).toBe(vistas.at(-1));

    mkdirSync(join(raiz, 'icono/dentro'));
    escribir('icono/dentro/.DS_Store', '1');
    expect(huella()).toBe(vistas.at(-1));
    escribir('icono/dentro/otro.png', '1');
    expect(huella()).toMatch(/^[0-9a-f]{64}$/);
    expect(vistas).not.toContain(huella());
    rmSync(raiz, { recursive: true });
  });

  it.each([
    ['el que se diga', ['iPhone de Ana'], '00008150-AAAA', 'iPhone de Ana', []],
    ['si no, el de la última vez', [], '00008150-AAAA\n', '00008150-AAAA', []],
    ['si no hay ninguno, el que se elija', [], null, null, []],
    ['el que se elija, aunque haya uno de la última vez', ['elegir'], '00008150-AAAA', null, []],
    [
      'lo demás es para Expo',
      ['--una', 'cosa'],
      '00008150-AAAA',
      '00008150-AAAA',
      ['--una', 'cosa'],
    ],
  ])('en qué iPhone: %s', (_caso, argumentos, elDeSiempre, iphone, resto) => {
    expect(del(INSTALAR, 'enQueIphone', argumentos, elDeSiempre)).toEqual({ iphone, resto });
  });

  it.each([
    [1.2, false, 'noCabe'],
    [4, false, 'justo'],
    [8, false, 'bien'],
    // Con piezas nuevas se compila todo, que ocupa como la primera vez.
    [1.2, true, 'noCabe'],
    [8, true, 'justo'],
    [12, true, 'bien'],
  ])('con %d GB libres, y piezas nuevas %s: %s', (libres, conPiezasNuevas, esperado) => {
    expect(del(INSTALAR, 'comoVaDeSitio', libres, conPiezasNuevas)).toBe(esperado);
  });

  it('para hacer sitio solo toca lo que Xcode compiló de este proyecto', () => {
    const carpeta = mkdtempSync(join(tmpdir(), 'compilado-'));
    const compilado = (nombre: string, dentro: string) => {
      mkdirSync(join(carpeta, nombre));
      writeFileSync(join(carpeta, nombre, 'info.plist'), dentro);
    };
    const de = (ruta: string) =>
      `<dict>\n\t<key>WorkspacePath</key>\n\t<string>${ruta}</string>\n</dict>\n`;
    compilado('App-aaa', de('/Users/ana/Yo &amp; tú/ios/App.xcworkspace'));
    compilado('App-bbb', de('/Users/ana/Otra/ios/App.xcworkspace'));
    compilado('App-ccc', de('/Users/ana/Yo &amp; tú/ios-otro/App.xcworkspace'));
    compilado('App-ddd', 'no se entiende');
    mkdirSync(join(carpeta, 'ModuleCache.noindex'));

    const suyo = (donde: string) => del(INSTALAR, 'loCompiladoDe', '/Users/ana/Yo & tú/ios', donde);
    expect(suyo(carpeta)).toEqual([join(carpeta, 'App-aaa')]);
    expect(suyo(join(carpeta, 'no-existe'))).toEqual([]);
    rmSync(carpeta, { recursive: true });
  });

  it.each([PREPARAR, INSTALAR])('%s se para fuera de un Mac, y lo dice', (guion) => {
    const { status, stderr } = spawnSync(
      process.execPath,
      [
        ...[
          '--import',
          `data:text/javascript,Object.defineProperty(process,'platform',{value:'linux'})`,
        ],
        join(RAIZ, 'scripts', guion),
      ],
      { encoding: 'utf8' },
    );
    expect(status).toBe(1);
    expect(stderr).toContain('Esto solo funciona en un Mac');
  });
});
