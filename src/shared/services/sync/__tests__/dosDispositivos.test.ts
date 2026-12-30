// El teléfono y la tableta de la misma persona, tocando lo mismo.
//
// Tres cosas que se comprueban aquí y no en cada pieza por separado: que lo
// que se puede juntar se junta sin preguntar, que lo que se borra acaba en la
// papelera de los dos y se puede sacar de ella, y que nada se pierde ni se
// queda atascado sin que nadie se entere.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { Metadatos, RegistroLocal } from '@shared/database/tipos';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import { crearMotorSincronizacion, type EleccionConflicto } from '../motorSincronizacion';
import type { PuertoRemoto, ResultadoCambio } from '../puertoRemoto';
import { crearServidorEnMemoria as crearServidor } from './servidorEnMemoria';

const TIPO = 'prayers';
const ID = '22222222-2222-4222-8222-222222222222';
const OTRO = '33333333-3333-4333-8333-333333333333';
const UN_DIA = 86_400_000;

let siguienteNonce = 0;
const sobre = (texto: string): SobreCifrado => ({
  encryptedPayload: `${texto} (${(siguienteNonce += 1)})`,
  encryptionVersion: 1,
  keyId: 'clave',
  nonce: `nonce-${siguienteNonce}`,
  contentHash: texto,
});

let reloj = 0;
beforeEach(() => {
  reloj = new Date('2026-08-01T00:00:00.000Z').getTime();
});

const crearServidorEnMemoria = () => crearServidor(() => new Date((reloj += 1)).toISOString());

function dispositivo(
  remoto: PuertoRemoto,
  nombre: string,
  tiposDerivados?: readonly string[],
  alQuitar?: (registro: RegistroLocal) => Promise<void>,
) {
  const almacen = crearAlmacenEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto,
    usuarioId: 'usuario',
    dispositivoId: nombre,
    ahora: () => new Date((reloj += 1)).toISOString(),
    ...(tiposDerivados === undefined ? {} : { tiposDerivados }),
    ...(alQuitar === undefined ? {} : { alQuitar }),
  });
  const registro = async (id = ID) => almacen.obtener(TIPO, id);
  return {
    almacen,
    motor,
    registro,
    guardar: (texto: string, metadatos: Metadatos = {}, id = ID) =>
      motor.registrarCambioLocal({ id, tipoEntidad: TIPO, sobre: sobre(texto), metadatos }),
    borrar: (id = ID) => motor.registrarEliminacionLocal(TIPO, id),
    restaurar: (id = ID) => motor.registrarRestauracionLocal(TIPO, id),
    sincronizar: () => motor.sincronizar(),
    decidir: async (eleccion: EleccionConflicto) => {
      const [conflicto] = await motor.conflictosPendientes();
      return motor.resolverConflicto({
        conflictoId: conflicto!.id,
        versionRemota: conflicto!.versionRemota,
        eleccion,
      });
    },
    /** Lo que se ve: el texto, los datos y si está en la papelera. */
    ve: async (id = ID) => {
      const r = await registro(id);
      return r === null
        ? null
        : {
            texto: r.sobre.contentHash,
            datos: r.metadatos,
            borrado: r.eliminadoEn !== null,
            estado: r.estado,
          };
    },
  };
}

async function parejaAlDia(metadatos: Metadatos = { status: 'active', category_code: null }) {
  const servidor = crearServidorEnMemoria();
  const movil = dispositivo(servidor, 'movil');
  const tableta = dispositivo(servidor, 'tableta');
  await movil.guardar('antes', metadatos);
  await movil.sincronizar();
  await tableta.sincronizar();
  return { servidor, movil, tableta };
}

const arriba = (servidor: ReturnType<typeof crearServidorEnMemoria>) =>
  servidor.filas().map((fila) => ({
    texto: fila.sobre.contentHash,
    datos: fila.metadatos,
    borrado: fila.eliminadoEn !== null,
  }));

