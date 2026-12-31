// Lo que hacen con la red quien acompaña y quien es acompañado, contra el servidor en memoria:
// que nadie vea lo que no es suyo, que no se quede puesta una hoja vacía o vieja, y que lo que
// falle no se lleve nada.
import { ErrorApp } from '@shared/errores/erroresApp';
import { MAXIMO_DE_ACOMPANAMIENTOS } from '@shared/services/supabase/repositorioAcompanamiento';

import type { LoDeLaAgenda } from '../use-cases/hojas';
import type { HojaDeQuienAcompana, HojaDeQuienEsAcompanado } from '../models/hojas';
import { retirarLoDe } from '../use-cases/apuntar';
import {
  aceptar,
  cambiarMio,
  codigoLegible,
  darPorVisto,
  decirPalabras,
  elegirQueComparto,
  enlazar,
  hacerCodigo,
  hayEntreDos,
  invitar,
  loVeHasta,
  mirarCodigo,
  participar,
  protegerse,
  retirarInvitacion,
  sinEnlazar,
  terminar,
  vinculoDe,
  type CualMio,
} from '../use-cases/entreDos';
import { contarAvance, ponerEnPausa, quitarAvance, responder } from '../use-cases/miProceso';
import {
  anadirObjetivo,
  cerrarProceso,
  corregirObjetivo,
  empezarProceso,
  reabrirProceso,
} from '../use-cases/procesos';
import {
  AHORA,
  crearCuenta,
  crearLasDos,
  HOY,
  JUAN,
  MARTA,
  SIN_AGENDA,
  type Telefono,
} from './dosPersonas';

const CIERRE = { dia: HOY, motivo: 'loDejamos', balance: '', palabras: 'Gracias.' } as const;
const ORAR = { texto: 'Orar juntas', revisar: null, acordado: false };

const empezar = (telefono: Telefono, personaId = MARTA) =>
  empezarProceso(telefono.registros, { personaId, inicio: HOY, puntoDePartida: '', etapa: null });

/** Elisa ha invitado a Marta y Marta ha aceptado. Con un proceso y un objetivo propuesto. */
async function yaParticipa() {
  const { entreDos, elisa, marta } = crearLasDos();
  const suyo = elisa.telefono();
  const mio = marta.telefono();
  const procesoId = await empezar(suyo);
  await anadirObjetivo(suyo.registros, procesoId, ORAR, HOY, true);
  const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
  const id = await aceptar(mio.fuentes, { codigo, quien: 'Elisa', miNombre: 'Marta', hoy: HOY });
  await suyo.alDia();
  await mio.alDia();
  // En esta retira la invitación, que ya se usó.
  await suyo.alDia();
  const cual: CualMio = { id, quien: 'Elisa', desde: HOY };
  /** Lo que ve Marta ahora mismo, sin que su teléfono apunte nada. */
  const loQueVe = async () => {
    const [uno] = (await mio.alDia({ puedoPublicar: () => false })).acompanamientos;
    return (uno?.hoja ?? null) as HojaDeQuienAcompana | null;
  };
  return { entreDos, elisa, marta, suyo, mio, procesoId, id, cual, loQueVe };
}

const deQuienes = ({ entreDos }: { entreDos: ReturnType<typeof crearLasDos>['entreDos'] }) =>
  entreDos.datos.hojas.map(({ author_user_id }) => author_user_id).sort();

