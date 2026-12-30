// Lo que alguien escribe no se pierde ni se atasca, pase lo que pase con la red.
//
// Todas parten de situaciones de un solo teléfono, que son las de casi todo el
// mundo: corregir una entrada dos veces, seguir escribiendo mientras sube,
// estrenar móvil. Ninguna debería acabar en un conflicto ni en una espera.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import { crearMotorSincronizacion } from '../motorSincronizacion';
import type { CambioSaliente, PuertoRemoto, ResultadoCambio } from '../puertoRemoto';
import { crearServidorEnMemoria } from './servidorEnMemoria';

const TIPO = 'journal_entries';
const ID = '22222222-2222-4222-8222-222222222222';

let siguienteNonce = 0;
/** Basta con que sea distinto cada vez, como uno de verdad. Aquí no se abre nada. */
const sobre = (texto: string): SobreCifrado => ({
  encryptedPayload: texto,
  encryptionVersion: 1,
  keyId: 'clave',
  nonce: `nonce-${(siguienteNonce += 1)}`,
  contentHash: `hash de ${texto}`,
});

function montar(remoto: PuertoRemoto, dispositivoId = 'movil', tamanoLote?: number) {
  const almacen = crearAlmacenEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto,
    usuarioId: 'usuario',
    dispositivoId,
    ...(tamanoLote === undefined ? {} : { tamanoLote }),
  });
  return {
    almacen,
    motor,
    escribir: (texto: string, id = ID) =>
      motor.registrarCambioLocal({ id, tipoEntidad: TIPO, sobre: sobre(texto) }),
    texto: async (id = ID) => (await almacen.obtener(TIPO, id))?.sobre.encryptedPayload,
    estado: async (id = ID) => (await almacen.obtener(TIPO, id))?.estado,
  };
}

const enElServidor = (servidor: ReturnType<typeof crearServidorEnMemoria>) =>
  servidor.filas().map((fila) => fila.sobre.encryptedPayload);

describe('editar varias veces antes de sincronizar', () => {
  it('sube lo último, sin conflicto', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = montar(servidor);
    await movil.escribir('primera');
    await movil.motor.sincronizar();

    await movil.escribir('segunda');
    await movil.escribir('tercera');
    const resumen = await movil.motor.sincronizar();

    expect(resumen).toMatchObject({ enviados: 1, conflictos: 0 });
    expect(enElServidor(servidor)).toEqual(['tercera']);
    expect(await movil.estado()).toBe('sincronizado');
  });

  it('editar y después borrar también', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = montar(servidor);
    await movil.escribir('primera');
    await movil.motor.sincronizar();

    await movil.escribir('segunda');
    await movil.motor.registrarEliminacionLocal(TIPO, ID);
    const resumen = await movil.motor.sincronizar();

    expect(resumen).toMatchObject({ enviados: 1, conflictos: 0 });
    expect(servidor.filas()[0]?.eliminadoEn).not.toBeNull();
  });
});

