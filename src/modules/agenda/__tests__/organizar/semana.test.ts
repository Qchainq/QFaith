import { moverDia } from '@shared/i18n/calendario';

import { SIN_ORGANIZAR } from '../../models/apunte';
import {
  loQueSePide,
  proponerSemana,
  seHaContestado,
  semanaEnBlanco,
  SIN_CUANDO,
  type FormularioSemana,
  type ParaPonerla,
} from '../../use-cases/organizar/formularioSemana';
import {
  enSuDia,
  otrasHoras,
  planificar,
  type Ajustes,
  type PorPoner,
} from '../../use-cases/organizar/planificar';
import {
  apunte,
  dondeCon,
  DOMINGO,
  horarioCon,
  JUEVES,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
  SABADO,
  VIERNES,
} from './deEjemplo';

const jornadas = Array.from({ length: 7 }, () => ({ desde: '08:00', hasta: '22:00' }));
const TODOS = [LUNES, MARTES, MIERCOLES, JUEVES, VIERNES, SABADO, DOMINGO];

const EN_BLANCO: PorPoner['borrador'] = {
  ...SIN_ORGANIZAR,
  clase: 'cita',
  titulo: 'Algo',
  lugar: '',
  personas: [],
  notas: '',
  aviso: null,
  acuerdoDe: '',
  encargadaA: '',
};
const una = (
  clave: string,
  { borrador, ...cambios }: Partial<Omit<PorPoner, 'borrador'>> & { borrador?: object } = {},
): PorPoner => ({
  clave,
  de: 'persona',
  borrador: { ...EN_BLANCO, titulo: clave, ...borrador },
  minutos: 60,
  dias: TODOS,
  ...cambios,
});
const tarea = (clave: string, cambios: Parameters<typeof una>[1] = {}): PorPoner =>
  una(clave, {
    de: 'pendiente',
    sinHora: true,
    ...cambios,
    borrador: { clase: 'tarea', lleva: cambios.minutos ?? 60, ...cambios.borrador },
  });

const cuando = ({ propuestas }: ReturnType<typeof planificar>) =>
  Object.fromEntries(
    propuestas.map(({ clave, dias, borrador: { hora, horaFin } }) => [
      clave,
      [dias.join(' '), hora, horaFin],
    ]),
  );