describe('el código', () => {
  it('lleva solo letras que se distinguen al dictarlas, y no se repite', () => {
    const codigos = Array.from({ length: 200 }, hacerCodigo);
    for (const codigo of codigos) expect(codigo).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(new Set(codigos).size).toBe(200);
    expect(codigoLegible('ABCD2345')).toBe('ABCD-2345');
  });

  it('pedirlo otra vez da el mismo mientras valga, y uno nuevo cuando caduca', async () => {
    const { elisa, entreDos } = crearLasDos();
    const { fuentes, lo } = elisa.telefono();
    const a = { personaId: MARTA, nombre: ' Elisa ' };
    const uno = await invitar(fuentes, a, AHORA);
    expect(await invitar(fuentes, a, AHORA)).toEqual(uno);
    expect(entreDos.datos.invitaciones).toHaveLength(1);

    const despues = new Date(Date.parse(uno.vence!) + 1000);
    const otro = await invitar(fuentes, a, despues);
    expect(otro.codigo).not.toBe(uno.codigo);
    // De la primera se sigue sabiendo que hay que retirarla.
    expect((await lo()).vinculo).toMatchObject({ miNombre: 'Elisa', porRetirar: [uno.id] });
  });

  it('dos toques a la vez dejan una sola invitación', async () => {
    const { elisa, entreDos } = crearLasDos();
    const { fuentes } = elisa.telefono();
    const a = { personaId: MARTA, nombre: 'Elisa' };
    const [uno, otro] = await Promise.all([invitar(fuentes, a, AHORA), invitar(fuentes, a, AHORA)]);
    expect(otro.codigo).toBe(uno.codigo);
    expect(entreDos.datos.invitaciones).toHaveLength(1);
  });

  it('si se corta la red queda apuntado, y repetirlo manda el mismo', async () => {
    const { elisa, entreDos } = crearLasDos();
    const { fuentes, lo } = elisa.telefono();
    const a = { personaId: MARTA, nombre: 'Elisa' };
    entreDos.datos.red = 'cortada';
    await expect(invitar(fuentes, a, AHORA)).rejects.toMatchObject({ categoria: 'conectividad' });
    const puesta = (await lo()).vinculo.invitacion;
    expect(puesta).toMatchObject({ vence: null });
    entreDos.datos.red = 'bien';
    expect(await invitar(fuentes, a, AHORA)).toMatchObject({
      id: puesta?.id,
      codigo: puesta?.codigo,
    });
  });

  it.each([
    ['portal', 'RESPUESTA_NO_ENTENDIDA'],
    ['caducada', 'REST_401'],
    ['sinMigracion', 'NO_DISPONIBLE'],
  ] as const)('con el servidor así (%s) lo dice y no se pierde', async (red, codigo) => {
    const { elisa, entreDos } = crearLasDos();
    const { fuentes, lo } = elisa.telefono();
    entreDos.datos.red = red;
    await expect(
      invitar(fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA),
    ).rejects.toMatchObject({ codigo });
    expect((await lo()).vinculo.invitacion).not.toBeNull();
  });

  it('si ese código lo tiene otra persona se hace otro, y a la tercera se rinde', async () => {
    const { elisa } = crearLasDos();
    const { fuentes, lo } = elisa.telefono();
    const { servidor } = fuentes;
    const a = { personaId: MARTA, nombre: 'Elisa' };
    const primero = { invitar: servidor.invitar };
    const choca = new ErrorApp({
      codigo: 'REST_409',
      categoria: 'servidor',
      claveMensaje: 'errores.servidor',
      puedeReintentarse: false,
      contexto: { codigoPostgrest: 'PT409' },
    });
    const usados: string[] = [];
    const chocando = (veces: number) => ({
      ...fuentes,
      servidor: {
        ...servidor,
        invitar: async (con: Parameters<typeof primero.invitar>[0]) => {
          usados.push(con.codigo);
          if (usados.length <= veces) throw choca;
          return primero.invitar(con);
        },
      },
    });
    const puesta = await invitar(chocando(2), a, AHORA);
    expect(new Set(usados).size).toBe(3);
    expect(puesta.codigo).toBe(usados[2]);
    // Las que chocaron no llegaron a existir: no hay nada que retirar.
    expect((await lo()).vinculo.porRetirar).toEqual([]);

    usados.length = 0;
    await expect(invitar(chocando(9), { ...a, personaId: JUAN }, AHORA)).rejects.toBe(choca);
    expect(usados).toHaveLength(3);
  });

  it('con veinte abiertas, o suspendida, se explica', async () => {
    const { elisa, entreDos } = crearLasDos();
    const { fuentes } = elisa.telefono();
    for (let i = 0; i < 20; i += 1) {
      await invitar(fuentes, { personaId: `persona-${i}`, nombre: 'Elisa' }, AHORA);
    }
    await expect(
      invitar(fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA),
    ).rejects.toMatchObject({ claveMensaje: 'acompanamiento.errores.demasiadas' });
    entreDos.datos.suspendidas.add('elisa');
    await expect(
      invitar(fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA),
    ).rejects.toMatchObject({ claveMensaje: 'compartir.errores.suspendido' });
  });

  it('el propio, uno que no existe y uno ya usado', async () => {
    const { elisa, marta } = crearLasDos();
    const suyo = elisa.telefono();
    const mio = marta.telefono();
    const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    await expect(mirarCodigo(suyo.fuentes, codigo)).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.codigoPropio',
    });
    const NO_VALE = { claveMensaje: 'acompanamiento.errores.codigoNoVale' };
    await expect(mirarCodigo(mio.fuentes, 'ZZZZ9999')).rejects.toMatchObject(NO_VALE);
    const con = { codigo, quien: 'Elisa', miNombre: 'Marta', hoy: HOY };
    await expect(aceptar(mio.fuentes, { ...con, codigo: 'ZZZZ9999' })).rejects.toMatchObject(
      NO_VALE,
    );
    await expect(aceptar(mio.fuentes, { ...con, miNombre: ' ' })).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.sinNombre',
    });
    const id = await aceptar(mio.fuentes, con);
    // La respuesta se pudo perder: repetirlo es lo mismo.
    expect(await aceptar(mio.fuentes, con)).toBe(id);
    await expect(mirarCodigo(mio.fuentes, codigo)).rejects.toMatchObject(NO_VALE);
  });

  it('retirarla la quita, y sin red sigue ahí para repetirlo', async () => {
    const { elisa, marta, entreDos } = crearLasDos();
    const { fuentes, lo } = elisa.telefono();
    await retirarInvitacion(fuentes, MARTA);
    const { codigo } = await invitar(fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    entreDos.datos.red = 'cortada';
    await expect(retirarInvitacion(fuentes, MARTA)).rejects.toMatchObject({
      categoria: 'conectividad',
    });
    expect((await lo()).vinculo.invitacion).not.toBeNull();
    entreDos.datos.red = 'bien';
    await retirarInvitacion(fuentes, MARTA);
    expect((await lo()).vinculo.invitacion).toBeNull();
    await expect(mirarCodigo(marta.telefono().fuentes, codigo)).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.codigoNoVale',
    });
  });

  it('si ella se adelantó al retirarla, se dice y ya participa', async () => {
    const { elisa, marta } = crearLasDos();
    const suyo = elisa.telefono();
    const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    const con = { codigo, quien: 'Elisa', miNombre: 'Marta', hoy: HOY };
    const id = await aceptar(marta.telefono().fuentes, con);
    await expect(retirarInvitacion(suyo.fuentes, MARTA)).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.yaAcepto',
    });
    expect((await suyo.lo()).vinculo).toMatchObject({ acompanamientoId: id, invitacion: null });
  });

  it('si aceptó la que ya se había dado por caducada, se sigue sabiendo quién es', async () => {
    const { elisa, marta, entreDos } = crearLasDos();
    const suyo = elisa.telefono();
    const a = { personaId: MARTA, nombre: 'Elisa' };
    const vieja = await invitar(suyo.fuentes, a, AHORA);
    const con = { codigo: vieja.codigo, quien: 'Elisa', miNombre: 'Marta', hoy: HOY };
    const id = await aceptar(marta.telefono().fuentes, con);
    await invitar(suyo.fuentes, a, new Date(Date.parse(vieja.vence!) + 1000));
    await suyo.alDia();
    expect((await suyo.lo()).vinculo).toMatchObject({ acompanamientoId: id, invitacion: null });
    // Y la nueva, que ya no hace falta, no se queda abierta.
    await suyo.alDia();
    expect(entreDos.datos.invitaciones.filter(({ used_by }) => used_by === null)).toEqual([]);
    expect((await suyo.lo()).vinculo.porRetirar).toEqual([]);
  });
});

