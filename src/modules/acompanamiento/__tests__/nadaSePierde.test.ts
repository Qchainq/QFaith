// Que nada de lo escrito se pierda en silencio: lo que no cabe se dice, y lo que hicieron dos
// teléfonos sin conexión se junta o se pregunta.
import { leerMarca } from '@shared/database/lecturaVigente';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';

import {
  AVANCES_COMO_MUCHO,
  OBJETIVOS_COMO_MUCHO,
  PROPUESTAS_COMO_MUCHO,
  sinVinculo,
  TEMAS_COMO_MUCHO,
  type ContenidoMio,
} from '../models/registros';
import { TIPO_ACOMPANAMIENTO } from '../repositories/repositorioRegistros';
import { cambiarAtencion, guardarAvance } from '../use-cases/apuntar';
import {
  cambiarMio,
  darPorVisto,
  decirPalabras,
  elegirQueComparto,
  enlazar,
  type CualMio,
} from '../use-cases/entreDos';
import {
  contarAvance,
  marcarHecho,
  pedirHablar,
  proponer,
  responder,
} from '../use-cases/miProceso';
import { abrirNota, guardarNota } from '../use-cases/notas';
import {
  acogerPropuesta,
  anadirObjetivo,
  anadirTemas,
  cambiarEtapa,
  cerrarProceso,
  corregirObjetivo,
  empezarProceso,
  marcarTema,
  reabrirProceso,
} from '../use-cases/procesos';
import { crearLasDos, guardarTal, HOY, MARTA, type Telefono } from './dosPersonas';

const NO_CABE = { claveMensaje: 'acompanamiento.errores.noCabe' };
const CUAL: CualMio = { id: 'a1', quien: 'Elisa', desde: '2026-12-01' };
const AVANCE = { texto: 'Oré por mi hermano.', dia: HOY, objetivoId: '', compartido: false };
const CIERRE = { dia: HOY, motivo: 'loDejamos', balance: '', palabras: '' } as const;
const ORAR = { texto: 'Orar juntas', revisar: null, acordado: false };

const empezar = (telefono: Telefono, puntoDePartida = '') =>
  empezarProceso(telefono.registros, {
    personaId: MARTA,
    inicio: HOY,
    puntoDePartida,
    etapa: null,
  });
const ponerMio = (telefono: Telefono, mas: Partial<ContenidoMio>) =>
  cambiarMio(telefono.fuentes, CUAL, (mio) => ({ ...mio, ...mas }));
/** Lo que queda al aceptar. */
const aceptado = (telefono: Telefono) => ponerMio(telefono, { miNombre: 'Marta' });
const muchos = (de: string, cuantos: number) =>
  Array.from({ length: cuantos }, (_, i) => ({ ...AVANCE, id: `${de}-${i}` }));

