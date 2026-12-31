import type { Predicacion } from '@modules/predicaciones/models/predicacion';

import {
  compromisosDe,
  ensenanzasCerca,
  entenderEnsenanza,
  entenderParaLaSemana,
  loQueHuboAntes,
  porHacer,
  ratosPuestos,
} from '../../use-cases/organizar/paraLaSemana';
import {
  apunte,
  DOMINGO,
  enSusDias,
  JUEVES,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
  SABADO,
  VIERNES,
} from './deEjemplo';

const TODOS = [LUNES, MARTES, MIERCOLES, JUEVES, VIERNES, SABADO, DOMINGO];

describe('lo que ya está puesto', () => {
  const dias = enSusDias(
    renglon({ titulo: 'Dentista', dia: MARTES }),
    renglon({ titulo: 'Culto', de: 'iglesia', dia: DOMINGO }),
    renglon({ titulo: 'Vigilia', de: 'iglesia', dia: VIERNES, cancelado: true }),
    renglon({ titulo: 'Pan', de: 'tarea', dia: LUNES }),
    renglon({ id: 'o', titulo: 'Orar', dia: LUNES, hora: '07:00', bloque: 'oracion' }),
    renglon({ id: 'o', titulo: 'Orar', dia: JUEVES, hora: '07:00', bloque: 'oracion' }),
  );

  it('los compromisos, por días, sin lo cancelado ni lo que es de otra pregunta', () => {
    expect(
      compromisosDe(dias, TODOS).map(({ dia, renglones }) => [
        dia,
        ...renglones.map(({ titulo }) => titulo),
      ]),
    ).toEqual([
      [MARTES, 'Dentista'],
      [DOMINGO, 'Culto'],
    ]);
  });

  it('los ratos de una misma serie, juntos', () => {
    expect(ratosPuestos(dias, TODOS, 'oracion')).toEqual([
      { id: 'o', titulo: 'Orar', hora: '07:00', horaFin: null, dias: [LUNES, JUEVES] },
    ]);
    expect(ratosPuestos(dias, TODOS, 'familia')).toEqual([]);
  });
});

describe('lo que se va a enseñar', () => {
  const predicacion = (id: string, fecha: string | null) =>
    ({ id, titulo: id, fecha }) as Predicacion;

  it('lo de los próximos días que aún se puede preparar, y cuánto le queda', () => {
    const apartado = apunte({
      clase: 'cita',
      fecha: MARTES,
      hora: '10:00',
      horaFin: '12:00',
      bloque: 'preparacion',
      preparaA: 'domingo',
    });
    const predicaciones = [
      predicacion('lejos', '2027-01-25'),
      predicacion('dentro de dos semanas', '2027-01-24'),
      predicacion('domingo', DOMINGO),
      predicacion('hoy', LUNES),
      predicacion('sin día', null),
    ];
    expect(ensenanzasCerca({ apuntes: [apartado], predicaciones }, TODOS, 240)).toEqual([
      { id: 'domingo', titulo: 'domingo', fecha: DOMINGO, apartados: 120, quedan: 120 },
      {
        id: 'dentro de dos semanas',
        titulo: 'dentro de dos semanas',
        fecha: '2027-01-24',
        apartados: 0,
        quedan: 240,
      },
    ]);
    expect(ensenanzasCerca({ apuntes: [apartado], predicaciones }, TODOS, 60)[0]?.quedan).toBe(0);
    expect(ensenanzasCerca({ apuntes: [] }, [], 60)).toEqual([]);
  });
});

describe('lo que está por hacer', () => {
  it('de otro día, sin día y de esa semana; ni lo que se repite ni lo de otra persona', () => {
    const cadaDia = { cada: 'dia', intervalo: 1, dias: [], orden: null, hasta: null } as const;
    const apuntes = [
      apunte({ id: 'antes', fecha: '2027-01-02', lleva: 90, prioridad: 'urgente' }),
      apunte({ id: 'suelta' }),
      apunte({ id: 'jueves', fecha: JUEVES }),
      apunte({ id: 'otra semana', fecha: '2027-01-14' }),
      apunte({ id: 'de cada día', fecha: LUNES, repeticion: { ...cadaDia, dias: [] } }),
      apunte({ id: 'encargada', encargadaA: 'Luz' }),
      apunte({ id: 'hecha', completadaEn: '2027-01-02T10:00:00.000Z' }),
    ];
    const { deOtroDia, sinDia, deLaSemana } = porHacer({ apuntes }, TODOS, LUNES);
    expect(deOtroDia).toMatchObject([
      { id: 'antes', dia: '2027-01-02', minutos: 90, prioridad: 'urgente' },
    ]);
    expect(sinDia).toMatchObject([{ id: 'suelta', dia: '', minutos: 30, prioridad: 'normal' }]);
    expect(deLaSemana.map(({ id }) => id)).toEqual(['jueves']);
  });
});

