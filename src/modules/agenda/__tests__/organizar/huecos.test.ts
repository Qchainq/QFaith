import { cuandoPuedo } from '../../use-cases/organizar/cuandoPuedo';
import { buscarHuecos, dondeCabe, libreEse } from '../../use-cases/organizar/huecos';
import {
  aCuartos,
  enHora,
  juntarRatos,
  loComun,
  loQueQueda,
} from '../../use-cases/organizar/ratos';
import { cuantasSinDecir, repartoDeHoras } from '../../use-cases/organizar/reparto';
import {
  dondeCon,
  DOMINGO,
  enSusDias,
  JUEVES,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
} from './deEjemplo';

const h = (hora: number) => hora * 60;
const jornadas = Array.from({ length: 7 }, () => ({ desde: '09:00', hasta: '18:00' }));

describe('los ratos', () => {
  it('se juntan los que se tocan y se quitan unos de otros', () => {
    expect(
      juntarRatos([
        { desde: 60, hasta: 90 },
        { desde: 0, hasta: 60 },
        { desde: 100, hasta: 110 },
      ]),
    ).toEqual([
      { desde: 0, hasta: 90 },
      { desde: 100, hasta: 110 },
    ]);
    expect(
      loQueQueda({ desde: 0, hasta: 100 }, [
        { desde: -10, hasta: 10 },
        { desde: 40, hasta: 50 },
        { desde: 90, hasta: 200 },
      ]),
    ).toEqual([
      { desde: 10, hasta: 40 },
      { desde: 50, hasta: 90 },
    ]);
    expect(loComun({ desde: 0, hasta: 10 }, { desde: 10, hasta: 20 })).toBeNull();
    expect(loComun({ desde: 0, hasta: 15 }, { desde: 10, hasta: 20 })).toEqual({
      desde: 10,
      hasta: 15,
    });
  });

  it('la medianoche del final se escribe un minuto antes', () => {
    expect(enHora(h(24))).toBe('23:59');
    expect(enHora(h(9) + 5)).toBe('09:05');
    expect(aCuartos(h(9) + 1)).toBe(h(9) + 15);
    expect(aCuartos(h(9))).toBe(h(9));
  });
});

describe('lo que queda libre', () => {
  const cita = renglon({ hora: '11:00', horaFin: '12:00' });

  it('es su horario menos lo que ya hay, con el camino y el respiro', () => {
    expect(libreEse(LUNES, dondeCon([cita], { jornadas }))).toEqual([
      { desde: h(9), hasta: h(11) },
      { desde: h(12), hasta: h(18) },
    ]);
    expect(
      libreEse(LUNES, dondeCon([{ ...cita, traslado: 20 }], { jornadas, respiro: 10 })),
    ).toEqual([
      { desde: h(9), hasta: h(11) - 30 },
      { desde: h(12) + 30, hasta: h(18) },
    ]);
  });

  it('hoy empieza ahora, y ayer no hay nada', () => {
    const ahora = { hoy: LUNES, ahora: h(16) + 7, jornadas };
    expect(libreEse(LUNES, dondeCon([], ahora))).toEqual([{ desde: h(16) + 15, hasta: h(18) }]);
    expect(libreEse(LUNES, dondeCon([], { ...ahora, ahora: h(20) }))).toEqual([]);
    expect(libreEse(LUNES, dondeCon([], { hoy: MARTES }))).toEqual([]);
  });

  it('el día de descanso y el que no se trabaja no hay nada', () => {
    expect(libreEse(LUNES, dondeCon([], { descanso: 1 }))).toEqual([]);
    expect(libreEse(LUNES, dondeCon([], { jornadas: [null, ...jornadas.slice(1)] }))).toEqual([]);
  });
});