describe('poner cada cosa en su sitio', () => {
  it('lo que tiene hora va a su hora; lo demás, alrededor', () => {
    const plan = planificar(dondeCon([], { jornadas }), [
      una('visita', { dias: [LUNES] }),
      una('dentista', { de: 'compromiso', dias: [LUNES], hora: '08:00' }),
    ]);
    expect(cuando(plan)).toEqual({
      dentista: [LUNES, '08:00', '09:00'],
      visita: [LUNES, '09:00', '10:00'],
    });
    expect(plan.sinSitio).toEqual([]);
  });

  it('busca antes sitio para Dios y para la familia que para lo demás', () => {
    const corto = Array.from({ length: 7 }, () => ({ desde: '08:00', hasta: '09:00' }));
    const plan = planificar(dondeCon([], { jornadas: corto }), [
      una('visita', { dias: [LUNES] }),
      una('estudio', { de: 'ensenanza', dias: [LUNES] }),
      una('familia', { de: 'familia', dias: [LUNES], hora: '08:00' }),
      una('oracion', { de: 'dios', dias: [LUNES] }),
    ]);
    expect(Object.keys(cuando(plan))).toEqual(['oracion', 'familia']);
    expect(plan.sinSitio.map(({ clave }) => clave)).toEqual(['estudio', 'visita']);
  });

  it('en su momento, aunque sea otro día', () => {
    const ocupada = renglon({ hora: '13:00', horaFin: '19:00' });
    const plan = planificar(dondeCon([ocupada], { jornadas }), [
      una('visita', { momento: 'tarde', dias: [LUNES, MARTES] }),
    ]);
    expect(cuando(plan)).toEqual({ visita: [MARTES, '13:00', '14:00'] });
  });

  it('una persona cada día, y nunca más de dos el mismo', () => {
    const enDos = (...claves: readonly string[]) =>
      planificar(
        dondeCon([], { jornadas }),
        claves.map((clave) => una(clave, { dias: [LUNES, MARTES] })),
      );
    expect(enDos('a', 'b').propuestas.map(({ dias }) => dias)).toEqual([[LUNES], [MARTES]]);
    const cinco = enDos('a', 'b', 'c', 'd', 'e');
    expect(cinco.propuestas.map(({ dias: [dia] }) => dia)).toEqual([LUNES, LUNES, MARTES, MARTES]);
    expect(cinco.sinSitio).toHaveLength(1);
  });

  it('cerca de la hora que le va, contando con el camino', () => {
    const plan = planificar(
      dondeCon([renglon({ hora: '17:00', horaFin: '18:30' })], { jornadas }),
      [
        una('sola', { dias: [MARTES], cerca: 17 * 60 }),
        una('conCamino', { dias: [LUNES], cerca: 17 * 60, borrador: { traslado: 30 } }),
      ],
    );
    expect(cuando(plan)).toEqual({
      sola: [MARTES, '17:00', '18:00'],
      conCamino: [LUNES, '15:30', '16:30'],
    });
  });

  it('cuenta el camino de ida y el de vuelta', () => {
    const plan = planificar(
      dondeCon([renglon({ hora: '09:00', horaFin: '21:00' })], { jornadas }),
      [una('visita', { dias: [LUNES, MARTES], borrador: { traslado: 30 } })],
    );
    expect(cuando(plan)).toEqual({ visita: [MARTES, '08:30', '09:30'] });
  });

  it('lo de varios días va a la misma hora, y es una sola cosa', () => {
    const plan = planificar(
      dondeCon([renglon({ dia: MARTES, hora: '07:30', horaFin: '09:00' })], { jornadas }),
      [
        una('oracion', {
          de: 'dios',
          momento: 'manana',
          minutos: 30,
          dias: [MARTES, LUNES],
          aLaVez: { cadaSemana: false, hasta: DOMINGO },
        }),
        una('familia', {
          de: 'familia',
          dias: [VIERNES],
          aLaVez: { cadaSemana: true, hasta: DOMINGO },
        }),
      ],
    );
    expect(plan.propuestas).toHaveLength(2);
    expect(plan.propuestas[0]).toMatchObject({
      clave: 'oracion',
      dias: [LUNES, MARTES],
      borrador: {
        fecha: LUNES,
        hora: '07:00',
        horaFin: '07:30',
        repeticion: { cada: 'semana', dias: [1, 2], hasta: DOMINGO },
      },
    });
    expect(plan.propuestas[1]?.borrador.repeticion).toMatchObject({ dias: [5], hasta: null });
    expect(enSuDia(plan, MARTES).map(({ clave }) => clave)).toEqual(['oracion']);
  });

  it('una vez no se repite', () => {
    const plan = planificar(dondeCon([], { jornadas }), [
      una('x', { de: 'dios', dias: [LUNES], aLaVez: { cadaSemana: false, hasta: DOMINGO } }),
    ]);
    expect(plan.propuestas[0]?.borrador.repeticion).toBeNull();
  });

  it('con la hora dicha va ahí aunque choque, y lo dice', () => {
    const plan = planificar(
      dondeCon([renglon({ titulo: 'Dentista', hora: '10:00', horaFin: '11:00' })], { jornadas }),
      [una('visita', { dias: [LUNES], hora: '10:30' })],
    );
    expect(cuando(plan)).toEqual({ visita: [LUNES, '10:30', '11:30'] });
    expect(plan.propuestas[0]?.choques).toMatchObject([
      { clase: 'encima', uno: { titulo: 'Dentista' }, minutos: 30 },
    ]);
  });

  it('algo de todo el día no ocupa', () => {
    const plan = planificar(dondeCon([], { jornadas }), [
      una('ayuno', { de: 'compromiso', dias: [MARTES], hora: null }),
    ]);
    expect(cuando(plan)).toEqual({ ayuno: [MARTES, null, null] });
  });
});