describe('lo que se puede juntar no se pregunta', () => {
  it('corregir el texto en uno y marcarla respondida en el otro', async () => {
    const { servidor, movil, tableta } = await parejaAlDia();
    await tableta.guardar('antes', { status: 'answered', category_code: null });
    await tableta.sincronizar();

    await movil.guardar('corregido', { status: 'active', category_code: null });
    const resumen = await movil.sincronizar();
    await tableta.sincronizar();

    const juntas = { texto: 'corregido', datos: { status: 'answered', category_code: null } };
    expect(resumen).toMatchObject({ conflictos: 0, recibidos: 1 });
    // En la misma ronda: si no, en la tableta seguiría faltando hasta la próxima.
    expect(arriba(servidor)).toEqual([{ ...juntas, borrado: false }]);
    expect(await movil.ve()).toEqual({ ...juntas, borrado: false, estado: 'sincronizado' });
    expect(await tableta.ve()).toEqual({ ...juntas, borrado: false, estado: 'sincronizado' });
  });

  it('también si llega al bajar y no al subir', async () => {
    // El envío falla por otra cosa y lo de la tableta entra por la descarga.
    const servidor = crearServidorEnMemoria();
    let rechaza = false;
    const movil = dispositivo(
      {
        ...servidor,
        enviar: async (cambios) => {
          if (!rechaza) return servidor.enviar(cambios);
          rechaza = false;
          return cambios.map<ResultadoCambio>(({ id }) => ({
            estado: 'rechazado',
            id,
            motivo: '23503',
            reintentable: true,
          }));
        },
      },
      'movil',
    );
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('antes', { status: 'active' });
    await movil.sincronizar();
    await tableta.sincronizar();
    await tableta.guardar('antes', { status: 'answered' });
    await tableta.sincronizar();

    rechaza = true;
    await movil.guardar('corregido', { status: 'active' });
    const resumen = await movil.sincronizar();

    expect(resumen).toMatchObject({ conflictos: 0, recibidos: 1, enviados: 1 });
    expect(arriba(servidor)).toEqual([
      { texto: 'corregido', datos: { status: 'answered' }, borrado: false },
    ]);
  });

  it('los dos marcan el mismo día de un hábito, sin saber el uno del otro', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('sin nota', { completed_at: '2026-08-01T09:00:00.000Z' });
    await tableta.guardar('sin nota', { completed_at: '2026-08-01T08:00:00.000Z' });
    await movil.sincronizar();
    await tableta.sincronizar();
    await movil.sincronizar();

    expect(await tableta.motor.conflictosPendientes()).toEqual([]);
    const datos = { completed_at: '2026-08-01T08:00:00.000Z' };
    expect(await movil.ve()).toMatchObject({ datos, estado: 'sincronizado' });
    expect(await tableta.ve()).toMatchObject({ datos, estado: 'sincronizado' });
  });

  it('se compara con lo último que confirmó el servidor, no con lo de hace dos rondas', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    await movil.guardar('segunda', { status: 'active' });
    await movil.sincronizar();
    await tableta.sincronizar();

    await tableta.guardar('segunda', { status: 'answered' });
    await tableta.sincronizar();
    await movil.guardar('tercera', { status: 'active' });
    await movil.guardar('cuarta', { status: 'active' });
    await movil.sincronizar();

    expect(await movil.ve()).toMatchObject({ texto: 'cuarta', datos: { status: 'answered' } });
  });

  it('y si se escribió mientras subía, con lo que subió', async () => {
    const servidor = crearServidorEnMemoria();
    let alEnviar: (() => Promise<unknown>) | null = null;
    const movil = dispositivo(
      {
        ...servidor,
        enviar: async (cambios) => {
          const resultados = await servidor.enviar(cambios);
          const hacer = alEnviar;
          alEnviar = null;
          await hacer?.();
          return resultados;
        },
      },
      'movil',
    );
    const tableta = dispositivo(servidor, 'tableta');
    alEnviar = () => movil.guardar('mientras subía', { status: 'active' });
    await movil.guardar('primera', { status: 'active' });
    await movil.sincronizar();
    await tableta.sincronizar();
    await tableta.guardar('primera', { status: 'answered' });
    await tableta.sincronizar();

    await movil.sincronizar();

    expect(await movil.ve()).toEqual({
      texto: 'mientras subía',
      datos: { status: 'answered' },
      borrado: false,
      estado: 'sincronizado',
    });
  });

  it('una decisión pendiente desaparece si ya no hace falta', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    await tableta.guardar('en la tableta', { status: 'active' });
    await tableta.sincronizar();
    await movil.guardar('en el móvil', { status: 'active' });
    await movil.sincronizar();
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);

    // En la tableta lo dejan como estaba.
    await tableta.guardar('antes', { status: 'active' });
    await tableta.sincronizar();
    await movil.sincronizar();

    expect(await movil.motor.conflictosPendientes()).toEqual([]);
    expect(await movil.ve()).toMatchObject({ texto: 'en el móvil', estado: 'sincronizado' });
  });

  it('lo que se calcula solo no se pregunta: vale lo de arriba', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil', [TIPO]);
    const tableta = dispositivo(servidor, 'tableta', [TIPO]);
    await movil.guardar('ficha del móvil');
    await tableta.guardar('ficha de la tableta');
    await movil.sincronizar();
    const resumen = await tableta.sincronizar();

    expect(resumen.conflictos).toBe(0);
    expect(await tableta.ve()).toMatchObject({ texto: 'ficha del móvil', estado: 'sincronizado' });
  });
});

