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
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { crearRepositorioIa } from '../repositories/repositorioIa';
import {
  contestarLoPendiente,
  enviarMensaje,
  esDemasiadoLargo,
  listarConversaciones,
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

const TEXTOS = { textoRespaldo: 'respaldo' };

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
        ...TEXTOS,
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
      ...TEXTOS,
    });

    const mensajes = await repositorio.mensajesDe(resultado.conversacionId ?? '');
    expect(mensajes.map((mensaje) => mensaje.texto)).toEqual([
      'Llevo semanas sin poder rezar.',
      'respaldo',
    ]);
  });

  it('el título de una conversación nueva sale del primer mensaje', async () => {
    const repositorio = montar();

    await enviarMensaje({
      repositorio,
      servicio: servicioQueResponde('claro'),
      conversacionId: null,
      texto: '  ¿Cómo   se perdona de verdad?  ',
      ...TEXTOS,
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
      ...TEXTOS,
    });
    await enviarMensaje({
      repositorio,
      servicio,
      conversacionId: primero.conversacionId,
      texto: 'Segunda pregunta',
      ...TEXTOS,
    });

    expect(await listarConversaciones(repositorio)).toHaveLength(1);
    expect(await repositorio.mensajesDe(primero.conversacionId ?? '')).toHaveLength(4);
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
        ...TEXTOS,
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
      ...TEXTOS,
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
      ...TEXTOS,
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
      ...TEXTOS,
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
      ...TEXTOS,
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
      ...TEXTOS,
    });

  it('la pregunta se guarda y se queda sin contestar', async () => {
    const repositorio = montar();

    const { conversacionId, ...resultado } = await preguntar(repositorio);

    expect(resultado).toMatchObject({ respuesta: null, sinGuardar: null });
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
        ...TEXTOS,
      });

    expect((await contestar()).respuesta?.texto).toBe('claro');
    expect(responder).toHaveBeenCalledWith([{ rol: 'usuario', texto: 'Primera pregunta' }]);

    expect(await contestar()).toEqual({ respuesta: null, sinGuardar: null });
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
        ...TEXTOS,
      }),
    ).toEqual({ respuesta: null, sinGuardar: null });
    expect(responder).not.toHaveBeenCalled();
  });
});
