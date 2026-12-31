// Lo que decide el caso de uso: el orden en que se guardan las cosas.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { ErrorApp } from '@shared/errores/erroresApp';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { MAXIMO_CARACTERES } from '@shared/services/ia/politicaDatos';
import { crearServicioIa, type ServicioIa } from '@shared/services/ia/servicioIa';
import { TOPE_DIARIO } from '@shared/services/ia/tipos';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { crearRepositorioIa } from '../repositories/repositorioIa';
import {
  contestarLoPendiente,
  enviarMensaje,
  esDemasiadoLargo,
  listarConversaciones,
  SIN_CONTESTAR,
} from '../use-cases/conversar';

const USUARIO = 'usuario-1';

function montar() {
  const almacen = crearAlmacenEnMemoria();
  const derivadas = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('ia');

  return crearRepositorioIa({
    almacen,
    usuarioId: USUARIO,
    motor: crearMotorSincronizacion({
      almacen,
      remoto: crearServidorEnMemoria(),
      usuarioId: USUARIO,
      dispositivoId: 'dispositivo-1',
    }),
    claveIa: () => clave,
    claveHash: () => derivadas.claveHash,
  });
}

const servicioQueResponde = (texto: string): ServicioIa => ({
  responder: async () => ({ texto, origen: 'proveedor', categoriaSeguridad: null }),
});

describe('enviar un mensaje', () => {
  it('un mensaje en blanco no abre conversación ni gasta una llamada', async () => {
    const repositorio = montar();

    await expect(
      enviarMensaje({
        repositorio,
        servicio: servicioQueResponde('hola'),
        conversacionId: null,
        texto: '   \n  ',
      }),
    ).rejects.toThrow();

    // Lo importante no es la excepción: es que no quedó una conversación
    // vacía y sin título en la lista de alguien.
    expect(await listarConversaciones(repositorio)).toHaveLength(0);
  });

  it('la pregunta sobrevive aunque el servicio se caiga después', async () => {
    const repositorio = montar();
    const servicio: ServicioIa = {
      responder: async () => {
        throw new Error('el servicio falló entero');
      },
    };

    const resultado = await enviarMensaje({
      repositorio,
      servicio,
      conversacionId: null,
      texto: 'Llevo semanas sin poder rezar.',
    });

    const mensajes = await repositorio.mensajesDe(resultado.conversacionId ?? '');
    // Y sola: que no haya respuesta no es algo que haya dicho el asistente.
    expect(mensajes.map((mensaje) => mensaje.texto)).toEqual(['Llevo semanas sin poder rezar.']);
    expect(resultado.sinRespuesta).toBe('sinServicio');
  });

  it.each([
    ['sinConexion', new Error('sin red')],
    [
      'sinServicio',
      new ErrorApp({
        codigo: 'IA_503',
        categoria: 'servidor',
        claveMensaje: 'ia.sinServicio',
        puedeReintentarse: true,
      }),
    ],
    [
      'topeDiario',
      new ErrorApp({
        codigo: TOPE_DIARIO,
        categoria: 'servidor',
        claveMensaje: 'ia.topeDiario',
        puedeReintentarse: false,
      }),
    ],
  ] as const)(
    'un fallo «%s» no se guarda como respuesta, y se puede reintentar',
    async (cual, fallo) => {
      const repositorio = montar();
      const recibido: unknown[] = [];
      let falla = true;
      const servicio = crearServicioIa({
        proveedor: {
          responder: async ({ mensajes }) => {
            recibido.push(mensajes);
            if (falla) throw fallo;
            return { texto: 'Aquí estoy.' };
          },
        },
        textos: {
          crisis: 'ayuda',
          respaldo: 'r',
          sinConexion: 'sc',
          sinServicio: 'ss',
          topeDiario: 'td',
        },
        autorizadoEnviar: true,
      });

      const { conversacionId, ...primero } = await enviarMensaje({
        repositorio,
        servicio,
        conversacionId: null,
        texto: 'Hola',
      });
      expect(primero).toMatchObject({ respuesta: null, sinGuardar: null, sinRespuesta: cual });
      expect(await repositorio.mensajesDe(conversacionId ?? '')).toHaveLength(1);

      falla = false;
      const segundo = await contestarLoPendiente({
        repositorio,
        servicio,
        conversacionId: conversacionId ?? '',
      });
      expect(segundo).toMatchObject({ sinRespuesta: null, respuesta: { texto: 'Aquí estoy.' } });
      // Sin repetir la pregunta, y sin que el modelo lea un «no he podido» que no dijo.
      expect(recibido[1]).toEqual([{ rol: 'usuario', texto: 'Hola' }]);
    },
  );

  it('una respuesta que se quedó a medias se guarda sabiéndolo', async () => {
    const repositorio = montar();
    const { respuesta, conversacionId } = await enviarMensaje({
      repositorio,
      servicio: {
        responder: async () => ({
          texto: 'Primera parte',
          origen: 'proveedor',
          categoriaSeguridad: null,
          cortada: true,
        }),
      },
      conversacionId: null,
      texto: 'Un devocional largo',
    });

    expect(respuesta?.cortada).toBe(true);
    const guardados = await repositorio.mensajesDe(conversacionId ?? '');
    expect(guardados.map(({ cortada }) => cortada)).toEqual([false, true]);
  });

  it('el título de una conversación nueva sale del primer mensaje', async () => {
    const repositorio = montar();

    await enviarMensaje({
      repositorio,
      servicio: servicioQueResponde('claro'),
      conversacionId: null,
      texto: '  ¿Cómo   se perdona de verdad?  ',
    });

    const [conversacion] = await listarConversaciones(repositorio);
    expect(conversacion?.titulo).toBe('¿Cómo se perdona de verdad?');
  });

  it('un segundo mensaje continúa la misma conversación, no abre otra', async () => {
    const repositorio = montar();
    const servicio = servicioQueResponde('claro');

    const primero = await enviarMensaje({
      repositorio,
      servicio,
      conversacionId: null,
      texto: 'Primera pregunta',
    });
    await enviarMensaje({
      repositorio,
      servicio,
      conversacionId: primero.conversacionId,
      texto: 'Segunda pregunta',
    });

    expect(await listarConversaciones(repositorio)).toHaveLength(1);
    expect(await repositorio.mensajesDe(primero.conversacionId ?? '')).toHaveLength(4);
  });
});

