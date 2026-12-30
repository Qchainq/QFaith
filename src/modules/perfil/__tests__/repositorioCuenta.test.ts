// El perfil y los ajustes con y sin red, y con otro dispositivo de por medio.
//
// Lo que se vigila es que nada de lo que alguien eligió desaparezca: ni lo que
// cambió aquí sin cobertura, ni lo que cambió mientras tanto en otro sitio.
import * as AlmacenSeguro from 'expo-secure-store';

import type {
  FilaAjustes,
  FilaPerfil,
  RepositorioPerfil,
} from '@shared/services/supabase/repositorioPerfil';

import { conCambios, dudas, porEnviar } from '../models/cambiosSinEnviar';
import {
  AJUSTES_DE_PARTIDA,
  crearRepositorioCuenta,
  LIMITE_DE_ESPERA_MS,
} from '../repositories/repositorioCuenta';

const ANA = 'ana';
const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;

let red: boolean;
let perfil: FilaPerfil | null;
let ajustes: FilaAjustes | null;
/** Lo que ha llegado, en orden. */
let enviados: object[];
/** Se ejecuta con el envío recién llegado y la respuesta sin salir. */
let alEnviar: () => Promise<void>;
/** Se ejecuta con los ajustes ya leídos y nada enviado todavía. */
let alLeer: () => void;

const conRed = <T>(hacer: () => T) =>
  red ? Promise.resolve(hacer()) : Promise.reject(new Error('sin red'));

const remoto = {
  leerPerfil: () => conRed(() => perfil),
  guardarPerfil: (id: string, cambios: object) =>
    conRed(async () => {
      enviados.push(cambios);
      perfil = { ...(perfil ?? ({ id } as FilaPerfil)), ...cambios };
      const respuesta = perfil;
      await alEnviar();
      return respuesta;
    }),
  leerAjustes: () =>
    conRed(() => {
      const leida = ajustes;
      alLeer();
      return leida;
    }),
  guardarAjustes: (usuarioId: string, cambios: object, leida: FilaAjustes | null) =>
    conRed(async () => {
      enviados.push(cambios);
      // Lo que hace `repositorioPerfil` con la lista: solo entra si sigue la que se leyó.
      const siguenIgual =
        ajustes?.muted_notification_categories === leida?.muted_notification_categories;
      if ('muted_notification_categories' in cambios && !siguenIgual) return null;
      ajustes = { ...(ajustes ?? { user_id: usuarioId, ...AJUSTES_DE_PARTIDA }), ...cambios };
      const respuesta = ajustes;
      await alEnviar();
      return respuesta;
    }),
} as unknown as RepositorioPerfil;

const cuenta = crearRepositorioCuenta(remoto);

const verAjustes = async () => {
  const copia = await cuenta.ajustes.leer(ANA);
  return copia === null ? null : conCambios(copia);
};
const dudasDeAjustes = async () => dudas((await cuenta.ajustes.leer(ANA))!);
const pendientes = async () => porEnviar((await cuenta.ajustes.leer(ANA))!);
const desdeOtro = (cambios: Partial<FilaAjustes>) => {
  ajustes = { ...ajustes!, ...cambios };
};

beforeEach(async () => {
  almacen.clear();
  red = true;
  perfil = {
    id: ANA,
    display_name: 'Ana',
    language_code: 'es',
    timezone: 'Europe/Madrid',
    country_code: 'ES',
    birth_year: 1990,
    onboarding_completed: true,
  };
  ajustes = { user_id: ANA, ...AJUSTES_DE_PARTIDA };
  enviados = [];
  alEnviar = async () => undefined;
  alLeer = () => undefined;
  await cuenta.ponerAlDia(ANA);
});