describe('una vuelta', () => {
  it('sin nada nuevo no escribe nada, ni aquí ni allí', async () => {
    const { entreDos, suyo, mio } = await yaParticipa();
    entreDos.datos.pedido.length = 0;
    for (const telefono of [suyo, mio]) {
      const antes = await telefono.leer();
      expect(await telefono.alDia()).toMatchObject({ haCambiado: false, fallo: null });
      expect(await telefono.leer()).toEqual(antes);
    }
    expect(entreDos.datos.pedido).toEqual(['mis_acompanamientos', 'mis_acompanamientos']);
  });

  it('devuelve lo que ha quedado puesto, y no lo que había al empezar', async () => {
    const { entreDos, mio, cual } = await yaParticipa();
    const puesto = () =>
      entreDos.datos.hojas.find(({ author_user_id }) => author_user_id === 'marta')?.content_hash;
    const avance = { dia: HOY, texto: 'Oré.', objetivoId: '', compartido: true };
    const antes = puesto();
    await contarAvance(mio.fuentes, cual, { ...avance, aSabiendas: false });
    expect((await mio.alDia()).acompanamientos[0]?.miResumen).toBe(puesto());
    expect(puesto()).not.toBe(antes);
    await cambiarMio(mio.fuentes, cual, (lo) => ({ ...lo, enPausa: true }));
    expect((await mio.alDia()).acompanamientos[0]?.miResumen).toBeNull();
    expect(puesto()).toBeUndefined();
  });

  it('con algo que no se abre no se publica: se vería que ya no hay objetivos', async () => {
    const { suyo, procesoId, loQueVe } = await yaParticipa();
    const crudo = await suyo.crudo(procesoId);
    await suyo.ponerCrudo(procesoId, { ...crudo, objetivos: 'otra cosa' });
    await suyo.alDia();
    expect((await loQueVe())?.objetivos).toHaveLength(1);
    // Cuando se vuelve a abrir, se pone al día.
    await suyo.ponerCrudo(procesoId, { ...crudo, objetivos: [] });
    await suyo.alDia();
    expect((await loQueVe())?.objetivos).toEqual([]);
  });

  it('una wifi que pide entrar no hace creer que todo ha terminado', async () => {
    const { entreDos, suyo, mio, id } = await yaParticipa();
    entreDos.datos.red = 'portal';
    for (const telefono of [suyo, mio]) {
      await expect(telefono.alDia()).rejects.toMatchObject({ codigo: 'RESPUESTA_NO_ENTENDIDA' });
    }
    expect((await suyo.lo()).vinculo.acompanamientoId).toBe(id);
    expect((await mio.mio()).fin).toBeNull();
  });

  it.each(['cortada', 'caido', 'caducada', 'sinMigracion'] as const)(
    'con la red así (%s) falla sin tocar nada',
    async (red) => {
      const { entreDos, suyo, id } = await yaParticipa();
      entreDos.datos.red = red;
      await expect(suyo.alDia()).rejects.toMatchObject({ name: 'ErrorApp' });
      expect((await suyo.lo()).vinculo.acompanamientoId).toBe(id);
    },
  );

  it('la que empezó antes no vuelve a enseñar lo que se acaba de apagar', async () => {
    const { suyo, loQueVe } = await yaParticipa();
    await elegirQueComparto(suyo.fuentes, MARTA, { proxima: true });
    const cita = { dia: '2027-01-05', hora: null };
    const conCita = (): LoDeLaAgenda => ({ proxima: cita, encargos: [] });
    // La primera tarda en publicar, y mientras tanto se apaga y empieza otra.
    let sigue = () => {};
    const espera = new Promise<void>((resolver) => (sigue = resolver));
    const { servidor } = suyo.fuentes;
    const publicar = servidor.publicarHoja;
    const lenta = {
      ...suyo.fuentes,
      servidor: {
        ...servidor,
        publicarHoja: async (...con: Parameters<typeof publicar>) => {
          await espera;
          return publicar(...con);
        },
      },
    };
    const primera = suyo.alDia({ agendaDe: conCita }, lenta);
    await new Promise((listo) => setTimeout(listo, 20));
    await elegirQueComparto(suyo.fuentes, MARTA, { proxima: false });
    const segunda = suyo.alDia({ agendaDe: conCita });
    sigue();
    await Promise.all([primera, segunda]);
    expect((await loQueVe())?.proxima).toBeNull();
  });

  it('si deja de tener lo último a mitad, no publica', async () => {
    const { suyo, entreDos } = await yaParticipa();
    await elegirQueComparto(suyo.fuentes, MARTA, { etapa: true });
    await decirPalabras(suyo.fuentes, MARTA, { texto: 'Ánimo', dia: HOY, aSabiendas: false });
    entreDos.datos.pedido.length = 0;
    await suyo.alDia({ puedoPublicar: () => false });
    expect(entreDos.datos.pedido).toEqual(['mis_acompanamientos']);
  });

  it('lo que falle con una persona no deja a las demás sin lo suyo', async () => {
    const { entreDos, elisa, marta } = crearLasDos();
    const juan = crearCuenta(entreDos, 'juan');
    const suyo = elisa.telefono();
    for (const [personaId, cuenta] of [
      [MARTA, marta],
      [JUAN, juan],
    ] as const) {
      await anadirObjetivo(suyo.registros, await empezar(suyo, personaId), ORAR, HOY, true);
      const { codigo } = await invitar(suyo.fuentes, { personaId, nombre: 'Elisa' }, AHORA);
      const con = { codigo, quien: 'Elisa', miNombre: 'Ella', hoy: HOY };
      await aceptar(cuenta.telefono().fuentes, con);
    }
    // La clave de Marta está estropeada: a ella no se le puede sellar nada.
    entreDos.datos.claves.set('marta', 'bm8gZXMgdW5hIGNsYXZl');
    const { fallo, haCambiado, acompanamientos } = await suyo.alDia();
    expect(fallo).not.toBeNull();
    expect(haCambiado).toBe(true);
    expect(acompanamientos).toHaveLength(2);
    const [deJuan] = (await juan.telefono().alDia()).acompanamientos;
    expect(deJuan?.hoja).toMatchObject({ objetivos: [{ texto: 'Orar juntas' }] });
  });

  it('con la lista llena, que uno no salga no quiere decir que terminara', async () => {
    const { suyo } = await yaParticipa();
    const antes = await suyo.leer();
    const { servidor } = suyo.fuentes;
    const conTantos = async (cuantos: number) => {
      const [uno] = await servidor.mios();
      const otros = Array.from({ length: cuantos }, (_, i) => ({ ...uno!, id: `otro-${i}` }));
      return suyo.alDia(
        { puedoPublicar: () => false },
        { ...suyo.fuentes, servidor: { ...servidor, mios: async () => otros } },
      );
    };
    await conTantos(MAXIMO_DE_ACOMPANAMIENTOS);
    expect(await suyo.leer()).toEqual(antes);
    await conTantos(1);
    expect(await suyo.leer()).not.toEqual(antes);
  });

  it('con la red cortada a mitad no se insiste con cada una', async () => {
    const { suyo, entreDos } = await yaParticipa();
    await decirPalabras(suyo.fuentes, MARTA, { texto: 'Ánimo', dia: HOY, aSabiendas: false });
    const { servidor } = suyo.fuentes;
    const { fallo } = await suyo.alDia(
      {},
      {
        ...suyo.fuentes,
        servidor: {
          ...servidor,
          mios: async () => {
            const mios = await servidor.mios();
            entreDos.datos.red = 'cortada';
            return mios;
          },
        },
      },
    );
    expect(fallo).toMatchObject({ categoria: 'conectividad' });
  });

  it('sin su clave no se sube nada; cuando la publica, le llega', async () => {
    const { entreDos, elisa, marta } = crearLasDos();
    entreDos.datos.claves.delete('marta');
    const suyo = elisa.telefono();
    await anadirObjetivo(suyo.registros, await empezar(suyo), ORAR, HOY, true);
    const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    const con = { codigo, quien: 'Elisa', miNombre: 'Marta', hoy: HOY };
    await aceptar(marta.telefono().fuentes, con);
    expect((await suyo.alDia()).fallo).toBeNull();
    expect(entreDos.datos.hojas).toEqual([]);
    entreDos.datos.claves.set('marta', marta.miPar().publicaBase64);
    await suyo.alDia();
    expect(entreDos.datos.hojas).toHaveLength(1);
  });

  it('si estrena clave, se le vuelve a poner aunque diga lo mismo', async () => {
    const { entreDos, suyo } = await yaParticipa();
    const antes = entreDos.datos.hojas.find(({ author_user_id }) => author_user_id === 'elisa');
    entreDos.datos.claves.set('marta', crearCuenta(entreDos, 'otra').miPar().publicaBase64);
    await suyo.alDia();
    const ahora = entreDos.datos.hojas.find(({ author_user_id }) => author_user_id === 'elisa');
    expect(ahora?.content_hash).not.toBe(antes?.content_hash);
  });

  it('una hoja que no se entiende no impide lo demás, ni borra lo que se sabía', async () => {
    const { entreDos, mio } = await yaParticipa();
    entreDos.datos.hojas[0]!.encrypted_payload = 'bm8=';
    const [uno] = (await mio.alDia()).acompanamientos;
    expect(uno).toMatchObject({ hoja: null, ilegible: true });
    expect(await mio.mio()).toMatchObject({ quien: 'Elisa', fin: null });
  });
});