describe('una conversación que se borró en otro teléfono', () => {
  it('no se traga lo que se escribe después: empieza otra', async () => {
    const repositorio = montar();
    const comun = { repositorio, servicio: servicioQueResponde('Aquí estoy.') };
    const primera = await enviarMensaje({ ...comun, conversacionId: null, texto: 'Hola' });
    await repositorio.borrarMemoria();

    const segunda = await enviarMensaje({
      ...comun,
      conversacionId: primera.conversacionId,
      texto: '¿Seguimos?',
    });

    expect(segunda.conversacionId).not.toBe(primera.conversacionId);
    expect(await listarConversaciones(repositorio)).toMatchObject([
      { id: segunda.conversacionId, titulo: '¿Seguimos?' },
    ]);
    expect(await repositorio.mensajesDe(segunda.conversacionId ?? '')).toHaveLength(2);
  });
});

describe('cuando el teléfono no puede guardar', () => {
  const SIN_SITIO = new Error('disco lleno');
  const CRISIS = 'ya no quiero seguir viviendo';
  /** El de verdad, sin permiso ni proveedor: la ayuda no necesita a ninguno. */
  const servicioReal = crearServicioIa({
    proveedor: {
      responder: async () => {
        throw new Error('no debería llamarse');
      },
    },
    textos: {
      crisis: 'ayuda',
      respaldo: 'r',
      sinConexion: 'sc',
      sinServicio: 'ss',
      topeDiario: 'td',
    },
    autorizadoEnviar: false,
  });

  it('sin poder guardar la pregunta no se envía a nadie, y se dice', async () => {
    const repositorio = { ...montar(), anotarMensaje: jest.fn().mockRejectedValue(SIN_SITIO) };
    const responder = jest.fn();

    await expect(
      enviarMensaje({
        repositorio,
        servicio: { responder },
        conversacionId: null,
        texto: 'Hola',
      }),
    ).rejects.toBe(SIN_SITIO);
    expect(responder).not.toHaveBeenCalled();
  });

  it('una respuesta que no se guarda llega igual, y la pregunta no se repite', async () => {
    const real = montar();
    const repositorio = {
      ...real,
      anotarMensaje: (mensaje: Parameters<typeof real.anotarMensaje>[0]) =>
        mensaje.rol === 'asistente' ? Promise.reject(SIN_SITIO) : real.anotarMensaje(mensaje),
    };

    const resultado = await enviarMensaje({
      repositorio,
      servicio: servicioQueResponde('El Salmo 23 habla de eso.'),
      conversacionId: null,
      texto: 'Hola',
    });

    expect(resultado.pregunta?.texto).toBe('Hola');
    expect(resultado.respuesta).toBeNull();
    expect(resultado.sinGuardar?.texto).toBe('El Salmo 23 habla de eso.');
    expect(await real.mensajesDe(resultado.conversacionId ?? '')).toHaveLength(1);
  });

  it('lo que sí se guarda no sale como pendiente', async () => {
    const resultado = await enviarMensaje({
      repositorio: montar(),
      servicio: servicioQueResponde('claro'),
      conversacionId: null,
      texto: 'Hola',
    });

    expect(resultado.respuesta?.texto).toBe('claro');
    expect(resultado.sinGuardar).toBeNull();
  });

  it.each([
    ['ni crear la conversación', 'crearConversacion'],
    ['ni anotar la pregunta', 'anotarMensaje'],
    ['ni leer lo anterior', 'mensajesDe'],
  ] as const)('quien pide ayuda la recibe aunque no se pueda %s', async (_nombre, que) => {
    const repositorio = { ...montar(), [que]: jest.fn().mockRejectedValue(SIN_SITIO) };

    const resultado = await enviarMensaje({
      repositorio,
      servicio: servicioReal,
      conversacionId: null,
      texto: CRISIS,
    });

    const dicho = resultado.sinGuardar?.texto ?? resultado.respuesta?.texto;
    expect(dicho).toBe('ayuda');
    expect(
      resultado.sinGuardar?.categoriaSeguridad ?? resultado.respuesta?.categoriaSeguridad,
    ).toBe('crisis');
  });

  it('y si no se guardó la pregunta, se sabe', async () => {
    const repositorio = { ...montar(), anotarMensaje: jest.fn().mockRejectedValue(SIN_SITIO) };

    const resultado = await enviarMensaje({
      repositorio,
      servicio: servicioReal,
      conversacionId: 'la-de-antes',
      texto: CRISIS,
    });

    expect(resultado.pregunta).toBeNull();
    expect(resultado.conversacionId).toBe('la-de-antes');
  });
});