describe('editar mientras se está subiendo', () => {
  /** Un servidor que da tiempo a hacer algo entre que recibe y contesta. */
  function conPausa(
    servidor: PuertoRemoto,
    alEnviar: () => Promise<unknown>,
  ): PuertoRemoto & { readonly enviados: CambioSaliente[] } {
    const enviados: CambioSaliente[] = [];
    let primera = true;
    return {
      ...servidor,
      enviados,
      enviar: async (cambios) => {
        enviados.push(...cambios);
        const resultados = await servidor.enviar(cambios);
        if (primera) {
          primera = false;
          await alEnviar();
        }
        return resultados;
      },
    };
  }

  it('la respuesta no pisa lo que se acaba de escribir', async () => {
    const servidor = crearServidorEnMemoria();
    const movil: ReturnType<typeof montar> = montar(
      conPausa(servidor, () => movil.escribir('lo que añadí mientras subía')),
    );
    await movil.escribir('lo primero');

    await movil.motor.sincronizar();
    expect(await movil.texto()).toBe('lo que añadí mientras subía');

    // Y llega en la ronda siguiente, sin chocar consigo mismo.
    const resumen = await movil.motor.sincronizar();
    expect(resumen).toMatchObject({ enviados: 1, conflictos: 0 });
    expect(enElServidor(servidor)).toEqual(['lo que añadí mientras subía']);
  });

  it('tampoco si solo cambió un dato, sin tocar el texto', async () => {
    // Marcar como favorita reutiliza el sobre: el texto no dice que cambió.
    const servidor = crearServidorEnMemoria();
    const mismoSobre = sobre('texto');
    const guardar = (favorita: boolean) =>
      movil.motor.registrarCambioLocal({
        id: ID,
        tipoEntidad: TIPO,
        sobre: mismoSobre,
        metadatos: { is_favorite: favorita },
      });
    const movil: ReturnType<typeof montar> = montar(conPausa(servidor, () => guardar(true)));
    await guardar(false);

    await movil.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(servidor.filas()[0]?.metadatos).toEqual({ is_favorite: true });
  });

  it('lo que se borra mientras sube sigue borrado', async () => {
    const servidor = crearServidorEnMemoria();
    const movil: ReturnType<typeof montar> = montar(
      conPausa(servidor, () => movil.motor.registrarEliminacionLocal(TIPO, ID)),
    );
    await movil.escribir('me arrepentí');

    await movil.motor.sincronizar();
    expect(await movil.estado()).toBe('eliminado');

    await movil.motor.sincronizar();
    expect(servidor.filas()[0]?.eliminadoEn).not.toBeNull();
  });

  it('dos ediciones seguidas se guardan en el orden en que se hicieron', async () => {
    // El disco puede tardar más en la primera que en la segunda. Sin turno, la
    // primera se guardaría después y dejaría el texto viejo.
    const movil = montar(crearServidorEnMemoria());
    const { obtener } = movil.almacen;
    jest.spyOn(movil.almacen, 'obtener').mockImplementationOnce(async (tipo, id) => {
      await new Promise((resolver) => setTimeout(resolver, 20));
      return obtener(tipo, id);
    });

    await Promise.all([movil.escribir('la primera'), movil.escribir('la segunda')]);

    expect(await movil.texto()).toBe('la segunda');
  });

  it('un fallo al guardar no deja atascado lo siguiente', async () => {
    const movil = montar(crearServidorEnMemoria());
    jest.spyOn(movil.almacen, 'guardar').mockRejectedValueOnce(new Error('disco lleno'));

    await expect(movil.escribir('no cabe')).rejects.toThrow('disco lleno');
    await movil.escribir('ahora sí');

    expect(await movil.texto()).toBe('ahora sí');
  });
});

