// Frontera entre el texto y el sobre, con el cifrado y el motor de verdad.
//
// Lo propio de este módulo: un registro que no se puede descifrar **se salta
// sin llevarse la conversación por delante**, y el borrado de memoria alcanza
// mensajes y conversaciones por igual.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { tituloDesde } from '../models/conversacion';
import { crearRepositorioIa, TIPO_CONVERSACION, TIPO_MENSAJE } from '../repositories/repositorioIa';

const USUARIO = 'usuario-1';

function montar() {
  const almacen = crearAlmacenEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: crearServidorEnMemoria(),
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });
  const derivadas = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('ia');

  return {
    almacen,
    motor,
    repositorio: crearRepositorioIa({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveIa: () => clave,
      claveHash: () => derivadas.claveHash,
    }),
  };
}

describe('conversaciones', () => {
  it('se leen de vuelta con su título y su tipo', async () => {
    const { repositorio } = montar();

    await repositorio.crearConversacion({ titulo: 'Sobre el perdón', tipo: 'biblia' });

    const [conversacion] = await repositorio.conversaciones();
    expect(conversacion?.titulo).toBe('Sobre el perdón');
    expect(conversacion?.tipo).toBe('biblia');
  });

  it('un tipo que no existe no rompe la lista: se lee como general', async () => {
    const { almacen, repositorio } = montar();
    const creada = await repositorio.crearConversacion({ titulo: 'Sin tipo' });

    // Simula una versión futura con un tipo que este cliente no conoce.
    const registro = await almacen.obtener(TIPO_CONVERSACION, creada.id);
    await almacen.guardar({ ...registro!, metadatos: { conversation_type: 'inventado' } });

    const [conversacion] = await repositorio.conversaciones();
    expect(conversacion?.tipo).toBe('general');
  });

  it('las más recientes van primero', async () => {
    const { repositorio } = montar();

    await repositorio.crearConversacion({ titulo: 'Primera' });
    await new Promise((seguir) => setTimeout(seguir, 2));
    await repositorio.crearConversacion({ titulo: 'Segunda' });

    const titulos = (await repositorio.conversaciones()).map((c) => c.titulo);
    expect(titulos[0]).toBe('Segunda');
  });

  it('escribir en una de antes la vuelve a poner la primera, con la fecha de hoy', async () => {
    const { repositorio } = montar();
    const esperar = () => new Promise((seguir) => setTimeout(seguir, 2));
    const vieja = await repositorio.crearConversacion({ titulo: 'Vieja' });
    await esperar();
    await repositorio.crearConversacion({ titulo: 'Nueva' });
    await esperar();
    const { creadoEn } = await repositorio.anotarMensaje({
      conversacionId: vieja.id,
      rol: 'usuario',
      texto: 'Sigo con lo de antes',
    });

    const [primera, segunda] = await repositorio.conversaciones();
    expect(primera).toMatchObject({ titulo: 'Vieja', actualizadaEn: creadoEn });
    expect(segunda?.titulo).toBe('Nueva');
  });

  it('un registro ilegible se salta, y el resto sigue leyéndose', async () => {
    const { almacen, repositorio } = montar();
    const rota = await repositorio.crearConversacion({ titulo: 'Se va a corromper' });
    await repositorio.crearConversacion({ titulo: 'Esta está bien' });

    const registro = await almacen.obtener(TIPO_CONVERSACION, rota.id);
    await almacen.guardar({
      ...registro!,
      sobre: { ...registro!.sobre, encryptedPayload: 'ZGF0b3MtcXVlLW5vLWFicmVu' },
    });

    // Perder una conversación no puede llevarse las demás por delante.
    const titulos = (await repositorio.conversaciones()).map((c) => c.titulo);
    expect(titulos).toEqual(['Esta está bien']);
  });
});

