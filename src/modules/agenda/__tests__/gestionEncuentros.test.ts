// Lo de cada reunión, por debajo: que exista solo si se escribe algo, que dos teléfonos no lo
// partan en dos y que vaya siempre con la cita que se queda con su día.
import { decidir } from '@modules/sincronizacion/use-cases/porDecidir';
import { leerMarca } from '@shared/database/lecturaVigente';
import { moverDia } from '@shared/i18n/calendario';
import { MAXIMO_DE_PASOS, type Paso } from '@shared/services/contenido/lider';
import { fingirHoy } from '@shared/testing/fingirHoy';

import { MUDANZAS_QUE_SE_RECUERDAN, type Apunte, type BorradorApunte } from '../models/apunte';
import { claveDeFormulario } from '../models/clave';
import {
  acuerdosDe,
  buscarLoDe,
  conLoCambiado,
  conSuId,
  crearDondeEsta,
  deLaVez,
  juntar,
  porTraer,
  porTratarDeCadaVez,
  vezAnterior,
  type DeQue,
} from '../use-cases/encuentros';
import {
  cambiarDesde,
  guardarApunte,
  pasarA,
  quitarApunte,
  type Alcance,
  type CualApunte,
} from '../use-cases/gestionAgenda';
import {
  acordar,
  cambiarPuntos,
  escribirNotas,
  guardarCharla,
  quitarEncuentro,
  seguirALaCita,
  traerPuntos,
  type Charla,
} from '../use-cases/gestionEncuentros';
import { reunirDias } from '../use-cases/reunirDias';

import { CADA_SEMANA, CITA } from './enMemoria';
import { montarReuniones } from './reunionesEnMemoria';

type Montadas = ReturnType<typeof montarReuniones>;
type Telefono = ReturnType<Montadas['telefono']>;

const HOY = '2027-01-12';
const aMediodia = (dia: string): string => `${dia}T17:00:00.000Z`;

beforeEach(() => fingirHoy(aMediodia(HOY)));
afterEach(() => jest.useRealTimers());

const punto = (id: string, hecho = false): Paso => ({ id, texto: `Punto ${id}`, hecho });

/** Una reunión de cada martes, desde el 5 de enero, con Julián y Marta. */
async function conReunion(cambios: Partial<BorradorApunte> = {}) {
  const montadas = montarReuniones();
  const reunion = await guardarApunte(montadas.agenda, {
    ...CITA,
    titulo: 'Reunión de líderes',
    fecha: '2027-01-05',
    hora: '19:00',
    personas: ['Julián', 'Marta'],
    repeticion: CADA_SEMANA,
    ...cambios,
  });
  return { ...montadas, reunion };
}

const de = (apunte: Apunte, dia: string): DeQue => ({
  apunteId: apunte.id,
  dia,
  titulo: apunte.titulo,
  personas: apunte.personas,
});
/** Lo que se escribe donde no había nada. */
const nota = (ahora: string) => ({ antes: '', ahora });
const poner = (telefono: Telefono, deQue: DeQue, ...puntos: Paso[]): Promise<void> =>
  cambiarPuntos(telefono.donde, deQue, { antes: [], ahora: puntos });

/** Como «Pasar a mañana»: de una que se repite, solo esa vez. */
async function mover(telefono: Telefono, id: string, dia: string, a: string): Promise<Apunte> {
  const antes = (await telefono.agenda.obtener(id))!;
  const ahora = (await pasarA(telefono.agenda, { id, dia }, a))!;
  await seguirALaCita(telefono.donde, { antes, dia, alcance: 'soloEste', ahora, hoy: HOY });
  return ahora;
}

/** Como al guardar el formulario de una de sus veces: la cita, y lo suyo detrás. */
async function cambiarla(
  telefono: Telefono,
  cual: CualApunte,
  alcance: Alcance,
  cambios: Partial<BorradorApunte>,
  hoy: string = HOY,
): Promise<Apunte> {
  const antes = (await telefono.agenda.obtener(cual.id))!;
  const borrador = { ...antes, fecha: cual.dia, ...cambios };
  const ahora = await cambiarDesde(telefono.agenda, cual, borrador, alcance, aMediodia(hoy));
  await seguirALaCita(telefono.donde, { antes, dia: cual.dia, alcance, ahora, hoy });
  return ahora;
}

/** «Día: puntos», de los que son de una cita. */
const donde = async (telefono: Telefono, { id }: Pick<Apunte, 'id'>): Promise<string[]> =>
  (await telefono.todos())
    .filter(({ apunteId }) => apunteId === id)
    .map(({ dia, puntos }) => `${dia}: ${puntos.map((uno) => uno.id).join(' ')}`)
    .sort();

describe('escribir lo de una vez', () => {
  it('existe cuando se escribe algo, y deja de estar cuando no queda nada', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await poner(todo, cual);
    await escribirNotas(todo.donde, cual, nota('  '));
    expect(await todo.todos()).toEqual([]);

    await poner(todo, cual, punto('a'));
    expect(await todo.todos()).toEqual([
      expect.objectContaining({
        id: todo.encuentros.idDeLaVez(cual),
        apunteId: todo.reunion.id,
        dia: '2027-01-05',
        titulo: 'Reunión de líderes',
        personas: ['Julián', 'Marta'],
        puntos: [punto('a')],
        notas: '',
      }),
    ]);

    await cambiarPuntos(todo.donde, cual, { antes: [punto('a')], ahora: [] });
    expect(await todo.todos()).toEqual([]);
  });

  it('cada parte se guarda sin tocar las demás', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await poner(todo, cual, punto('a'));
    await escribirNotas(todo.donde, cual, nota(' Marta pide el presupuesto. '));
    await cambiarPuntos(todo.donde, cual, { antes: [punto('a')], ahora: [punto('a', true)] });
    expect(await todo.todos()).toEqual([
      expect.objectContaining({
        puntos: [punto('a', true)],
        notas: 'Marta pide el presupuesto.',
      }),
    ]);
  });

  it('si mientras se escribían las notas llegaron otras, quedan las dos', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await escribirNotas(todo.donde, cual, nota('Vino Rosa.'));
    await escribirNotas(todo.donde, cual, nota('Falta el salón.'));
    const juntas = 'Vino Rosa.\n\nFalta el salón.';
    expect((await todo.todos())[0]?.notas).toBe(juntas);
    // Quien ya las había visto sí las cambia.
    await escribirNotas(todo.donde, cual, { antes: juntas, ahora: 'Vino Rosa.' });
    expect((await todo.todos())[0]?.notas).toBe('Vino Rosa.');
  });

  it('dejarlo como estaba no lo vuelve a escribir', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await poner(todo, cual, punto('a'));
    const [antes] = await todo.todos();
    const sobre = await todo.almacen.obtener('encounters', antes!.id);
    await cambiarPuntos(todo.donde, cual, { antes: [punto('a')], ahora: [punto('a')] });
    expect(await todo.almacen.obtener('encounters', antes!.id)).toEqual(sobre);
  });

  it('lo que no cabe se dice, y no se corta', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    const muchos = Array.from({ length: MAXIMO_DE_PASOS + 1 }, (_, i) => punto(`${i}`));
    await expect(poner(todo, cual, ...muchos)).rejects.toMatchObject({
      claveMensaje: 'agenda.errores.muchosPuntos',
    });
    await expect(escribirNotas(todo.donde, cual, nota('a'.repeat(10_001)))).rejects.toMatchObject({
      claveMensaje: 'agenda.errores.notasLargas',
    });
    expect(await todo.todos()).toEqual([]);
  });

  it('encima de lo que no se puede abrir no se escribe', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await poner(todo, cual, punto('a'));
    const roto = (await todo.almacen.obtener('encounters', todo.encuentros.idDeLaVez(cual)))!;
    await todo.almacen.guardar({
      ...roto,
      sobre: { ...roto.sobre, encryptedPayload: 'nada-que-abrir' },
    });
    expect((await todo.encuentros.leer()).ilegibles).toBe(1);

    await poner(todo, cual, punto('b'));
    expect((await todo.todos()).map(({ puntos }) => puntos)).toEqual([[punto('b')]]);
    expect((await todo.almacen.obtener('encounters', roto.id))?.sobre.encryptedPayload).toBe(
      'nada-que-abrir',
    );
  });

  it('en el almacén y en lo que sube no se lee nada', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await poner(todo, cual, { id: 'a', texto: 'Presupuesto del salón', hecho: false });
    await escribirNotas(todo.donde, cual, nota('Rosa trae las sillas.'));
    await acordar(todo.donde, cual, { que: 'Pedir sillas', quien: 'Rosa', paraCuando: null });
    await guardarCharla(todo.donde, { dia: HOY, personas: ['Julián'], notas: nota('Café') }, HOY);
    await todo.motor.sincronizar();
    expect(todo.servidor.filas()).toHaveLength(4);
    for (const sitio of [
      todo.servidor.filas(),
      await todo.almacen.listar('encounters'),
      await todo.almacen.listar('agenda_items'),
    ]) {
      expect(JSON.stringify(sitio)).not.toMatch(
        /Presupuesto|Rosa|sillas|Julián|Marta|líderes|Café|2027-01-05|19:00/,
      );
    }
  });
});