describe('lo que no cabe se dice, y no se lleva lo que había', () => {
  it('un avance de más no borra los otros', async () => {
    const telefono = crearLasDos().marta.telefono();
    await ponerMio(telefono, { avances: muchos('avance', AVANCES_COMO_MUCHO) });

    await expect(
      contarAvance(telefono.fuentes, CUAL, { ...AVANCE, aSabiendas: false }),
    ).rejects.toMatchObject(NO_CABE);
    expect((await telefono.mio()).avances).toHaveLength(AVANCES_COMO_MUCHO);
  });

  it.each([
    ['uno demasiado largo', 'a'.repeat(2001)],
    ['uno vacío', '   '],
  ])('ni %s', async (_cual, texto) => {
    const telefono = crearLasDos().marta.telefono();
    await contarAvance(telefono.fuentes, CUAL, { ...AVANCE, aSabiendas: false });
    await expect(
      contarAvance(telefono.fuentes, CUAL, { ...AVANCE, texto, aSabiendas: false }),
    ).rejects.toMatchObject(NO_CABE);
    expect((await telefono.mio()).avances).toHaveLength(1);
  });

  it('ni una propuesta, ni lo que se contesta a un objetivo', async () => {
    const telefono = crearLasDos().marta.telefono();
    const propuesta = { dia: HOY, aSabiendas: false };
    await proponer(telefono.fuentes, CUAL, { ...propuesta, texto: 'Leer Marcos juntos' });
    await expect(
      proponer(telefono.fuentes, CUAL, { ...propuesta, texto: 'a'.repeat(301) }),
    ).rejects.toMatchObject(NO_CABE);
    await expect(
      responder(
        telefono.fuentes,
        CUAL,
        { id: 'o1', texto: 'Orar', vuelta: 1 },
        { respuesta: 'hablarlo', nota: 'a'.repeat(501), dia: HOY, aSabiendas: false },
      ),
    ).rejects.toMatchObject(NO_CABE);
    const { propuestos, respuestas } = await telefono.mio();
    expect(propuestos.map(({ texto }) => texto)).toEqual(['Leer Marcos juntos']);
    expect(respuestas).toEqual([]);

    const llenas = Array.from({ length: PROPUESTAS_COMO_MUCHO }, (_, i) => ({
      id: `p${i}`,
      texto: 'Leer',
      dia: HOY,
    }));
    await ponerMio(telefono, { propuestos: llenas });
    await expect(
      proponer(telefono.fuentes, CUAL, { ...propuesta, texto: 'Otra' }),
    ).rejects.toMatchObject(NO_CABE);
    expect((await telefono.mio()).propuestos).toHaveLength(PROPUESTAS_COMO_MUCHO);
  });

  it('de lo que ya hizo no se olvida nada, por mucho que sea', async () => {
    const telefono = crearLasDos().marta.telefono();
    await ponerMio(telefono, { hechos: Array.from({ length: 250 }, (_, i) => `e${i}`) });
    await marcarHecho(telefono.fuentes, CUAL, 'otro', true);
    const { hechos } = await telefono.mio();
    expect(hechos).toHaveLength(251);
    expect(hechos).toEqual(expect.arrayContaining(['e0', 'otro']));
  });

  it('para hacer sitio no se quita ni un objetivo dejado ni un tema hablado', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const { registros } = telefono;
    const id = await empezar(telefono);
    const { proceso } = await telefono.lo();
    await registros.cambiar(id, proceso!, (el) => ({
      ...el,
      objetivos: Array.from({ length: OBJETIVOS_COMO_MUCHO }, (_, i) => ({
        id: `o${i}`,
        texto: 'Orar',
        estado: 'dejado' as const,
        desde: HOY,
        acordadoEl: null,
        revisar: null,
        logradoEl: null,
        deElla: false,
        vuelta: 1,
        respuestaVista: '',
      })),
      temas: Array.from({ length: TEMAS_COMO_MUCHO }, (_, i) => ({
        id: `t${i}`,
        texto: `Tema ${i}`,
        desde: HOY,
        hasta: HOY,
      })),
    }));
    const intentos = [
      () => anadirObjetivo(registros, id, ORAR, HOY, false),
      () => acogerPropuesta(registros, id, { id: 'suya', texto: 'Leer' }, HOY),
      () => anadirTemas(registros, id, ['Otro'], HOY),
    ];
    for (const intento of intentos) await expect(intento()).rejects.toMatchObject(NO_CABE);
    const lo = (await telefono.lo()).proceso;
    expect(lo?.objetivos[0]?.id).toBe('o0');
    expect(lo?.temas[0]?.id).toBe('t0');
  });

  it('ni nada de lo que escribe quien acompaña', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const { registros, fuentes } = telefono;
    const id = await empezar(telefono);
    const largo = 'a'.repeat(20_000);
    const avance = { personaId: MARTA, dia: HOY, que: 'paso', objetivoId: '' } as const;
    const nota = { personaId: MARTA, dia: HOY, repasar: null, consentimiento: 'loSabe' } as const;
    const intentos: (() => Promise<unknown>)[] = [
      () => empezar(telefono, largo),
      () => cerrarProceso(registros, id, { ...CIERRE, balance: largo }),
      () => cerrarProceso(registros, id, { ...CIERRE, palabras: largo }),
      () => decirPalabras(fuentes, MARTA, { texto: largo, dia: HOY, aSabiendas: false }),
      () => cambiarAtencion(registros, MARTA, { desde: HOY, hasta: null, motivo: largo }),
      () => anadirTemas(registros, id, [largo], HOY),
      () => anadirObjetivo(registros, id, { ...ORAR, texto: '' }, HOY, false),
      () => guardarAvance(registros, { ...avance, texto: largo }),
      () => guardarAvance(registros, { ...avance, texto: ' ' }),
      () => guardarNota(telefono, registros, { ...nota, texto: largo }),
      () => guardarNota(telefono, registros, { ...nota, texto: ' ' }),
    ];
    for (const intento of intentos) await expect(intento()).rejects.toMatchObject(NO_CABE);
    const lo = await telefono.lo();
    expect(lo.proceso).toMatchObject({ cierre: null, temas: [], objetivos: [] });
    expect([lo.terminados, lo.avances, lo.notas, lo.atencion]).toEqual([[], [], [], null]);
  });

  it('aunque cada cosa quepa, todo junto tiene que caber en el servidor', async () => {
    const telefono = crearLasDos().marta.telefono();
    const largos = muchos('largo', 400).map((uno) => ({ ...uno, texto: '好'.repeat(1900) }));
    await expect(ponerMio(telefono, { avances: largos })).rejects.toMatchObject(NO_CABE);
    expect(await telefono.leer()).toEqual([]);
  });
});