describe('sin otro dispositivo', () => {
  it('lo del servidor queda en el teléfono y se lee sin red', async () => {
    red = false;

    expect(await verAjustes()).toEqual(ajustes);
    expect((await cuenta.perfil.leer(ANA))?.fila).toEqual(perfil);
    expect(enviados).toEqual([]);
  });

  it('lo que se cambia sin red se ve al momento, y llega cuando la hay', async () => {
    red = false;
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    await cuenta.perfil.anotar(ANA, { display_name: 'Ana María' });
    await expect(cuenta.ponerAlDia(ANA)).rejects.toThrow('sin red');

    expect((await verAjustes())?.theme).toBe('dark');
    expect(ajustes?.theme).toBe('system');

    red = true;
    await cuenta.ponerAlDia(ANA);
    expect(ajustes?.theme).toBe('dark');
    expect(perfil?.display_name).toBe('Ana María');
    // Solo lo que se tocó: enviar la fila entera pisaría lo de otro dispositivo.
    expect(enviados).toEqual([{ display_name: 'Ana María' }, { theme: 'dark' }]);
    expect(await pendientes()).toEqual({});
  });

  it('volver a dejarlo como estaba es no haber cambiado nada', async () => {
    await cuenta.ajustes.anotar(ANA, { analytics_enabled: true });
    await cuenta.ajustes.anotar(ANA, { analytics_enabled: false });
    desdeOtro({ analytics_enabled: true });
    await cuenta.ponerAlDia(ANA);

    expect(enviados).toEqual([]);
    expect((await verAjustes())?.analytics_enabled).toBe(true);
  });

  it('lo que se cambia mientras se envía otra cosa no se pierde', async () => {
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    alEnviar = async () => {
      alEnviar = async () => undefined;
      // Se arrepiente y toca otra cosa con el envío ya en el aire.
      await cuenta.ajustes.anotar(ANA, { theme: 'system', auto_lock_seconds: 300 });
    };
    await cuenta.ponerAlDia(ANA);

    expect(await verAjustes()).toMatchObject({ theme: 'system', auto_lock_seconds: 300 });
    expect(await dudasDeAjustes()).toEqual([]);
    await cuenta.ponerAlDia(ANA);
    expect(ajustes).toMatchObject({ theme: 'system', auto_lock_seconds: 300 });
  });

  it('si el envío llegó y se perdió la respuesta, no se inventa otro dispositivo', async () => {
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    alEnviar = () => Promise.reject(new Error('se cortó'));
    await expect(cuenta.ponerAlDia(ANA)).rejects.toThrow('se cortó');
    alEnviar = async () => undefined;

    await cuenta.ajustes.anotar(ANA, { theme: 'light' });
    await cuenta.ponerAlDia(ANA);

    expect(ajustes?.theme).toBe('light');
    expect(await dudasDeAjustes()).toEqual([]);
  });

  it('tampoco si se pierde dos veces seguidas', async () => {
    alEnviar = () => Promise.reject(new Error('se cortó'));
    for (const theme of ['dark', 'light']) {
      await cuenta.ajustes.anotar(ANA, { theme });
      await expect(cuenta.ponerAlDia(ANA)).rejects.toThrow('se cortó');
    }
    // La segunda se cortó antes de llegar: arriba sigue la primera.
    desdeOtro({ theme: 'dark' });
    alEnviar = async () => undefined;
    await cuenta.ponerAlDia(ANA);

    expect(ajustes?.theme).toBe('light');
  });

  it('varios cambios seguidos llegan en su orden y sin una vuelta por cada uno', async () => {
    let leidas = 0;
    const contada = crearRepositorioCuenta({
      ...remoto,
      leerAjustes: () => {
        leidas += 1;
        return remoto.leerAjustes(ANA);
      },
    });
    const vueltas = [];
    for (const theme of ['light', 'dark', 'light', 'dark']) {
      await contada.ajustes.anotar(ANA, { theme });
      vueltas.push(contada.ponerAlDia(ANA));
    }
    await Promise.all(vueltas);

    expect(ajustes?.theme).toBe('dark');
    expect(leidas).toBeLessThan(4);
  });

  it('dos escrituras a la vez no se pisan', async () => {
    await Promise.all([
      cuenta.ajustes.anotar(ANA, { theme: 'dark' }),
      cuenta.ajustes.anotar(ANA, { auto_lock_seconds: 0 }),
    ]);

    expect(await verAjustes()).toMatchObject({ theme: 'dark', auto_lock_seconds: 0 });
  });

  it('una parte que falla no impide que la otra llegue', async () => {
    const aMedias = crearRepositorioCuenta({
      ...remoto,
      leerPerfil: () => Promise.reject(new Error('perfil no')),
    });
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });

    await expect(aMedias.ponerAlDia(ANA)).rejects.toThrow('perfil no');
    expect(ajustes?.theme).toBe('dark');
  });

  it('una petición que no contesta no deja esperando a las siguientes', async () => {
    jest.useFakeTimers();
    try {
      const colgada = crearRepositorioCuenta({
        ...remoto,
        leerAjustes: () => new Promise(() => undefined),
      });
      const primera = expect(colgada.ponerAlDia(ANA)).rejects.toMatchObject({
        categoria: 'conectividad',
      });
      await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
      const segunda = cuenta.ponerAlDia(ANA);
      await jest.advanceTimersByTimeAsync(LIMITE_DE_ESPERA_MS);
      await primera;
      await segunda;
      // Y al contestar no queda ninguna espera corriendo.
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }

    expect(ajustes?.theme).toBe('dark');
  });
});

