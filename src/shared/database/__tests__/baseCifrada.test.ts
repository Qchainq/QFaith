// La base del teléfono pasa a cifrada sin perder nada, se cierre cuando se cierre.
import { inspect } from 'node:util';

import {
  crearTelefono,
  SeCerro,
  type Averias,
  type Telefono,
} from '@shared/testing/telefonoConBase';

import { crearAlmacenSqlite } from '../almacenSqlite';
import { abrirBaseCifrada, descartarBaseSinClave, esBaseSinClave } from '../baseCifrada';
import type { EjecutorSql } from '../ejecutorSql';
import type { RegistroLocal } from '../tipos';

const USUARIO = 'ana';
const BASE = 'qfaith.db';

const sobre = (texto: string) => ({
  encryptedPayload: texto,
  encryptionVersion: 1,
  keyId: 'k',
  nonce: `n-${texto}`,
  contentHash: texto,
});

const registro = (id: string): RegistroLocal => ({
  id,
  usuarioId: USUARIO,
  tipoEntidad: 'journal_entries',
  sobre: sobre(id),
  metadatos: { dia: '2026-12-30' },
  version: 1,
  revisionRemota: 0,
  estado: 'nuevo',
  creadoEn: '2026-12-30T10:00:00.000Z',
  actualizadoEn: '2026-12-30T10:00:00.000Z',
  eliminadoEn: null,
  dispositivoId: null,
});

let telefono: Telefono;
beforeEach(() => void (telefono = crearTelefono()));
afterEach(() => telefono.tirar());

/** Lo que una versión anterior dejó, cerrada de golpe: parte sigue en el `-wal`. */
async function dejarEnClaro(en: Telefono = telefono): Promise<void> {
  const app = en.abrirAplicacion();
  const base = await app.piezas.abrir(BASE);
  await base.primero('pragma journal_mode = WAL');
  const almacen = await crearAlmacenSqlite(base, USUARIO);
  for (const id of ['uno', 'dos', 'tres']) await almacen.guardar(registro(id));
  await almacen.guardarBorrador({
    tipo: 'diario',
    clave: 'hoy',
    sobre: sobre('a medias'),
    guardadoEn: '2026-12-30T11:00:00.000Z',
  });
  app.cerrarDeGolpe();
}

const abrir = (averias?: Averias, en: Telefono = telefono): Promise<EjecutorSql> =>
  abrirBaseCifrada(en.abrirAplicacion(averias).piezas);

async function loGuardado(base: EjecutorSql): Promise<readonly string[]> {
  const almacen = await crearAlmacenSqlite(base, USUARIO);
  const pendientes = await almacen.pendientesDeEnvio();
  const borrador = await almacen.obtenerBorrador('diario', 'hoy');
  return [
    ...pendientes.map(({ id, estado }) => `${id} ${estado}`),
    ...(borrador === null ? [] : [borrador.sobre.encryptedPayload]),
  ].sort();
}
const TODO = ['a medias', 'dos nuevo', 'tres nuevo', 'uno nuevo'];

/** Los que da quien ya tenía la aplicación, la primera vez que la abre. */
async function cuantosPasos(): Promise<number> {
  await dejarEnClaro();
  const app = telefono.abrirAplicacion();
  await abrirBaseCifrada(app.piezas);
  // Si algún día fueran cuatro, cortar en cada uno no probaría nada.
  expect(app.pasos.length).toBeGreaterThan(30);
  return app.pasos.length;
}

/** Cifrada, sola, y sin nada que se lea. */
function comprobarQueNoSeLee(en: Telefono = telefono): void {
  expect(en.archivos()).toEqual([BASE]);
  expect(en.comienzo(BASE)).not.toMatch(/^SQLite/);
  expect(en.dondePone('journal_entries')).toEqual([]);
}

