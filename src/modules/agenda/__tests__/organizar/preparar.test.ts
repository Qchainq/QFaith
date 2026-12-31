import {
  cuantosPendientes,
  reunirCompromisos,
  sePuedeLlevar,
} from '../../use-cases/organizar/compromisos';
import {
  aCualesPuedeEsperar,
  crearLoQueEspera,
  lasQueYaPueden,
} from '../../use-cases/organizar/esperas';
import {
  apartadosPara,
  fueraDeSitio,
  minutosApartados,
  minutosEntre,
  repartirPreparacion,
} from '../../use-cases/organizar/prepararPredicacion';
import type { Encuentro } from '../../models/encuentro';
import {
  apunte,
  DOMINGO,
  dondeCon,
  JUEVES,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
  SABADO,
  VIERNES,
} from './deEjemplo';

const jornadas = Array.from({ length: 7 }, () => ({ desde: '09:00', hasta: '13:00' }));
const para = { fecha: DOMINGO, minutos: 180, rato: 60 };

describe('apartar tiempo para preparar una predicación', () => {
  it('reparte los ratos por los días que quedan, y el último es la víspera', () => {
    const { huecos, faltan } = repartirPreparacion(dondeCon([], { jornadas }), para);
    expect(huecos).toEqual([
      { dia: LUNES, hora: '09:00', horaFin: '10:00' },
      { dia: JUEVES, hora: '09:00', horaFin: '10:00' },
      { dia: SABADO, hora: '09:00', horaFin: '10:00' },
    ]);
    expect(faltan).toBe(0);
  });

  it('nunca en el día de descanso, ni encima de lo que ya hay', () => {
    const { huecos } = repartirPreparacion(
      dondeCon([renglon({ hora: '09:00', horaFin: '11:00' })], { jornadas, descanso: 6 }),
      para,
    );
    expect(huecos.map(({ dia, hora }) => [dia, hora])).toEqual([
      [LUNES, '11:00'],
      [MIERCOLES, '09:00'],
      [VIERNES, '09:00'],
    ]);
  });

  it('si no hay días para todos, dos en los que quepan, y dice lo que falta', () => {
    const donde = dondeCon([], { jornadas, hoy: VIERNES });
    expect(repartirPreparacion(donde, { ...para, minutos: 300 })).toEqual({
      huecos: [
        { dia: VIERNES, hora: '09:00', horaFin: '10:00' },
        { dia: VIERNES, hora: '10:00', horaFin: '11:00' },
        { dia: SABADO, hora: '09:00', horaFin: '10:00' },
        { dia: SABADO, hora: '10:00', horaFin: '11:00' },
      ],
      faltan: 60,
    });
  });

  it('el último rato es lo que quede, y unos minutos sueltos no son un rato', () => {
    const cuanto = (minutos: number) =>
      repartirPreparacion(dondeCon([], { jornadas }), { ...para, minutos }).huecos.map(
        ({ hora, horaFin }) => minutosEntre(hora, horaFin),
      );
    expect(cuanto(90)).toEqual([60, 30]);
    expect(cuanto(70)).toEqual([60]);
    expect(cuanto(10)).toEqual([15]);
  });

  it('no mira más de dos semanas antes, ni pasa del día que se le diga', () => {
    const lejos = repartirPreparacion(dondeCon([], { jornadas }), { ...para, fecha: '2027-03-07' });
    expect(lejos.huecos[0]?.dia).toBe('2027-02-21');
    const corta = repartirPreparacion(dondeCon([], { jornadas }), { ...para, hasta: MARTES });
    expect(corta.huecos.map(({ dia }) => dia)).toEqual([LUNES, MARTES, MARTES]);
  });

  it('si es hoy o ya pasó, no hay cuándo', () => {
    expect(repartirPreparacion(dondeCon([], { jornadas, hoy: DOMINGO }), para)).toEqual({
      huecos: [],
      faltan: 180,
    });
  });
});

describe('lo que ya se apartó', () => {
  const rato = (fecha: string, cambios = {}) =>
    apunte({
      clase: 'cita',
      bloque: 'preparacion',
      preparaA: 'p1',
      fecha,
      hora: '09:00',
      horaFin: '10:30',
      ...cambios,
    });
  const lunes = rato(LUNES);
  const jueves = rato(JUEVES);

  it('se encuentra por la predicación, en orden, y se suma', () => {
    const suyos = apartadosPara([jueves, rato(MARTES, { preparaA: 'otra' }), lunes], 'p1');
    expect(suyos).toEqual([lunes, jueves]);
    expect(minutosApartados(suyos)).toBe(180);
    expect(minutosApartados([rato(LUNES, { hora: '23:00', horaFin: '00:30' })])).toBe(90);
    expect(minutosApartados([rato(LUNES, { hora: null, horaFin: null })])).toBe(0);
  });

  it('si la predicación cambia de día, dice cuáles se quedan detrás', () => {
    const suyos = [lunes, jueves];
    expect(fueraDeSitio(suyos, { fecha: MIERCOLES, hoy: LUNES })).toEqual([jueves]);
    expect(fueraDeSitio(suyos, { fecha: DOMINGO, hoy: LUNES })).toEqual([]);
    // Si se queda sin día, los que faltan por venir; los que ya pasaron no se tocan.
    expect(fueraDeSitio(suyos, { fecha: null, hoy: MARTES })).toEqual([jueves]);
  });
});