describe('dónde cabe', () => {
  const libres = [
    { desde: h(9) + 5, hasta: h(10) },
    { desde: h(12), hasta: h(14) },
    { desde: h(17), hasta: h(20) },
  ];

  it('en el primero en que quepa', () => {
    expect(dondeCabe(libres, 30)).toBe(h(9) + 15);
    expect(dondeCabe(libres, 60)).toBe(h(12));
    expect(dondeCabe(libres, 240)).toBeNull();
  });

  it('si puede ser, en su momento del día; si no, donde quepa', () => {
    expect(dondeCabe(libres, 60, { momento: 'tarde' })).toBe(h(13));
    expect(dondeCabe(libres, 60, { momento: 'noche' })).toBe(h(19));
    expect(dondeCabe(libres, 180, { momento: 'manana' })).toBe(h(17));
  });

  it('cerca de la hora que se quería', () => {
    expect(dondeCabe(libres, 60, { cerca: h(16) })).toBe(h(17));
    expect(dondeCabe(libres, 60, { cerca: h(18) + 20 })).toBe(h(18) + 30);
    expect(dondeCabe(libres, 60, { cerca: h(23) })).toBe(h(19));
    expect(dondeCabe([], 60, { cerca: h(9) })).toBeNull();
  });
});

describe('buscar otro hueco', () => {
  it('propone los más cercanos, uno por día', () => {
    const lleno = renglon({ hora: '09:00', horaFin: '18:00' });
    expect(
      buscarHuecos(dondeCon([lleno], { jornadas, descanso: 2 }), {
        dia: LUNES,
        minutos: 45,
        cerca: h(10),
        cuantos: 2,
      }),
    ).toEqual([
      { dia: MIERCOLES, hora: '10:00', horaFin: '10:45' },
      { dia: JUEVES, hora: '10:00', horaFin: '10:45' },
    ]);
  });

  it('cuenta con lo que se tarda en llegar, y no propone antes de hoy', () => {
    const donde = dondeCon([renglon({ dia: MARTES, hora: '10:00', horaFin: '11:00' })], {
      jornadas,
      hoy: MARTES,
    });
    expect(
      buscarHuecos(donde, { dia: LUNES, minutos: 60, traslado: 30, cuantos: 1, cerca: h(10) }),
    ).toEqual([{ dia: MARTES, hora: '11:30', horaFin: '12:30' }]);
  });

  it('si no hay ninguno, no propone nada', () => {
    const donde = dondeCon([], { jornadas: Array.from({ length: 7 }, () => null) });
    expect(buscarHuecos(donde, { dia: LUNES, minutos: 60 })).toEqual([]);
  });
});

describe('«¿cuándo puedes?»', () => {
  it('da los ratos que sirven, y calla lo demás', () => {
    const donde = dondeCon(
      [
        renglon({ titulo: 'Dentista', hora: '10:05', horaFin: '17:20' }),
        renglon({ dia: MARTES, hora: '09:00', horaFin: '18:00' }),
      ],
      { jornadas },
    );
    const libres = cuandoPuedo(donde, { desde: LUNES, hasta: MARTES, minutos: 45 });
    expect(libres).toEqual([{ dia: LUNES, ratos: [{ desde: '09:00', hasta: '10:00' }] }]);
    expect(JSON.stringify(libres)).not.toContain('Dentista');
  });
});

describe('en qué se va el tiempo', () => {
  const dias = enSusDias(
    renglon({ ambito: 'familia', hora: '09:00', horaFin: '10:00' }),
    renglon({ bloque: 'familia', hora: '09:30', horaFin: '11:00' }),
    renglon({ de: 'iglesia', hora: '18:00', horaFin: '20:00' }),
    renglon({ dia: MARTES, hora: '12:00', horaFin: '13:00' }),
    renglon({ dia: MARTES, de: 'tarea', id: 'x', hecho: false }),
    renglon({ dia: MIERCOLES, de: 'tarea', id: 'x', hecho: false }),
    renglon({ dia: DOMINGO, ambito: 'trabajo', hora: '12:00', horaFin: '13:00' }),
  );

  it('suma por partes de la vida, y lo que coincide cuenta una vez', () => {
    expect(repartoDeHoras(dias, [LUNES, MARTES])).toEqual({
      minutos: { ministerio: 120, familia: 120, personal: 0, trabajo: 0 },
      sinDecir: 60,
    });
  });

  it('dice cuántas cosas no dicen de qué son', () => {
    expect(cuantasSinDecir(dias, [LUNES, MARTES, MIERCOLES, DOMINGO])).toBe(2);
  });
});