describe('quitar a la persona de la lista', () => {
  it('deja de ver lo suyo; si vuelve de la papelera, lo ve otra vez', async () => {
    const { entreDos, suyo, id, loQueVe } = await yaParticipa();
    // Lo dice, para quitarlo en el momento; y si no se pudo, lo hace la vuelta.
    expect(await retirarLoDe(suyo.registros, MARTA)).toBe(id);
    expect(await retirarLoDe(suyo.registros, JUAN)).toBeNull();
    // Aunque falte por bajar algo: aquí consta que se quitó.
    await suyo.alDia({ puedoPublicar: () => false });
    expect(deQuienes({ entreDos })).toEqual(['marta']);
    expect(await loQueVe()).toBeNull();
    // No se termina nada por esto: hay que decidirlo.
    expect(entreDos.datos.relaciones[0]?.status).toBe('active');

    for (const { id } of await suyo.registros.leerQuitados()) {
      await suyo.motor.registrarRestauracionLocal('accompaniment_records', id);
    }
    await suyo.alDia();
    expect((await loQueVe())?.objetivos).toHaveLength(1);
  });

  it('a un teléfono recién instalado todavía no le ha llegado: no se la quita al otro', async () => {
    const { entreDos, elisa } = await yaParticipa();
    const nuevo = elisa.telefono('nuevo');
    const { acompanamientos } = await nuevo.alDia();
    expect(sinEnlazar(acompanamientos, [], new Set())).toHaveLength(1);
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
    // En esa vuelta ha llegado, y en la siguiente ya se sabe de quién es.
    expect(await nuevo.leer()).not.toEqual([]);
    await nuevo.alDia();
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
  });

  it('cuando ya no está ni en la papelera, y se tiene todo, deja de verlo', async () => {
    const { entreDos, elisa, suyo } = await yaParticipa();
    await retirarLoDe(suyo.registros, MARTA);
    await suyo.sincronizar();
    elisa.servidor.purgar();
    const nuevo = elisa.telefono('nuevo');
    // Sin poder preguntarlo no se sabe: quizá esté en el otro.
    elisa.servidor.desconectar();
    await nuevo.alDia();
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
    elisa.servidor.conectar();
    // Y con algo que no se abre, tampoco: podría ser eso.
    const otro = elisa.telefono('otro');
    await otro.ponerIlegible();
    await otro.alDia();
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
    await nuevo.alDia();
    expect(deQuienes({ entreDos })).toEqual(['marta']);
  });

  it('con una invitación abierta se retira en cuanto hay red, y al volver no se enseña', async () => {
    const { elisa, marta, entreDos } = crearLasDos();
    const suyo = elisa.telefono();
    await empezar(suyo);
    const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    await retirarLoDe(suyo.registros, MARTA);
    expect(hayEntreDos(await suyo.leer(), await suyo.registros.leerQuitados())).toBe(true);
    entreDos.datos.red = 'cortada';
    await expect(suyo.alDia()).rejects.toMatchObject({ categoria: 'conectividad' });
    entreDos.datos.red = 'bien';
    await suyo.alDia();
    expect(entreDos.datos.invitaciones).toEqual([]);
    await expect(mirarCodigo(marta.telefono().fuentes, codigo)).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.codigoNoVale',
    });
    // Una vez basta.
    entreDos.datos.pedido.length = 0;
    await suyo.alDia();
    expect(entreDos.datos.pedido).toEqual(['mis_acompanamientos']);

    for (const { id } of await suyo.registros.leerQuitados()) {
      await suyo.motor.registrarRestauracionLocal('accompaniment_records', id);
    }
    expect((await suyo.lo()).vinculo.invitacion).toBeNull();
  });
});