describe('mensajes', () => {
  it('solo devuelve los de su conversación, en orden de escritura', async () => {
    const { repositorio } = montar();
    const una = await repositorio.crearConversacion({ titulo: 'Una' });
    const otra = await repositorio.crearConversacion({ titulo: 'Otra' });

    await repositorio.anotarMensaje({ conversacionId: una.id, rol: 'usuario', texto: 'Primero' });
    await new Promise((seguir) => setTimeout(seguir, 2));
    await repositorio.anotarMensaje({
      conversacionId: una.id,
      rol: 'asistente',
      texto: 'Segundo',
    });
    await repositorio.anotarMensaje({ conversacionId: otra.id, rol: 'usuario', texto: 'Ajeno' });

    const textos = (await repositorio.mensajesDe(una.id)).map((m) => m.texto);
    expect(textos).toEqual(['Primero', 'Segundo']);
  });

  it('con el reloj atrasado, lo último que se dice sigue siendo lo último', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.crearConversacion({ titulo: 'Una' });
    const decir = (rol: 'usuario' | 'asistente', texto: string) =>
      repositorio.anotarMensaje({ conversacionId: id, rol, texto });
    await decir('usuario', 'Hola');
    await decir('asistente', 'Aquí estoy.');

    // Alguien le cambia la hora al teléfono.
    jest.useFakeTimers({ now: Date.now() - 3 * 60 * 60_000 });
    try {
      await decir('usuario', '¿Sigues ahí?');
      await decir('asistente', 'Sí.');
    } finally {
      jest.useRealTimers();
    }

    expect((await repositorio.mensajesDe(id)).map(({ texto }) => texto)).toEqual([
      'Hola',
      'Aquí estoy.',
      '¿Sigues ahí?',
      'Sí.',
    ]);
  });

  it('lo escrito mientras en otro teléfono se borraba la conversación se sigue viendo', async () => {
    const { motor, repositorio } = montar();
    const { id } = await repositorio.crearConversacion({ titulo: 'Una' });
    await repositorio.anotarMensaje({ conversacionId: id, rol: 'usuario', texto: 'Lo nuevo' });
    // Llega el borrado del otro, que no conocía este mensaje.
    await motor.registrarEliminacionLocal(TIPO_CONVERSACION, id);

    expect(await repositorio.sigue(id)).toBe(false);
    expect(await repositorio.conversaciones()).toMatchObject([{ id, titulo: 'Lo nuevo' }]);

    // Y borrar la memoria se lo lleva también.
    await repositorio.borrarMemoria();
    expect(await repositorio.conversaciones()).toEqual([]);
  });

  it('la marca de crisis se conserva, y va dentro de lo cifrado', async () => {
    const { almacen, repositorio } = montar();
    const conversacion = await repositorio.crearConversacion({ titulo: 'Difícil' });

    const mensaje = await repositorio.anotarMensaje({
      conversacionId: conversacion.id,
      rol: 'asistente',
      texto: 'Busca ayuda ahora mismo.',
      categoriaSeguridad: 'crisis',
    });

    expect(mensaje.categoriaSeguridad).toBe('crisis');

    // Los metadatos suben en claro. Quién ha pasado por una crisis, y cuándo, no puede
    // leerlo nadie más: ni el hecho, ni una sola palabra de lo que se dijo.
    const registro = await almacen.obtener(TIPO_MENSAJE, mensaje.id);
    expect(registro?.metadatos.safety_category).toBeNull();
    expect(JSON.stringify(registro)).not.toMatch(/crisis|ayuda/);
    expect((await repositorio.mensajesDe(conversacion.id))[0]?.categoriaSeguridad).toBe('crisis');
  });

  it('los de antes, con la marca fuera, se siguen reconociendo', async () => {
    const { almacen, repositorio } = montar();
    const conversacion = await repositorio.crearConversacion({ titulo: 'De antes' });
    const { id } = await repositorio.anotarMensaje({
      conversacionId: conversacion.id,
      rol: 'asistente',
      texto: 'Busca a alguien.',
    });
    const registro = (await almacen.obtener(TIPO_MENSAJE, id))!;
    await almacen.guardar({
      ...registro,
      metadatos: { ...registro.metadatos, safety_category: 'crisis' },
    });

    expect((await repositorio.mensajesDe(conversacion.id))[0]?.categoriaSeguridad).toBe('crisis');
  });

  it('sin marca de crisis el campo queda vacío, no ausente', async () => {
    const { repositorio } = montar();
    const conversacion = await repositorio.crearConversacion({ titulo: 'Normal' });

    const mensaje = await repositorio.anotarMensaje({
      conversacionId: conversacion.id,
      rol: 'usuario',
      texto: 'Hola',
    });

    expect(mensaje.categoriaSeguridad).toBeNull();
  });
});

describe('borrar la memoria', () => {
  it('retira mensajes y conversaciones, y dice cuántos', async () => {
    const { repositorio } = montar();
    const conversacion = await repositorio.crearConversacion({ titulo: 'Una' });
    await repositorio.anotarMensaje({
      conversacionId: conversacion.id,
      rol: 'usuario',
      texto: 'Algo',
    });

    expect(await repositorio.borrarMemoria()).toEqual({ borrados: 2 });
    expect(await repositorio.conversaciones()).toHaveLength(0);
    expect(await repositorio.mensajesDe(conversacion.id)).toHaveLength(0);
  });
});

describe('título deducido', () => {
  it('recorta los largos y deja los cortos como están', () => {
    expect(tituloDesde('  ¿Cómo   perdono?  ')).toBe('¿Cómo perdono?');

    const largo = tituloDesde('a'.repeat(200));
    expect(largo).toHaveLength(60);
    expect(largo.endsWith('…')).toBe(true);
  });
});