describe('las que esperan a otra', () => {
  const plano = apunte({ id: 'plano', titulo: 'Pedir el plano' });
  const permiso = apunte({ id: 'permiso', titulo: 'Pedir el permiso', esperaA: ['plano'] });
  const obra = apunte({ id: 'obra', titulo: 'Empezar la obra', esperaA: ['permiso', 'plano'] });
  const hecho = (una: typeof plano) => ({ ...una, completadaEn: '2027-01-04T10:00:00.000Z' });

  it('dice a cuáles espera, y deja de esperar a lo hecho y a lo que ya no está', () => {
    expect(crearLoQueEspera([plano, permiso, obra])(obra)).toEqual([permiso, plano]);
    expect(crearLoQueEspera([hecho(plano), permiso, obra])(permiso)).toEqual([]);
    expect(crearLoQueEspera([permiso, obra])(permiso)).toEqual([]);
    expect(crearLoQueEspera([plano])(plano)).toEqual([]);
  });

  it('no deja que dos se esperen, ni dando un rodeo', () => {
    const ids = (id?: string) =>
      aCualesPuedeEsperar(id, [obra, permiso, plano]).map((una) => una.id);
    expect(ids('plano')).toEqual([]);
    expect(ids('permiso')).toEqual(['plano']);
    expect(ids('obra')).toEqual(['permiso', 'plano']);
    expect(ids()).toEqual(['obra', 'permiso', 'plano']);
  });

  it('no se espera a lo que se repite, ni a lo hecho, ni a una cita', () => {
    const semanal = { cada: 'semana', intervalo: 1, dias: [1], orden: null, hasta: null } as const;
    expect(
      aCualesPuedeEsperar(undefined, [
        hecho(plano),
        apunte({ clase: 'cita', fecha: LUNES }),
        apunte({ fecha: LUNES, repeticion: { ...semanal, dias: [1] } }),
      ]),
    ).toEqual([]);
  });

  it('al terminar una, dice cuáles se pueden empezar', () => {
    expect(lasQueYaPueden('plano', [plano, permiso, obra])).toEqual([permiso]);
    expect(lasQueYaPueden('permiso', [hecho(plano), permiso, obra])).toEqual([obra]);
    expect(lasQueYaPueden('plano', [plano, hecho(permiso), obra])).toEqual([obra]);
  });
});

describe('los compromisos', () => {
  const reunion = {
    id: 'e1',
    apunteId: 'c1',
    dia: LUNES,
    titulo: 'Consejo',
    personas: ['Pablo'],
  } as unknown as Encuentro;
  const mio = apunte({ titulo: 'Llamar al banco', acuerdoDe: 'e1' });
  const conDia = apunte({ titulo: 'Escribir a Ana', acuerdoDe: 'borrada', fecha: MARTES });
  const deLuz = apunte({ titulo: 'Las flores', encargadaA: 'Luz' });
  const deAna = apunte({ titulo: 'El sonido', encargadaA: 'Ana', acuerdoDe: 'e1' });
  const cumplido = apunte({
    titulo: 'Lo de ayer',
    acuerdoDe: 'e1',
    completadaEn: `${MARTES}T12:00:00.000Z`,
  });
  const todos = [
    mio,
    conDia,
    deLuz,
    deAna,
    cumplido,
    apunte({ titulo: 'Comprar pan' }),
    apunte({ clase: 'cita', fecha: LUNES }),
  ];

  it('separa los de uno y los de otras personas, con la reunión de donde salieron', () => {
    const reunidos = reunirCompromisos(todos, [reunion], LUNES);
    expect(reunidos.mios).toEqual([
      { apunte: conDia, de: null },
      { apunte: mio, de: reunion },
    ]);
    expect(reunidos.deOtros).toEqual([
      { quien: 'Ana', cosas: [{ apunte: deAna, de: reunion }] },
      { quien: 'Luz', cosas: [{ apunte: deLuz, de: null }] },
    ]);
    expect(reunidos.cumplidos).toEqual([{ apunte: cumplido, de: reunion }]);
    expect(cuantosPendientes(reunidos)).toBe(4);
  });

  it('los cumplidos de hace tiempo ya no salen', () => {
    expect(reunirCompromisos(todos, [reunion], MIERCOLES).cumplidos).toEqual([]);
  });

  it('lo que se repite vuelve solo: no se lleva a la siguiente reunión', () => {
    expect(sePuedeLlevar({ apunte: mio, de: null })).toBe(true);
    const repite = apunte({
      fecha: LUNES,
      repeticion: { cada: 'semana', intervalo: 1, dias: [1], orden: null, hasta: null },
    });
    expect(sePuedeLlevar({ apunte: repite, de: null })).toBe(false);
  });
});