describe('de quién es', () => {
  it('enlazar con otra suelta a la primera, y a nadie le llega lo de la otra', async () => {
    const { suyo, entreDos, id, loQueVe } = await yaParticipa();
    await decirPalabras(suyo.fuentes, MARTA, { texto: 'Ánimo', dia: HOY, aSabiendas: false });
    const deJuan = await empezar(suyo, JUAN);
    await anadirObjetivo(suyo.registros, deJuan, { ...ORAR, texto: 'Pedir perdón' }, HOY, true);
    await suyo.alDia();
    expect((await loQueVe())?.objetivos.map(({ texto }) => texto)).toEqual(['Orar juntas']);

    // Era Juan. En la vuelta siguiente, sin cambiar nada más, ve lo suyo.
    await enlazar(suyo.fuentes, JUAN, { acompanamientoId: id, miNombre: 'Elisa' });
    expect((await suyo.lo(MARTA)).vinculo).toMatchObject({ acompanamientoId: '', palabras: null });
    await suyo.alDia();
    expect(await loQueVe()).toMatchObject({
      objetivos: [{ texto: 'Pedir perdón' }],
      palabras: null,
    });
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
    expect((await suyo.lo(JUAN)).vinculo.participaDesde).toBe(
      entreDos.datos.relaciones[0]?.started_at,
    );
  });

  it('si dos teléfonos dijeron dos personas distintas, no ve nada hasta que se decida', async () => {
    const { entreDos, elisa } = crearLasDos();
    const id = entreDos.porLaIglesia('elisa', 'marta', 'iglesia');
    const [movil, tableta] = [elisa.telefono('movil'), elisa.telefono('tableta')];
    for (const [telefono, personaId] of [
      [movil, MARTA],
      [tableta, JUAN],
    ] as const) {
      await anadirObjetivo(telefono.registros, await empezar(telefono, personaId), ORAR, HOY, true);
      await enlazar(telefono.fuentes, personaId, { acompanamientoId: id, miNombre: 'Elisa' });
    }
    await movil.alDia();
    expect(entreDos.datos.hojas).toHaveLength(1);
    await movil.sincronizar();
    await tableta.sincronizar();
    const { acompanamientos } = await tableta.alDia();
    expect(entreDos.datos.hojas).toEqual([]);
    const registros = await tableta.leer();
    expect(sinEnlazar(acompanamientos, registros, new Set([MARTA, JUAN]))).toHaveLength(1);
    await enlazar(tableta.fuentes, MARTA, { acompanamientoId: id, miNombre: 'Elisa' });
    await tableta.alDia();
    expect(entreDos.datos.hojas).toHaveLength(1);
    expect(sinEnlazar(acompanamientos, await tableta.leer(), new Set([MARTA, JUAN]))).toEqual([]);
  });

  it('una persona que ya no está en la lista cuenta como que no se sabe', async () => {
    const { suyo, mio } = await yaParticipa();
    const { acompanamientos } = await suyo.alDia();
    expect(sinEnlazar(acompanamientos, await suyo.leer(), new Set([MARTA]))).toEqual([]);
    expect(sinEnlazar(acompanamientos, await suyo.leer(), new Set())).toHaveLength(1);
    // Quien me acompaña a mí no es de mi lista.
    const { acompanamientos: losMios } = await mio.alDia();
    expect(sinEnlazar(losMios, [], new Set())).toEqual([]);
  });

  it('sin invitación de por medio no se adivina', () => {
    expect(vinculoDe([], { id: 'a1', invitacionId: null })).toBeNull();
    expect(vinculoDe([], { id: 'a1', invitacionId: 'i1' })).toBeNull();
  });
});