describe('una frase, preparando una semana', () => {
  // Un martes de la semana anterior.
  const entiende = (frase: string, hoy = '2026-12-29', idioma = 'es') =>
    entenderParaLaSemana(frase, LUNES, { idioma, hoy, ahora: 0 }).fecha;

  it('un día de la semana es el de esa', () => {
    expect(entiende('Dentista el lunes a las 10')).toBe(LUNES);
    expect(entiende('Cena el jueves')).toBe(JUEVES);
    expect(entiende('Cena el sábado')).toBe(SABADO);
    expect(entiende('Culto el domingo')).toBe(DOMINGO);
    expect(entiende('Dinner on Thursday', '2026-12-29', 'en')).toBe(JUEVES);
    expect(entiende('Retiro del viernes al domingo')).toBe(VIERNES);
  });

  it('hoy, mañana y una fecha son los que son', () => {
    expect(entiende('Cena hoy')).toBe('2026-12-29');
    expect(entiende('Cena mañana')).toBe('2026-12-30');
    expect(entiende('Cena mañana', '2027-01-03')).toBe(LUNES);
    expect(entiende('Cena pasado mañana', '2027-01-02')).toBe(LUNES);
    expect(entiende('Dentista el 20')).toBe('2027-01-20');
    expect(entiende('Dentista el 8')).toBe(VIERNES);
    expect(entiende('Cenar')).toBeNull();
  });

  it('una clase dice de qué día es aunque sea en su nombre', () => {
    const clase = (frase: string, hoy = '2026-12-29', idioma = 'es') => {
      const { titulo, fecha } = entenderEnsenanza(frase, LUNES, { idioma, hoy, ahora: 0 });
      return [titulo, fecha];
    };
    expect(clase('La clase de jóvenes del sábado')).toEqual([
      'La clase de jóvenes del sábado',
      SABADO,
    ]);
    expect(clase('La clase de jóvenes, el sábado')).toEqual(['La clase de jóvenes', SABADO]);
    expect(clase('Saturday’s class', '2026-12-29', 'en')).toEqual(['Saturday’s class', SABADO]);
    expect(clase('El devocional del lunes', MIERCOLES)[1]).toBeNull();
    expect(clase('El taller')[1]).toBeNull();
  });

  it('y en la semana en que se está, nunca un día que ya pasó', () => {
    expect(entiende('Cena el lunes', MIERCOLES)).toBe('2027-01-11');
    expect(entiende('Cena el viernes', MIERCOLES)).toBe(VIERNES);
  });
});

describe('lo que hubo la semana de antes', () => {
  const HACE_UNA = '2026-12-30';
  const cita = (de: Parameters<typeof apunte>[0]) =>
    apunte({ clase: 'cita', fecha: HACE_UNA, hora: '17:00', ...de });

  it('con quién se estuvo y cuánto se hizo, y nada de lo que no', () => {
    const apuntes = [
      cita({ personas: ['Marta', 'Julián'] }),
      cita({ personas: ['marta'] }),
      cita({ bloque: 'oracion' }),
      cita({ fecha: LUNES, personas: ['Rosa'] }),
      apunte({ completadaEn: '2026-12-31T10:00:00.000Z', personas: ['Daniel'] }),
      apunte({ completadaEn: '2026-12-20T10:00:00.000Z' }),
      apunte({ completadaEn: '2026-12-31T10:00:00.000Z', encargadaA: 'Luz' }),
      apunte({ fecha: HACE_UNA }),
      apunte({ hechas: ['2026-12-28', '2026-12-29', '2026-12-01'] }),
    ];
    expect(loQueHuboAntes({ apuntes }, LUNES, { hoy: LUNES, ahora: 600 })).toEqual({
      personas: ['Marta', 'Julián', 'Daniel'],
      hechas: 3,
      citas: 2,
    });
  });

  it('en la que se está, lo que ya ha pasado', () => {
    const domingo = '2027-01-03';
    const hoy = { hoy: domingo, ahora: 12 * 60 };
    const deLasDiez = cita({ fecha: domingo, hora: '10:00', horaFin: '11:30' });
    expect(loQueHuboAntes({ apuntes: [deLasDiez] }, LUNES, hoy)?.citas).toBe(1);
    const deLaTarde = cita({ fecha: domingo, hora: '18:00' });
    expect(loQueHuboAntes({ apuntes: [deLaTarde] }, LUNES, hoy)).toBeNull();
    expect(loQueHuboAntes({ apuntes: [cita({ fecha: domingo, hora: null })] }, LUNES, hoy)).toBe(
      null,
    );
  });
});
