// Guardar algo que se abrió hace un rato.
//
// Un formulario puede estar abierto horas, y mientras tanto llega lo que se escribió en
// otro teléfono. Aquí se comprueba que guardar entonces no pisa nada: se junta lo que se
// puede y, si no se puede, las dos versiones esperan a que la persona decida.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { leerMarca } from '@shared/database/lecturaVigente';
import type { AlmacenLocal, MarcaDeVersion, Metadatos } from '@shared/database/tipos';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';

import { crearMotorSincronizacion, type EleccionConflicto } from '../motorSincronizacion';
import type { PuertoRemoto } from '../puertoRemoto';
import { crearServidorEnMemoria } from './servidorEnMemoria';

const TIPO = 'journal_entries';
const ID = '22222222-2222-4222-8222-222222222222';

let siguienteNonce = 0;
const sobre = (texto: string): SobreCifrado => ({
  encryptedPayload: `${texto} (${(siguienteNonce += 1)})`,
  encryptionVersion: 1,
  keyId: 'clave',
  nonce: `nonce-${siguienteNonce}`,
  contentHash: texto,
});

let reloj = 0;
const ahora = (): string => new Date((reloj += 1)).toISOString();
beforeEach(() => {
  reloj = new Date('2026-08-01T00:00:00.000Z').getTime();
});

function dispositivo(remoto: PuertoRemoto, almacen: AlmacenLocal) {
  const motor = crearMotorSincronizacion({
    almacen,
    remoto,
    usuarioId: 'usuario',
    dispositivoId: 'uno',
    ahora,
  });
  return {
    almacen,
    motor,
    guardar: (texto: string, metadatos: Metadatos = {}, marca?: MarcaDeVersion) =>
      motor.registrarCambioLocal({
        id: ID,
        tipoEntidad: TIPO,
        sobre: sobre(texto),
        metadatos,
        marca,
      }),
    borrar: () => motor.registrarEliminacionLocal(TIPO, ID),
    /** Lo que se queda quien abre el formulario. */
    abrir: () => leerMarca(almacen, TIPO, ID),
    sincronizar: () => motor.sincronizar(),
    decidir: async (eleccion: EleccionConflicto, indice = 0) => {
      const conflicto = (await motor.conflictosPendientes())[indice];
      await motor.resolverConflicto({
        conflictoId: conflicto!.id,
        versionRemota: conflicto!.versionRemota,
        eleccion,
        ...(eleccion === 'conservar_ambas'
          ? { copia: { id: 'copia', sobre: sobre('copia') } }
          : {}),
      });
    },
    ve: async () => {
      const registro = await almacen.obtener(TIPO, ID);
      return registro === null
        ? null
        : {
            texto: registro.sobre.contentHash,
            datos: registro.metadatos,
            borrado: registro.eliminadoEn !== null,
            estado: registro.estado,
          };
    },
    porDecidir: async () =>
      (await motor.conflictosPendientes()).map(({ sobreRemoto }) => sobreRemoto.contentHash),
  };
}

const ALMACENES = [
  { donde: 'en memoria', crear: async () => crearAlmacenEnMemoria() },
  { donde: 'en SQLite', crear: () => crearAlmacenSqlite(crearEjecutorNodeSqlite(), 'usuario') },
];