describe('con otro dispositivo', () => {
  it('lo que cambió allí se ve aquí', async () => {
    desdeOtro({ theme: 'dark' });
    await cuenta.ponerAlDia(ANA);

    expect((await verAjustes())?.theme).toBe('dark');
    expect(enviados).toEqual([]);
  });

  it('cosas distintas en cada uno caben las dos', async () => {
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    desdeOtro({ auto_lock_seconds: 300 });
    await cuenta.ponerAlDia(ANA);

    expect(ajustes).toMatchObject({ theme: 'dark', auto_lock_seconds: 300 });
    expect(await verAjustes()).toEqual(ajustes);
    expect(await dudasDeAjustes()).toEqual([]);
  });

  it('lo mismo elegido en los dos no es ninguna duda', async () => {
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    desdeOtro({ theme: 'dark' });
    await cuenta.ponerAlDia(ANA);

    expect(enviados).toEqual([]);
    expect(await dudasDeAjustes()).toEqual([]);
    expect(await pendientes()).toEqual({});
  });

  describe('si se cambió lo mismo y a cosas distintas', () => {
    beforeEach(async () => {
      await cuenta.ajustes.anotar(ANA, { theme: 'dark', auto_lock_seconds: 0 });
      desdeOtro({ theme: 'light' });
      await cuenta.ponerAlDia(ANA);
    });

    it('no se pisa ninguno de los dos, y lo demás sí se envía', async () => {
      expect(ajustes).toMatchObject({ theme: 'light', auto_lock_seconds: 0 });
      expect((await verAjustes())?.theme).toBe('dark');
      expect(await dudasDeAjustes()).toEqual([{ columna: 'theme', aqui: 'dark', alli: 'light' }]);
    });

    it('elegir lo de aquí lo lleva allí', async () => {
      const [duda] = await dudasDeAjustes();
      await cuenta.ajustes.resolver(ANA, duda!, 'aqui');
      expect(await dudasDeAjustes()).toEqual([]);
      await cuenta.ponerAlDia(ANA);

      expect(ajustes?.theme).toBe('dark');
      expect(await pendientes()).toEqual({});
    });

    it('elegir lo de allí lo deja aquí, sin enviar nada', async () => {
      const [duda] = await dudasDeAjustes();
      enviados = [];
      await cuenta.ajustes.resolver(ANA, duda!, 'alli');
      await cuenta.ponerAlDia(ANA);

      expect((await verAjustes())?.theme).toBe('light');
      expect(enviados).toEqual([]);
    });

    it('si allí lo dejan como estaba, ya no hay nada que preguntar', async () => {
      desdeOtro({ theme: 'system' });
      await cuenta.ponerAlDia(ANA);

      expect(await dudasDeAjustes()).toEqual([]);
      expect(ajustes?.theme).toBe('dark');
    });

    it('cambiarlo de nuevo aquí no la da por resuelta', async () => {
      await cuenta.ajustes.anotar(ANA, { theme: 'system' });
      await cuenta.ponerAlDia(ANA);

      expect(ajustes?.theme).toBe('light');
      expect(await dudasDeAjustes()).toEqual([{ columna: 'theme', aqui: 'system', alli: 'light' }]);
    });

    it('salvo si se elige aquí justo lo de allí', async () => {
      await cuenta.ajustes.anotar(ANA, { theme: 'light' });

      expect(await dudasDeAjustes()).toEqual([]);
      expect(await pendientes()).toEqual({});
    });
  });
});