describe('después de juntarlo, todo sigue cuadrando', () => {
  /** Un servidor al que se le puede decir qué hacer con cada envío. */
  function conInterruptor() {
    const servidor = crearServidorEnMemoria();
    const control = { falla: (_envio: number) => false, envios: 0 };
    const puerto: PuertoRemoto = {
      ...servidor,
      enviar: async (cambios) => {
        control.envios += 1;
        if (!control.falla(control.envios)) return servidor.enviar(cambios);
        return cambios.map<ResultadoCambio>(({ id }) => ({
          estado: 'rechazado',
          id,
          motivo: '23503',
          reintentable: true,
        }));
      },
    };
    return { servidor, control, movil: dispositivo(puerto, 'movil') };
  }

  it('se puede volver a editar sin que parezca otro choque', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    await tableta.guardar('igual', { status: 'active' });
    await tableta.sincronizar();
    await movil.guardar('igual', { status: 'active' });
    await movil.sincronizar();

    await movil.guardar('después', { status: 'active' });
    expect(await movil.sincronizar()).toMatchObject({ enviados: 1, conflictos: 0 });
  });

  it('si no llega a subir, lo siguiente se compara con lo que ya se juntó', async () => {
    const { servidor, control, movil } = conInterruptor();
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('antes', { status: 'active' });
    await movil.sincronizar();
    await tableta.sincronizar();
    await tableta.guardar('antes', { status: 'answered' });
    await tableta.sincronizar();
    await movil.guardar('corregido', { status: 'active' });
    // El primer envío trae lo de la tableta; el segundo, ya junto, no llega.
    control.envios = 0;
    control.falla = (envio) => envio === 2;
    await movil.sincronizar();

    await tableta.guardar('antes', { status: 'archived' });
    await tableta.sincronizar();
    const resumen = await movil.sincronizar();

    expect(resumen.conflictos).toBe(0);
    expect(await movil.ve()).toMatchObject({ texto: 'corregido', datos: { status: 'archived' } });
  });

  it('solo se sube dos veces en la ronda que lo necesita', async () => {
    const { servidor, control, movil } = conInterruptor();
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('antes', { status: 'active' });
    await movil.sincronizar();
    await tableta.sincronizar();
    await tableta.guardar('antes', { status: 'answered' });
    await tableta.sincronizar();
    await movil.guardar('corregido', { status: 'active' });
    await movil.sincronizar();

    control.envios = 0;
    control.falla = () => true;
    await movil.guardar('otra vez', { status: 'answered' });
    await movil.sincronizar();

    expect(control.envios).toBe(1);
  });

  it('borrar y restaurar por el medio no hace perder el hilo', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    await movil.guardar('corregido', { status: 'active' });
    await movil.borrar();
    await movil.restaurar();
    await tableta.guardar('antes', { status: 'answered' });
    await tableta.sincronizar();

    expect(await movil.sincronizar()).toMatchObject({ conflictos: 0 });
    expect(await movil.ve()).toMatchObject({ texto: 'corregido', datos: { status: 'answered' } });
  });

  it('borrar sin haber escrito antes tampoco', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    await movil.borrar();
    await movil.restaurar();
    await movil.guardar('corregido', { status: 'active' });
    await tableta.guardar('antes', { status: 'answered' });
    await tableta.sincronizar();

    expect(await movil.sincronizar()).toMatchObject({ conflictos: 0 });
  });

  it('lo que ya está al día no guarda dos copias', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    const base = async (de: typeof movil) => (await de.registro())?.base;
    expect(await base(movil)).toBeUndefined();

    await tableta.guardar('igual', { status: 'active' });
    expect(await base(tableta)).toMatchObject({ metadatos: { status: 'active' } });
    await tableta.sincronizar();
    expect(await base(tableta)).toBeUndefined();

    await movil.guardar('igual', { status: 'active' });
    await movil.sincronizar();
    expect(await base(movil)).toBeUndefined();

    await tableta.guardar('allí', { status: 'active' });
    await tableta.sincronizar();
    await movil.guardar('aquí', { status: 'active' });
    await movil.sincronizar();
    await movil.decidir('conservar_remoto');
    expect(await base(movil)).toBeUndefined();
  });

  it('una tabla que no guarda sobre no vacía el de aquí', async () => {
    const VACIO: SobreCifrado = {
      encryptedPayload: '',
      encryptionVersion: 1,
      keyId: '',
      nonce: '',
      contentHash: '',
    };
    const servidor = crearServidorEnMemoria();
    const sinSobre: PuertoRemoto = {
      enviar: async (cambios) =>
        (await servidor.enviar(cambios)).map((r) =>
          r.estado === 'conflicto' ? { ...r, sobreRemoto: VACIO } : r,
        ),
      descargar: async (parametros) => {
        const bajada = await servidor.descargar(parametros);
        return { ...bajada, cambios: bajada.cambios.map((c) => ({ ...c, sobre: VACIO })) };
      },
    };
    const movil = dispositivo(sinSobre, 'movil');
    const tableta = dispositivo(sinSobre, 'tableta');
    await movil.guardar('contenido', { status: 'active' });
    await tableta.guardar('contenido', { status: 'paused' });
    await tableta.sincronizar();
    await movil.sincronizar();
    await movil.decidir('conservar_remoto');
    expect(await movil.ve()).toMatchObject({ texto: 'contenido', datos: { status: 'paused' } });

    await tableta.borrar();
    await tableta.sincronizar();
    await movil.borrar();
    await movil.sincronizar();
    expect(await movil.ve()).toMatchObject({ texto: 'contenido', borrado: true });
  });
});