describe('estrenar teléfono', () => {
  async function servidorCon(cuantos: number) {
    const servidor = crearServidorEnMemoria();
    const viejo = montar(servidor, 'viejo');
    for (let i = 0; i < cuantos; i += 1) await viejo.escribir(`entrada ${i}`, `id-${i}`);
    await viejo.motor.sincronizar();
    return servidor;
  }

  it('la primera sincronización lo trae todo, no solo el primer lote', async () => {
    const servidor = await servidorCon(23);
    const nuevo = montar(servidor, 'nuevo', 5);

    const resumen = await nuevo.motor.sincronizar();

    expect(resumen.recibidos).toBe(23);
    expect(await nuevo.almacen.listar(TIPO)).toHaveLength(23);
  });

  it('si el último lote viene justo lleno, también termina', async () => {
    const nuevo = montar(await servidorCon(10), 'nuevo', 5);

    expect((await nuevo.motor.sincronizar()).recibidos).toBe(10);
  });

  it('si se corta a medias, sigue donde iba', async () => {
    const servidor = await servidorCon(12);
    const descargas: number[] = [];
    let quedanAntesDeCortar = 2;
    const nuevo = montar(
      {
        ...servidor,
        descargar: async (parametros) => {
          if (quedanAntesDeCortar === 0) {
            quedanAntesDeCortar = -1;
            throw new Error('sin cobertura');
          }
          quedanAntesDeCortar -= 1;
          descargas.push(parametros.desdeRevision);
          return servidor.descargar(parametros);
        },
      },
      'nuevo',
      5,
    );

    await expect(nuevo.motor.sincronizar()).rejects.toThrow('sin cobertura');
    expect(await nuevo.almacen.listar(TIPO)).toHaveLength(10);
    await nuevo.motor.sincronizar();

    expect(await nuevo.almacen.listar(TIPO)).toHaveLength(12);
    expect(descargas).toEqual([0, 5, 10]);
  });

  it('un servidor que repite el mismo lote no la deja dando vueltas', async () => {
    const servidor = await servidorCon(5);
    let peticiones = 0;
    const nuevo = montar(
      {
        ...servidor,
        descargar: async ({ limite }) => {
          peticiones += 1;
          return servidor.descargar({ desdeRevision: 0, limite });
        },
      },
      'nuevo',
      5,
    );

    await nuevo.motor.sincronizar();

    expect(peticiones).toBe(2);
  });

  it('pedir otra ronda con una en marcha no la duplica', async () => {
    const servidor = crearServidorEnMemoria();
    const enviar = jest.spyOn(servidor, 'enviar');
    const movil = montar(servidor);
    await movil.escribir('una');

    const [primera, segunda] = await Promise.all([
      movil.motor.sincronizar(),
      movil.motor.sincronizar(),
    ]);
    expect(segunda).toBe(primera);
    expect(enviar).toHaveBeenCalledTimes(1);

    await movil.escribir('dos');
    expect((await movil.motor.sincronizar()).enviados).toBe(1);
  });
});

describe('un reintento hace lo que tocaba', () => {
  /** Rechaza la primera vez y a partir de ahí funciona. */
  function queFallaUnaVez(respuesta: 'rechaza' | 'calla') {
    const servidor = crearServidorEnMemoria();
    const operaciones: string[] = [];
    let falla = false;
    const remoto: PuertoRemoto = {
      ...servidor,
      enviar: async (cambios) => {
        operaciones.push(...cambios.map((cambio) => cambio.operacion));
        if (!falla) return servidor.enviar(cambios);
        falla = false;
        return respuesta === 'calla'
          ? []
          : cambios.map<ResultadoCambio>((cambio) => ({
              estado: 'rechazado',
              id: cambio.id,
              motivo: 'prueba',
              reintentable: true,
            }));
      },
    };
    return {
      servidor,
      operaciones,
      remoto,
      fallar: () => {
        falla = true;
      },
    };
  }

  it.each(['rechaza', 'calla'] as const)('una creación (el servidor %s)', async (respuesta) => {
    const red = queFallaUnaVez(respuesta);
    const movil = montar(red.remoto);
    red.fallar();
    await movil.escribir('nueva');
    await movil.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(red.operaciones).toEqual(['create', 'create']);
    expect(await movil.estado()).toBe('sincronizado');
  });

  it('una creación que además se edita sigue siendo una creación', async () => {
    const red = queFallaUnaVez('rechaza');
    const movil = montar(red.remoto);
    red.fallar();
    await movil.escribir('nueva');
    await movil.motor.sincronizar();
    await movil.escribir('corregida');
    await movil.motor.sincronizar();

    expect(red.operaciones).toEqual(['create', 'create']);
    expect(enElServidor(red.servidor)).toEqual(['corregida']);
  });

  it('una edición', async () => {
    const red = queFallaUnaVez('rechaza');
    const movil = montar(red.remoto);
    await movil.escribir('una');
    await movil.motor.sincronizar();
    red.fallar();
    await movil.escribir('dos');
    await movil.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(red.operaciones).toEqual(['create', 'update', 'update']);
    expect(enElServidor(red.servidor)).toEqual(['dos']);
  });

  it('un borrado: reintentarlo como edición lo resucitaría', async () => {
    const red = queFallaUnaVez('rechaza');
    const movil = montar(red.remoto);
    await movil.escribir('una');
    await movil.motor.sincronizar();
    red.fallar();
    await movil.motor.registrarEliminacionLocal(TIPO, ID);
    await movil.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(red.operaciones).toEqual(['create', 'delete', 'delete']);
    expect(red.servidor.filas()[0]?.eliminadoEn).not.toBeNull();
  });
});