describe('lo que ve de un proceso terminado', () => {
  it('el que terminó antes de que participara no se le enseña', async () => {
    const { elisa, marta } = crearLasDos();
    const suyo = elisa.telefono();
    const mio = marta.telefono();
    const id = await empezar(suyo);
    await anadirObjetivo(suyo.registros, id, ORAR, HOY, false);
    await cerrarProceso(suyo.registros, id, CIERRE);
    await new Promise((listo) => setTimeout(listo, 5));
    const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    await aceptar(mio.fuentes, { codigo, quien: 'Elisa', miNombre: 'Marta', hoy: HOY });
    await suyo.alDia();
    const [uno] = (await mio.alDia()).acompanamientos;
    expect(uno?.hoja).toMatchObject({ nombre: 'Elisa', objetivos: [], fin: null });
    expect((await mio.mio()).fin).toBeNull();

    // Si lo retoma con ella delante, y lo cierra, sí: aunque ponga un día de hace meses.
    await reabrirProceso(suyo.registros, id);
    await suyo.alDia();
    expect((await mio.alDia()).acompanamientos[0]?.hoja).toMatchObject({ objetivos: [{}] });
    await cerrarProceso(suyo.registros, id, { ...CIERRE, dia: '2026-06-01' });
    await suyo.alDia();
    expect((await mio.alDia()).acompanamientos[0]?.hoja).toMatchObject({
      fin: { dia: '2026-06-01', palabras: 'Gracias.' },
    });
  });

  it('si se retoma antes de los treinta días, deja de contar', async () => {
    const { suyo, mio, procesoId, id, entreDos } = await yaParticipa();
    await cerrarProceso(suyo.registros, procesoId, CIERRE);
    await suyo.alDia();
    await mio.alDia({ hoy: '2027-01-10' });
    expect(loVeHasta(await mio.mio())).toBe('2027-02-09');
    // Aunque ya conste el final, sigue siendo algo que mirar.
    expect(hayEntreDos(await mio.leer(), [])).toBe(true);
    await reabrirProceso(suyo.registros, procesoId);
    await suyo.alDia();
    await mio.alDia({ hoy: '2027-03-01' });
    expect(await mio.mio()).toMatchObject({ fin: null });
    expect(loVeHasta(await mio.mio())).toBeNull();
    expect(entreDos.datos.relaciones.find((una) => una.id === id)?.status).toBe('active');
  });

  it('sin poder abrir la hoja no se termina nada: quizá lo haya retomado', async () => {
    const { suyo, mio, procesoId, entreDos } = await yaParticipa();
    await cerrarProceso(suyo.registros, procesoId, CIERRE);
    await suyo.alDia();
    await mio.alDia();
    entreDos.datos.hojas.find(({ author_user_id }) => author_user_id === 'elisa')!.nonce = 'bm8=';
    await mio.alDia({ hoy: '2027-06-01' });
    expect(entreDos.datos.relaciones[0]?.status).toBe('active');
  });
});

describe('lo que contesta', () => {
  const NADA = { nota: '', dia: HOY, aSabiendas: false } as const;

  it('a lo que decía antes no vale para lo que dice ahora', async () => {
    const { suyo, mio, procesoId, cual, loQueVe } = await yaParticipa();
    const [visto] = (await loQueVe())!.objetivos;
    await corregirObjetivo(
      suyo.registros,
      procesoId,
      visto!.id,
      { texto: 'Orar juntas cada mañana', revisar: null },
      true,
    );
    await suyo.alDia();
    // Marta contesta sin red a lo que tenía delante.
    await responder(mio.fuentes, cual, visto!, { ...NADA, respuesta: 'acepto' });
    await mio.alDia();
    await suyo.alDia();
    expect((await suyo.lo()).proceso?.objetivos[0]).toMatchObject({
      estado: 'propuesto',
      vuelta: 2,
    });
  });

  it('ni aunque dos teléfonos lo cambiaran a la vez y la vuelta sea la misma', async () => {
    const { suyo, mio, cual, loQueVe } = await yaParticipa();
    const [visto] = (await loQueVe())!.objetivos;
    await responder(
      mio.fuentes,
      cual,
      { ...visto!, texto: 'Lo que puso el otro' },
      {
        ...NADA,
        respuesta: 'acepto',
      },
    );
    await mio.alDia();
    await suyo.alDia();
    expect((await suyo.lo()).proceso?.objetivos[0]?.estado).toBe('propuesto');
  });

  it('se puede cambiar de idea, y vale la última', async () => {
    const { suyo, mio, cual, loQueVe } = await yaParticipa();
    const [visto] = (await loQueVe())!.objetivos;
    for (const [respuesta, estado] of [
      ['acepto', 'acordado'],
      ['hablarlo', 'porHablar'],
      ['ahoraNo', 'ahoraNo'],
    ] as const) {
      await responder(mio.fuentes, cual, visto!, { ...NADA, respuesta });
      await mio.alDia();
      await suyo.alDia();
      expect((await suyo.lo()).proceso?.objetivos[0]?.estado).toBe(estado);
    }
    expect((await suyo.lo()).proceso?.objetivos[0]?.acordadoEl).toBeNull();
    expect((await mio.mio()).acepte).toEqual([]);
  });
});