describe('los dos crearon lo mismo con textos distintos', () => {
  it('se decide, y lo elegido llega a los dos', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    const tableta = dispositivo(servidor, 'tableta');
    await tableta.guardar('nota de la tableta');
    await tableta.sincronizar();
    await movil.guardar('nota del móvil');
    expect(await movil.sincronizar()).toMatchObject({ conflictos: 1 });

    await movil.decidir('conservar_local');
    await movil.sincronizar();
    await tableta.sincronizar();

    expect(await movil.ve()).toMatchObject({ texto: 'nota del móvil', estado: 'sincronizado' });
    expect(await tableta.ve()).toMatchObject({ texto: 'nota del móvil' });
  });

  it('si el otro cambia otra cosa antes de que suba la decisión, se junta', async () => {
    const { movil, tableta } = await parejaAlDia({ status: 'active' });
    await tableta.guardar('en la tableta', { status: 'active' });
    await tableta.sincronizar();
    await movil.guardar('en el móvil', { status: 'active' });
    await movil.sincronizar();
    await movil.decidir('conservar_local');

    await tableta.guardar('en la tableta', { status: 'answered' });
    await tableta.sincronizar();

    expect(await movil.sincronizar()).toMatchObject({ conflictos: 0 });
    expect(await movil.ve()).toMatchObject({ texto: 'en el móvil', datos: { status: 'answered' } });
  });
});

describe('uno lo borra y el otro sigue escribiendo', () => {
  async function borradoAlli() {
    const pareja = await parejaAlDia({});
    await pareja.tableta.borrar();
    await pareja.tableta.sincronizar();
    await pareja.movil.guardar('con más cosas');
    await pareja.movil.sincronizar();
    return pareja;
  }
  async function borradoAqui() {
    const pareja = await parejaAlDia({});
    await pareja.tableta.guardar('con más cosas');
    await pareja.tableta.sincronizar();
    await pareja.movil.borrar();
    await pareja.movil.sincronizar();
    return pareja;
  }

  it('se pregunta, diciendo que en el otro está borrado', async () => {
    const { movil } = await borradoAlli();
    const [conflicto] = await movil.motor.conflictosPendientes();

    expect(conflicto?.eliminadoRemotoEn).toEqual(expect.any(String));
    expect(await movil.ve()).toMatchObject({ texto: 'con más cosas', borrado: false });
  });

  it('conservarlo lo devuelve también al otro', async () => {
    const { servidor, movil, tableta } = await borradoAlli();
    await movil.decidir('conservar_local');
    await movil.sincronizar();
    await tableta.sincronizar();

    expect(arriba(servidor)).toMatchObject([{ texto: 'con más cosas', borrado: false }]);
    expect(await tableta.ve()).toMatchObject({ texto: 'con más cosas', borrado: false });
  });

  it('borrarlo lo manda a la papelera con lo último que se escribió', async () => {
    const { servidor, movil, tableta } = await borradoAlli();
    await movil.decidir('conservar_remoto');
    await movil.sincronizar();
    await tableta.sincronizar();

    const enPapelera = { texto: 'con más cosas', borrado: true };
    expect(arriba(servidor)).toMatchObject([enPapelera]);
    expect(await movil.ve()).toMatchObject({ ...enPapelera, estado: 'sincronizado' });
    expect(await tableta.ve()).toMatchObject(enPapelera);
  });

  it('borrado aquí y cambiado allí: mantener el borrado guarda lo de allí', async () => {
    const { servidor, movil } = await borradoAqui();
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
    await movil.decidir('conservar_local');
    await movil.sincronizar();

    expect(arriba(servidor)).toMatchObject([{ texto: 'con más cosas', borrado: true }]);
    expect(await movil.ve()).toMatchObject({ texto: 'con más cosas', borrado: true });
  });

  it('o se conserva, y vuelve aquí', async () => {
    const { movil } = await borradoAqui();
    await movil.decidir('conservar_remoto');
    const resumen = await movil.sincronizar();

    expect(resumen).toMatchObject({ enviados: 0, conflictos: 0 });
    expect(await movil.ve()).toMatchObject({
      texto: 'con más cosas',
      borrado: false,
      estado: 'sincronizado',
    });
  });

  it('borrado en los dos sitios, en la papelera queda lo último que se escribió', async () => {
    const { movil, tableta } = await parejaAlDia({});
    await tableta.borrar();
    await tableta.sincronizar();
    await movil.guardar('antes, y tres párrafos más');
    await movil.borrar();
    const resumen = await movil.sincronizar();
    await tableta.sincronizar();

    expect(resumen.conflictos).toBe(0);
    for (const cual of [movil, tableta]) {
      expect(await cual.ve()).toMatchObject({ texto: 'antes, y tres párrafos más', borrado: true });
    }
  });

  it('borrado en los dos sitios no se pregunta, aunque el texto no coincida', async () => {
    const { movil, tableta } = await parejaAlDia({});
    await tableta.guardar('otra cosa');
    await tableta.borrar();
    await tableta.sincronizar();
    await movil.guardar('y otra');
    await movil.borrar();
    const resumen = await movil.sincronizar();

    expect(resumen.conflictos).toBe(0);
    expect(await movil.ve()).toMatchObject({ borrado: true, estado: 'sincronizado' });
  });
});

describe('lo que se borró aquí antes de subirlo', () => {
  // El mismo identificador en los dos: el de un día, o el de una reunión y su fecha.
  async function mismoEnLosDos() {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('del móvil');
    await movil.borrar();
    await movil.sincronizar();
    await tableta.guardar('de la tableta');
    await tableta.sincronizar();
    return { servidor, movil, tableta };
  }

  it('no lo sustituye lo que llega del otro sin preguntar', async () => {
    const { movil } = await mismoEnLosDos();
    const resumen = await movil.sincronizar();

    expect(resumen.conflictos).toBe(1);
    expect(await movil.ve()).toMatchObject({ texto: 'del móvil', borrado: true });
  });

  it('ni después de sacarlo de la papelera', async () => {
    const { servidor, movil } = await mismoEnLosDos();
    await movil.restaurar();
    await movil.sincronizar();

    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
    expect(await movil.ve()).toMatchObject({ texto: 'del móvil', borrado: false });
    expect(arriba(servidor)).toMatchObject([{ texto: 'de la tableta' }]);
  });
});