describe('los tipos de aviso apagados', () => {
  const apagar = (muted_notification_categories: string) =>
    cuenta.ajustes.anotar(ANA, { muted_notification_categories });
  const apagados = async () => (await verAjustes())?.muted_notification_categories;

  it('una copia de antes de que se pudieran elegir es «ninguno apagado»', async () => {
    const guardada = JSON.parse(almacen.get(`qfaith.ajustes.${ANA}`)!);
    delete guardada.fila.muted_notification_categories;
    almacen.set(`qfaith.ajustes.${ANA}`, JSON.stringify(guardada));

    expect(await apagados()).toBe('');
    expect((await verAjustes())?.theme).toBe('system');
  });

  it('unos aquí y otros allí se juntan, sin preguntar', async () => {
    await apagar('habito');
    desdeOtro({ muted_notification_categories: 'oracion' });
    await cuenta.ponerAlDia(ANA);

    expect(await dudasDeAjustes()).toEqual([]);
    expect(ajustes?.muted_notification_categories).toBe('habito,oracion');
    expect(await apagados()).toBe('habito,oracion');
    expect(await pendientes()).toEqual({});
  });

  it('encender uno aquí no enciende el que se apagó allí', async () => {
    desdeOtro({ muted_notification_categories: 'habito' });
    await cuenta.ponerAlDia(ANA);
    await apagar('');
    desdeOtro({ muted_notification_categories: 'agenda,habito' });
    await cuenta.ponerAlDia(ANA);

    expect(ajustes?.muted_notification_categories).toBe('agenda');
    expect(await apagados()).toBe('agenda');
  });

  describe('si otro teléfono apaga uno entre que este lee y envía', () => {
    /** Lo que apaga cada vez que se lee. Al acabarse, deja de tocar nada. */
    const mientrasTanto = (...tandas: string[]) => {
      alLeer = () => {
        const muted_notification_categories = tandas.shift();
        if (muted_notification_categories !== undefined) {
          desdeOtro({ muted_notification_categories });
        }
      };
    };

    it('no se pierde ninguno de los dos', async () => {
      await apagar('habito');
      mientrasTanto('oracion');
      await cuenta.ponerAlDia(ANA);

      expect(ajustes?.muted_notification_categories).toBe('habito,oracion');
      expect(await apagados()).toBe('habito,oracion');
      expect(await dudasDeAjustes()).toEqual([]);
      expect(await pendientes()).toEqual({});
    });

    it('tampoco si es quien estrena los ajustes de la cuenta', async () => {
      ajustes = null;
      almacen.clear();
      await cuenta.ponerAlDia(ANA);
      await apagar('habito');
      alLeer = () => {
        ajustes ??= {
          user_id: ANA,
          ...AJUSTES_DE_PARTIDA,
          muted_notification_categories: 'oracion',
        };
      };
      await cuenta.ponerAlDia(ANA);

      expect(ajustes).toMatchObject({ muted_notification_categories: 'habito,oracion' });
    });

    it('lo demás que iba en ese envío llega también', async () => {
      await apagar('habito');
      await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
      mientrasTanto('oracion');
      await cuenta.ponerAlDia(ANA);

      expect(ajustes).toMatchObject({
        theme: 'dark',
        muted_notification_categories: 'habito,oracion',
      });
      expect(await dudasDeAjustes()).toEqual([]);
    });

    it('si pasa una y otra vez, lo deja para la próxima vuelta sin perder nada', async () => {
      await apagar('habito');
      mientrasTanto('oracion', 'agenda,oracion', 'agenda', 'oracion', 'agenda,oracion');
      await expect(cuenta.ponerAlDia(ANA)).rejects.toMatchObject({ puedeReintentarse: true });
      expect(enviados.length).toBeLessThan(5);
      expect(await apagados()).toContain('habito');

      alLeer = () => undefined;
      desdeOtro({ muted_notification_categories: 'agenda,oracion' });
      await cuenta.ponerAlDia(ANA);
      expect(ajustes?.muted_notification_categories).toBe('agenda,habito,oracion');
    });
  });

  it('si allí ya es lo mismo, no hay nada que enviar', async () => {
    await apagar('habito');
    desdeOtro({ muted_notification_categories: 'habito' });
    await cuenta.ponerAlDia(ANA);

    expect(enviados).toEqual([]);
    expect(await pendientes()).toEqual({});
  });

  it('con una base que aún no los guarda, quedan aquí y llegan cuando ya puede', async () => {
    let sabe = false;
    const deAntes = crearRepositorioCuenta({
      ...remoto,
      // Lo que hace `repositorioPerfil` mientras falta la columna.
      guardarAjustes: (quien, { muted_notification_categories: suyos, ...cambios }, leida) =>
        remoto.guardarAjustes(
          quien,
          { ...cambios, ...(sabe ? { muted_notification_categories: suyos ?? '' } : {}) },
          leida,
        ),
    });
    await apagar('habito');
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    await deAntes.ponerAlDia(ANA);
    await deAntes.ponerAlDia(ANA);

    expect(ajustes).toMatchObject({ theme: 'dark', muted_notification_categories: '' });
    expect(await apagados()).toBe('habito');
    expect(await dudasDeAjustes()).toEqual([]);

    sabe = true;
    await deAntes.ponerAlDia(ANA);
    expect(ajustes?.muted_notification_categories).toBe('habito');
    expect(await pendientes()).toEqual({});
  });
});