describe('lo que se escribe mientras llega algo de otro teléfono', () => {
  const [a, b, c] = [punto('a'), punto('b'), punto('c')];
  it.each<[string, Paso[], Paso[], Paso[], Paso[]]>([
    ['lo que llegó se queda', [a], [a, b], [a, c], [a, b, c]],
    ['lo que se quitó aquí se quita', [a, b], [a], [a, b, c], [a, c]],
    ['lo que se quitó allí no vuelve', [a, b], [a, b], [a], [a]],
    [
      'salvo que aquí se acabe de tocar',
      [a],
      [{ ...a, texto: 'Otro' }],
      [],
      [{ ...a, texto: 'Otro' }],
    ],
    [
      'corregir aquí y marcar allí valen los dos',
      [a],
      [{ ...a, texto: 'Otro' }],
      [{ ...a, hecho: true }],
      [{ ...a, texto: 'Otro', hecho: true }],
    ],
    ['un punto nuevo se pone', [], [a], [], [a]],
  ])('%s', (_, antes, ahora, guardados, queda) => {
    expect(conLoCambiado(guardados, { antes, ahora })).toEqual(queda);
  });
});

describe('dos teléfonos con la misma vez', () => {
  /** Escriben los dos sin conexión, chocan, y en el segundo se queda con las dos versiones. */
  async function enDos(
    enUno: (telefono: Telefono, cual: DeQue) => Promise<unknown>,
    enOtro: (telefono: Telefono, cual: DeQue) => Promise<unknown>,
  ) {
    const uno = await conReunion();
    const otro = uno.telefono('dispositivo-2');
    await uno.motor.sincronizar();
    await otro.motor.sincronizar();
    const cual = de(uno.reunion, '2027-01-05');
    await enUno(uno, cual);
    await enOtro(otro, cual);
    await uno.motor.sincronizar();
    await otro.motor.sincronizar();
    const [conflicto] = await otro.motor.conflictosPendientes();
    await decidir(
      {
        almacen: otro.almacen,
        motor: otro.motor,
        usuarioId: 'usuario-1',
        claveDeDominio: () => uno.claveAgenda(),
        claveHash: () => uno.claveHash,
      },
      {
        clase: 'dosVersiones',
        id: conflicto!.id,
        versionRemota: conflicto!.versionRemota,
        quedarseCon: 'ambas',
      },
    );
    return { uno, otro, cual };
  }

  it('se ven juntos y, al guardar, quedan en uno con sus acuerdos', async () => {
    const { uno, otro, cual } = await enDos(
      async (telefono, suya) => {
        await poner(telefono, suya, punto('a', true), punto('b'));
        await escribirNotas(telefono.donde, suya, nota('Vino Rosa.'));
      },
      async (telefono, suya) => {
        await poner(telefono, suya, punto('a'), punto('c'));
        await escribirNotas(telefono.donde, suya, nota('Falta el salón.'));
      },
    );
    const dos = await otro.todos();
    expect(dos).toHaveLength(2);
    const juntos = deLaVez(dos, cual)!;
    expect(new Set(juntos.puntos)).toEqual(new Set([punto('a', true), punto('b'), punto('c')]));
    expect(juntos.notas.split('\n\n').sort()).toEqual(['Falta el salón.', 'Vino Rosa.']);
    // Se llega a lo mismo por cualquiera de los dos.
    expect(conSuId(dos, dos[0]!.id)).toEqual(conSuId(dos, dos[1]!.id));

    // Un acuerdo de cada uno.
    for (const { id } of dos) {
      await guardarApunte(otro.agenda, {
        ...CITA,
        clase: 'tarea',
        titulo: 'Pedir sillas',
        acuerdoDe: id,
      });
    }
    expect(acuerdosDe(await otro.apuntes(), juntos, HOY)).toHaveLength(2);

    await poner(otro, cual, punto('d'));
    const [queda, ...mas] = await otro.todos();
    expect(mas).toEqual([]);
    expect(queda).toMatchObject({ id: juntos.ids[0], notas: juntos.notas });
    expect(queda!.puntos.map(({ id }) => id).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect((await otro.apuntes()).filter(({ acuerdoDe }) => acuerdoDe === queda!.id)).toHaveLength(
      2,
    );
    // El otro está en la papelera, y no perdido.
    expect((await otro.almacen.obtener('encounters', juntos.ids[1]!))?.eliminadoEn).not.toBeNull();

    await otro.motor.sincronizar();
    await uno.motor.sincronizar();
    expect(await uno.todos()).toEqual([
      expect.objectContaining({ id: queda!.id, notas: queda!.notas, puntos: queda!.puntos }),
    ]);
  });

  it('las mismas notas, una vez; y si fundirlos se cortó a medias, tampoco se repiten', () => {
    const uno = (id: string, notas: string): Parameters<typeof juntar>[0][number] => ({
      id,
      creadoEn: `2027-01-05T10:00:0${id}.000Z`,
      actualizadoEn: '2027-01-05T10:00:00.000Z',
      apunteId: 'cita',
      dia: '2027-01-05',
      titulo: '',
      personas: [],
      puntos: [],
      notas,
    });
    expect(juntar([uno('1', 'Hola'), uno('2', 'Hola')])?.notas).toBe('Hola');
    expect(juntar([uno('2', 'Hola'), uno('1', 'Hola, Rosa')])?.notas).toBe('Hola, Rosa\n\nHola');
    expect(juntar([uno('1', 'Uno\n\nDos'), uno('2', 'Dos')])?.notas).toBe('Uno\n\nDos');
    expect(juntar([])).toBeNull();
  });
});

describe('cuando cambia la cita', () => {
  /** Con algo escrito para tres martes. */
  async function conTres() {
    const todo = await conReunion();
    for (const [dia, id] of [
      ['2027-01-05', 'a'],
      ['2027-01-12', 'b'],
      ['2027-01-19', 'c'],
    ] as const) {
      await poner(todo, de(todo.reunion, dia), punto(id));
    }
    const cambiar = async (
      dia: string,
      alcance: Alcance,
      cambios: Partial<BorradorApunte>,
      hoy: string = HOY,
    ): Promise<Apunte> => {
      const antes = (await todo.agenda.obtener(todo.reunion.id))!;
      const ahora = await cambiarDesde(
        todo.agenda,
        { id: antes.id, dia },
        { ...antes, fecha: dia, ...cambios },
        alcance,
        aMediodia(hoy),
      );
      await seguirALaCita(todo.donde, { antes, dia, alcance, ahora, hoy });
      return ahora;
    };
    return { ...todo, cambiar };
  }

  it('«solo este día»: va con la suelta, y lo de los demás se queda', async () => {
    const todo = await conTres();
    const suelta = await todo.cambiar('2027-01-12', 'soloEste', {
      fecha: '2027-01-14',
      titulo: 'Reunión corta',
    });
    expect(suelta.id).not.toBe(todo.reunion.id);
    expect(await donde(todo, suelta)).toEqual(['2027-01-14: b']);
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-05: a', '2027-01-19: c']);
    expect(deLaVez(await todo.todos(), { apunteId: suelta.id, dia: '2027-01-14' })?.titulo).toBe(
      'Reunión corta',
    );
  });

  it('pasarla a mañana también se lo lleva', async () => {
    const todo = await conTres();
    const antes = (await todo.agenda.obtener(todo.reunion.id))!;
    const cual = { id: antes.id, dia: '2027-01-12' };
    const ahora = (await pasarA(todo.agenda, cual, '2027-01-13'))!;
    await seguirALaCita(todo.donde, {
      antes,
      dia: cual.dia,
      alcance: 'soloEste',
      ahora,
      hoy: HOY,
    });
    expect(await donde(todo, ahora)).toEqual(['2027-01-13: b']);
  });

  it('«este y los siguientes», a los miércoles: lo de antes se queda y lo demás va con ella', async () => {
    const todo = await conTres();
    const nueva = await todo.cambiar('2027-01-12', 'siguientes', {
      fecha: '2027-01-13',
      personas: ['Rosa'],
    });
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-05: a']);
    expect(await donde(todo, nueva)).toEqual(['2027-01-13: b', '2027-01-20: c']);
    expect((await todo.todos()).find(({ dia }) => dia === '2027-01-20')?.personas).toEqual([
      'Rosa',
    ]);
  });

  it('a los lunes: cada una se adelanta un día, y no se va a la semana siguiente', async () => {
    const todo = await conTres();
    const nueva = await todo.cambiar('2027-01-12', 'siguientes', { fecha: '2027-01-11' });
    expect(await donde(todo, nueva)).toEqual(['2027-01-11: b', '2027-01-18: c']);
  });

  it('solo de hora: cae los mismos días y todo se queda donde estaba', async () => {
    const todo = await conTres();
    const nueva = await todo.cambiar('2027-01-12', 'siguientes', { hora: '20:00' });
    expect(await donde(todo, nueva)).toEqual(['2027-01-12: b', '2027-01-19: c']);
  });

  it('una semana sí y otra no: lo del día que ya no es pasa al próximo', async () => {
    const todo = await conTres();
    const nueva = await todo.cambiar('2027-01-12', 'siguientes', {
      repeticion: { ...CADA_SEMANA, intervalo: 2 },
    });
    expect(await donde(todo, nueva)).toEqual(['2027-01-12: b', '2027-01-26: c']);
  });

  it('desde la primera son todas, y sigue siendo la misma cita', async () => {
    const todo = await conTres();
    const misma = await todo.cambiar('2027-01-05', 'siguientes', { fecha: '2027-01-06' });
    expect(misma.id).toBe(todo.reunion.id);
    expect(await donde(todo, misma)).toEqual(['2027-01-06: a', '2027-01-13: b', '2027-01-20: c']);
  });

  it('si deja de repetirse, lo de las veces que ya no hay no se pierde ni se mezcla', async () => {
    const todo = await conTres();
    const suelta = await todo.cambiar('2027-01-12', 'siguientes', { repeticion: null });
    expect(await donde(todo, suelta)).toEqual(['2027-01-12: b']);
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-05: a', '2027-01-19: c']);
  });

  it('una cita suelta que cambia de día, también hacia atrás', async () => {
    const todo = await conReunion({ repeticion: null, fecha: '2027-01-12' });
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('a'));
    const ahora = await guardarApunte(todo.agenda, { ...todo.reunion, fecha: '2027-01-08' });
    await seguirALaCita(todo.donde, {
      antes: todo.reunion,
      dia: '2027-01-12',
      alcance: 'siguientes',
      ahora,
      hoy: HOY,
    });
    expect(await donde(todo, ahora)).toEqual(['2027-01-08: a']);
    // Al volver a escribir se encuentra, aunque su identificador saliera del otro día.
    await cambiarPuntos(todo.donde, de(ahora, '2027-01-08'), {
      antes: [punto('a')],
      ahora: [punto('a'), punto('b')],
    });
    expect(await donde(todo, ahora)).toEqual(['2027-01-08: a b']);
  });

  it('lo que se escribe nombrando el día que dejó libre va con ella, sin pisar nada', async () => {
    const todo = await conReunion({ repeticion: null, fecha: '2027-01-12' });
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('a'));
    await mover(todo, todo.reunion.id, '2027-01-12', '2027-01-13');
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('b'));
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-13: b a']);
  });

  it('lo de un día que se quitó no vuelve por cambiar la serie', async () => {
    const todo = await conTres();
    await quitarApunte(todo.agenda, { id: todo.reunion.id, dia: '2027-01-19' }, 'soloEste');
    const nueva = await todo.cambiar('2027-01-12', 'siguientes', { fecha: '2027-01-13' });
    expect(await donde(todo, nueva)).toEqual(['2027-01-13: b']);
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-05: a', '2027-01-19: c']);
  });

  it('la de cada 31, cambiada en febrero, se queda con lo de febrero', async () => {
    const todo = await conReunion({
      fecha: '2027-01-31',
      repeticion: { ...CADA_SEMANA, cada: 'mes' },
    });
    await poner(todo, de(todo.reunion, '2027-02-28'), punto('a'));
    await poner(todo, de(todo.reunion, '2027-03-31'), punto('b'));
    const nueva = await cambiarDesde(
      todo.agenda,
      { id: todo.reunion.id, dia: '2027-02-28' },
      { ...todo.reunion, fecha: '2027-02-28', hora: '20:00' },
      'siguientes',
    );
    await seguirALaCita(todo.donde, {
      antes: todo.reunion,
      dia: '2027-02-28',
      alcance: 'siguientes',
      ahora: nueva,
      hoy: HOY,
    });
    expect(await donde(todo, nueva)).toEqual(['2027-02-28: a', '2027-03-31: b']);
  });

  it('lo ya hablado no se va a una reunión que no ha llegado, y se sigue encontrando', async () => {
    const todo = await conTres();
    const hoy = '2027-01-20';
    const mensual = { ...CADA_SEMANA, cada: 'mes' } as const;
    const nueva = await todo.cambiar('2027-01-05', 'siguientes', { repeticion: mensual }, hoy);
    expect(await donde(todo, nueva)).toEqual(['2027-01-05: a']);
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-12: b', '2027-01-19: c']);

    const [encuentros, apuntes] = [await todo.todos(), await todo.apuntes()];
    const el12 = encuentros.find(({ dia }) => dia === '2027-01-12')!;
    // Desde el buscador y desde la ficha de quien fue.
    expect(conSuId(encuentros, el12.id)).toMatchObject({
      puntos: [punto('b')],
      personas: ['Julián', 'Marta'],
    });
    // Desde sus notas a medias, y desde la reunión siguiente.
    const clave = claveDeFormulario({ id: todo.reunion.id, dia: '2027-01-12' });
    expect(buscarLoDe(clave, { encuentros, apuntes })?.lo?.puntos).toEqual([punto('b')]);
    expect(vezAnterior(encuentros, apuntes, de(nueva, '2027-02-05'))?.dia).toBe('2027-01-19');
  });

  it('ni se junta con lo de otra que también hubo', async () => {
    const todo = await conReunion({
      fecha: '2027-01-05',
      repeticion: { ...CADA_SEMANA, dias: [2, 4] },
    });
    await poner(todo, de(todo.reunion, '2027-01-05'), punto('a'));
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('b'));
    await poner(todo, de(todo.reunion, '2027-01-14'), punto('c'));
    const ahora = await cambiarla(
      todo,
      { id: todo.reunion.id, dia: '2027-01-05' },
      'siguientes',
      { fecha: '2027-01-07', repeticion: { ...CADA_SEMANA, dias: [4] } },
      '2027-01-20',
    );
    expect(await donde(todo, ahora)).toEqual(['2027-01-07: a']);
    expect(await donde(todo, todo.reunion)).toEqual(['2027-01-12: b', '2027-01-14: c']);
  });

  it('borrar la cita no toca lo que se habló', async () => {
    const todo = await conTres();
    await quitarApunte(todo.agenda, { id: todo.reunion.id, dia: '2027-01-05' }, 'siguientes');
    expect(await todo.apuntes()).toEqual([]);
    expect(await donde(todo, todo.reunion)).toHaveLength(3);
  });
});