describe('si mientras se decide llega otra versión', () => {
  async function conOtraMas() {
    const pareja = await parejaAlDia({});
    await pareja.tableta.guardar('de la tableta');
    await pareja.tableta.sincronizar();
    await pareja.movil.guardar('del móvil');
    await pareja.movil.sincronizar();
    const [ensenado] = await pareja.movil.motor.conflictosPendientes();
    await pareja.tableta.guardar('de la tableta, corregido');
    await pareja.tableta.sincronizar();
    return { ...pareja, ensenado: ensenado! };
  }

  it('se avisa, aunque ya se supiera que había algo por decidir', async () => {
    const { movil } = await conOtraMas();
    const avisar = jest.fn();
    movil.motor.alLlegar(avisar);

    expect((await movil.sincronizar()).conflictos).toBe(1);
    expect(avisar).toHaveBeenCalledTimes(1);
    // La misma no se vuelve a contar.
    expect((await movil.sincronizar()).conflictos).toBe(0);
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
  });

  it.each(['conservar_local', 'conservar_remoto', 'conservar_ambas'] as const)(
    '%s sobre la que se había enseñado no decide nada',
    async (eleccion) => {
      const { servidor, movil, ensenado } = await conOtraMas();
      await movil.sincronizar();

      const decidido = await movil.motor.resolverConflicto({
        conflictoId: ensenado.id,
        versionRemota: ensenado.versionRemota,
        eleccion,
        copia: { id: 'copia', sobre: sobre('del móvil') },
      });
      await movil.sincronizar();

      expect(decidido).toBe(false);
      expect(await movil.ve()).toMatchObject({ texto: 'del móvil', estado: 'conflicto' });
      expect(await movil.ve('copia')).toBeNull();
      expect(arriba(servidor)).toMatchObject([{ texto: 'de la tableta, corregido' }]);
    },
  );

  it('sobre la nueva, sí', async () => {
    const { servidor, movil } = await conOtraMas();
    await movil.sincronizar();

    expect(await movil.decidir('conservar_local')).toBe(true);
    await movil.sincronizar();

    expect(arriba(servidor)).toMatchObject([{ texto: 'del móvil' }]);
  });
});

it('lo que se purgó y volvió a nacer no lo pisa quien llevaba un mes sin red', async () => {
  const { servidor, movil, tableta } = await parejaAlDia({});
  await tableta.guardar('de la tableta, sin red');
  await movil.borrar();
  await movil.sincronizar();
  servidor.purgar();
  await movil.restaurar();
  await movil.guardar('recuperado y corregido');
  await movil.sincronizar();

  await tableta.sincronizar();

  expect(await tableta.motor.conflictosPendientes()).toHaveLength(1);
  expect(arriba(servidor)).toMatchObject([{ texto: 'recuperado y corregido' }]);
});

describe('conservar las dos', () => {
  async function dosTextos() {
    const pareja = await parejaAlDia({ status: 'active' });
    await pareja.tableta.guardar('en la tableta', { status: 'answered' });
    await pareja.tableta.sincronizar();
    await pareja.movil.guardar('en el móvil', { status: 'active' });
    await pareja.movil.sincronizar();
    const [conflicto] = await pareja.movil.motor.conflictosPendientes();
    return { ...pareja, conflictoId: conflicto!.id, versionRemota: conflicto!.versionRemota };
  }

  it('deja la otra en su sitio y la de aquí aparte, en los dos dispositivos', async () => {
    const { movil, tableta, conflictoId, versionRemota } = await dosTextos();

    await movil.motor.resolverConflicto({
      conflictoId,
      versionRemota,
      eleccion: 'conservar_ambas',
      copia: { id: 'copia', sobre: sobre('en el móvil') },
    });
    await movil.sincronizar();
    await tableta.sincronizar();

    for (const cual of [movil, tableta]) {
      expect(await cual.ve()).toMatchObject({
        texto: 'en la tableta',
        datos: { status: 'answered' },
        estado: 'sincronizado',
      });
      expect(await cual.ve('copia')).toMatchObject({
        texto: 'en el móvil',
        datos: { status: 'active' },
        estado: 'sincronizado',
      });
      expect(await cual.motor.conflictosPendientes()).toEqual([]);
    }
  });

  it('sin la copia preparada no toca nada', async () => {
    const { movil, conflictoId, versionRemota } = await dosTextos();

    await expect(
      movil.motor.resolverConflicto({ conflictoId, versionRemota, eleccion: 'conservar_ambas' }),
    ).rejects.toThrow();

    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
    expect(await movil.ve()).toMatchObject({ texto: 'en el móvil' });
  });
});

