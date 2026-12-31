import type { Renglon } from '../../models/renglon';
import { choquesCon, choquesDe, camino } from '../../use-cases/organizar/choques';
import { loOcupado, type Ocupado } from '../../use-cases/organizar/ocupado';
import { enSusDias, LUNES, MARTES, renglon } from './deEjemplo';

const horas = (ocupado: readonly Ocupado[]) =>
  ocupado.map(({ desde, hasta, supuesto }) => [desde / 60, hasta / 60, supuesto]);

describe('lo que ocupa un día', () => {
  it('cuenta las citas, los eventos y las predicaciones con hora, en orden', () => {
    const dias = enSusDias(
      renglon({ de: 'iglesia', hora: '19:00', horaFin: '20:30' }),
      renglon({ hora: '09:00', horaFin: '10:00' }),
      renglon({ de: 'ensenanza', hora: '12:00', horaFin: '13:00' }),
    );
    expect(horas(loOcupado(dias, LUNES))).toEqual([
      [9, 10, false],
      [12, 13, false],
      [19, 20.5, false],
    ]);
  });

  it('sin hora de fin cuenta una hora, y dice que es un suponer', () => {
    const dias = enSusDias(renglon({ hora: '09:00' }), renglon({ hora: '23:30' }));
    expect(horas(loOcupado(dias, LUNES))).toEqual([
      [9, 10, true],
      [23.5, 24, true],
    ]);
  });

  it('no cuenta lo que se recuerda, ni lo de todo el día, ni lo cancelado', () => {
    const dias = enSusDias(
      renglon({ de: 'habito', hora: '07:00' }),
      renglon({ de: 'oracion', hora: '08:00' }),
      renglon({ de: 'cumple' }),
      renglon({ hora: null }),
      renglon({ de: 'iglesia', hora: '19:00', cancelado: true }),
    );
    expect(loOcupado(dias, LUNES)).toEqual([]);
  });

  it('de una tarea, solo la que tiene hora, dice cuánto lleva y sigue por hacer', () => {
    const dias = enSusDias(
      renglon({ de: 'tarea', hora: '10:00', hecho: false }),
      renglon({ de: 'tarea', lleva: 30, hecho: false }),
      renglon({ de: 'tarea', hora: '11:00', lleva: 30, hecho: true }),
      renglon({ de: 'tarea', hora: '12:00', lleva: 90, hecho: false }),
    );
    expect(horas(loOcupado(dias, LUNES))).toEqual([[12, 13.5, false]]);
  });

  it('una noche sigue ocupada en la madrugada siguiente', () => {
    const dias = enSusDias(renglon({ hora: '22:00', horaFin: '02:00' }));
    expect(horas(loOcupado(dias, LUNES))).toEqual([[22, 24, false]]);
    expect(horas(loOcupado(dias, MARTES))).toEqual([[0, 2, false]]);
  });

  it('un retiro ocupa desde que empieza hasta que acaba', () => {
    const tramo = (cual: number) => ({ cual, de: 3 });
    const dia = (de: Parameters<typeof renglon>[0]) =>
      horas(loOcupado(enSusDias(renglon(de)), LUNES));
    expect(dia({ tramo: tramo(1), hora: '18:00' })).toEqual([[18, 24, false]]);
    expect(dia({ tramo: tramo(2) })).toEqual([[0, 24, false]]);
    expect(dia({ tramo: tramo(3), horaFin: '13:00' })).toEqual([[0, 13, false]]);
  });
});

const choques = (...renglones: readonly Renglon[]) =>
  choquesDe(loOcupado(enSusDias(...renglones), LUNES)).map(
    ({ clase, uno, otro, minutos, quizas }) => [clase, uno.titulo, otro.titulo, minutos, quizas],
  );