describe('lo que se escribe sin saber que la cita se movió', () => {
  /** En los dos teléfonos lo mismo: una reunión de cada martes, o una suelta el 12. */
  async function enDosTelefonos(cambios: Partial<BorradorApunte> = {}) {
    const uno = await conReunion(cambios);
    const otro = uno.telefono('dispositivo-2');
    await uno.motor.sincronizar();
    await otro.motor.sincronizar();
    return { uno, otro, id: uno.reunion.id };
  }
  /** Lo que enseña una vez de una cita: sus puntos y sus notas. */
  const loQueSeVe = async (telefono: Telefono, { id }: Pick<Apunte, 'id'>, dia: string) => {
    const lo = buscarLoDe(claveDeFormulario({ id, dia }), {
      encuentros: await telefono.todos(),
      apuntes: await telefono.apuntes(),
    })?.lo;
    return [lo?.puntos.map((suyo) => suyo.id).join(' ') ?? '', lo?.notas ?? ''];
  };
  const SUELTA = { repeticion: null, fecha: '2027-01-12' } as const;

  describe.each(['primero la cita', 'primero las notas'])('en otro teléfono: %s', (orden) => {
    /** Llega antes lo de uno o lo del otro. Al final, los dos lo tienen todo. */
    async function ponerseAlDia(uno: Telefono, otro: Telefono): Promise<void> {
      const primeros = orden === 'primero la cita' ? [uno, otro] : [otro, uno];
      for (const telefono of [...primeros, ...primeros]) await telefono.motor.sincronizar();
      expect(await uno.motor.conflictosPendientes()).toEqual([]);
      expect(await otro.motor.conflictosPendientes()).toEqual([]);
    }

    it.each([
      ['una suelta', SUELTA],
      ['una de cada martes, solo ese día', {}],
    ])('%s', async (_, cambios) => {
      const { uno, otro, id } = await enDosTelefonos(cambios);
      const movida = await mover(uno, id, '2027-01-12', '2027-01-13');
      const suya = (await otro.agenda.obtener(id))!;
      await escribirNotas(otro.donde, de(suya, '2027-01-12'), nota('Vino Rosa.'));
      await ponerseAlDia(uno, otro);

      for (const telefono of [uno, otro]) {
        expect(await loQueSeVe(telefono, movida, '2027-01-13')).toEqual(['', 'Vino Rosa.']);
        const dias = reunirDias(
          { apuntes: await telefono.apuntes(), encuentros: await telefono.todos() },
          { desde: '2027-01-13', hasta: '2027-01-13', hoy: HOY },
        );
        expect(dias.get('2027-01-13')).toHaveLength(1);
      }
      // Lo siguiente que se escriba ya lo deja en su día, en uno solo.
      await poner(uno, de(movida, '2027-01-13'), punto('a'));
      expect(await uno.todos()).toMatchObject([
        { apunteId: movida.id, dia: '2027-01-13', notas: 'Vino Rosa.', puntos: [punto('a')] },
      ]);
    });

    it('y si vuelve a moverse, o cambia la hora, sigue encontrándose', async () => {
      const { uno, otro, id } = await enDosTelefonos();
      const movida = await mover(uno, id, '2027-01-12', '2027-01-13');
      await poner(uno, de(movida, '2027-01-13'), punto('a'));
      await mover(uno, movida.id, '2027-01-13', '2027-01-15');
      await guardarApunte(uno.agenda, { ...(await uno.agenda.obtener(movida.id))!, hora: '20:00' });
      const suya = (await otro.agenda.obtener(id))!;
      await escribirNotas(otro.donde, de(suya, '2027-01-12'), nota('Vino Rosa.'));
      await ponerseAlDia(uno, otro);
      expect(await loQueSeVe(otro, movida, '2027-01-15')).toEqual(['a', 'Vino Rosa.']);
    });

    it('de una que se cambió «desde esta», también lo de los días que vienen', async () => {
      const { uno, otro, id } = await enDosTelefonos();
      const suya = (await otro.agenda.obtener(id))!;
      // Dos veces, y de la segunda se pasa una suelta a otro día.
      const cual = { id, dia: '2027-01-12' };
      const una = await cambiarla(uno, cual, 'siguientes', { hora: '20:00' });
      const desdeEl19 = { id: una.id, dia: '2027-01-19' };
      const otra = await cambiarla(uno, desdeEl19, 'siguientes', { hora: '21:00' });
      const suelta = await mover(uno, otra.id, '2027-01-26', '2027-01-27');
      await poner(otro, de(suya, '2027-01-05'), punto('el 5'));
      await poner(otro, de(suya, '2027-01-26'), punto('el 26'));
      await escribirNotas(otro.donde, de(suya, '2027-02-02'), nota('Lo de febrero.'));
      await ponerseAlDia(uno, otro);

      for (const telefono of [uno, otro]) {
        expect(await loQueSeVe(telefono, suya, '2027-01-05')).toEqual(['el 5', '']);
        expect(await loQueSeVe(telefono, suelta, '2027-01-27')).toEqual(['el 26', '']);
        expect(await loQueSeVe(telefono, otra, '2027-02-02')).toEqual(['', 'Lo de febrero.']);
      }
      // Si ahora se pasa a los miércoles, va con ella aunque siga escrito en la primera.
      const suPrimera = { id: otra.id, dia: '2027-01-19' };
      await cambiarla(uno, suPrimera, 'siguientes', { fecha: '2027-01-20' });
      expect(await loQueSeVe(uno, otra, '2027-02-03')).toEqual(['', 'Lo de febrero.']);
    });
  });

  // Sin veces que le queden, una serie se va sola a la papelera, y puede ser de la que salió otra.
  describe('si la serie de la que salió ya no está', () => {
    const ANTES = '2027-01-04';
    /** Desde el 12, a las ocho en otra serie. De la primera queda el 5. */
    async function partida() {
      const { uno, otro, id } = await enDosTelefonos();
      const suya = (await otro.agenda.obtener(id))!;
      const cual = { id, dia: '2027-01-12' };
      const nueva = await cambiarla(uno, cual, 'siguientes', { hora: '20:00' }, ANTES);
      return { uno, otro, id, suya, nueva };
    }
    const ponerseAlDia = async (...telefonos: Telefono[]): Promise<void> => {
      for (const telefono of [...telefonos, ...telefonos]) await telefono.motor.sincronizar();
    };

    it.each<[string, (telefono: Telefono, id: string) => Promise<unknown>]>([
      [
        'porque se movió la que le quedaba',
        (telefono, id) => mover(telefono, id, '2027-01-05', '2027-01-06'),
      ],
      [
        'porque se borró entera',
        ({ agenda }, id) => quitarApunte(agenda, { id, dia: '2027-01-05' }, 'siguientes'),
      ],
    ])('%s: lo que se escribe en ella de los días que vienen se encuentra', async (_, quitar) => {
      const { uno, otro, id, suya, nueva } = await partida();
      await quitar(uno, id);
      expect(await uno.agenda.obtener(id)).toBeNull();
      await escribirNotas(otro.donde, de(suya, '2027-01-19'), nota('Lo del 19.'));
      await ponerseAlDia(uno, otro);
      for (const telefono of [uno, otro]) {
        expect(await loQueSeVe(telefono, nueva, '2027-01-19')).toEqual(['', 'Lo del 19.']);
      }
      // Y lo siguiente que se escriba lo deja en la suya, en uno solo.
      await poner(uno, de(nueva, '2027-01-19'), punto('a'));
      expect(await uno.todos()).toMatchObject([
        { apunteId: nueva.id, dia: '2027-01-19', notas: 'Lo del 19.', puntos: [punto('a')] },
      ]);
    });

    it('también si es la de en medio', async () => {
      const { uno, otro, id, suya, nueva } = await partida();
      const desdeEl19 = { id: nueva.id, dia: '2027-01-19' };
      const otra = await cambiarla(uno, desdeEl19, 'siguientes', { hora: '21:00' }, ANTES);
      const movida = await mover(uno, nueva.id, '2027-01-12', '2027-01-13');
      expect(await uno.agenda.obtener(nueva.id)).toBeNull();
      await poner(otro, de(suya, '2027-01-05'), punto('el 5'));
      await poner(otro, de(suya, '2027-01-12'), punto('el 12'));
      await poner(otro, de(suya, '2027-01-19'), punto('el 19'));
      await poner(otro, de(suya, '2027-01-26'), punto('el 26'));
      await ponerseAlDia(uno, otro);
      for (const telefono of [uno, otro]) {
        expect(await loQueSeVe(telefono, { id }, '2027-01-05')).toEqual(['el 5', '']);
        expect(await loQueSeVe(telefono, movida, '2027-01-13')).toEqual(['el 12', '']);
        expect(await loQueSeVe(telefono, otra, '2027-01-19')).toEqual(['el 19', '']);
        expect(await loQueSeVe(telefono, otra, '2027-01-26')).toEqual(['el 26', '']);
      }
    });

    it('y si la nueva empezó una semana después, lo de ese día es de ella', async () => {
      const { uno, otro, id } = await enDosTelefonos();
      const suya = (await otro.agenda.obtener(id))!;
      const cual = { id, dia: '2027-01-12' };
      const nueva = await cambiarla(uno, cual, 'siguientes', { fecha: '2027-01-19' }, ANTES);
      await mover(uno, id, '2027-01-05', '2027-01-06');
      await escribirNotas(otro.donde, de(suya, '2027-01-19'), nota('Lo del 19.'));
      await ponerseAlDia(uno, otro);
      expect(await loQueSeVe(uno, nueva, '2027-01-19')).toEqual(['', 'Lo del 19.']);
    });

    it('la que se adelantó y se quitó no vuelve con otra que después cae ese día', async () => {
      const { uno, otro, id } = await enDosTelefonos();
      const suya = (await otro.agenda.obtener(id))!;
      const cual = { id, dia: '2027-01-19' };
      const nueva = await cambiarla(uno, cual, 'siguientes', { fecha: '2027-01-12' }, ANTES);
      await quitarApunte(uno.agenda, { id: nueva.id, dia: '2027-01-12' }, 'soloEste');
      const suSiguiente = { id: nueva.id, dia: '2027-01-19' };
      await cambiarla(uno, suSiguiente, 'siguientes', { fecha: '2027-01-12' }, ANTES);
      await escribirNotas(otro.donde, de(suya, '2027-01-19'), nota('Lo de la quitada.'));
      await ponerseAlDia(uno, otro);
      expect(await loQueSeVe(uno, nueva, '2027-01-12')).toEqual(['', '']);
    });

    it('lo de antes de que se partiera no va con la que siguió', async () => {
      const { uno, otro, id, suya, nueva } = await partida();
      await quitarApunte(uno.agenda, { id, dia: '2027-01-05' }, 'siguientes');
      await escribirNotas(otro.donde, de(suya, '2027-01-05'), nota('Lo del 5.'));
      await ponerseAlDia(uno, otro);
      const dondeEsta = crearDondeEsta(await uno.apuntes());
      const suVez = { apunteId: id, dia: '2027-01-05' };
      expect(dondeEsta(suVez)).toEqual(suVez);
      expect(await loQueSeVe(uno, nueva, '2027-01-12')).toEqual(['', '']);
    });

    it('si la nueva deja de repetirse, lo de los otros días no se junta en el suyo', async () => {
      const { uno, otro, id, suya, nueva } = await partida();
      await mover(uno, id, '2027-01-05', '2027-01-06');
      const suPrimera = { id: nueva.id, dia: '2027-01-12' };
      await cambiarla(uno, suPrimera, 'siguientes', { repeticion: null }, ANTES);
      await escribirNotas(otro.donde, de(suya, '2027-01-12'), nota('Lo del 12.'));
      await escribirNotas(otro.donde, de(suya, '2027-01-19'), nota('Lo del 19.'));
      await ponerseAlDia(uno, otro);
      expect(await loQueSeVe(uno, nueva, '2027-01-12')).toEqual(['', 'Lo del 12.']);
      expect(await donde(uno, suya)).toEqual(['2027-01-12: ', '2027-01-19: ']);
    });
  });

  it('cambiada con las que vienen, lo de esa vez también va con ella', async () => {
    for (const dia of ['2027-01-05', '2027-01-12']) {
      const { uno, otro, id } = await enDosTelefonos();
      const antes = (await uno.agenda.obtener(id))!;
      const a = dia.replace('05', '06').replace('12', '13');
      const nueva = await cambiarDesde(
        uno.agenda,
        { id, dia },
        { ...antes, fecha: a },
        'siguientes',
      );
      await escribirNotas(otro.donde, de(antes, dia), nota('Vino Rosa.'));
      for (const telefono of [uno, otro, uno]) await telefono.motor.sincronizar();
      expect(await loQueSeVe(uno, nueva, a)).toEqual(['', 'Vino Rosa.']);
      expect(await loQueSeVe(uno, nueva, moverDia(a, 7))).toEqual(['', '']);
    }
  });

  it('lo de una vez que se quitó no va con la serie que sigue', async () => {
    const todo = await conReunion();
    await poner(todo, de(todo.reunion, '2027-01-19'), punto('a'));
    await quitarApunte(todo.agenda, { id: todo.reunion.id, dia: '2027-01-19' }, 'soloEste');
    const cual = { id: todo.reunion.id, dia: '2027-01-12' };
    const nueva = await cambiarla(todo, cual, 'siguientes', { fecha: '2027-01-19' });
    expect(await loQueSeVe(todo, nueva, '2027-01-19')).toEqual(['', '']);
    expect(await loQueSeVe(todo, todo.reunion, '2027-01-19')).toEqual(['a', '']);
  });

  describe('si después la mueve un teléfono que no anota esto', () => {
    /** Del 12 al 13 aquí, y del 13 al 15 allí: cambia el día y deja lo demás como estaba. */
    async function movidaPorLosDos() {
      const todo = await conReunion(SUELTA);
      await mover(todo, todo.reunion.id, '2027-01-12', '2027-01-13');
      const {
        id,
        completadaEn,
        creadoEn: _,
        actualizadoEn: __,
        ...contenido
      } = (await todo.agenda.obtener(todo.reunion.id))!;
      await todo.agenda.guardar({
        id,
        completadaEn,
        contenido: { ...contenido, fecha: '2027-01-15' },
      });
      return todo;
    }
    /** En qué día se abren las notas que se dejaron a medias el 13. */
    const alRetomar = async (todo: Telefono, id: string): Promise<string | undefined> =>
      buscarLoDe(claveDeFormulario({ id, dia: '2027-01-13' }), {
        encuentros: await todo.todos(),
        apuntes: await todo.apuntes(),
      })?.de.dia;

    it('también se encuentra, y lo del día en que la dejó este va con ella', async () => {
      const todo = await movidaPorLosDos();
      await poner(todo, de(todo.reunion, '2027-01-12'), punto('a'));
      expect(await donde(todo, todo.reunion)).toEqual(['2027-01-15: a']);
      expect(await alRetomar(todo, todo.reunion.id)).toBe('2027-01-15');
    });

    it('y no se olvida al volver a cambiarla aquí', async () => {
      const todo = await movidaPorLosDos();
      const { id } = todo.reunion;
      await guardarApunte(todo.agenda, { ...(await todo.agenda.obtener(id))!, hora: '20:00' });
      expect(await alRetomar(todo, id)).toBe('2027-01-15');
      await mover(todo, id, '2027-01-15', '2027-01-16');
      expect(await alRetomar(todo, id)).toBe('2027-01-16');
      await poner(todo, de(todo.reunion, '2027-01-12'), punto('a'));
      expect(await donde(todo, todo.reunion)).toEqual(['2027-01-16: a']);
    });
  });

  describe('si los dos dicen lo mismo, no se pregunta por los días en que estuvo', () => {
    it('llevada al mismo día, uno de una vez y el otro en dos', async () => {
      for (const [enDos, enUna] of [
        [0, 1],
        [1, 0],
      ] as const) {
        const { uno, otro, id } = await enDosTelefonos(SUELTA);
        const telefonos = [uno, otro];
        await mover(telefonos[enDos]!, id, '2027-01-12', '2027-01-13');
        await mover(telefonos[enDos]!, id, '2027-01-13', '2027-01-14');
        await mover(telefonos[enUna]!, id, '2027-01-12', '2027-01-14');
        for (const telefono of [uno, otro, uno, otro]) {
          await telefono.motor.sincronizar();
          expect(await telefono.motor.conflictosPendientes()).toEqual([]);
        }
        // Lo del día que tenían los dos se sigue encontrando.
        await poner(uno, de(uno.reunion, '2027-01-12'), punto('a'));
        for (const telefono of [uno, otro]) {
          await telefono.motor.sincronizar();
          expect(await loQueSeVe(telefono, uno.reunion, '2027-01-14')).toEqual(['a', '']);
        }
      }
    });

    it('movida y devuelta a su día: se queda lo que cambió el otro', async () => {
      const { uno, otro, id } = await enDosTelefonos(SUELTA);
      await mover(uno, id, '2027-01-12', '2027-01-13');
      await mover(uno, id, '2027-01-13', '2027-01-12');
      await guardarApunte(otro.agenda, { ...(await otro.agenda.obtener(id))!, lugar: 'Salón B' });
      for (const telefono of [uno, otro, uno]) await telefono.motor.sincronizar();
      for (const telefono of [uno, otro]) {
        expect(await telefono.motor.conflictosPendientes()).toEqual([]);
        expect(await telefono.agenda.obtener(id)).toMatchObject({
          fecha: '2027-01-12',
          lugar: 'Salón B',
        });
      }
    });

    it('a días distintos sí se pregunta', async () => {
      const { uno, otro, id } = await enDosTelefonos(SUELTA);
      await mover(uno, id, '2027-01-12', '2027-01-13');
      await mover(otro, id, '2027-01-12', '2027-01-14');
      for (const telefono of [uno, otro]) await telefono.motor.sincronizar();
      expect(await otro.motor.conflictosPendientes()).toHaveLength(1);
    });
  });

  describe('si hay que elegir entre dos versiones de la cita', () => {
    /** Cada teléfono hace lo suyo sin conexión, y en el segundo se elige. */
    async function eligiendo(
      quedarseCon: 'local' | 'remota' | 'ambas',
      {
        cita = SUELTA,
        antes,
        enUno,
        enOtro,
      }: {
        cita?: Partial<BorradorApunte>;
        antes?: (telefono: Telefono, reunion: Apunte) => Promise<unknown>;
        enUno: (telefono: Telefono, id: string) => Promise<unknown>;
        enOtro: (telefono: Telefono, id: string) => Promise<unknown>;
      },
    ) {
      const { uno, otro, id } = await enDosTelefonos(cita);
      await antes?.(uno, uno.reunion);
      for (const telefono of [uno, otro]) await telefono.motor.sincronizar();
      await enUno(uno, id);
      await enOtro(otro, id);
      for (const telefono of [uno, otro]) await telefono.motor.sincronizar();
      const [conflicto, ...mas] = await otro.motor.conflictosPendientes();
      expect(mas).toEqual([]);
      await decidir(
        {
          almacen: otro.almacen,
          motor: otro.motor,
          usuarioId: 'usuario-1',
          claveDeDominio: () => uno.claveAgenda(),
          claveHash: () => uno.claveHash,
        },
        {
          clase: 'dosVersiones',
          id: conflicto!.id,
          versionRemota: conflicto!.versionRemota,
          quedarseCon,
        },
      );
      for (const telefono of [otro, uno, otro]) await telefono.motor.sincronizar();
      expect(await uno.motor.conflictosPendientes()).toEqual([]);
      return { uno, otro, id };
    }
    /** En el 13 en uno, y en el otro en el 14, los dos con algo escrito. */
    const CADA_UNO_A_UN_DIA = {
      enUno: async (telefono: Telefono, id: string) => {
        const movida = await mover(telefono, id, '2027-01-12', '2027-01-13');
        await poner(telefono, de(movida, '2027-01-13'), punto('el 13'));
      },
      enOtro: async (telefono: Telefono, id: string) => {
        const movida = await mover(telefono, id, '2027-01-12', '2027-01-14');
        await escribirNotas(telefono.donde, de(movida, '2027-01-14'), nota('Lo del 14.'));
      },
    };

    it.each([
      ['la de aquí', 'local', '2027-01-14'],
      ['la de allí', 'remota', '2027-01-13'],
    ] as const)('se queda %s: lleva lo que se escribió en cualquiera', async (_, cual, dia) => {
      const { uno, otro, id } = await eligiendo(cual, CADA_UNO_A_UN_DIA);
      for (const telefono of [uno, otro]) {
        expect((await telefono.apuntes()).map(({ fecha }) => fecha)).toEqual([dia]);
        expect(await loQueSeVe(telefono, { id }, dia)).toEqual(['el 13', 'Lo del 14.']);
      }
      // Y lo que llegue después con el día que ya no es.
      const elQueYaNo = dia === '2027-01-13' ? '2027-01-14' : '2027-01-13';
      await poner(uno, de(uno.reunion, elQueYaNo), punto('tarde'));
      expect((await loQueSeVe(uno, { id }, dia))[0]).toContain('tarde');
    });

    it('se quedan las dos: cada una con lo de su día', async () => {
      const { uno, otro, id } = await eligiendo('ambas', CADA_UNO_A_UN_DIA);
      for (const telefono of [uno, otro]) {
        const copia = (await telefono.apuntes()).find((una) => una.id !== id)!;
        expect(await telefono.agenda.obtener(id)).toMatchObject({ fecha: '2027-01-13' });
        expect(copia.fecha).toBe('2027-01-14');
        expect(await loQueSeVe(telefono, { id }, '2027-01-13')).toEqual(['el 13', '']);
        expect(await loQueSeVe(telefono, copia, '2027-01-14')).toEqual(['', 'Lo del 14.']);
      }
    });

    it('uno la movió con sus puntos y el otro le cambió el lugar', async () => {
      const { uno, otro, id } = await eligiendo('local', {
        antes: (telefono, reunion) => poner(telefono, de(reunion, '2027-01-12'), punto('a')),
        enUno: (telefono, suya) => mover(telefono, suya, '2027-01-12', '2027-01-13'),
        enOtro: async ({ agenda }, suya) =>
          guardarApunte(agenda, { ...(await agenda.obtener(suya))!, lugar: 'Salón B' }),
      });
      for (const telefono of [uno, otro]) {
        expect(await telefono.agenda.obtener(id)).toMatchObject({
          fecha: '2027-01-12',
          lugar: 'Salón B',
        });
        expect(await loQueSeVe(telefono, { id }, '2027-01-12')).toEqual(['a', '']);
      }
    });

    it('si era una serie, lo de una vez no se junta con lo de otra', async () => {
      const dejarSolo = async (telefono: Telefono, id: string, dia: string) => {
        await cambiarla(telefono, { id, dia }, 'siguientes', { repeticion: null });
      };
      const { uno, id } = await eligiendo('remota', {
        cita: {},
        antes: async (telefono, reunion) => {
          await poner(telefono, de(reunion, '2027-01-05'), punto('el 5'));
          await poner(telefono, de(reunion, '2027-01-12'), punto('el 12'));
        },
        enUno: async (telefono, suya) => {
          await quitarApunte(telefono.agenda, { id: suya, dia: '2027-01-05' }, 'soloEste');
          await dejarSolo(telefono, suya, '2027-01-12');
        },
        enOtro: (telefono, suya) => dejarSolo(telefono, suya, '2027-01-05'),
      });
      expect(await uno.agenda.obtener(id)).toMatchObject({ fecha: '2027-01-12' });
      expect(await loQueSeVe(uno, { id }, '2027-01-12')).toEqual(['el 12', '']);
    });

    it('si se elige que esté borrada, no vuelve', async () => {
      const { uno, otro, id } = await eligiendo('remota', {
        enUno: ({ agenda }, suya) => agenda.eliminar(suya),
        enOtro: (telefono, suya) => mover(telefono, suya, '2027-01-12', '2027-01-14'),
      });
      for (const telefono of [uno, otro]) expect(await telefono.agenda.obtener(id)).toBeNull();
    });
  });

  it('las notas que se quedaron a medias se guardan donde está ahora', async () => {
    const todo = await conReunion();
    const clave = claveDeFormulario({ id: todo.reunion.id, dia: '2027-01-12' });
    const movida = await mover(todo, todo.reunion.id, '2027-01-12', '2027-01-13');
    const suyo = buscarLoDe(clave, {
      encuentros: await todo.todos(),
      apuntes: await todo.apuntes(),
    })!;
    expect(suyo.de).toMatchObject({ apunteId: movida.id, dia: '2027-01-13' });
    await escribirNotas(todo.donde, suyo.de, nota('A medias.'));
    await acordar(todo.donde, de(todo.reunion, '2027-01-12'), {
      que: 'Pedir sillas',
      quien: '',
      paraCuando: null,
    });
    expect(await donde(todo, movida)).toEqual(['2027-01-13: ']);
    expect(await donde(todo, todo.reunion)).toEqual([]);
    const lo = deLaVez(await todo.todos(), de(movida, '2027-01-13'))!;
    expect(acuerdosDe(await todo.apuntes(), lo, HOY)).toHaveLength(1);
  });

  it('si se cierra la aplicación entre mover la cita y lo suyo, no se queda atrás', async () => {
    const todo = await conReunion();
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('a'));
    const cual = { id: todo.reunion.id, dia: '2027-01-12' };
    const movida = (await pasarA(todo.agenda, cual, '2027-01-13'))!;
    expect(await loQueSeVe(todo, movida, '2027-01-13')).toEqual(['a', '']);
    await quitarEncuentro(todo.donde, (await todo.todos())[0]!.id);
    expect(await todo.todos()).toEqual([]);
  });

  it('si ese día vuelve a haberla, lo de ese día es suyo', async () => {
    const todo = await conReunion(SUELTA);
    await mover(todo, todo.reunion.id, '2027-01-12', '2027-01-13');
    const vuelta = await mover(todo, todo.reunion.id, '2027-01-13', '2027-01-12');
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('a'));
    expect(await donde(todo, vuelta)).toEqual(['2027-01-12: a']);
    // Una de cada martes: se mueve la del 12 y después se vuelve a poner ese día.
    const serie = await conReunion();
    const movida = await mover(serie, serie.reunion.id, '2027-01-12', '2027-01-14');
    await cambiarDesde(
      serie.agenda,
      { id: serie.reunion.id, dia: '2027-01-05' },
      { ...serie.reunion, fecha: '2027-01-12' },
      'siguientes',
    );
    await poner(serie, de(serie.reunion, '2027-01-12'), punto('b'));
    expect(await donde(serie, serie.reunion)).toEqual(['2027-01-12: b']);
    expect(await loQueSeVe(serie, movida, '2027-01-14')).toEqual(['', '']);
  });

  it('en una serie que deja de repetirse, lo de cada día sigue siendo de su día', async () => {
    const { uno, otro, id } = await enDosTelefonos();
    const [antes, enOtro] = [(await uno.agenda.obtener(id))!, (await otro.agenda.obtener(id))!];
    await poner(uno, de(antes, '2027-01-05'), punto('a'));
    await poner(uno, de(antes, '2027-01-12'), punto('b'));
    const cual = { id, dia: '2027-01-05' };
    const sola = await cambiarDesde(
      uno.agenda,
      cual,
      { ...antes, fecha: '2027-01-06', repeticion: null },
      'siguientes',
    );
    expect(sola.id).toBe(id);
    await seguirALaCita(uno.donde, {
      antes,
      dia: cual.dia,
      alcance: 'siguientes',
      ahora: sola,
      hoy: HOY,
    });
    await escribirNotas(otro.donde, de(enOtro, '2027-01-19'), nota('Lo del 19.'));
    for (const telefono of [uno, otro, uno]) await telefono.motor.sincronizar();

    expect(await loQueSeVe(uno, sola, '2027-01-06')).toEqual(['a', '']);
    expect(await loQueSeVe(uno, sola, '2027-01-05')).toEqual(['a', '']);
    expect(await loQueSeVe(uno, sola, '2027-01-12')).toEqual(['b', '']);
    expect(await loQueSeVe(uno, sola, '2027-01-19')).toEqual(['', 'Lo del 19.']);
    // Y aunque ya no haya una cita ese día, lo que se escriba de allí no cambia de sitio.
    await poner(uno, de(sola, '2027-01-12'), punto('c'));
    expect(await donde(uno, sola)).toEqual(['2027-01-06: a', '2027-01-12: c b', '2027-01-19: ']);
  });

  describe('una serie que se adelantó una semana conserva el día en que empezaba', () => {
    /** De cada martes desde el 12, que ahora empieza el 5. Hay algo del 5 y algo del 12. */
    async function adelantada() {
      const todo = await conReunion({ fecha: '2027-01-12' });
      const { id } = todo.reunion;
      await cambiarla(todo, { id, dia: '2027-01-12' }, 'siguientes', { fecha: '2027-01-05' });
      await poner(todo, de(todo.reunion, '2027-01-05'), punto('el 5'));
      await poner(todo, de(todo.reunion, '2027-01-12'), punto('el 12'));
      return { todo, id };
    }

    it.each<[string, (todo: Telefono, id: string) => Promise<unknown>]>([
      [
        'se quita solo la del 12',
        ({ agenda }, id) => quitarApunte(agenda, { id, dia: '2027-01-12' }, 'soloEste'),
      ],
      [
        'deja de repetirse',
        (todo, id) =>
          cambiarla(todo, { id, dia: '2027-01-05' }, 'siguientes', { repeticion: null }),
      ],
      [
        'pasa a cada mes',
        (todo, id) =>
          cambiarla(
            todo,
            { id, dia: '2027-01-05' },
            'siguientes',
            { repeticion: { ...CADA_SEMANA, cada: 'mes' } },
            '2027-01-20',
          ),
      ],
    ])('%s: lo del 12 no se junta con lo del 5', async (_, cambiar) => {
      const { todo, id } = await adelantada();
      await cambiar(todo, id);
      expect(await loQueSeVe(todo, todo.reunion, '2027-01-05')).toEqual(['el 5', '']);
      // Ni al escribir después en la del 5, que es cuando se funden en uno.
      await cambiarPuntos(todo.donde, de(todo.reunion, '2027-01-05'), {
        antes: [punto('el 5')],
        ahora: [punto('el 5', true)],
      });
      const escritos = (await todo.todos()).map(
        ({ dia, puntos }) => `${dia}: ${puntos.map((uno) => uno.id).join(' ')}`,
      );
      expect(escritos.sort()).toEqual(['2027-01-05: el 5', '2027-01-12: el 12']);
    });

    it('y si se retrasó y volvió atrás, tampoco', async () => {
      const todo = await conReunion();
      const { id } = todo.reunion;
      await cambiarla(todo, { id, dia: '2027-01-05' }, 'siguientes', { fecha: '2027-01-12' });
      await cambiarla(todo, { id, dia: '2027-01-12' }, 'siguientes', { fecha: '2027-01-05' });
      await poner(todo, de(todo.reunion, '2027-01-12'), punto('el 12'));
      await quitarApunte(todo.agenda, { id, dia: '2027-01-12' }, 'soloEste');
      expect(await loQueSeVe(todo, todo.reunion, '2027-01-05')).toEqual(['', '']);
    });

    it('y si se pasa sola al 13, lo del 12 va con ella y no con la del 5', async () => {
      const todo = await conReunion({ fecha: '2027-01-12' });
      const { id } = todo.reunion;
      await cambiarla(todo, { id, dia: '2027-01-12' }, 'siguientes', { fecha: '2027-01-05' });
      const otro = todo.telefono('dispositivo-2');
      for (const telefono of [todo, otro]) await telefono.motor.sincronizar();
      const movida = await mover(todo, id, '2027-01-12', '2027-01-13');
      await escribirNotas(otro.donde, de(todo.reunion, '2027-01-12'), nota('Vino Rosa.'));
      for (const telefono of [todo, otro, todo]) await telefono.motor.sincronizar();
      expect(await loQueSeVe(todo, movida, '2027-01-13')).toEqual(['', 'Vino Rosa.']);
      expect(await loQueSeVe(todo, todo.reunion, '2027-01-05')).toEqual(['', '']);
    });
  });

  it('se acuerda solo de las últimas mudanzas, y olvida las que ya no lo son', async () => {
    const todo = await conReunion(SUELTA);
    let dia = '2027-01-12';
    for (let i = 0; i < MUDANZAS_QUE_SE_RECUERDAN + 5; i += 1) {
      await mover(todo, todo.reunion.id, dia, moverDia(dia, 1));
      dia = moverDia(dia, 1);
    }
    const { vieneDe } = (await todo.agenda.obtener(todo.reunion.id))!;
    expect(vieneDe).toHaveLength(MUDANZAS_QUE_SE_RECUERDAN);
    expect(vieneDe?.at(-1)).toEqual({ de: todo.reunion.id, dia: moverDia(dia, -1), a: dia });
    expect(new Set(vieneDe?.map(({ a }) => a))).toEqual(new Set([dia]));

    const otra = await conReunion(SUELTA);
    await mover(otra, otra.reunion.id, '2027-01-12', '2027-01-13');
    expect(await mover(otra, otra.reunion.id, '2027-01-13', '2027-01-12')).toMatchObject({
      vieneDe: [{ de: otra.reunion.id, dia: '2027-01-13', a: '2027-01-12' }],
    });
  });

  it('si los dos la movieron a la vez, en los dos va con la misma', async () => {
    const { uno, otro, id } = await enDosTelefonos();
    const primera = await mover(uno, id, '2027-01-12', '2027-01-13');
    const segunda = await mover(otro, id, '2027-01-12', '2027-01-14');
    for (const telefono of [uno, otro, uno, otro]) await telefono.motor.sincronizar();
    const vistas: string[][] = [];
    for (const telefono of [uno, otro]) {
      const dondeEsta = crearDondeEsta(await telefono.apuntes());
      const { apunteId, dia } = dondeEsta({ apunteId: id, dia: '2027-01-12' });
      vistas.push([apunteId, dia]);
    }
    expect(vistas[0]).toEqual(vistas[1]);
    expect([primera.id, segunda.id]).toContain(vistas[0]?.[0]);
  });
});