it('si allí vuelve a cambiar mientras se elige, se pregunta otra vez', async () => {
  await cuenta.ajustes.anotar(ANA, { auto_lock_seconds: 0 });
  desdeOtro({ auto_lock_seconds: 300 });
  await cuenta.ponerAlDia(ANA);
  const [duda] = await dudasDeAjustes();
  desdeOtro({ auto_lock_seconds: 900 });
  await cuenta.ponerAlDia(ANA);
  await cuenta.ajustes.resolver(ANA, duda!, 'aqui');
  await cuenta.ponerAlDia(ANA);

  expect(ajustes?.auto_lock_seconds).toBe(900);
  expect(await dudasDeAjustes()).toEqual([{ columna: 'auto_lock_seconds', aqui: 0, alli: 900 }]);
});

describe('sin saber qué había', () => {
  it('una cuenta sin fila en el servidor parte de los valores discretos', async () => {
    almacen.clear();
    ajustes = null;
    perfil = null;
    await cuenta.ponerAlDia(ANA);

    // Quien nunca entró en ajustes no debería estar enviando estadísticas.
    expect(await verAjustes()).toMatchObject({ analytics_enabled: false, theme: 'system' });
    expect((await cuenta.perfil.leer(ANA))?.fila).toMatchObject({ id: ANA, display_name: null });
  });

  it('un teléfono que nunca los recibió no deja cambiarlos a ciegas', async () => {
    almacen.clear();

    expect(await cuenta.ajustes.leer(ANA)).toBeNull();
    await expect(cuenta.ajustes.anotar(ANA, { theme: 'dark' })).rejects.toMatchObject({
      claveMensaje: 'perfil.sinDatos',
    });
    expect(almacen.size).toBe(0);
  });

  it('si el almacén no deja leer, lo pendiente sigue ahí', async () => {
    red = false;
    await cuenta.ajustes.anotar(ANA, { theme: 'dark' });
    red = true;
    jest
      .mocked(AlmacenSeguro.getItemAsync)
      .mockRejectedValueOnce(new Error('bloqueado'))
      .mockRejectedValueOnce(new Error('bloqueado'));
    await expect(cuenta.ponerAlDia(ANA)).rejects.toThrow('bloqueado');

    expect((await verAjustes())?.theme).toBe('dark');
  });
});

describe('con el teléfono en inglés', () => {
  beforeEach(() => {
    almacen.clear();
    // El módulo tal cual, sin la envoltura que pondría `import * as`.
    jest
      .spyOn(jest.requireMock('expo-localization'), 'getLocales')
      .mockReturnValue([{ languageCode: 'en' }]);
  });
  afterEach(() => jest.restoreAllMocks());

  it('una cuenta que se estrena se queda en inglés, no en el de la base', async () => {
    perfil = null;
    await cuenta.ponerAlDia(ANA);

    expect(enviados).toEqual([{ language_code: 'en' }]);
    expect((await cuenta.perfil.leer(ANA))?.fila.language_code).toBe('en');
  });

  it('si ya tenía perfil, vale lo que diga el perfil', async () => {
    await cuenta.ponerAlDia(ANA);

    expect(enviados).toEqual([]);
    expect((await cuenta.perfil.leer(ANA))?.fila.language_code).toBe('es');
  });

  it('y lo elegido después no se vuelve a pisar', async () => {
    perfil = null;
    alEnviar = () => Promise.reject(new Error('se cortó'));
    await expect(cuenta.ponerAlDia(ANA)).rejects.toThrow('se cortó');
    perfil = null;
    alEnviar = async () => undefined;
    await cuenta.perfil.anotar(ANA, { language_code: 'es' });
    await cuenta.ponerAlDia(ANA);

    expect(conCambios((await cuenta.perfil.leer(ANA))!).language_code).toBe('es');
  });
});

it('los valores de partida son los que pone la base', () => {
  const { readFileSync, readdirSync } = jest.requireActual<typeof import('node:fs')>('node:fs');
  const carpeta = 'supabase/migrations';
  const sql = readdirSync(carpeta)
    .sort()
    .map((archivo) => readFileSync(`${carpeta}/${archivo}`, 'utf8'))
    .join('\n');
  for (const [columna, valor] of Object.entries(AJUSTES_DE_PARTIDA)) {
    const enLaBase = new RegExp(`\\b${columna} [^\\n]*not null default '?([\\w.]+|{})'?`).exec(sql);
    // La lista vacía de la base es aquí una línea vacía (`apagadas.ts`).
    const suyo = enLaBase?.[1]?.replace('{}', '');
    expect([columna, String(Number(suyo) || suyo)]).toEqual([columna, String(valor)]);
  }
});