describe('dejar de enseñar', () => {
  const AVANCE = { dia: HOY, texto: 'Oré por mi hermano.', objetivoId: '', aSabiendas: false };

  it('en pausa se quita lo suyo en el momento, y al volver se pone otra vez', async () => {
    const { entreDos, mio, cual } = await yaParticipa();
    // Sin ninguna vuelta, y con cosas por subir.
    expect(await ponerEnPausa(mio.fuentes, cual, true)).toBe('hecho');
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
    await mio.alDia();
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
    expect(await ponerEnPausa(mio.fuentes, cual, false)).toBe('pendiente');
    await mio.alDia();
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
  });

  it('sin red queda apuntado y se dice, y se quita en cuanto la hay', async () => {
    const { entreDos, marta, mio, cual } = await yaParticipa();
    entreDos.datos.red = 'cortada';
    expect(await ponerEnPausa(mio.fuentes, cual, true)).toBe('pendiente');
    expect((await mio.mio()).enPausa).toBe(true);
    expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
    entreDos.datos.red = 'bien';
    // Aunque lo suyo todavía no se pueda subir: quitar no espera a nada.
    marta.servidor.desconectar();
    await mio.alDia({ puedoPublicar: () => false });
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
  });

  it('una red que no contesta no deja esperando a quien lo pide', async () => {
    const { mio, cual } = await yaParticipa();
    jest.useFakeTimers();
    try {
      const callado = { ...mio.fuentes.servidor, retirarHoja: () => new Promise<void>(() => {}) };
      const pausa = ponerEnPausa({ ...mio.fuentes, servidor: callado }, cual, true);
      await jest.advanceTimersByTimeAsync(3000);
      expect(await pausa).toBe('pendiente');
    } finally {
      jest.useRealTimers();
    }
  });

  it.each(['antes de publicar', 'mientras se publica'])(
    'una vuelta que ya estaba en marcha no la vuelve a poner (%s)',
    async (cuando) => {
      const { entreDos, mio, cual } = await yaParticipa();
      await contarAvance(mio.fuentes, cual, { ...AVANCE, compartido: true });
      const { servidor } = mio.fuentes;
      const pausar = () => ponerEnPausa(mio.fuentes, cual, true);
      entreDos.datos.pedido.length = 0;
      await mio.alDia(
        cuando === 'antes de publicar'
          ? { traerLoUltimo: async () => (await pausar()) === 'hecho' }
          : {},
        {
          ...mio.fuentes,
          servidor: {
            ...servidor,
            // Lo quitó, y lo que iba de camino llegó después.
            publicarHoja: async (...con) => {
              await pausar();
              await servidor.publicarHoja(...con);
            },
          },
        },
      );
      expect(deQuienes({ entreDos })).toEqual(['elisa']);
      expect(entreDos.datos.pedido.includes('publicar_hoja')).toBe(cuando !== 'antes de publicar');
    },
  );

  it('su otro teléfono, que aún no lo sabe, no la vuelve a poner', async () => {
    const { entreDos, marta, mio, cual } = await yaParticipa();
    const tableta = marta.telefono('tableta');
    await mio.sincronizar();
    await tableta.sincronizar();
    await ponerEnPausa(mio.fuentes, cual, true);

    // No puede preguntar si ha cambiado algo: no pone nada, y no pasa nada.
    marta.servidor.desconectar();
    expect((await tableta.alDia()).fallo).not.toBeNull();
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
    // Puede: lo trae, y tampoco. Ni en esa vuelta ni en las que vengan.
    marta.servidor.conectar();
    await mio.sincronizar();
    for (let vez = 0; vez < 3; vez += 1) {
      await tableta.alDia();
      expect(deQuienes({ entreDos })).toEqual(['elisa']);
    }
    expect((await tableta.mio()).enPausa).toBe(true);
  });

  it('ni si la puso justo entre que se quita y se sube la pausa', async () => {
    const { entreDos, marta, mio, cual } = await yaParticipa();
    const tableta = marta.telefono('tableta');
    await mio.sincronizar();
    await tableta.sincronizar();
    await contarAvance(tableta.fuentes, cual, { ...AVANCE, compartido: true });
    const subir = async () => {
      await tableta.alDia();
      expect(deQuienes({ entreDos })).toEqual(['elisa', 'marta']);
      await mio.fuentes.subir();
    };
    expect(await ponerEnPausa({ ...mio.fuentes, subir }, cual, true)).toBe('hecho');
    // Sin que haga falta ninguna vuelta más, ni aquí ni allí.
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
    await tableta.alDia();
    await tableta.alDia();
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
  });

  it('si no se puede subir, quitarla ya vale', async () => {
    const { entreDos, marta, mio, cual } = await yaParticipa();
    marta.servidor.desconectar();
    expect(await ponerEnPausa(mio.fuentes, cual, true)).toBe('hecho');
    expect(deQuienes({ entreDos })).toEqual(['elisa']);
  });

  it('con algo suyo por decidir entre los dos teléfonos, no se pone nada', async () => {
    const { entreDos, marta, mio, cual } = await yaParticipa();
    const tableta = marta.telefono('tableta');
    await contarAvance(mio.fuentes, cual, { ...AVANCE, id: 'v1', compartido: true });
    await mio.sincronizar();
    await tableta.sincronizar();
    await contarAvance(mio.fuentes, cual, { ...AVANCE, id: 'v1', texto: 'Una', compartido: false });
    await contarAvance(tableta.fuentes, cual, {
      ...AVANCE,
      id: 'v1',
      texto: 'Otra',
      compartido: true,
    });
    await mio.sincronizar();
    entreDos.datos.pedido.length = 0;
    // En el otro lo dejó de enseñar. Hasta que decida, no se le enseña de ninguna de las dos.
    for (let vez = 0; vez < 3; vez += 1) await tableta.alDia();
    expect(await tableta.motor.conflictosPendientes()).toHaveLength(1);
    expect(entreDos.datos.pedido).not.toContain('publicar_hoja');
  });

  it.each([
    [
      'dejar de compartirlo',
      (mio: Telefono, cual: CualMio) =>
        contarAvance(mio.fuentes, cual, { ...AVANCE, id: 'v1', compartido: false }),
    ],
    ['borrarlo', (mio: Telefono, cual: CualMio) => quitarAvance(mio.fuentes, cual, 'v1')],
  ])(
    'un avance: al %s, en la vuelta de después ya no está, y lo demás sigue',
    async (_que, hacer) => {
      const { suyo, mio, cual } = await yaParticipa();
      const loQueLee = async () =>
        ((await suyo.alDia()).acompanamientos[0]?.hoja ?? null) as HojaDeQuienEsAcompanado | null;
      await contarAvance(mio.fuentes, cual, { ...AVANCE, id: 'v1', compartido: true });
      await contarAvance(mio.fuentes, cual, { ...AVANCE, id: 'v2', compartido: true });
      await mio.alDia();
      expect((await loQueLee())?.avances).toHaveLength(2);
      await hacer(mio, cual);
      // Con el cambio recién escrito y sin subir: la vuelta lo sube y rehace la hoja.
      await mio.alDia();
      expect((await loQueLee())?.avances.map(({ id }) => id)).toEqual(['v2']);
    },
  );

  it('terminar borra lo de los dos, y del teléfono lo que enseñaba la otra persona', async () => {
    const { entreDos, suyo, mio, id } = await yaParticipa();
    await elegirQueComparto(suyo.fuentes, MARTA, { etapa: true });
    await terminar(mio.fuentes, { acompanamientoId: id, usuarioId: 'marta' }, HOY);
    expect(entreDos.datos.hojas).toEqual([]);
    expect(mio.olvidados).toEqual([id]);
    expect((await mio.mio()).fin).toEqual({ dia: HOY, palabras: '' });
    expect(hayEntreDos(await mio.leer(), [])).toBe(false);

    await suyo.alDia();
    const { vinculo, proceso } = await suyo.lo();
    // Lo que Elisa tenía apuntado sigue; lo que le enseñaba vuelve a estar apagado.
    expect(vinculo).toMatchObject({ acompanamientoId: '', comparto: { etapa: false } });
    expect(proceso?.objetivos).toHaveLength(1);
  });

  it('lo que ya terminó no vuelve porque se estuviera preguntando a la vez', async () => {
    const { mio, id } = await yaParticipa();
    const { servidor } = mio.fuentes;
    const { acompanamientos } = await mio.alDia(
      {},
      {
        ...mio.fuentes,
        servidor: {
          ...servidor,
          mios: async () => {
            const deAntes = await servidor.mios();
            await terminar(mio.fuentes, { acompanamientoId: id, usuarioId: 'marta' }, HOY);
            return deAntes;
          },
        },
      },
    );
    expect(acompanamientos).toEqual([]);
  });

  it.each([
    [{ hacer: 'dejarDeRecibir' } as const, 0],
    [{ hacer: 'avisar', motivo: 'control', dejarDeRecibir: true } as const, 1],
  ])('protegerse termina, y ninguno vuelve a llegar al otro', async (accion, avisos) => {
    const { entreDos, suyo, mio, id } = await yaParticipa();
    await protegerse(mio.fuentes, id, accion, HOY);
    expect(entreDos.datos.avisos).toHaveLength(avisos);
    expect(entreDos.datos.hojas).toEqual([]);
    expect(mio.olvidados).toEqual([id]);
    expect((await mio.mio()).fin).not.toBeNull();
    await suyo.alDia();
    const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
    await expect(mirarCodigo(mio.fuentes, codigo)).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.codigoNoVale',
    });
  });

  it('avisar sin dejar de recibir no termina nada', async () => {
    const { mio, id, entreDos } = await yaParticipa();
    await protegerse(
      mio.fuentes,
      id,
      { hacer: 'avisar', motivo: 'control', dejarDeRecibir: false },
      HOY,
    );
    expect(entreDos.datos.avisos).toHaveLength(1);
    expect((await mio.mio()).fin).toBeNull();
    await expect(
      protegerse(mio.fuentes, 'otro', { hacer: 'dejarDeRecibir' }, HOY),
    ).rejects.toMatchObject({ claveMensaje: 'acompanamiento.errores.yaTermino' });
  });

  it('si lo termina la otra persona, lo que se escribió se queda', async () => {
    const { suyo, mio, cual, id } = await yaParticipa();
    const avance = { dia: HOY, texto: 'Oré.', objetivoId: '', compartido: true };
    await contarAvance(mio.fuentes, cual, { ...avance, aSabiendas: false });
    await terminar(suyo.fuentes, { acompanamientoId: id, usuarioId: 'elisa' }, HOY);
    await mio.alDia();
    expect(await mio.mio()).toMatchObject({
      quien: 'Elisa',
      fin: { dia: HOY, palabras: '' },
      avances: [avance],
    });
  });
});