describe('la vez anterior', () => {
  it('es la última en que se escribió algo, y se trae lo que quedó', async () => {
    const todo = await conReunion();
    await poner(todo, de(todo.reunion, '2027-01-05'), punto('viejo'));
    await poner(todo, de(todo.reunion, '2027-01-12'), punto('a', true), punto('b'), punto('c'));
    const cual = de(todo.reunion, '2027-01-26');
    const anterior = async () => vezAnterior(await todo.todos(), await todo.apuntes(), cual)!;
    expect((await anterior()).dia).toBe('2027-01-12');

    const quedo = porTraer(await anterior(), null);
    expect(quedo.map(({ id }) => id)).toEqual(['b', 'c']);
    await traerPuntos(todo.donde, cual, quedo);
    await traerPuntos(todo.donde, cual, quedo);
    const esta = deLaVez(await todo.todos(), cual);
    expect(esta?.puntos).toEqual([punto('b'), punto('c')]);
    expect(porTraer(await anterior(), esta)).toEqual([]);
    // En la otra siguen, tal como quedaron.
    expect((await anterior()).puntos).toEqual([punto('a', true), punto('b'), punto('c')]);
  });

  it('sigue siendo la misma reunión aunque se partiera la serie o se moviera una vez', async () => {
    const todo = await conReunion();
    await poner(todo, de(todo.reunion, '2027-01-05'), punto('a'));
    const nueva = await cambiarDesde(
      todo.agenda,
      { id: todo.reunion.id, dia: '2027-01-12' },
      { ...todo.reunion, fecha: '2027-01-13' },
      'siguientes',
    );
    const suelta = await cambiarDesde(
      todo.agenda,
      { id: nueva.id, dia: '2027-01-20' },
      { ...nueva, fecha: '2027-01-21' },
      'soloEste',
    );
    const dia = async (apunte: Apunte, cual: string) =>
      vezAnterior(await todo.todos(), await todo.apuntes(), de(apunte, cual))?.dia;
    expect(await dia(nueva, '2027-01-13')).toBe('2027-01-05');
    expect(await dia(suelta, '2027-01-21')).toBe('2027-01-05');
    await poner(todo, de(suelta, '2027-01-21'), punto('b'));
    expect(await dia(nueva, '2027-01-27')).toBe('2027-01-21');
    // Al editarla no se olvida de dónde viene.
    const editada = await guardarApunte(todo.agenda, { ...suelta, titulo: 'Otra' });
    expect(editada.sigueA).toBe(nueva.id);
    expect(await dia(todo.reunion, '2027-01-05')).toBeUndefined();
  });

  it('y aunque la serie de en medio se quedara sin ninguna', async () => {
    const todo = await conReunion();
    const { id } = todo.reunion;
    await poner(todo, de(todo.reunion, '2027-01-05'), punto('a'));
    const cual = { id, dia: '2027-01-12' };
    const una = await cambiarla(todo, cual, 'siguientes', { hora: '20:00' }, '2027-01-04');
    const suSiguiente = { id: una.id, dia: '2027-01-19' };
    const otra = await cambiarla(todo, suSiguiente, 'siguientes', { hora: '21:00' }, '2027-01-04');
    await mover(todo, una.id, '2027-01-12', '2027-01-13');
    expect(await todo.agenda.obtener(una.id)).toBeNull();
    const anterior = vezAnterior(await todo.todos(), await todo.apuntes(), de(otra, '2027-01-19'));
    expect(anterior?.dia).toBe('2027-01-05');
  });
});