describe('los choques', () => {
  const dentista = renglon({ titulo: 'Dentista', hora: '10:00', horaFin: '11:00' });

  it('dice lo que cae encima, y cuánto', () => {
    expect(
      choques(dentista, renglon({ titulo: 'Visita', hora: '10:30', horaFin: '12:00' })),
    ).toEqual([['encima', 'Dentista', 'Visita', 30, false]]);
    expect(
      choques(dentista, renglon({ titulo: 'Llamada', hora: '10:10', horaFin: '10:20' })),
    ).toEqual([['encima', 'Dentista', 'Llamada', 10, false]]);
  });

  it('lo que va seguido no choca', () => {
    expect(
      choques(dentista, renglon({ titulo: 'Visita', hora: '11:00', horaFin: '12:00' })),
    ).toEqual([]);
  });

  it('si no se sabe cuándo acaba, dice que puede ser', () => {
    expect(
      choques(
        renglon({ titulo: 'Reunión', hora: '10:00' }),
        renglon({ titulo: 'Visita', hora: '10:30', horaFin: '11:30' }),
      ),
    ).toEqual([['encima', 'Reunión', 'Visita', 30, true]]);
    // A la misma hora en punto no hay duda.
    expect(
      choques(
        renglon({ titulo: 'Reunión', hora: '10:00' }),
        renglon({ titulo: 'Visita', hora: '10:00', horaFin: '11:30' }),
      )[0]?.[4],
    ).toBe(false);
  });

  it('avisa si entre las dos no da tiempo a llegar', () => {
    const visita = (cambios: object) =>
      renglon({ titulo: 'Visita', hora: '11:15', horaFin: '12:00', traslado: 40, ...cambios });
    expect(choques(dentista, visita({}))).toEqual([['sinLlegar', 'Dentista', 'Visita', 25, false]]);
    expect(choques(dentista, visita({ hora: '11:40' }))).toEqual([]);
  });

  it('en el mismo sitio no hay camino', () => {
    const uno = renglon({ lugar: 'La Iglesia', traslado: 30 });
    expect(camino(uno, renglon({ lugar: ' la iglesia', traslado: 30 }))).toBe(0);
    expect(camino(uno, renglon({ lugar: '' }))).toBe(30);
    expect(camino(renglon({}), renglon({}))).toBe(0);
  });

  it('lo que es lo mismo no choca consigo', () => {
    const culto = renglon({ de: 'iglesia', titulo: 'Culto', hora: '10:00', horaFin: '12:00' });
    expect(
      choques(culto, renglon({ de: 'predicacion', titulo: 'El hijo', hora: '10:30' })),
    ).toEqual([]);
    expect(choques(culto, renglon({ titulo: 'culto', hora: '10:00' }))).toEqual([]);
    expect(choques(culto, renglon({ de: 'iglesia', titulo: 'Niños', hora: '10:00' }))).toEqual([]);
    expect(choques(culto, renglon({ titulo: 'Fútbol', hora: '11:00' }))).toHaveLength(1);
  });

  it('dentro de un rato apartado cabe lo que es de lo mismo', () => {
    const conFamilia = renglon({
      titulo: 'Familia',
      bloque: 'familia',
      hora: '18:00',
      horaFin: '21:00',
    });
    const cena = { titulo: 'Cena', hora: '19:00', horaFin: '20:00' } as const;
    expect(choques(conFamilia, renglon({ ...cena, ambito: 'familia' }))).toEqual([]);
    expect(choques(conFamilia, renglon({ ...cena, ambito: 'ministerio' }))).toHaveLength(1);
    expect(choques(conFamilia, renglon(cena))).toHaveLength(1);
    const pendientes = renglon({
      titulo: 'Pendientes',
      bloque: 'pendientes',
      hora: '18:00',
      horaFin: '20:00',
    });
    const tarea = renglon({ de: 'tarea', hora: '18:00', lleva: 30, hecho: false });
    expect(choques(pendientes, tarea)).toEqual([]);
    expect(choques(conFamilia, tarea)).toHaveLength(1);
    expect(choques(conFamilia, pendientes)).toHaveLength(1);
  });

  it('de lo que se está escribiendo dice solo los suyos, y no consigo misma', () => {
    const otra = renglon({ titulo: 'Visita', hora: '10:30', horaFin: '11:30' });
    const lejos = [
      renglon({ hora: '16:00', horaFin: '17:00' }),
      renglon({ hora: '16:30', horaFin: '17:30' }),
    ];
    const ocupado = loOcupado(enSusDias(dentista, otra, ...lejos), LUNES);
    const nuevo = {
      renglon: { ...dentista, hora: '11:00' },
      desde: 660,
      hasta: 720,
      supuesto: false,
    };
    expect(choquesCon(nuevo, ocupado)).toMatchObject([
      { clase: 'encima', uno: { titulo: 'Visita' }, otro: { titulo: 'Dentista' }, minutos: 30 },
    ]);
  });
});