describe('por la iglesia', () => {
  it('hasta que ella dice que sí no enseña nada, ni se le guarda nada', async () => {
    const { entreDos, elisa, marta } = crearLasDos();
    const id = entreDos.porLaIglesia('elisa', 'marta', 'iglesia');
    const suyo = elisa.telefono();
    const mio = marta.telefono();
    expect(hayEntreDos(await mio.leer(), [])).toBe(false);
    await suyo.alDia();
    await mio.alDia();
    expect(entreDos.datos.hojas).toEqual([]);
    expect(await mio.leer()).toEqual([]);

    const cual = { id, quien: 'Elisa', desde: HOY };
    await expect(participar(mio.fuentes, cual, '  ')).rejects.toMatchObject({
      claveMensaje: 'acompanamiento.errores.sinNombre',
    });
    await participar(mio.fuentes, cual, ' Marta ');
    await mio.alDia();
    expect(deQuienes({ entreDos })).toEqual(['marta']);
    const [uno] = (await suyo.alDia()).acompanamientos;
    expect(uno?.hoja).toMatchObject({ nombre: 'Marta' });
  });

  it('cambiar el nombre no toca que se haya cerrado', async () => {
    const { suyo, mio, procesoId, cual } = await yaParticipa();
    await cerrarProceso(suyo.registros, procesoId, CIERRE);
    await suyo.alDia();
    await mio.alDia();
    await participar(mio.fuentes, cual, 'Marta R.');
    expect(await mio.mio()).toMatchObject({ miNombre: 'Marta R.', fin: { dia: HOY } });
  });
});

it('lo leído y lo ya hablado se apuntan una vez, sin crecer para siempre', async () => {
  const { suyo } = await yaParticipa();
  await darPorVisto(suyo.fuentes, MARTA, { leido: ['r1', 'r2'], hablarAtendido: 'h1' });
  const antes = await suyo.crudo(suyo.registros.idDe((await suyo.lo()).vinculo));
  await darPorVisto(suyo.fuentes, MARTA, { leido: ['r1'] });
  expect(await suyo.crudo(suyo.registros.idDe((await suyo.lo()).vinculo))).toEqual(antes);
  // Todo lo que cabe en lo que enseña ella, y más: no vuelve a salir como nuevo.
  await darPorVisto(suyo.fuentes, MARTA, { leido: Array.from({ length: 400 }, (_, i) => `x${i}`) });
  expect((await suyo.lo()).vinculo.leido).toHaveLength(402);
  await darPorVisto(suyo.fuentes, MARTA, { leido: Array.from({ length: 900 }, (_, i) => `y${i}`) });
  expect((await suyo.lo()).vinculo).toMatchObject({ hablarAtendido: 'h1' });
  expect((await suyo.lo()).vinculo.leido).toHaveLength(1000);
});

it('las palabras vacías quitan las que había, y las que pueden herir se avisan antes', async () => {
  const { suyo } = await yaParticipa();
  const con = { dia: HOY, aSabiendas: false };
  await decirPalabras(suyo.fuentes, MARTA, { ...con, texto: ' Ánimo ' });
  expect((await suyo.lo()).vinculo.palabras).toEqual({ texto: 'Ánimo', dia: HOY });
  await decirPalabras(suyo.fuentes, MARTA, { ...con, texto: ' ' });
  expect((await suyo.lo()).vinculo.palabras).toBeNull();
  expect(SIN_AGENDA.proxima).toBeNull();
});