describe('los acuerdos', () => {
  it('son tareas, y el encuentro está aunque no se haya escrito nada más', async () => {
    const todo = await conReunion();
    const cual = de(todo.reunion, '2027-01-05');
    await expect(
      acordar(todo.donde, cual, { que: ' ', quien: '', paraCuando: null }),
    ).rejects.toMatchObject({ claveMensaje: 'agenda.errores.sinTitulo' });
    expect(await todo.todos()).toEqual([]);

    const suyo = await acordar(todo.donde, cual, {
      que: 'Pedir presupuesto',
      quien: 'Marta',
      paraCuando: '2027-01-08',
    });
    await acordar(todo.donde, cual, { que: 'Hacer la lista', quien: '', paraCuando: null });
    const lo = deLaVez(await todo.todos(), cual)!;
    expect(suyo).toMatchObject({
      clase: 'tarea',
      fecha: '2027-01-08',
      encargadaA: 'Marta',
      acuerdoDe: lo.ids[0],
    });
    expect(
      acuerdosDe(await todo.apuntes(), lo, HOY)
        .map(({ apunte }) => apunte.titulo)
        .sort(),
    ).toEqual(['Hacer la lista', 'Pedir presupuesto']);

    // Con acuerdos, quitar el último punto no lo quita a él.
    await poner(todo, cual, punto('a'));
    await cambiarPuntos(todo.donde, cual, { antes: [punto('a')], ahora: [] });
    expect(await todo.todos()).toHaveLength(1);
  });
});