describe('dos toques seguidos', () => {
  it('empezar dos veces lo mismo es empezar una', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const [uno, otro] = await Promise.all([empezar(telefono, 'Llegó'), empezar(telefono, 'Llegó')]);
    expect(otro).toBe(uno);
    expect(await telefono.leer()).toHaveLength(1);
    // Escrito otra cosa, no es el mismo toque: no se tira ninguna de las dos.
    expect(await empezar(telefono, 'Volvió')).not.toBe(uno);
  });

  it('cada uno pone lo suyo encima de lo del otro', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const { registros } = telefono;
    const id = await empezar(telefono);
    await Promise.all([
      anadirTemas(registros, id, ['El perdón'], HOY),
      anadirObjetivo(registros, id, ORAR, HOY, false),
      cambiarEtapa(registros, id, { etapa: 'fundamentos', dia: HOY }),
    ]);
    const { proceso } = await telefono.lo();
    expect(proceso?.temas).toHaveLength(1);
    expect(proceso?.objetivos).toHaveLength(1);
    expect(proceso?.pasos).toHaveLength(1);
  });

  it('mirar algo que no existe, o dejarlo como estaba, no deja nada guardado', async () => {
    const telefono = crearLasDos().elisa.telefono();
    await darPorVisto(telefono.fuentes, MARTA, { leido: [] });
    await elegirQueComparto(telefono.fuentes, MARTA, { etapa: false });
    expect(await telefono.leer()).toEqual([]);
  });
});

it('al reabrir, lo que se escribió al cerrar no se tira', async () => {
  const telefono = crearLasDos().elisa.telefono();
  const id = await empezar(telefono);
  const cierre = { ...CIERRE, balance: 'Aprendió a orar sola.', palabras: 'Gracias, Marta.' };
  await cerrarProceso(telefono.registros, id, cierre);
  await reabrirProceso(telefono.registros, id);
  expect((await telefono.lo()).proceso).toMatchObject({ cierre: null, cierreDeAntes: cierre });
  // Reabrir uno que ya está abierto no lo pierde.
  await reabrirProceso(telefono.registros, id);
  expect((await telefono.lo()).proceso).toMatchObject({ cierreDeAntes: cierre });

  await cerrarProceso(telefono.registros, id, cierre);
  const [cerrado] = (await telefono.lo()).terminados;
  expect(cerrado?.cierre).toMatchObject(cierre);
  expect(cerrado?.cierreDeAntes).toBeUndefined();
});