describe('la papelera', () => {
  it('lo que se borra en uno está en la del otro, con lo que decía', async () => {
    const { servidor, movil } = await parejaAlDia({});
    await movil.guardar('lo último');
    await movil.borrar();
    await movil.sincronizar();

    // Uno que nunca lo tuvo: un móvil recién estrenado.
    const nuevo = dispositivo(servidor, 'nuevo');
    await nuevo.sincronizar();

    expect(await nuevo.ve()).toMatchObject({ texto: 'lo último', borrado: true });
  });

  it('el plazo cuenta desde donde dice el servidor', async () => {
    const { servidor, movil } = await parejaAlDia({});
    await movil.borrar();
    // Los borrados se envían antes que lo demás, y se distinguen por esto.
    expect((await movil.registro())?.estado).toBe('eliminado');
    await movil.sincronizar();

    expect((await movil.registro())?.eliminadoEn).toBe(servidor.filas()[0]?.eliminadoEn);
  });

  it('restaurar lo devuelve a los dos, tal y como estaba', async () => {
    const { servidor, movil, tableta } = await parejaAlDia({ status: 'answered' });
    await movil.borrar();
    await movil.sincronizar();
    await tableta.sincronizar();

    await tableta.restaurar();
    await tableta.sincronizar();
    await movil.sincronizar();

    const deVuelta = { texto: 'antes', datos: { status: 'answered' }, borrado: false };
    expect(arriba(servidor)).toEqual([deVuelta]);
    expect(await movil.ve()).toEqual({ ...deVuelta, estado: 'sincronizado' });
    expect(await tableta.ve()).toEqual({ ...deVuelta, estado: 'sincronizado' });
  });

  it('restaurar lo que no está en ella no hace nada', async () => {
    const { movil } = await parejaAlDia();

    expect(await movil.restaurar()).toBeNull();
    expect(await movil.restaurar('no-existe')).toBeNull();
    expect((await movil.registro())?.estado).toBe('sincronizado');
  });
});

describe('cuando el servidor cumple el plazo', () => {
  it('desaparece de los dos', async () => {
    const { servidor, movil, tableta } = await parejaAlDia();
    await movil.borrar();
    await movil.sincronizar();
    await tableta.sincronizar();

    servidor.purgar();
    const resumen = await movil.sincronizar();
    await tableta.sincronizar();

    expect(resumen.recibidos).toBe(1);
    expect(await movil.registro()).toBeNull();
    expect(await tableta.registro()).toBeNull();
  });

  it('también del que no llegó a enterarse de que se había borrado', async () => {
    const { servidor, movil, tableta } = await parejaAlDia();
    await movil.borrar();
    await movil.sincronizar();
    servidor.purgar();

    await tableta.sincronizar();

    expect(await tableta.registro()).toBeNull();
  });

  it('lo que colgaba de él se quita antes, en cada teléfono', async () => {
    const servidor = crearServidorEnMemoria();
    const orden: string[] = [];
    const movil = dispositivo(servidor, 'movil', undefined, async ({ id }) => {
      orden.push(`${id === ID ? 'suyo' : 'otro'}, y ${(await movil.registro()) ? 'sigue' : 'no'}`);
    });
    await movil.guardar('antes');
    await movil.guardar('otra', {}, OTRO);
    await movil.sincronizar();
    await movil.borrar();
    await movil.sincronizar();
    expect(orden).toEqual([]);

    servidor.purgar();
    await movil.sincronizar();

    expect(orden).toEqual(['suyo, y sigue']);
    expect(await movil.registro()).toBeNull();
  });

  it('a quien nunca lo tuvo no le llega nada', async () => {
    const { servidor, movil } = await parejaAlDia();
    await movil.borrar();
    await movil.sincronizar();
    servidor.purgar();
    const nuevo = dispositivo(servidor, 'nuevo');

    expect((await nuevo.sincronizar()).recibidos).toBe(0);
    expect(await nuevo.registro()).toBeNull();
  });

  it('lo que se escribió aquí mientras tanto no se pierde: vuelve a subir', async () => {
    const { servidor, movil, tableta } = await parejaAlDia({});
    await movil.borrar();
    await movil.sincronizar();
    servidor.purgar();

    await tableta.guardar('escrito sin conexión');
    const resumen = await tableta.sincronizar();
    await movil.sincronizar();

    // En la misma ronda, y sin que haya nada que decidir.
    expect(resumen.conflictos).toBe(0);
    expect(arriba(servidor)).toMatchObject([{ texto: 'escrito sin conexión', borrado: false }]);
    expect(await tableta.ve()).toMatchObject({ estado: 'sincronizado' });
    expect(await movil.ve()).toMatchObject({ texto: 'escrito sin conexión', borrado: false });
  });

  it('ni lo que esperaba una decisión', async () => {
    const { servidor, movil, tableta } = await parejaAlDia({});
    await movil.borrar();
    await movil.sincronizar();
    await tableta.guardar('escrito aquí');
    await tableta.sincronizar();
    expect(await tableta.motor.conflictosPendientes()).toHaveLength(1);

    servidor.purgar();
    await tableta.sincronizar();

    expect(await tableta.motor.conflictosPendientes()).toEqual([]);
    expect(arriba(servidor)).toMatchObject([{ texto: 'escrito aquí', borrado: false }]);
  });

  it('si aquí se borró después, sus treinta días cuentan desde aquí', async () => {
    const { servidor, movil, tableta } = await parejaAlDia();
    await movil.borrar();
    await movil.sincronizar();
    servidor.purgar();

    await tableta.borrar();
    await tableta.sincronizar();
    expect(await tableta.ve()).toMatchObject({ borrado: true, estado: 'sincronizado' });
    expect((await tableta.registro())?.base).toBeUndefined();
    expect(servidor.filas()).toEqual([]);

    reloj += 29 * UN_DIA;
    await tableta.sincronizar();
    expect(await tableta.registro()).not.toBeNull();
    reloj += 2 * UN_DIA;
    await tableta.sincronizar();
    expect(await tableta.registro()).toBeNull();
  });

  it('restaurar algo que el servidor ya no tiene lo vuelve a crear', async () => {
    const { servidor, movil, tableta } = await parejaAlDia({});
    await movil.borrar();
    await movil.sincronizar();
    servidor.purgar();
    await tableta.borrar();
    await tableta.sincronizar();

    await tableta.restaurar();
    expect(await tableta.registro()).toMatchObject({ estado: 'nuevo', version: 1 });
    await tableta.sincronizar();

    expect(arriba(servidor)).toMatchObject([{ texto: 'antes', borrado: false }]);
    expect(await tableta.ve()).toMatchObject({ estado: 'sincronizado' });
  });
});