describe('una instalación nueva', () => {
  it('nace cifrada, y lo que se escribe sigue al volver a abrirla', async () => {
    const almacen = await crearAlmacenSqlite(await abrir(), USUARIO);
    await almacen.guardar(registro('uno'));
    comprobarQueNoSeLee();

    expect(await loGuardado(await abrir())).toEqual(['uno nuevo']);
    expect(telefono.llavero.hechas).toBe(1);
  });

  it('usa la clave que hubiera: en un iPhone sobrevive a desinstalarla', async () => {
    telefono.llavero.clave = 'a'.repeat(64);
    await crearAlmacenSqlite(await abrir(), USUARIO);

    expect(telefono.llavero.hechas).toBe(0);
    await expect(loGuardado(await abrir())).resolves.toEqual([]);
  });

  it('si se cerró antes de escribir nada en ella, empieza igual', async () => {
    telefono.escribir(BASE, '');

    await expect(loGuardado(await abrir())).resolves.toEqual([]);
    comprobarQueNoSeLee();
  });

  it('la clave va antes que ninguna otra orden', async () => {
    const app = telefono.abrirAplicacion();
    await abrirBaseCifrada(app.piezas);

    const alAbrir = app.pasos.indexOf(`abrir ${BASE}`);
    expect(app.pasos[alAbrir + 1]).toMatch(/^pragma key = "x'[0-9a-f]{64}'"/);
  });
});

describe('quien ya tenía la aplicación', () => {
  it('lo conserva todo, también lo que estaba en el -wal, y deja de leerse', async () => {
    await dejarEnClaro();
    expect(telefono.archivos()).toContain(`${BASE}-wal`);
    expect(telefono.dondePone('journal_entries')).not.toEqual([]);

    expect(await loGuardado(await abrir())).toEqual(TODO);
    comprobarQueNoSeLee();
  });

  it('solo se pasa una vez', async () => {
    await dejarEnClaro();
    await abrir();
    const app = telefono.abrirAplicacion();

    expect(await loGuardado(await abrirBaseCifrada(app.piezas))).toEqual(TODO);
    expect(app.pasos.filter((paso) => /sqlcipher_export|^borrar|^mover/.test(paso))).toEqual([]);
    expect(telefono.llavero.hechas).toBe(1);
  });

  it('se cierre donde se cierre, al volver está todo y nada se lee', async () => {
    const cuantos = await cuantosPasos();

    for (let cerrarEn = 1; cerrarEn <= cuantos; cerrarEn += 1) {
      const suyo = crearTelefono();
      await dejarEnClaro(suyo);
      await expect(abrir({ cerrarEn }, suyo)).rejects.toThrow();
      // Y otra vez a la mitad de lo que quedara, que pudo ser poco.
      await abrir({ cerrarEn: Math.ceil(cerrarEn / 2) }, suyo).catch(() => undefined);

      expect({ cerrarEn, hay: await loGuardado(await abrir({}, suyo)) }).toEqual({
        cerrarEn,
        hay: TODO,
      });
      comprobarQueNoSeLee(suyo);
      suyo.tirar();
    }
  });

  it('falle lo que falle, no se pierde nada, y la clave no sale en el error', async () => {
    const cuantos = await cuantosPasos();

    for (let fallarEn = 1; fallarEn <= cuantos; fallarEn += 1) {
      const suyo = crearTelefono();
      await dejarEnClaro(suyo);
      const app = suyo.abrirAplicacion({ fallarEn });
      const fallo = await abrirBaseCifrada(app.piezas).catch((causa: unknown) => causa);

      // Sin cerrar la aplicación, como quien pulsa «Reintentar».
      if (fallo instanceof Error) {
        const { clave } = suyo.llavero;
        if (clave !== null) expect(inspect(fallo, { depth: 9 })).not.toContain(clave);
        const base = await abrirBaseCifrada(app.piezas);
        expect({ fallarEn, hay: await loGuardado(base) }).toEqual({ fallarEn, hay: TODO });
      }
      comprobarQueNoSeLee(suyo);
      suyo.tirar();
    }
  });

  it('lo que falla a medias devuelve el sitio que ocupaba la copia', async () => {
    await dejarEnClaro();

    await expect(abrir({ copiaCorta: true })).rejects.toMatchObject({ codigo: 'COPIA_INCOMPLETA' });

    expect(telefono.archivos()).toEqual([BASE]);
    expect(telefono.comienzo(BASE)).toMatch(/^SQLite/);
    expect(await loGuardado(await abrir())).toEqual(TODO);
  });

  it('no se fía de una copia con páginas que no se leen', async () => {
    await dejarEnClaro();

    await expect(abrir({ paginasRotas: 1 })).rejects.toMatchObject({ codigo: 'COPIA_INCOMPLETA' });
    expect(await loGuardado(await abrir())).toEqual(TODO);
  });

  it('si alguien la tiene abierta, no la toca', async () => {
    await dejarEnClaro();
    const otra = await telefono.abrirAplicacion().piezas.abrir(BASE);
    await otra.primero('select count(*) from registros');

    await expect(abrir()).rejects.toThrow();
    expect(telefono.comienzo(BASE)).toMatch(/^SQLite/);

    await otra.cerrar();
    expect(await loGuardado(await abrir())).toEqual(TODO);
  });
});