describe.each(ALMACENES)('guardar lo que se abrió hace un rato ($donde)', ({ crear }) => {
  async function dosDispositivos() {
    const servidor = crearServidorEnMemoria(ahora);
    const telefono = dispositivo(servidor, await crear());
    const tableta = dispositivo(servidor, await crear());
    return { servidor, telefono, tableta };
  }

  /** Los dos tienen lo mismo, y el teléfono abre el formulario. */
  async function conElFormularioAbierto(metadatos: Metadatos = {}) {
    const dispositivos = await dosDispositivos();
    const { telefono, tableta } = dispositivos;
    await telefono.guardar('primero', metadatos);
    await telefono.sincronizar();
    await tableta.sincronizar();
    return { ...dispositivos, marca: await telefono.abrir() };
  }

  it('si nadie ha tocado nada, se guarda y ya está', async () => {
    const { telefono, marca } = await conElFormularioAbierto();

    await telefono.guardar('corregido', {}, marca);

    expect(await telefono.ve()).toMatchObject({ texto: 'corregido', estado: 'modificado' });
    expect(await telefono.porDecidir()).toEqual([]);
  });

  it('que se haya subido mientras tanto no cuenta como un cambio', async () => {
    const { telefono } = await dosDispositivos();
    await telefono.guardar('primero');
    const marca = await telefono.abrir();
    await telefono.sincronizar();

    await telefono.guardar('corregido', {}, marca);
    await telefono.sincronizar();

    expect(await telefono.ve()).toMatchObject({ texto: 'corregido', estado: 'sincronizado' });
    expect(await telefono.porDecidir()).toEqual([]);
  });

  it('lo que llegó del otro teléfono con el formulario abierto no se pisa', async () => {
    const { telefono, tableta, marca } = await conElFormularioAbierto();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    await telefono.sincronizar();

    const guardado = await telefono.guardar('del teléfono', {}, marca);

    // En pantalla se queda lo que acaba de escribir, y lo otro espera al lado.
    expect(guardado.sobre.contentHash).toBe('del teléfono');
    expect(await telefono.ve()).toMatchObject({ texto: 'del teléfono', estado: 'conflicto' });
    expect(await telefono.porDecidir()).toEqual(['de la tableta']);

    // Sin decidir no sale nada: en la tableta sigue lo suyo.
    await telefono.sincronizar();
    await tableta.sincronizar();
    expect(await tableta.ve()).toMatchObject({ texto: 'de la tableta', estado: 'sincronizado' });
  });

  it.each([
    ['conservar_local', 'del teléfono'],
    ['conservar_remoto', 'de la tableta'],
  ] as const)('al decidir %s, los dos acaban igual', async (eleccion, texto) => {
    const { telefono, tableta, marca } = await conElFormularioAbierto();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    await telefono.sincronizar();
    await telefono.guardar('del teléfono', {}, marca);

    await telefono.decidir(eleccion);
    await telefono.sincronizar();
    await tableta.sincronizar();

    const esperado = { texto, estado: 'sincronizado' };
    expect(await telefono.ve()).toMatchObject(esperado);
    expect(await tableta.ve()).toMatchObject(esperado);
    expect(await telefono.porDecidir()).toEqual([]);
    expect(await tableta.porDecidir()).toEqual([]);
  });

  it('si cada uno cambió una cosa, valen las dos', async () => {
    const { telefono, tableta, marca } = await conElFormularioAbierto({
      is_favorite: false,
      entry_type: 'general',
    });
    await tableta.guardar('primero', { is_favorite: true, entry_type: 'general' });
    await tableta.sincronizar();
    await telefono.sincronizar();

    await telefono.guardar('corregido', { is_favorite: false, entry_type: 'general' }, marca);
    await telefono.sincronizar();
    await tableta.sincronizar();

    const esperado = {
      texto: 'corregido',
      datos: { is_favorite: true, entry_type: 'general' },
      estado: 'sincronizado',
    };
    expect(await telefono.ve()).toMatchObject(esperado);
    expect(await tableta.ve()).toMatchObject(esperado);
  });

  it('guardar sin haber cambiado nada deja lo que llegó', async () => {
    const { telefono, tableta, marca } = await conElFormularioAbierto();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    await telefono.sincronizar();

    const guardado = await telefono.guardar('primero', {}, marca);

    expect(guardado.sobre.contentHash).toBe('de la tableta');
    expect(await telefono.ve()).toMatchObject({ texto: 'de la tableta', estado: 'sincronizado' });
  });

  it('si allí se borró, lo escrito no se pierde y se pregunta', async () => {
    const { telefono, tableta, marca } = await conElFormularioAbierto();
    await tableta.borrar();
    await tableta.sincronizar();
    await telefono.sincronizar();

    await telefono.guardar('del teléfono', {}, marca);

    expect(await telefono.ve()).toMatchObject({
      texto: 'del teléfono',
      borrado: false,
      estado: 'conflicto',
    });
    expect((await telefono.motor.conflictosPendientes())[0]?.eliminadoRemotoEn).toBeDefined();
  });

  it('lo que ya estaba en la papelera al abrir se puede volver a guardar', async () => {
    const { telefono } = await conElFormularioAbierto();
    await telefono.borrar();
    await telefono.sincronizar();
    const marca = await telefono.abrir();

    await telefono.guardar('otra vez', {}, marca);

    expect(await telefono.ve()).toMatchObject({ texto: 'otra vez', borrado: false });
    expect(await telefono.porDecidir()).toEqual([]);
  });

  it('no había nada al abrir y llegó algo: tampoco se pisa', async () => {
    const { telefono, tableta } = await dosDispositivos();
    // Un pulso o un día de un plan: los dos teléfonos calculan el mismo identificador.
    const marca = await telefono.abrir();
    expect(marca).toBeNull();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    await telefono.sincronizar();

    await telefono.guardar('del teléfono', {}, marca);

    expect(await telefono.ve()).toMatchObject({ texto: 'del teléfono', estado: 'conflicto' });
    expect(await telefono.porDecidir()).toEqual(['de la tableta']);
  });

  it('sin marca se guarda como siempre', async () => {
    const { telefono, tableta } = await conElFormularioAbierto();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    await telefono.sincronizar();

    await telefono.guardar('del teléfono');

    expect(await telefono.ve()).toMatchObject({ texto: 'del teléfono', estado: 'modificado' });
  });

  describe('cuando lo que hay tampoco se ha subido', () => {
    /** Dos formularios de lo mismo abiertos en el mismo teléfono, sin cobertura. */
    async function guardadoPorDebajo() {
      const { servidor, telefono, tableta, marca } = await conElFormularioAbierto();
      servidor.desconectar();
      await telefono.guardar('el de debajo', {}, marca);
      await telefono.guardar('el de encima', {}, marca);
      return { servidor, telefono, tableta };
    }

    it('se guardan las dos y se dice que la otra es de aquí', async () => {
      const { telefono } = await guardadoPorDebajo();

      expect(await telefono.ve()).toMatchObject({ texto: 'el de encima', estado: 'conflicto' });
      expect(await telefono.motor.conflictosPendientes()).toMatchObject([
        { otraDeAqui: true, sobreRemoto: { contentHash: 'el de debajo' } },
      ]);
    });

    it.each([
      ['conservar_local', 'el de encima'],
      ['conservar_remoto', 'el de debajo'],
      ['conservar_ambas', 'el de debajo'],
    ] as const)('al decidir %s, sube lo elegido', async (eleccion, texto) => {
      const { servidor, telefono, tableta } = await guardadoPorDebajo();

      await telefono.decidir(eleccion);
      expect(await telefono.ve()).toMatchObject({ texto, estado: 'modificado' });
      servidor.conectar();
      await telefono.sincronizar();
      await tableta.sincronizar();

      expect(await tableta.ve()).toMatchObject({ texto, estado: 'sincronizado' });
      expect(await tableta.almacen.listar(TIPO)).toHaveLength(
        eleccion === 'conservar_ambas' ? 2 : 1,
      );
      expect(await telefono.porDecidir()).toEqual([]);
    });

    it('si se junta, sigue pendiente de subir', async () => {
      const { servidor, telefono, tableta, marca } = await conElFormularioAbierto({
        is_favorite: false,
      });
      servidor.desconectar();
      await telefono.guardar('primero', { is_favorite: true });

      await telefono.guardar('corregido', { is_favorite: false }, marca);

      const esperado = { texto: 'corregido', datos: { is_favorite: true } };
      expect(await telefono.ve()).toMatchObject({ ...esperado, estado: 'modificado' });
      servidor.conectar();
      await telefono.sincronizar();
      await tableta.sincronizar();
      expect(await tableta.ve()).toMatchObject({ ...esperado, estado: 'sincronizado' });
    });

    it('y si además llega otra del otro teléfono, no se pierde ninguna de las tres', async () => {
      const { servidor, telefono, tableta } = await guardadoPorDebajo();
      servidor.conectar();
      await tableta.guardar('de la tableta');
      await tableta.sincronizar();
      await telefono.sincronizar();

      expect(await telefono.ve()).toMatchObject({ texto: 'el de encima', estado: 'conflicto' });
      expect(await telefono.porDecidir()).toEqual(['el de debajo', 'de la tableta']);

      // Se decide una y la otra sigue esperando: todavía no sube nada.
      await telefono.decidir('conservar_local', 1);
      expect(await telefono.ve()).toMatchObject({ estado: 'conflicto' });
      await telefono.decidir('conservar_remoto');
      await telefono.sincronizar();
      await tableta.sincronizar();

      expect(await telefono.ve()).toMatchObject({ texto: 'el de debajo', estado: 'sincronizado' });
      expect(await tableta.ve()).toMatchObject({ texto: 'el de debajo', estado: 'sincronizado' });
    });

    it('aceptar la del servidor no se lleva la que falta por decidir', async () => {
      const { servidor, telefono, tableta } = await guardadoPorDebajo();
      servidor.conectar();
      await tableta.guardar('de la tableta');
      await tableta.sincronizar();
      await telefono.sincronizar();

      await telefono.decidir('conservar_remoto', 1);

      expect(await telefono.ve()).toMatchObject({ texto: 'de la tableta', estado: 'conflicto' });
      expect(await telefono.porDecidir()).toEqual(['el de debajo']);
      await telefono.decidir('conservar_local');
      await telefono.sincronizar();
      await tableta.sincronizar();
      expect(await tableta.ve()).toMatchObject({ texto: 'de la tableta', estado: 'sincronizado' });
    });

    it('lo que ya no está en el servidor tampoco se la lleva', async () => {
      const { servidor, telefono, tableta } = await guardadoPorDebajo();
      servidor.conectar();
      await tableta.borrar();
      await tableta.sincronizar();
      servidor.purgar();
      await telefono.sincronizar();

      expect(await telefono.ve()).toMatchObject({ texto: 'el de encima', estado: 'conflicto' });
      await telefono.decidir('conservar_remoto');
      await telefono.sincronizar();

      expect(servidor.filas()).toMatchObject([{ sobre: { contentHash: 'el de debajo' } }]);
    });
  });

  it('chocar mientras lo anterior viaja no deja salir lo que falta por decidir', async () => {
    const servidor = crearServidorEnMemoria(ahora);
    let soltar: () => void = () => undefined;
    let enviando: Promise<void> | null = null;
    const lento: PuertoRemoto = {
      ...servidor,
      enviar: async (cambios) => {
        const resultados = await servidor.enviar(cambios);
        await enviando;
        return resultados;
      },
    };
    const telefono = dispositivo(lento, await crear());
    await telefono.guardar('primero');
    const marca = await telefono.abrir();
    await telefono.sincronizar();
    await telefono.guardar('el de debajo');

    enviando = new Promise((resolver) => (soltar = resolver));
    const ronda = telefono.sincronizar();
    await telefono.guardar('el de encima', {}, marca);
    soltar();
    await ronda;

    expect(await telefono.ve()).toMatchObject({ texto: 'el de encima', estado: 'conflicto' });
    expect(servidor.filas()).toMatchObject([{ sobre: { contentHash: 'el de debajo' } }]);
    await telefono.decidir('conservar_local');
    await telefono.sincronizar();
    expect(await telefono.ve()).toMatchObject({ estado: 'sincronizado' });
    expect(servidor.filas()).toMatchObject([{ sobre: { contentHash: 'el de encima' } }]);
  });

  it('avisa de que algo ha quedado por decidir', async () => {
    const { telefono, tableta, marca } = await conElFormularioAbierto();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    await telefono.sincronizar();
    const avisos: unknown[] = [];
    const dejar = telefono.motor.alEscribir(({ porDecidir, de }) => {
      avisos.push([porDecidir, de?.id ?? null]);
    });

    await telefono.guardar('del teléfono', {}, marca);
    await telefono.decidir('conservar_local');
    dejar();
    await telefono.guardar('otra cosa');

    expect(avisos).toEqual([
      [true, ID],
      // Decidir puede tocar más de uno: no se dice cuál.
      [false, null],
    ]);
  });
});