describe('dos dispositivos que escribieron lo mismo', () => {
  async function enConflicto() {
    const servidor = crearServidorEnMemoria();
    const movil = montar(servidor, 'movil');
    const tableta = montar(servidor, 'tableta');
    await movil.escribir('base');
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();

    await tableta.motor.registrarCambioLocal({
      id: ID,
      tipoEntidad: TIPO,
      sobre: sobre('en la tableta'),
      metadatos: { is_favorite: true },
    });
    await tableta.motor.sincronizar();
    await movil.escribir('en el móvil');
    const resumen = await movil.motor.sincronizar();
    return { servidor, movil, tableta, resumen };
  }

  it('en pantalla sigue lo que se escribió en este', async () => {
    // Cambiárselo por la otra versión sería decidir por la persona, y además
    // sin decírselo.
    const { movil, resumen } = await enConflicto();

    expect(await movil.texto()).toBe('en el móvil');
    expect(await movil.estado()).toBe('conflicto');
    // Llega por dos caminos, el envío y la descarga, y es uno solo.
    expect(resumen).toMatchObject({ conflictos: 1, recibidos: 0 });
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
  });

  it('seguir escribiendo no pisa la otra versión', async () => {
    const { servidor, movil } = await enConflicto();

    await movil.escribir('en el móvil, con más');
    // No vuelve a la cola: enviarlo antes de decidir solo puede chocar o pisar.
    expect(await movil.estado()).toBe('conflicto');
    await movil.motor.sincronizar();

    expect(enElServidor(servidor)).toEqual(['en la tableta']);
    expect(await movil.texto()).toBe('en el móvil, con más');
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
  });

  it('quedarse con la suya sube lo último que escribió', async () => {
    const { servidor, movil } = await enConflicto();
    await movil.escribir('en el móvil, con más');
    const [conflicto] = await movil.motor.conflictosPendientes();

    await movil.motor.resolverConflicto({
      conflictoId: conflicto!.id,
      versionRemota: conflicto!.versionRemota,
      eleccion: 'conservar_local',
    });
    await movil.motor.sincronizar();

    expect(enElServidor(servidor)).toEqual(['en el móvil, con más']);
    expect(await movil.estado()).toBe('sincronizado');
  });

  it('quedarse con la otra la trae entera, con sus datos', async () => {
    const { movil } = await enConflicto();
    const [conflicto] = await movil.motor.conflictosPendientes();

    await movil.motor.resolverConflicto({
      conflictoId: conflicto!.id,
      versionRemota: conflicto!.versionRemota,
      eleccion: 'conservar_remoto',
    });

    const registro = await movil.almacen.obtener(TIPO, ID);
    expect(registro?.sobre.encryptedPayload).toBe('en la tableta');
    expect(registro?.metadatos).toEqual({ is_favorite: true });
  });

  it('quedarse con la otra la devuelve aunque aquí se hubiera borrado', async () => {
    const { movil } = await enConflicto();
    await movil.motor.registrarEliminacionLocal(TIPO, ID);
    const [conflicto] = await movil.motor.conflictosPendientes();

    await movil.motor.resolverConflicto({
      conflictoId: conflicto!.id,
      versionRemota: conflicto!.versionRemota,
      eleccion: 'conservar_remoto',
    });

    expect(await movil.almacen.listar(TIPO)).toHaveLength(1);
  });

  it('si la otra vuelve a cambiar, se compara con la nueva', async () => {
    const { movil, tableta } = await enConflicto();
    await tableta.escribir('en la tableta, otra vez');
    await tableta.motor.sincronizar();
    await movil.motor.sincronizar();

    const conflictos = await movil.motor.conflictosPendientes();
    expect(conflictos).toHaveLength(1);
    expect(conflictos[0]?.sobreRemoto.encryptedPayload).toBe('en la tableta, otra vez');
    expect(await movil.texto()).toBe('en el móvil');
  });

  it('borrarla aquí no la borra en el otro hasta que se decida', async () => {
    const { servidor, movil } = await enConflicto();
    await movil.motor.registrarEliminacionLocal(TIPO, ID);
    await movil.motor.sincronizar();
    expect(servidor.filas()[0]?.eliminadoEn).toBeNull();

    const [conflicto] = await movil.motor.conflictosPendientes();
    await movil.motor.resolverConflicto({
      conflictoId: conflicto!.id,
      versionRemota: conflicto!.versionRemota,
      eleccion: 'conservar_local',
    });
    await movil.motor.sincronizar();
    expect(servidor.filas()[0]?.eliminadoEn).not.toBeNull();
  });
});