describe('las cosas por hacer', () => {
  it('lo urgente, cuanto antes; lo demás se reparte', () => {
    const plan = planificar(dondeCon([], { jornadas }), [
      tarea('a'),
      tarea('b', { borrador: { prioridad: 'urgente' } }),
      tarea('c'),
    ]);
    expect(cuando(plan)).toEqual({
      a: [MARTES, null, null],
      b: [LUNES, null, null],
      c: [MIERCOLES, null, null],
    });
  });

  it('no llena el día: deja sitio a lo que surja', () => {
    const plan = planificar(dondeCon([], { jornadas }), [
      tarea('grande', { minutos: 480, dias: [LUNES] }),
      tarea('otra', { minutos: 120, dias: [LUNES] }),
    ]);
    expect(Object.keys(cuando(plan))).toEqual(['grande']);
    expect(plan.sinSitio.map(({ clave }) => clave)).toEqual(['otra']);
  });

  it('la que espera a otra no va antes que ella', () => {
    const plan = planificar(dondeCon([], { jornadas }), [
      tarea('despues', { despuesDe: ['antes'], borrador: { prioridad: 'urgente' } }),
      tarea('antes', { dias: [JUEVES, VIERNES] }),
    ]);
    expect(plan.propuestas.map(({ clave, dias }) => [clave, ...dias])).toEqual([
      ['antes', JUEVES],
      ['despues', JUEVES],
    ]);
    // Dos que se esperen no pueden existir, pero si llegan no se queda dando vueltas.
    expect(
      planificar(dondeCon([], { jornadas }), [
        tarea('a', { despuesDe: ['b'] }),
        tarea('b', { despuesDe: ['a'] }),
      ]).propuestas,
    ).toHaveLength(2);
  });

  it('la que ya estaba deja su día anterior, y conserva su hora', () => {
    const antes = renglon({ de: 'tarea', id: 'banco', dia: LUNES, hora: '09:00', hecho: false });
    const plan = planificar(dondeCon([antes], { jornadas, hoy: LUNES }), [
      tarea('banco', { borrador: { id: 'banco' }, dias: [MARTES], suHora: '09:00' }),
    ]);
    expect(plan.dias.get(LUNES)).toEqual([]);
    expect(plan.dias.get(MARTES)).toMatchObject([{ id: 'banco', hora: '09:00' }]);
    expect(plan.propuestas[0]?.borrador).toMatchObject({ id: 'banco', hora: '09:00' });
  });

  it('aparta un rato los días en que hay bastante que hacer', () => {
    const cosas = [tarea('a', { dias: [LUNES] }), tarea('b', { dias: [MARTES], minutos: 20 })];
    const plan = planificar(dondeCon([], { jornadas }), cosas, { ratoDePendientes: 'Pendientes' });
    expect(cuando(plan)[`rato:${LUNES}`]).toEqual([LUNES, '08:00', '09:00']);
    expect(cuando(plan)[`rato:${MARTES}`]).toBeUndefined();
    expect(
      cuando(
        planificar(dondeCon([], { jornadas }), cosas, {
          ratoDePendientes: 'Pendientes',
          ajustes: { [`rato:${LUNES}`]: { hora: '20:00' } },
        }),
      )[`rato:${LUNES}`],
    ).toEqual([LUNES, '20:00', '21:00']);
    expect(planificar(dondeCon([], { jornadas }), cosas).propuestas).toHaveLength(2);
  });
});

describe('lo de varios días a la misma hora, si hoy ya ha pasado', () => {
  const orar = (dias: readonly string[], cadaSemana: boolean, hora?: string) =>
    una('orar', {
      de: 'dios',
      dias,
      momento: 'manana',
      ...(hora === undefined ? {} : { hora }),
      aLaVez: { cadaSemana, hasta: DOMINGO, cuales: dias.map((dia) => TODOS.indexOf(dia) + 1) },
    });
  const alasDiez = { ...dondeCon([], { jornadas }), cuando: { hoy: LUNES, ahora: 10 * 60 } };

  it('empieza por el siguiente', () => {
    const plan = planificar(alasDiez, [orar([LUNES, MARTES, JUEVES], false, '07:00')]);
    expect(cuando(plan)).toEqual({ orar: [`${MARTES} ${JUEVES}`, '07:00', '08:00'] });
    expect(plan.propuestas[0]?.borrador).toMatchObject({
      fecha: MARTES,
      repeticion: { dias: [2, 4], hasta: DOMINGO },
    });
  });

  it('y si es de todas las semanas, por la que viene', () => {
    const plan = planificar(alasDiez, [orar([LUNES], true, '07:00')]);
    expect(plan.propuestas[0]?.borrador).toMatchObject({
      fecha: moverDia(LUNES, 7),
      hora: '07:00',
      repeticion: { dias: [1], hasta: null },
    });
  });

  it('solo hoy y a una hora dicha, se queda en ella', () => {
    const plan = planificar(alasDiez, [orar([LUNES], false, '07:00')]);
    expect(cuando(plan)).toEqual({ orar: [LUNES, '07:00', '08:00'] });
  });
});