describe('una charla que no estaba apuntada', () => {
  it('se guarda, se corrige y se quita; dos del mismo día son dos', async () => {
    const todo = await conReunion();
    const id = await guardarCharla(
      todo.donde,
      { dia: HOY, personas: [' Marta ', 'Marta', ''], notas: nota(' Su viaje. ') },
      HOY,
    );
    await guardarCharla(todo.donde, { dia: HOY, personas: ['Rosa'], notas: nota('') }, HOY);
    expect(await todo.todos()).toHaveLength(2);
    expect(conSuId(await todo.todos(), id)).toMatchObject({
      ids: [id],
      apunteId: '',
      dia: HOY,
      personas: ['Marta'],
      notas: 'Su viaje.',
    });
    expect(porTratarDeCadaVez(await todo.todos()).size).toBe(0);

    await guardarCharla(
      todo.donde,
      {
        era: { id, dia: HOY, personas: ['Marta'] },
        dia: '2027-01-11',
        personas: ['Marta'],
        notas: { antes: 'Su viaje.', ahora: '' },
      },
      HOY,
    );
    expect(conSuId(await todo.todos(), id)).toMatchObject({ dia: '2027-01-11', notas: '' });
    await quitarEncuentro(todo.donde, id);
    expect(conSuId(await todo.todos(), id)).toBeNull();
    expect(await todo.todos()).toHaveLength(1);
  });

  describe('si mientras se corregía cambió en otro teléfono', () => {
    const abierta = { dia: HOY, personas: ['Marta'], notas: nota('Su viaje.') };

    /** Se abre, llega el cambio de otro sitio, y se guarda lo que se había escrito. */
    async function corregir(
      loDeOtro: Partial<Omit<Charla, 'notas'>> & { readonly notas?: string },
      loDeAqui: typeof loDeOtro,
    ) {
      const todo = montarReuniones();
      const id = await guardarCharla(todo.donde, abierta, HOY);
      const marca = await leerMarca(todo.almacen, 'encounters', id);
      const con = ({ notas = 'Su viaje.', ...mas }: typeof loDeOtro) => ({
        dia: HOY,
        personas: ['Marta'],
        ...mas,
        era: { id, dia: HOY, personas: ['Marta'] },
        notas: { antes: 'Su viaje.', ahora: notas },
      });
      await guardarCharla(todo.donde, con(loDeOtro), HOY);
      await guardarCharla(todo.donde, { ...con(loDeAqui), marca }, HOY);
      return {
        queda: conSuId(await todo.todos(), id),
        preguntas: (await todo.motor.conflictosPendientes()).length,
      };
    }

    it('se queda lo de los dos, sin preguntar nada', async () => {
      const { queda, preguntas } = await corregir(
        { dia: '2027-01-11', personas: ['Marta', 'Rosa'], notas: 'Vuelve el lunes.' },
        { personas: ['Marta', 'Luis'], notas: 'Va con su hija.' },
      );
      expect(queda).toMatchObject({
        dia: '2027-01-11',
        personas: ['Marta', 'Luis', 'Rosa'],
        notas: 'Vuelve el lunes.\n\nVa con su hija.',
      });
      expect(preguntas).toBe(0);
    });

    it('a quien se quitó no se la devuelve, y sin nadie no se queda', async () => {
      const quitada = await corregir({ personas: ['Rosa'] }, { notas: 'Otra cosa.' });
      expect(quitada.queda).toMatchObject({ personas: ['Rosa'], notas: 'Otra cosa.' });
      const cruzada = await corregir({ personas: ['Rosa'] }, { personas: ['Luis'] });
      expect(cruzada.queda?.personas).toEqual(['Luis', 'Rosa']);
    });

    it('si entre los dos son más de las que caben, se dice y no se pierde ninguna', async () => {
      const nombres = (de: string, cuantos: number): string[] =>
        Array.from({ length: cuantos }, (_, i) => `${de} ${i}`);
      const quedan = { personas: ['Marta', ...nombres('Allí', 30)] };
      const todo = montarReuniones();
      const charla = { dia: HOY, notas: nota('Su viaje.') };
      const id = await guardarCharla(todo.donde, { ...charla, personas: ['Marta'] }, HOY);
      const era = { id, dia: HOY, personas: ['Marta'] };
      await guardarCharla(todo.donde, { ...charla, ...quedan, era }, HOY);
      const personas = ['Marta', ...nombres('Aquí', 30)];
      await expect(guardarCharla(todo.donde, { ...charla, personas, era }, HOY)).rejects.toThrow(
        'ENCUENTRO_INVALIDO',
      );
      expect(await todo.todos()).toMatchObject([quedan]);
    });

    it('con dos días distintos se pregunta cuál', async () => {
      const { preguntas } = await corregir({ dia: '2027-01-11' }, { dia: '2027-01-10' });
      expect(preguntas).toBe(1);
      expect((await corregir({ dia: '2027-01-11' }, { dia: '2027-01-11' })).preguntas).toBe(0);
    });
  });

  it('necesita con quién, y no puede ser de mañana', async () => {
    const { donde: sitio, todos } = montarReuniones();
    const charla = { dia: HOY, personas: ['Marta'], notas: nota('') };
    for (const [cambio, clave] of [
      [{ personas: [' '] }, 'sinPersonas'],
      [{ personas: ['a'.repeat(121)] }, 'nombreLargo'],
      [{ personas: Array.from({ length: 51 }, (_, i) => `Persona ${i}`) }, 'muchasPersonas'],
      [{ dia: '2027-01-13' }, 'charlaFutura'],
    ] as const) {
      await expect(guardarCharla(sitio, { ...charla, ...cambio }, HOY)).rejects.toMatchObject({
        claveMensaje: `agenda.errores.${clave}`,
      });
    }
    expect(await todos()).toEqual([]);
  });
});