it('lo que el servidor rechazó del todo se vuelve a intentar al editarlo', async () => {
  // Queda marcado, pero no hay otra versión entre la que elegir: dejarlo
  // esperando una decisión sería no volver a subirlo nunca.
  const servidor = crearServidorEnMemoria();
  let rechaza = true;
  const movil = montar({
    ...servidor,
    enviar: async (cambios) => {
      if (!rechaza) return servidor.enviar(cambios);
      rechaza = false;
      return cambios.map<ResultadoCambio>(({ id }) => ({
        estado: 'rechazado',
        id,
        motivo: 'ausente',
        reintentable: false,
      }));
    },
  });
  await movil.escribir('una');
  await movil.motor.sincronizar();
  expect(await movil.estado()).toBe('conflicto');

  await movil.escribir('dos');
  expect((await movil.motor.sincronizar()).enviados).toBe(1);
});

describe('cerrar la sesión con una ronda en marcha', () => {
  /** El servidor guarda lo que se le manda, y la sesión se cierra antes de que conteste. */
  async function salirMientrasSube() {
    const servidor = crearServidorEnMemoria();
    const pedidos: string[] = [];
    const movil = montar({
      enviar: async (cambios) => {
        pedidos.push('enviar');
        const resultados = await servidor.enviar(cambios);
        movil.motor.parar();
        return resultados;
      },
      descargar: async (pedido) => {
        pedidos.push('descargar');
        return servidor.descargar(pedido);
      },
    });
    await movil.escribir('una');
    await movil.escribir('otra', '33333333-3333-4333-8333-333333333333');
    const ronda = movil.motor.sincronizar();
    await expect(ronda).rejects.toThrow();
    return { servidor, movil, pedidos };
  }

  it('no se pide nada más, ni se anota lo que contesten', async () => {
    const { movil, pedidos } = await salirMientrasSube();

    expect(pedidos).toEqual(['enviar']);
    expect(await movil.estado()).toBe('nuevo');
    await expect(movil.motor.sincronizar()).rejects.toThrow();
    expect(pedidos).toEqual(['enviar']);
  });

  it('al volver a entrar se sube lo que faltaba, sin conflictos', async () => {
    const { servidor, movil } = await salirMientrasSube();
    const deVuelta = crearMotorSincronizacion({
      almacen: movil.almacen,
      remoto: servidor,
      usuarioId: 'usuario',
      dispositivoId: 'movil',
    });

    expect(await deVuelta.sincronizar()).toMatchObject({ conflictos: 0, rechazados: 0 });
    expect(enElServidor(servidor)).toEqual(['una', 'otra']);
    expect(await deVuelta.quedaPorSubir()).toBe(false);
  });

  it('lo que se guarda en ese momento se queda guardado', async () => {
    const { movil } = await salirMientrasSube();
    await movil.escribir('lo último');
    expect(await movil.texto()).toBe('lo último');
  });
});