describe('lo que escribió una versión posterior de la aplicación', () => {
  it('un avance que aquí no se entiende no hace desaparecer los demás', async () => {
    const telefono = crearLasDos().marta.telefono();
    await contarAvance(telefono.fuentes, CUAL, { ...AVANCE, aSabiendas: false });
    const { id } = await telefono.mio();
    const { avances, ...resto } = await telefono.crudo(id);
    const conOtro = [...(avances as object[]), { id: 'a2', dia: 'pronto', voz: 'grabada' }];
    await telefono.ponerCrudo(id, { ...resto, avances: conOtro });

    await expect(
      contarAvance(telefono.fuentes, CUAL, { ...AVANCE, aSabiendas: false }),
    ).rejects.toMatchObject({ codigo: 'CONTENIDO_ILEGIBLE' });
    expect((await telefono.crudo(id)).avances).toEqual(conOtro);
  });

  it('más de lo que aquí se deja escribir se lee entero, y solo no deja añadir', async () => {
    const telefono = crearLasDos().marta.telefono();
    await aceptado(telefono);
    const { id } = await telefono.mio();
    const deMas = [
      ...muchos('avance', AVANCES_COMO_MUCHO + 5),
      { ...AVANCE, id: 'largo', texto: 'b'.repeat(3000) },
    ];
    await telefono.ponerCrudo(id, { ...(await telefono.crudo(id)), avances: deMas });
    expect((await telefono.mio()).avances).toHaveLength(deMas.length);

    await expect(
      contarAvance(telefono.fuentes, CUAL, { ...AVANCE, aSabiendas: false }),
    ).rejects.toMatchObject(NO_CABE);
    // Lo demás sí se puede cambiar, y no se lleva nada.
    await pedirHablar(telefono.fuentes, CUAL, HOY);
    const { avances, hablar } = await telefono.mio();
    expect(avances).toEqual(deMas);
    expect(hablar?.dia).toBe(HOY);
  });

  it('un campo que no se conoce, en cualquiera, sigue ahí al cambiarlo', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const id = await empezar(telefono);
    await telefono.ponerCrudo(id, { ...(await telefono.crudo(id)), nuevo: { de: 'después' } });
    await anadirTemas(telefono.registros, id, ['El perdón'], HOY);
    expect(await telefono.crudo(id)).toMatchObject({ nuevo: { de: 'después' }, temas: [{}] });
  });

  it('lo que lleve de más dentro de una nota protegida sigue ahí al corregirla', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const { registros, almacen, usuarioId, clave, claveHash } = telefono;
    const nota = { personaId: MARTA, dia: HOY, repasar: null, consentimiento: 'loSabe' } as const;
    const id = await guardarNota(telefono, registros, { ...nota, texto: 'Como estaba.' });

    const crudo = await telefono.crudo(id);
    const vinculo = {
      usuarioId,
      tipoEntidad: 'accompaniment_records/nota',
      entidadId: String(crudo.selloId),
    };
    const dentro = { texto: 'Como estaba.', consentimiento: 'loSabe', quien: 'de después' };
    const sobre = cifrar({
      contenido: JSON.stringify(dentro),
      clave: clave(),
      claveHash: claveHash(),
      vinculo,
    });
    await telefono.ponerCrudo(id, { ...crudo, sobre });

    const marca = await leerMarca(almacen, TIPO_ACOMPANAMIENTO, id);
    await guardarNota(telefono, registros, { ...nota, id, texto: 'Corregida.', marca });
    const [corregida] = (await telefono.lo()).notas;
    expect(abrirNota(telefono, corregida!).texto).toBe('Corregida.');
    const abierta = descifrar({
      sobre: corregida!.sobre,
      clave: clave(),
      vinculo: { ...vinculo, entidadId: corregida!.selloId },
    });
    expect(JSON.parse(abierta)).toEqual({ ...dentro, texto: 'Corregida.' });
  });

  it('una nota que no se abre no se puede corregir a ciegas', async () => {
    const telefono = crearLasDos().elisa.telefono();
    const { registros } = telefono;
    const nota = { personaId: MARTA, dia: HOY, repasar: null, consentimiento: 'loSabe' } as const;
    const id = await guardarNota(telefono, registros, { ...nota, texto: 'Como estaba.' });
    const crudo = await telefono.crudo(id);
    await telefono.ponerCrudo(id, { ...crudo, selloId: 'otro' });
    await expect(
      guardarNota(telefono, registros, { ...nota, id, texto: 'Encima.' }),
    ).rejects.toMatchObject({ codigo: 'CONTENIDO_ILEGIBLE' });
    expect(await telefono.crudo(id)).toEqual({ ...crudo, selloId: 'otro' });
  });
});