describe('lo que nunca llegó a subir', () => {
  it('crear y borrar sin conexión no deja nada atascado', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    await movil.guardar('una prueba');
    await movil.borrar();
    const resumen = await movil.sincronizar();

    expect(resumen).toMatchObject({ rechazados: 0, conflictos: 0 });
    expect(servidor.filas()).toEqual([]);
    expect(await movil.ve()).toMatchObject({ borrado: true, estado: 'sincronizado' });
    expect(await movil.almacen.pendientesDeEnvio()).toEqual([]);
  });

  it('lo que sí está arriba no se quita de aquí hasta que el servidor lo diga', async () => {
    // Quitarlo antes dejaría sin rastro algo que allí todavía existe.
    const { movil } = await parejaAlDia();
    await movil.borrar();
    await movil.sincronizar();

    reloj += 40 * UN_DIA;
    await movil.sincronizar();

    expect(await movil.registro()).not.toBeNull();
  });

  it('si ese aviso se perdió, no se queda aquí para siempre', async () => {
    const { servidor, movil } = await parejaAlDia();
    await movil.borrar();
    await movil.sincronizar();
    servidor.purgar();
    // Se lo saltó: ya había leído hasta más allá.
    await movil.almacen.escribirCursorSincronizacion(1_000);

    reloj += 59 * UN_DIA;
    await movil.sincronizar();
    expect(await movil.registro()).not.toBeNull();
    reloj += 2 * UN_DIA;
    await movil.sincronizar();
    expect(await movil.registro()).toBeNull();
  });

  it('ni aquello de lo que el servidor no ha contestado', async () => {
    // Puede que sí lo tenga y la respuesta se haya perdido.
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo({ ...servidor, enviar: async () => [] }, 'movil');
    await movil.guardar('una prueba');
    await movil.borrar();
    reloj += 40 * UN_DIA;
    await movil.sincronizar();

    expect(await movil.ve()).toMatchObject({ borrado: true, estado: 'pendiente' });
  });

  it('ni lo que sigue sin subir', async () => {
    const { servidor, movil } = await parejaAlDia();
    await movil.borrar();
    servidor.desconectar();
    reloj += 40 * UN_DIA;
    await expect(movil.sincronizar()).rejects.toThrow();

    expect(await movil.registro()).not.toBeNull();
  });
});

