// Lo que se comprueba antes de compilar en los servidores de Expo.
//
// El control se ejecuta como allí: en un proceso aparte y solo con las variables
// que se le dan. Las claves de aquí son inventadas.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(__dirname, '../../../..');
const leerJson = (nombre: string): unknown =>
  JSON.parse(readFileSync(join(RAIZ, nombre), 'utf8')) as unknown;

const jwt = (role: string) =>
  ['e30', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'firma'].join('.');

const COMPLETO = {
  EXPO_PUBLIC_ENTORNO: 'staging',
  EXPO_PUBLIC_SUPABASE_URL: 'https://ejemplo.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_ejemplo',
};

/** Lo que además hace falta para publicarla. */
const PARA_LA_TIENDA = {
  ...COMPLETO,
  EXPO_PUBLIC_ENTORNO: 'production',
  EXPO_PUBLIC_CORREO_AYUDA: 'ayuda@ejemplo.test',
  EXPO_PUBLIC_URL_PRIVACIDAD: 'https://ejemplo.test/privacidad',
  EXPO_PUBLIC_URL_CONDICIONES: 'https://ejemplo.test/condiciones',
  EXPO_PUBLIC_EDAD_MINIMA: '16',
};

function comprobar(variables: Record<string, string>) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(RAIZ, 'scripts/comprobar-entorno.mjs')],
    { env: variables as NodeJS.ProcessEnv, encoding: 'utf8' },
  );
  return { pasa: status === 0, dice: stdout + stderr };
}

describe('comprobar el entorno antes de compilar', () => {
  it('deja compilar con las claves públicas, nuevas o antiguas', () => {
    expect(comprobar(COMPLETO)).toMatchObject({ pasa: true });
    expect(comprobar({ ...COMPLETO, EXPO_PUBLIC_SUPABASE_ANON_KEY: jwt('anon') })).toMatchObject({
      pasa: true,
    });
  });

  it.each([
    ['nueva', 'sb_secret_inventada'],
    ['nueva, con un espacio al pegarla', ' sb_secret_inventada'],
    ['antigua', jwt('service_role')],
  ])('no deja compilar con la clave secreta %s, y no la escribe', (_, clave) => {
    const { pasa, dice } = comprobar({ ...COMPLETO, EXPO_PUBLIC_SUPABASE_ANON_KEY: clave });

    expect(pasa).toBe(false);
    expect(dice).toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY');
    expect(dice).not.toContain(clave.trim());
  });

  it('la encuentra en cualquier variable que vaya a la aplicación', () => {
    const { pasa, dice } = comprobar({ ...COMPLETO, EXPO_PUBLIC_OTRA: 'sb_secret_inventada' });

    expect(pasa).toBe(false);
    expect(dice).toContain('EXPO_PUBLIC_OTRA');
  });

  it('no deja que la clave de verificar viaje a los servidores de Expo', () => {
    const { pasa, dice } = comprobar({ ...COMPLETO, QFAITH_SUPABASE_SECRET: 'inventada' });

    expect(pasa).toBe(false);
    expect(dice).not.toContain('inventada');
  });

  it.each(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'])(
    'sin %s no compila: la aplicación se cerraría al abrirse',
    (nombre) => {
      for (const entorno of ['staging', 'production']) {
        const { pasa, dice } = comprobar({
          ...COMPLETO,
          EXPO_PUBLIC_ENTORNO: entorno,
          [nombre]: '',
        });
        expect(pasa).toBe(false);
        expect(dice).toContain(nombre);
      }
    },
  );

  it('no acepta un servidor sin cifrar ni un entorno que no existe', () => {
    expect(
      comprobar({ ...COMPLETO, EXPO_PUBLIC_SUPABASE_URL: 'http://ejemplo.supabase.co' }).pasa,
    ).toBe(false);
    expect(comprobar({ ...COMPLETO, EXPO_PUBLIC_ENTORNO: 'preview' }).pasa).toBe(false);
  });

  it('en desarrollo no pide nada', () => {
    expect(comprobar({})).toMatchObject({ pasa: true });
  });

  it.each([
    'EXPO_PUBLIC_CORREO_AYUDA',
    'EXPO_PUBLIC_URL_PRIVACIDAD',
    'EXPO_PUBLIC_URL_CONDICIONES',
    'EXPO_PUBLIC_EDAD_MINIMA',
  ] as const)('sin %s no hay versión para las tiendas, pero sí para probar', (nombre) => {
    expect(comprobar(PARA_LA_TIENDA)).toMatchObject({ pasa: true });

    const { pasa, dice } = comprobar({ ...PARA_LA_TIENDA, [nombre]: '' });
    expect(pasa).toBe(false);
    expect(dice).toContain(nombre);
    expect(comprobar({ ...COMPLETO, [nombre]: '' })).toMatchObject({ pasa: true });
  });

  it.each([
    ['EXPO_PUBLIC_CORREO_AYUDA', 'ayuda en ejemplo'],
    ['EXPO_PUBLIC_URL_PRIVACIDAD', 'http://ejemplo.test/privacidad'],
    ['EXPO_PUBLIC_URL_CONDICIONES', 'ejemplo.test/condiciones'],
    ['EXPO_PUBLIC_EDAD_MINIMA', '12'],
    ['EXPO_PUBLIC_EDAD_MINIMA', 'dieciséis'],
  ])('con %s mal escrita no compila ni para probar', (nombre, valor) => {
    const { pasa, dice } = comprobar({ ...COMPLETO, [nombre]: valor });
    expect(pasa).toBe(false);
    expect(dice).toContain(nombre);
  });

  it.each(['EXPO_PUBLIC_ENTRAR_CON_APPLE', 'EXPO_PUBLIC_ACOMPANANTE'])(
    'sin %s compila y lo avisa: se quedaría apagado sin que nadie lo note',
    (nombre) => {
      expect(comprobar(PARA_LA_TIENDA)).toMatchObject({
        pasa: true,
        dice: expect.stringContaining(nombre) as string,
      });
      expect(comprobar({ ...PARA_LA_TIENDA, [nombre]: '1' }).dice).not.toContain(nombre);
      expect(comprobar({}).dice).not.toContain(nombre);
    },
  );
});

describe('los perfiles de compilación', () => {
  type Perfil = { distribution?: string; environment?: string; env?: Record<string, string> };
  const { build } = leerJson('eas.json') as { build: Record<string, Perfil> };

  it('la de prueba y la de las tiendas no se confunden', () => {
    expect(build.preview).toMatchObject({
      distribution: 'internal',
      environment: 'preview',
      env: { EXPO_PUBLIC_ENTORNO: 'staging' },
      android: { buildType: 'apk' },
    });
    expect(build.production).toMatchObject({
      distribution: 'store',
      environment: 'production',
      env: { EXPO_PUBLIC_ENTORNO: 'production' },
    });
  });

  it('no llevan escrito nada más que el entorno', () => {
    for (const perfil of Object.values(build)) {
      expect(Object.keys(perfil.env ?? {})).toEqual(perfil.env ? ['EXPO_PUBLIC_ENTORNO'] : []);
    }
  });

  it('el control se ejecuta en cada compilación', () => {
    const { scripts } = leerJson('package.json') as { scripts: Record<string, string> };
    expect(scripts['eas-build-pre-install']).toBe('node scripts/comprobar-entorno.mjs');
  });
});