describe('dos teléfonos sin conexión', () => {
  const pareja = async (de: 'elisa' | 'marta', antes: (uno: Telefono) => Promise<unknown>) => {
    const cuenta = crearLasDos()[de];
    const movil = cuenta.telefono('movil');
    const tableta = cuenta.telefono('tableta');
    await antes(movil);
    await movil.sincronizar();
    await tableta.sincronizar();
    return { movil, tableta };
  };
  /** Suben los dos, y los dos acaban viendo lo mismo sin que nadie decida nada. */
  const seJuntan = async ({ movil, tableta }: { movil: Telefono; tableta: Telefono }) => {
    await movil.sincronizar();
    await tableta.sincronizar();
    await movil.sincronizar();
    expect(await movil.motor.conflictosPendientes()).toEqual([]);
    expect(await tableta.motor.conflictosPendientes()).toEqual([]);
    const sinFechas = async (uno: Telefono) =>
      (await uno.leer()).map(({ creadoEn: _c, actualizadoEn: _a, ...resto }) => resto);
    expect(await sinFechas(movil)).toEqual(await sinFechas(tableta));
  };

  it('un avance en cada uno: están los dos', async () => {
    const dos = await pareja('marta', aceptado);
    await contarAvance(dos.movil.fuentes, CUAL, { ...AVANCE, aSabiendas: false });
    await contarAvance(dos.tableta.fuentes, CUAL, { ...AVANCE, texto: 'Otro', aSabiendas: false });
    await seJuntan(dos);
    expect((await dos.movil.mio()).avances.map(({ texto }) => texto).sort()).toEqual([
      'Oré por mi hermano.',
      'Otro',
    ]);
  });

  it('si juntos pasan de lo que se deja escribir, están todos y ya no se añade', async () => {
    const dos = await pareja('marta', aceptado);
    await ponerMio(dos.movil, { avances: muchos('movil', 1500) });
    await ponerMio(dos.tableta, { avances: muchos('tableta', 1500) });
    await seJuntan(dos);
    expect((await dos.movil.mio()).avances).toHaveLength(3000);
    await expect(
      contarAvance(dos.movil.fuentes, CUAL, { ...AVANCE, aSabiendas: false }),
    ).rejects.toMatchObject(NO_CABE);
  });

  it('lo que cada uno apuntó antes de saber del otro también se junta', async () => {
    const dos = await pareja('marta', async () => undefined);
    const enLaTableta = { ...CUAL, desde: HOY };
    await contarAvance(dos.movil.fuentes, CUAL, { ...AVANCE, aSabiendas: false });
    await contarAvance(dos.tableta.fuentes, enLaTableta, {
      ...AVANCE,
      texto: 'Otro',
      aSabiendas: false,
    });
    await seJuntan(dos);
    expect(await dos.movil.mio()).toMatchObject({ desde: '2026-12-01', avances: [{}, {}] });
  });

  it('empezar con la misma persona en los dos: se junta lo que no dice dos cosas', async () => {
    const dos = await pareja('elisa', async () => undefined);
    const id = await empezar(dos.movil);
    expect(await empezar(dos.tableta)).toBe(id);
    await anadirTemas(dos.movil.registros, id, ['El perdón'], HOY);
    await anadirTemas(dos.tableta.registros, id, ['La familia'], HOY);
    await seJuntan(dos);
    expect((await dos.movil.lo()).proceso?.temas).toHaveLength(2);
  });

  it('y si cómo empezó dice dos cosas, se pregunta', async () => {
    const dos = await pareja('elisa', async () => undefined);
    await empezar(dos.movil, 'Llegó sola.');
    await empezar(dos.tableta, 'La trajo su hermana.');
    await dos.movil.sincronizar();
    await dos.tableta.sincronizar();
    expect(await dos.tableta.motor.conflictosPendientes()).toHaveLength(1);
  });

  it('terminó, y cada uno lo apuntó un día: no hay nada que preguntar', async () => {
    const dos = await pareja('marta', aceptado);
    await ponerMio(dos.movil, { fin: { dia: '2026-12-28', palabras: '' } });
    await ponerMio(dos.tableta, { fin: { dia: '2026-12-29', palabras: 'Gracias.' } });
    await seJuntan(dos);
    expect((await dos.movil.mio()).fin).toEqual({ dia: '2026-12-28', palabras: 'Gracias.' });
  });

  it('lo retomó en uno: lo que se quita también se junta', async () => {
    const dos = await pareja('marta', (uno) =>
      ponerMio(uno, { fin: { dia: '2026-12-01', palabras: '' }, finVisto: '2026-12-02' }),
    );
    await ponerMio(dos.movil, { fin: null, finVisto: undefined });
    await contarAvance(dos.tableta.fuentes, CUAL, { ...AVANCE, aSabiendas: false });
    await seJuntan(dos);
    const { fin, finVisto, avances } = await dos.movil.mio();
    expect([fin, finVisto, avances.length]).toEqual([null, undefined, 1]);
  });

  it('pedir hablar en los dos es pedirlo una vez', async () => {
    const dos = await pareja('marta', aceptado);
    await pedirHablar(dos.movil.fuentes, CUAL, '2026-12-28');
    await pedirHablar(dos.tableta.fuentes, CUAL, '2026-12-29');
    await seJuntan(dos);
    expect((await dos.movil.mio()).hablar?.dia).toBe('2026-12-29');
  });

  const OBJETIVO = { id: 'o1', texto: 'Orar juntas', vuelta: 1 };

  it('aceptó en uno y en el otro dijo que ahora no: ante la duda, no ha dicho que sí', async () => {
    const como = { nota: '', dia: HOY, aSabiendas: false };
    const dos = await pareja('marta', aceptado);
    await responder(dos.movil.fuentes, CUAL, OBJETIVO, { ...como, respuesta: 'acepto' });
    await responder(dos.tableta.fuentes, CUAL, OBJETIVO, { ...como, respuesta: 'ahoraNo' });
    await seJuntan(dos);
    const { respuestas, acepte } = await dos.movil.mio();
    expect(respuestas).toEqual([expect.objectContaining({ respuesta: 'ahoraNo' })]);
    expect(acepte).toEqual([]);
  });

  it('pero si dejó escrito por qué, se pregunta', async () => {
    const como = { dia: HOY, aSabiendas: false };
    const dos = await pareja('marta', aceptado);
    await responder(dos.movil.fuentes, CUAL, OBJETIVO, {
      ...como,
      respuesta: 'acepto',
      nota: 'Me ilusiona.',
    });
    await responder(dos.tableta.fuentes, CUAL, OBJETIVO, {
      ...como,
      respuesta: 'ahoraNo',
      nota: 'Tengo exámenes.',
    });
    await dos.movil.sincronizar();
    await dos.tableta.sincronizar();
    expect(await dos.tableta.motor.conflictosPendientes()).toHaveLength(1);
  });

  it('aceptó lo mismo en los dos, un día cada uno', async () => {
    const como = { respuesta: 'acepto', nota: '', aSabiendas: false } as const;
    const dos = await pareja('marta', aceptado);
    await responder(dos.movil.fuentes, CUAL, OBJETIVO, { ...como, dia: '2026-12-28' });
    await responder(dos.tableta.fuentes, CUAL, OBJETIVO, { ...como, dia: '2026-12-29' });
    await seJuntan(dos);
    expect(await dos.movil.mio()).toMatchObject({ respuestas: [{}], acepte: [{ id: 'o1' }] });
  });

  it('lo que uno encendió y lo que el otro escribió', async () => {
    const dos = await pareja('elisa', (uno) => guardarTal(uno, sinVinculo(MARTA)));
    await elegirQueComparto(dos.movil.fuentes, MARTA, { etapa: true });
    await decirPalabras(dos.tableta.fuentes, MARTA, {
      texto: 'Ánimo',
      dia: HOY,
      aSabiendas: false,
    });
    await enlazar(dos.tableta.fuentes, MARTA, { acompanamientoId: 'a1', miNombre: 'Elisa' });
    await seJuntan(dos);
    expect((await dos.movil.lo()).vinculo).toMatchObject({
      acompanamientoId: 'a1',
      comparto: { etapa: true, proxima: false, encargos: false },
      palabras: { texto: 'Ánimo' },
    });
  });

  it('un tema que se dio por hablado un día en cada uno', async () => {
    const dos = await pareja('elisa', async (uno) => {
      await anadirTemas(uno.registros, await empezar(uno), ['El perdón'], HOY);
    });
    const { proceso } = await dos.movil.lo();
    const { id } = proceso!.temas[0]!;
    await marcarTema(dos.movil.registros, proceso!.id, id, '2026-12-28');
    await marcarTema(dos.tableta.registros, proceso!.id, id, '2026-12-29');
    await seJuntan(dos);
    expect((await dos.tableta.lo()).proceso?.temas[0]?.hasta).toBe('2026-12-28');
  });

  it('cambió lo que dice un objetivo en uno, y en el otro ella lo había aceptado', async () => {
    const dos = await pareja('elisa', async (uno) => {
      await anadirObjetivo(uno.registros, await empezar(uno), ORAR, HOY, true);
    });
    const { proceso } = await dos.movil.lo();
    const [objetivo] = proceso!.objetivos;
    // La respuesta llega al móvil. La tableta no sabía ni que ella participa.
    await dos.movil.registros.cambiar(proceso!.id, proceso!, (el) => ({
      ...el,
      objetivos: el.objetivos.map((uno) => ({
        ...uno,
        estado: 'acordado' as const,
        acordadoEl: HOY,
        respuestaVista: 'r1',
      })),
    }));
    const otroTexto = { texto: 'Orar juntas cada mañana', revisar: null };
    await corregirObjetivo(dos.tableta.registros, proceso!.id, objetivo!.id, otroTexto, false);
    await seJuntan(dos);
    // Aceptó otra cosa: hay que volver a preguntárselo.
    expect((await dos.movil.lo()).proceso?.objetivos).toEqual([
      expect.objectContaining({ ...otroTexto, estado: 'propuesto', vuelta: 2, acordadoEl: null }),
    ]);
  });
});