describe('cuando no se puede abrir', () => {
  it('sin su clave se dice, y no se borra ni se empieza otra', async () => {
    await dejarEnClaro();
    await abrir();
    const { clave } = telefono.llavero;
    telefono.llavero.clave = null;
    const antes = telefono.leer(BASE);

    const fallo = await abrir().catch((causa: unknown) => causa);

    expect(esBaseSinClave(fallo)).toBe(true);
    expect(telefono.leer(BASE)).toEqual(antes);
    expect(telefono.llavero).toEqual({ clave: null, hechas: 1 });
    // El almacén solo falló un momento.
    telefono.llavero.clave = clave;
    expect(await loGuardado(await abrir())).toEqual(TODO);
  });

  it('también si se perdió con el cambio a medias', async () => {
    await dejarEnClaro();
    const app = telefono.abrirAplicacion();
    const moverFalla = { ...app.piezas, archivos: { ...app.piezas.archivos } };
    moverFalla.archivos.mover = async () => {
      throw new Error('no se ha podido');
    };
    await expect(abrirBaseCifrada(moverFalla)).rejects.toThrow('no se ha podido');
    telefono.llavero.clave = null;

    expect(esBaseSinClave(await abrir().catch((causa: unknown) => causa))).toBe(true);
    expect(telefono.archivos()).toEqual([BASE]);
  });

  it('si el almacén seguro no contesta, no se estrena otra clave', async () => {
    await expect(abrir({ sinLlavero: true })).rejects.toThrow('el llavero no contesta');
    expect(telefono.llavero.hechas).toBe(0);
  });

  it('con otra clave no se abre, y no es que falte', async () => {
    await abrir().then((base) => crearAlmacenSqlite(base, USUARIO));
    telefono.llavero.clave = 'b'.repeat(64);
    const antes = telefono.leer(BASE);

    const fallo = await abrir().catch((causa: unknown) => causa);

    expect(fallo).toBeInstanceOf(Error);
    expect(esBaseSinClave(fallo)).toBe(false);
    expect(telefono.leer(BASE)).toEqual(antes);
  });

  it.each([true, false])(
    'compilada sin SQLCipher no guarda nada en claro (había base: %s)',
    async (habia) => {
      if (habia) await dejarEnClaro();

      await expect(abrir({ sinCifrado: true })).rejects.toMatchObject({
        codigo: 'BASE_SIN_CIFRADO',
      });

      if (habia) expect(await loGuardado(await abrir())).toEqual(TODO);
      else expect(telefono.dondePone('SQLite')).toEqual([]);
    },
  );
});

describe('empezar otra, cuando la que hay no la abre nadie', () => {
  const descartar = (averias?: Averias) =>
    descartarBaseSinClave(telefono.abrirAplicacion(averias).piezas);

  it('la tira y se puede seguir', async () => {
    await dejarEnClaro();
    await abrir();
    telefono.llavero.clave = null;

    await descartar();

    expect(telefono.archivos()).toEqual([]);
    expect(await loGuardado(await abrir())).toEqual([]);
    comprobarQueNoSeLee();
  });

  it('si se cierra a mitad, se vuelve a preguntar', async () => {
    await crearAlmacenSqlite(await abrir(), USUARIO);
    telefono.llavero.clave = null;
    await expect(descartar({ cerrarEn: 6 })).rejects.toThrow(SeCerro);

    expect(esBaseSinClave(await abrir().catch((causa: unknown) => causa))).toBe(true);
    await descartar();
    expect(telefono.archivos()).toEqual([]);
  });

  it.each(['con su clave', 'en claro'])('no toca una base %s', async (cual) => {
    await dejarEnClaro();
    if (cual === 'con su clave') await abrir();

    await descartar();

    expect(await loGuardado(await abrir())).toEqual(TODO);
  });
});