describe('lo que no cabe en un envío', () => {
  it('se sabe antes de enviarlo', () => {
    expect(esDemasiadoLargo('a'.repeat(MAXIMO_CARACTERES))).toBe(false);
    expect(esDemasiadoLargo(`  ${'a'.repeat(MAXIMO_CARACTERES)}  `)).toBe(false);
    expect(esDemasiadoLargo('a'.repeat(MAXIMO_CARACTERES + 1))).toBe(true);
  });

  it('a quien pide ayuda no se le pide que abrevie', () => {
    expect(esDemasiadoLargo(`${'a '.repeat(MAXIMO_CARACTERES)} quiero morirme`)).toBe(false);
  });
});

describe('sin el permiso de envío', () => {
  const sinPermiso: ServicioIa = {
    responder: async () => {
      throw new ErrorApp({
        codigo: 'IA_SIN_AUTORIZACION',
        categoria: 'permisos',
        claveMensaje: 'ia.errores.sinAutorizacion',
        puedeReintentarse: false,
      });
    },
  };
  const preguntar = (repositorio: ReturnType<typeof montar>) =>
    enviarMensaje({
      repositorio,
      servicio: sinPermiso,
      conversacionId: null,
      texto: 'Primera pregunta',
    });

  it('la pregunta se guarda y se queda sin contestar', async () => {
    const repositorio = montar();

    const { conversacionId, ...resultado } = await preguntar(repositorio);

    expect(resultado).toMatchObject(SIN_CONTESTAR);
    expect(await repositorio.mensajesDe(conversacionId ?? '')).toHaveLength(1);
  });

  it('con él se contesta, con todo lo dicho hasta entonces y una sola vez', async () => {
    const repositorio = montar();
    const { conversacionId } = await preguntar(repositorio);
    const responder = jest.fn(servicioQueResponde('claro').responder);
    const contestar = () =>
      contestarLoPendiente({
        repositorio,
        servicio: { responder },
        conversacionId: conversacionId ?? '',
      });

    expect((await contestar()).respuesta?.texto).toBe('claro');
    expect(responder).toHaveBeenCalledWith([
      { rol: 'usuario', texto: 'Primera pregunta', categoriaSeguridad: null },
    ]);

    expect(await contestar()).toEqual(SIN_CONTESTAR);
    expect(responder).toHaveBeenCalledTimes(1);
    expect(await repositorio.mensajesDe(conversacionId ?? '')).toHaveLength(2);
  });

  it('si no se puede leer la conversación, no se pregunta a nadie ni falla', async () => {
    const responder = jest.fn();

    expect(
      await contestarLoPendiente({
        repositorio: { ...montar(), mensajesDe: jest.fn().mockRejectedValue(new Error('roto')) },
        servicio: { responder },
        conversacionId: 'conversacion-1',
      }),
    ).toEqual(SIN_CONTESTAR);
    expect(responder).not.toHaveBeenCalled();
  });
});