describe('ajustar la propuesta', () => {
  const cosas = [una('a', { dias: [LUNES] }), una('b', { dias: [LUNES] })];

  it('el día que se elige a mano vale, aunque esté lleno o sea el de descanso', () => {
    const plan = planificar(
      dondeCon([], { jornadas, descanso: 6 }),
      [
        ...['a', 'b'].map((clave) => una(clave, { dias: [LUNES] })),
        una('c'),
        una('d'),
        tarea('grande', { minutos: 700, dias: [LUNES] }),
      ],
      { ajustes: { c: { dia: LUNES }, d: { dia: SABADO }, grande: { dia: LUNES } } },
    );
    expect(cuando(plan)).toMatchObject({
      c: [LUNES, '10:00', '11:00'],
      d: [SABADO, '08:00', '09:00'],
      grande: [LUNES, null, null],
    });
  });

  it('lo que se quita se puede volver a poner', () => {
    const antes = renglon({ de: 'tarea', id: 'banco', dia: MARTES, hecho: false });
    const plan = planificar(
      dondeCon([antes], { jornadas }),
      [una('a'), tarea('banco', { borrador: { id: 'banco' } }), tarea('pan')],
      {
        ajustes: {
          a: { quitada: true },
          banco: { quitada: true },
          [`rato:${LUNES}`]: { quitada: true },
        },
        ratoDePendientes: 'Pendientes',
      },
    );
    expect(plan.quitadas.map(({ clave }) => clave)).toEqual(['a', 'banco', `rato:${LUNES}`]);
    expect(plan.propuestas.map(({ clave }) => clave)).toEqual(['pan']);
    // La que ya tenía día se queda en él.
    expect(plan.dias.get(MARTES)).toEqual([antes]);
  });

  it('lo que no cabe, o se quita, no se confunde con lo que tiene sitio', () => {
    const plan = planificar(
      dondeCon([], { jornadas }),
      [una('sin', { dias: [] }), tarea('t', { dias: [] }), una('no')],
      { ajustes: { no: { quitada: true } } },
    );
    expect([...plan.sinSitio, ...plan.quitadas].map(({ clave }) => clave)).toEqual([
      'sin',
      't',
      'no',
    ]);
    for (const suya of [...plan.sinSitio, ...plan.quitadas])
      expect(suya).not.toHaveProperty('dias');
  });

  it('dice a qué otras horas cabría, una de cada momento', () => {
    const donde = dondeCon([renglon({ hora: '08:00', horaFin: '14:00' })], { jornadas });
    const plan = planificar(donde, [una('a', { dias: [LUNES] })]);
    const { borrador } = una('a');
    const suya = { clave: 'a', de: 'persona', borrador, minutos: 60 } as const;
    // La suya cuenta como libre: es donde está.
    expect(otrasHoras(donde, plan, suya, LUNES)).toEqual(['14:00', '19:00']);
    expect(otrasHoras(donde, plan, suya, MARTES)).toEqual(['08:00', '13:00', '19:00']);
    // Y si se quiere a una, esa o la que más se le acerque.
    expect(otrasHoras(donde, plan, suya, LUNES, '17:00')).toEqual(['17:00', '19:00']);
    expect(otrasHoras(donde, plan, suya, LUNES, '13:30')).toEqual(['14:00', '19:00']);
    expect(otrasHoras(donde, plan, suya, LUNES, '10:00')).toEqual(['14:00', '19:00']);
  });

  it('se quita, se cambia de día y de hora, y lo demás se acomoda', () => {
    const con = (ajustes: Ajustes) =>
      cuando(planificar(dondeCon([], { jornadas }), cosas, { ajustes }));
    expect(con({ a: { quitada: true } })).toEqual({ b: [LUNES, '08:00', '09:00'] });
    expect(con({ a: { dia: VIERNES } })).toEqual({
      a: [VIERNES, '08:00', '09:00'],
      b: [LUNES, '08:00', '09:00'],
    });
    expect(con({ b: { hora: '08:00' } })).toEqual({
      a: [LUNES, '09:00', '10:00'],
      b: [LUNES, '08:00', '09:00'],
    });
  });

  it('con lo mismo sale lo mismo', () => {
    const donde = dondeCon([renglon({ hora: '09:00' })], { jornadas });
    expect(planificar(donde, cosas)).toEqual(planificar(donde, cosas));
  });
});