describe('lo que el servidor no ha querido', () => {
  async function rechazado() {
    const servidor = crearServidorEnMemoria();
    let rechaza = true;
    const movil = dispositivo(
      {
        ...servidor,
        enviar: async (cambios) =>
          rechaza
            ? cambios.map<ResultadoCambio>(({ id }) => ({
                estado: 'rechazado',
                id,
                motivo: '23505',
                reintentable: false,
              }))
            : servidor.enviar(cambios),
      },
      'movil',
    );
    await movil.guardar('uno');
    await movil.sincronizar();
    return { servidor, movil, admitir: () => (rechaza = false) };
  }

  it('se puede enseñar: antes se quedaba parado sin decirlo', async () => {
    const { movil } = await rechazado();

    expect((await movil.motor.rechazadosPendientes()).map(({ id }) => id)).toEqual([ID]);
    expect(await movil.motor.conflictosPendientes()).toEqual([]);
  });

  it('un conflicto de verdad no cuenta como rechazado', async () => {
    const { movil, tableta } = await parejaAlDia({});
    await tableta.guardar('allí');
    await tableta.sincronizar();
    await movil.guardar('aquí');
    await movil.sincronizar();

    expect(await movil.motor.rechazadosPendientes()).toEqual([]);
    // Y reintentarlo pisaría la otra versión: no hace nada.
    await movil.motor.registrarReintento(TIPO, ID);
    expect(await movil.ve()).toMatchObject({ estado: 'conflicto' });
  });

  it('intentarlo de nuevo lo sube', async () => {
    const { servidor, movil, admitir } = await rechazado();
    admitir();
    await movil.motor.registrarReintento(TIPO, ID);
    await movil.sincronizar();

    expect(arriba(servidor)).toMatchObject([{ texto: 'uno' }]);
    expect(await movil.motor.rechazadosPendientes()).toEqual([]);
  });

  it('un borrado se reintenta como borrado, y una edición como edición', async () => {
    const { movil } = await parejaAlDia({});
    const poner = async (cambios: object) =>
      movil.almacen.guardar({ ...(await movil.registro())!, estado: 'conflicto', ...cambios });

    await poner({ eliminadoEn: '2026-08-01T00:00:00.000Z' });
    await movil.motor.registrarReintento(TIPO, ID);
    expect((await movil.registro())?.estado).toBe('eliminado');

    await poner({ eliminadoEn: null });
    await movil.motor.registrarReintento(TIPO, ID);
    expect((await movil.registro())?.estado).toBe('modificado');
  });

  it('reintentar lo que no está parado no lo cambia', async () => {
    const { movil } = await parejaAlDia();
    await movil.motor.registrarReintento(TIPO, ID);
    await movil.motor.registrarReintento(TIPO, 'no-existe');

    expect((await movil.registro())?.estado).toBe('sincronizado');
  });

  it('quitarlo lo lleva a la papelera sin dejar nada pendiente', async () => {
    const { movil, admitir } = await rechazado();
    admitir();
    await movil.borrar();
    await movil.sincronizar();

    expect(await movil.ve()).toMatchObject({ borrado: true, estado: 'sincronizado' });
    expect(await movil.motor.rechazadosPendientes()).toEqual([]);
  });
});

describe('cuándo se escribió', () => {
  const fechas = async (d: ReturnType<typeof dispositivo>) => {
    const r = (await d.registro())!;
    return { creadoEn: r.creadoEn, actualizadoEn: r.actualizadoEn };
  };

  it('en el teléfono nuevo es de cuando se escribió, no de cuando llegó', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    await movil.guardar('en el avión');
    const escrito = (await fechas(movil)).creadoEn;
    // Días sin cobertura, y más días hasta estrenar la tableta.
    reloj += 3 * UN_DIA;
    await movil.sincronizar();
    reloj += 3 * UN_DIA;
    const tableta = dispositivo(servidor, 'tableta');
    await tableta.sincronizar();

    expect(await fechas(tableta)).toEqual({
      creadoEn: escrito,
      // Cuándo se tocó por última vez lo cuenta el servidor, y tampoco es hoy.
      actualizadoEn: servidor.filas()[0]!.actualizadoEn,
    });
    expect((await fechas(tableta)).actualizadoEn < new Date(reloj - 2 * UN_DIA).toISOString()).toBe(
      true,
    );
  });

  it('editarlo en el otro no la cambia en ninguno', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('uno');
    const escrito = (await fechas(movil)).creadoEn;
    await movil.sincronizar();
    await tableta.sincronizar();
    reloj += UN_DIA;
    await tableta.guardar('dos');
    await tableta.sincronizar();
    await movil.sincronizar();

    expect(await movil.ve()).toMatchObject({ texto: 'dos' });
    expect((await fechas(movil)).creadoEn).toBe(escrito);
    expect((await fechas(tableta)).creadoEn).toBe(escrito);
  });

  it('entre lo que sabe el teléfono y lo que dice el servidor, vale lo más antiguo', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    const tableta = dispositivo(servidor, 'tableta');
    await movil.guardar('uno');
    const escrito = (await fechas(movil)).creadoEn;
    await movil.sincronizar();
    await tableta.sincronizar();
    const despues = '2026-09-01T00:00:00.000Z';
    const antes = '2026-07-01T00:00:00.000Z';

    // La tableta lo bajó cuando la fecha no viajaba y apuntó la de ese día.
    await tableta.almacen.guardar({ ...(await tableta.registro())!, creadoEn: despues });
    // Y el móvil sabe que es anterior a lo que tiene apuntado el servidor.
    await movil.almacen.guardar({ ...(await movil.registro())!, creadoEn: antes });
    await tableta.guardar('dos');
    await tableta.sincronizar();
    await movil.sincronizar();
    await movil.guardar('tres');
    await movil.sincronizar();
    await tableta.sincronizar();

    expect((await fechas(tableta)).creadoEn).toBe(escrito);
    expect((await fechas(movil)).creadoEn).toBe(antes);
  });

  it('si el servidor no lo dice, se apunta cuándo llegó', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = dispositivo(servidor, 'movil');
    await movil.guardar('uno');
    await movil.sincronizar();
    const tableta = dispositivo(
      {
        enviar: (cambios) => servidor.enviar(cambios),
        descargar: async (parametros) => {
          const { cambios, revisionFinal } = await servidor.descargar(parametros);
          return {
            revisionFinal,
            cambios: cambios.map((c) => ({ ...c, creadoEn: null, actualizadoEn: null })),
          };
        },
      },
      'tableta',
    );
    reloj += UN_DIA;
    const llegada = new Date(reloj).toISOString();
    await tableta.sincronizar();

    const { creadoEn, actualizadoEn } = await fechas(tableta);
    expect(creadoEn >= llegada && actualizadoEn >= llegada).toBe(true);
  });
});