const SIN_ID = { id: '', titulo: '', fecha: null };
const PENDIENTE: FormularioSemana['pendientes'][number] = {
  ...SIN_CUANDO,
  clave: 'x',
  id: '',
  titulo: 'Algo',
  minutos: 30,
  prioridad: 'normal',
  personas: [],
};

describe('lo que se contesta', () => {
  const horario = horarioCon({ jornadas });
  const paraPonerla = (cambios: Partial<ParaPonerla> = {}): ParaPonerla => ({
    donde: dondeCon([], { jornadas }),
    apuntes: [],
    predicaciones: [],
    horario,
    titulos: {
      oracion: 'Orar',
      estudio: 'Estudiar',
      familia: 'Con mi familia',
      pendientes: 'Pendientes',
      acompanar: (como, nombre) => `${como} ${nombre}`,
      preparar: (titulo) => `Preparar ${titulo}`,
    },
    ...cambios,
  });
  const contestado = (cambios: Partial<FormularioSemana>): FormularioSemana => ({
    ...semanaEnBlanco(LUNES, 'vez', horario),
    ...cambios,
  });

  it('sin contestar nada no hay nada que poner', () => {
    expect(seHaContestado(contestado({}))).toBe(false);
    expect(loQueSePide(contestado({}), paraPonerla())).toEqual([]);
    expect(
      seHaContestado(
        contestado({ oracion: { dias: [1], hora: '', momento: 'manana', minutos: 30 } }),
      ),
    ).toBe(true);
  });

  it('cada pregunta pone lo suyo', () => {
    const pedido = loQueSePide(
      contestado({
        compromisos: [
          {
            ...SIN_CUANDO,
            id: 'c1',
            clase: 'cita',
            titulo: 'Dentista',
            dia: MARTES,
            hora: '10:00',
            personas: ['Ana'],
            ...SIN_ORGANIZAR,
            ambito: 'personal',
          },
        ],
        personas: [
          { clave: 'p1', nombre: 'Marta', como: 'visita' },
          { clave: 'p2', nombre: 'Luz', como: 'llamada' },
        ],
        oracion: { dias: [1, 3], hora: '06:30', momento: 'manana', minutos: 30 },
        familia: [{ clave: 'f1', dia: 5, momento: 'noche', minutos: 180 }],
      }),
      paraPonerla(),
    );
    expect(pedido.map(({ clave, borrador: { clase, titulo } }) => [clave, clase, titulo])).toEqual([
      ['compromiso:c1', 'cita', 'Dentista'],
      ['dios:oracion', 'cita', 'Orar'],
      ['familia:f1', 'cita', 'Con mi familia'],
      ['persona:p1', 'cita', 'visita Marta'],
      ['persona:p2', 'tarea', 'llamada Luz'],
    ]);
    const plan = planificar(paraPonerla().donde, pedido);
    expect(cuando(plan)).toEqual({
      'dios:oracion': [`${LUNES} ${MIERCOLES}`, '06:30', '07:00'],
      'compromiso:c1': [MARTES, '10:00', '11:00'],
      'familia:f1': [VIERNES, '19:00', '22:00'],
      'persona:p1': [LUNES, '17:00', '18:00'],
      'persona:p2': [expect.any(String), null, null],
    });
  });

  it('aparta los ratos de la enseñanza antes de su día', () => {
    const pedido = loQueSePide(
      contestado({
        ensenanzas: [
          { ...SIN_ID, clave: 'p', id: 'p', minutos: 120 },
          { ...SIN_ID, clave: 'borrada', id: 'borrada', minutos: 60 },
        ],
      }),
      paraPonerla({ predicaciones: [{ id: 'p', titulo: 'El hijo', fecha: VIERNES }] }),
    );
    expect(pedido).toHaveLength(2);
    expect(pedido[0]).toMatchObject({
      clave: 'ensenanza:p:1',
      borrador: { titulo: 'Preparar El hijo', bloque: 'preparacion', preparaA: 'p' },
    });
    for (const { dias } of pedido) expect(dias.every((dia) => dia < VIERNES)).toBe(true);
  });

  it('las cosas por hacer dejan libre el domingo, si caben antes', () => {
    const cuandoVa = (descansa: readonly number[]) => {
      const suyas = jornadas.map((jornada, i) => (descansa.includes(i + 1) ? null : jornada));
      return proponerSemana(
        contestado({ pendientes: [{ ...PENDIENTE, minutos: 120 }] }),
        paraPonerla({ donde: dondeCon([], { jornadas: suyas }) }),
      ).propuestas.find(({ clave }) => clave === 'pendiente:x')?.dias;
    };
    expect(cuandoVa([])).toEqual([LUNES]);
    expect(cuandoVa([1, 2, 3, 4, 5, 6])).toEqual([DOMINGO]);
  });

  it('para preparar deja libre el domingo, si hay otro sitio', () => {
    const diasDe = (minutos: number, hoy = LUNES) =>
      proponerSemana(
        contestado({ ensenanzas: [{ ...SIN_ID, clave: 'x', titulo: 'Los jóvenes', minutos }] }),
        paraPonerla({ donde: dondeCon([], { jornadas, hoy, ahora: 8 * 60 }) }),
      ).propuestas.map(({ dias: [dia] }) => dia);
    expect(diasDe(60)).toEqual([SABADO]);
    expect(diasDe(240)).toHaveLength(4);
    expect(diasDe(240)).not.toContain(DOMINGO);
    expect(diasDe(60, DOMINGO)).toEqual([DOMINGO]);
  });

  it('a quien cumple años se le llama ese día, aunque sea el de descanso', () => {
    const cumple = renglon({ de: 'cumple', id: 'p', titulo: 'Luz', dia: JUEVES, hora: null });
    const suyo = (como: 'llamada' | 'cafe') =>
      proponerSemana(
        contestado({ descanso: 4, personas: [{ clave: 'p', nombre: 'Luz', como }] }),
        paraPonerla({ donde: dondeCon([cumple], { jornadas }) }),
      ).propuestas.map(({ dias, borrador }) => [...dias, borrador.hora]);
    expect(suyo('llamada')).toEqual([[JUEVES, null]]);
    // Para ir a verle, el descanso se respeta.
    expect(suyo('cafe')).toEqual([[LUNES, '17:00']]);
  });

  it('una tarea que ya estaba solo cambia de día, y nunca a más tarde de lo que era', () => {
    const banco = apunte({
      id: 'banco',
      titulo: 'Ir al banco',
      fecha: MIERCOLES,
      hora: '12:00',
      notas: 'Llevar el recibo',
    });
    const [pedida] = loQueSePide(
      contestado({
        pendientes: [
          { ...PENDIENTE, id: 'banco', titulo: 'otro', minutos: 45, prioridad: 'urgente' },
        ],
      }),
      paraPonerla({ apuntes: [banco] }),
    );
    expect(pedida).toMatchObject({
      dias: [LUNES, MARTES, MIERCOLES],
      suHora: '12:00',
      borrador: {
        id: 'banco',
        titulo: 'Ir al banco',
        notas: 'Llevar el recibo',
        lleva: 45,
        prioridad: 'urgente',
      },
    });
  });

  it('el día de descanso no se le pone nada, salvo lo que se pide para ese día', () => {
    const pedido = loQueSePide(
      contestado({
        descanso: 6,
        personas: [{ clave: 'p', nombre: 'Luz', como: 'mensaje' }],
        pendientes: [{ ...PENDIENTE, clave: 't', titulo: 'Pan' }],
        familia: [{ clave: 'f', dia: 6, momento: 'tarde', minutos: 120 }],
      }),
      paraPonerla(),
    );
    const de = (clave: string) => pedido.find((uno) => uno.clave === clave)?.dias;
    expect(de('persona:p')).not.toContain(SABADO);
    expect(de('pendiente:t')).not.toContain(SABADO);
    expect(de('familia:f')).toEqual([SABADO]);
  });

  it('para la familia y para Dios hay sitio en el día de descanso y fuera de la jornada', () => {
    const corto = Array.from({ length: 7 }, (_, i) =>
      i === 6 ? null : { desde: '09:00', hasta: '18:00' },
    );
    const plan = proponerSemana(
      contestado({
        descanso: 6,
        oracion: { dias: [1, 6], hora: '', momento: 'manana', minutos: 60 },
        familia: [
          { clave: 'f', dia: 6, momento: 'noche', minutos: 180 },
          { clave: 'g', dia: 7, momento: 'tarde', minutos: 120 },
        ],
        personas: [{ clave: 'p', nombre: 'Luz', como: 'cafe' }],
      }),
      paraPonerla({ donde: dondeCon([], { jornadas: corto, descanso: 1 }) }),
    );
    expect(cuando(plan)).toEqual({
      'dios:oracion': [`${LUNES} ${SABADO}`, '08:00', '09:00'],
      'familia:f': [SABADO, '19:00', '22:00'],
      'familia:g': [DOMINGO, '13:00', '15:00'],
      // El descanso que vale es el que se ha dicho ahora: el lunes ya no lo es.
      'persona:p': [LUNES, '17:00', '18:00'],
    });
    expect(plan.sinSitio).toEqual([]);
  });

  const compromiso: FormularioSemana['compromisos'][number] = {
    ...SIN_CUANDO,
    ...SIN_ORGANIZAR,
    id: 'c',
    clase: 'cita',
    titulo: 'Retiro',
    personas: [],
  };

  it('lo que dura varios días se ve en todos y se guarda como se dijo', () => {
    const plan = proponerSemana(
      contestado({
        compromisos: [
          { ...compromiso, dia: VIERNES, fechaFin: DOMINGO, hora: '18:00', horaFin: '14:00' },
        ],
        ajustes: { 'compromiso:c': { dia: LUNES, hora: '19:00' } },
      }),
      paraPonerla(),
    );
    expect(plan.propuestas).toMatchObject([
      {
        seMueve: false,
        dias: [VIERNES, SABADO, DOMINGO],
        // La hora se cambia; el día, donde se vea entero.
        borrador: { fecha: VIERNES, fechaFin: DOMINGO, hora: '19:00', horaFin: '14:00' },
      },
    ]);
    expect([VIERNES, SABADO, DOMINGO].map((dia) => plan.dias.get(dia))).toMatchObject([
      [{ dia: VIERNES, hora: '19:00', horaFin: null, tramo: { cual: 1, de: 3 } }],
      [{ dia: VIERNES, hora: null, horaFin: null, tramo: { cual: 2, de: 3 } }],
      [{ dia: VIERNES, hora: null, horaFin: '14:00', tramo: { cual: 3, de: 3 } }],
    ]);
  });

  it('lo que se repite se ve los días que cae esa semana', () => {
    const repeticion = {
      cada: 'semana',
      intervalo: 1,
      dias: [2, 4],
      orden: null,
      hasta: null,
    } as const;
    const plan = proponerSemana(
      contestado({
        compromisos: [
          {
            ...compromiso,
            dia: MARTES,
            hora: '19:00',
            repeticion: { ...repeticion, dias: [2, 4] },
          },
          // Empieza dentro de un mes: esta semana no cae, y se apunta igual.
          { ...compromiso, id: 'd', dia: '2027-02-02', repeticion: { ...repeticion, dias: [2] } },
        ],
      }),
      paraPonerla(),
    );
    expect(plan.propuestas).toMatchObject([
      {
        clave: 'compromiso:c',
        dias: [MARTES, JUEVES],
        borrador: { fecha: MARTES, repeticion, hora: '19:00', horaFin: '20:00' },
      },
      { clave: 'compromiso:d', dias: ['2027-02-02'], borrador: { hora: null, horaFin: null } },
    ]);
  });

  it('una vigilia acaba de madrugada', () => {
    const plan = proponerSemana(
      contestado({
        compromisos: [{ ...compromiso, dia: VIERNES, hora: '22:00', horaFin: '02:00' }],
      }),
      paraPonerla(),
    );
    expect(plan.propuestas[0]?.borrador).toMatchObject({ hora: '22:00', horaFin: '02:00' });
  });

  it('al que no se le dice día se le busca sitio', () => {
    const plan = proponerSemana(
      contestado({
        compromisos: [
          compromiso,
          { ...compromiso, id: 't', clase: 'tarea', titulo: 'Recoger el traje' },
        ],
        pendientes: [
          { ...PENDIENTE, clave: 'j', dia: JUEVES, hora: '10:00', personas: ['Luz'] },
          { ...PENDIENTE, clave: 'k' },
        ],
      }),
      paraPonerla(),
    );
    expect(cuando(plan)).toMatchObject({
      'compromiso:c': [LUNES, '08:00', '09:00'],
      'compromiso:t': [expect.any(String), null, null],
      'pendiente:j': [JUEVES, '10:00', null],
      'pendiente:k': [expect.any(String), null, null],
    });
    expect(plan.propuestas.find(({ clave }) => clave === 'pendiente:j')?.borrador).toMatchObject({
      personas: ['Luz'],
      aviso: 0,
    });
  });

  it('todas las semanas son todos los días que se dijo, aunque en esta alguno haya pasado', () => {
    const plan = proponerSemana(
      contestado({
        oracion: { dias: [1, 3, 5], hora: '7', momento: 'manana', minutos: 30 },
        diosCadaSemana: true,
        familia: [{ clave: 'f', dia: 1, momento: 'noche', minutos: 60 }],
        familiaCadaSemana: true,
      }),
      paraPonerla({ donde: dondeCon([], { jornadas, hoy: MARTES }) }),
    );
    expect(plan.propuestas).toMatchObject([
      {
        clave: 'dios:oracion',
        dias: [MIERCOLES, VIERNES],
        borrador: { fecha: MIERCOLES, hora: '07:00', repeticion: { dias: [1, 3, 5], hasta: null } },
      },
      // Su día ya pasó: empieza el lunes que viene.
      {
        clave: 'familia:f',
        dias: ['2027-01-11'],
        borrador: { fecha: '2027-01-11', repeticion: { dias: [1], hasta: null } },
      },
    ]);
  });

  it('si se dejó a medias y se pasó el día, se dice en vez de perderse', () => {
    const plan = proponerSemana(
      contestado({
        oracion: { dias: [1], hora: '', momento: 'manana', minutos: 30 },
        familia: [{ clave: 'f', dia: 1, momento: 'noche', minutos: 60 }],
      }),
      paraPonerla({ donde: dondeCon([], { jornadas, hoy: MARTES }) }),
    );
    expect(plan.propuestas).toEqual([]);
    expect(plan.sinSitio.map(({ clave, seMueve }) => [clave, seMueve])).toEqual([
      ['dios:oracion', true],
      ['familia:f', true],
    ]);
  });

  it('una enseñanza escrita a mano también se prepara, y se dice lo que no cabe', () => {
    const corto = Array.from({ length: 7 }, () => ({ desde: '08:00', hasta: '09:00' }));
    const plan = proponerSemana(
      contestado({
        ensenanzas: [{ clave: 'x', id: '', titulo: 'Los jóvenes', fecha: null, minutos: 600 }],
      }),
      paraPonerla({ donde: dondeCon([], { jornadas: corto }) }),
    );
    expect(plan.propuestas).toHaveLength(7);
    expect(plan.propuestas[0]?.borrador).toMatchObject({
      titulo: 'Preparar Los jóvenes',
      bloque: 'preparacion',
      preparaA: '',
    });
    expect(plan.sinSitio.map(({ clave }) => clave)).toEqual(['ensenanza:x:falta']);
  });
});
