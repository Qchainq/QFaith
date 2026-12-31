// Preparar un día: cómo viene, lo que quedó y lo que más importa.
import { claveDe, type Renglon } from '../../models/renglon';
import {
  comoViene,
  diaPorGuardar,
  loQueQuedo,
  nuevaDe,
  paraElegir,
  pideRato,
  queDiaSePrepara,
  ratosPara,
  type Elegida,
} from '../../use-cases/organizar/prepararDia';
import { apunte, dondeCon, LUNES, MARTES, MIERCOLES, renglon } from './deEjemplo';

const tarea = (de: Partial<Renglon>): Renglon => renglon({ de: 'tarea', hecho: false, ...de });
const ANOCHE = { hoy: LUNES, ahora: 21 * 60 };

it('por la mañana se prepara hoy; después, mañana', () => {
  expect(queDiaSePrepara({ hoy: LUNES, ahora: 7 * 60 })).toBe(LUNES);
  expect(queDiaSePrepara({ hoy: LUNES, ahora: 12 * 60 })).toBe(MARTES);
  expect(queDiaSePrepara(ANOCHE)).toBe(MARTES);
});

describe('cómo viene', () => {
  const visita = renglon({
    dia: MARTES,
    titulo: 'Visita',
    hora: '09:30',
    horaFin: '10:30',
    traslado: 20,
  });

  it('a qué hora empieza y a qué hora hay que salir', () => {
    const orar = renglon({ de: 'habito', dia: MARTES, hora: '06:00', hecho: null });
    const viene = comoViene(dondeCon([orar, visita], ANOCHE), MARTES);
    expect(viene.primero).toEqual({ renglon: visita, hora: '09:30', salir: '09:10' });
    expect(viene.hasta).toBe('10:30');
  });

  it('sin decir cuánto se tarda, o si es la víspera, no se inventa una hora', () => {
    const sinCamino = renglon({ dia: MARTES, hora: '09:30' });
    expect(comoViene(dondeCon([sinCamino], ANOCHE), MARTES).primero?.salir).toBeNull();
    const deMadrugada = renglon({ dia: MARTES, hora: '00:30', traslado: 60 });
    expect(comoViene(dondeCon([deMadrugada], ANOCHE), MARTES).primero?.salir).toBeNull();
  });

  it('de hoy, lo primero es lo que falta; y a lo cancelado ya no se va', () => {
    const cuando = { hoy: MARTES, ahora: 9 * 60 };
    const pronto = renglon({ dia: MARTES, hora: '07:00', horaFin: '08:00' });
    const cancelado = renglon({ de: 'iglesia', dia: MARTES, hora: '09:15', cancelado: true });
    expect(comoViene(dondeCon([pronto, cancelado, visita], cuando), MARTES).primero?.hora).toBe(
      '09:30',
    );
  });

  it('dice a qué horas hay algo, y lo de todos los días no se cuenta', () => {
    const llamada = renglon({ dia: MARTES, titulo: 'Llamada', hora: '10:00', horaFin: '11:00' });
    const deSiempre = tarea({ dia: MARTES, deCadaDia: true });
    const viene = comoViene(dondeCon([visita, llamada, deSiempre], ANOCHE), MARTES);
    expect(viene.ocupado.map(({ desde, hasta }) => [desde, hasta])).toEqual([
      [570, 630],
      [600, 660],
    ]);
    expect(viene.renglones).toEqual([visita, llamada]);
  });

  it('un día sin nada', () => {
    const viene = comoViene(dondeCon([], ANOCHE), MARTES);
    expect(viene).toMatchObject({ renglones: [], primero: null, hasta: null, ocupado: [] });
    expect(viene.libre).toBe(13 * 60);
  });
});

it('lo que quedó es de la víspera, y lo que vuelve solo no se cuenta', () => {
  const deHoy = tarea({ dia: LUNES });
  const cadaDia = tarea({ dia: LUNES, deCadaDia: true });
  const deAyer = tarea({ dia: '2027-01-03' });
  const vieja = tarea({ dia: '2026-12-20' });
  const tareas = { paraHoy: [deHoy, cadaDia], deAntes: [vieja, deAyer] };
  expect(loQueQuedo(tareas, MARTES, LUNES)).toEqual([deHoy]);
  expect(loQueQuedo(tareas, LUNES, LUNES)).toEqual([deAyer]);
});

describe('entre qué se elige', () => {
  const nada = { deAntes: [], paraHoy: [], sinDia: [] };

  it('lo del día, sin hábitos, cumpleaños ni lo que ya pasó', () => {
    const cita = renglon({ dia: MARTES, hora: '09:00', horaFin: '10:00' });
    const cosa = tarea({ dia: MARTES });
    const suyas = [
      cita,
      cosa,
      tarea({ dia: MARTES, hecho: true }),
      renglon({ de: 'habito', dia: MARTES, hecho: false }),
      renglon({ de: 'cumple', dia: MARTES }),
    ];
    expect(paraElegir(suyas, nada, MARTES, ANOCHE, new Set()).suyas).toEqual([cita, cosa]);
    const aMediodia = { hoy: MARTES, ahora: 12 * 60 };
    expect(paraElegir(suyas, nada, MARTES, aMediodia, new Set()).suyas).toEqual([cosa]);
  });

  it('de lo pendiente, primero lo que corre; lo que se repite o espera a otra, no', () => {
    const normal = tarea({ dia: LUNES });
    const urgente = tarea({ dia: '', prioridad: 'urgente' });
    const semanal = tarea({ dia: LUNES, id: 'cada-lunes' });
    const espera = tarea({ dia: '', espera: 'Otra' });
    const paso = renglon({ de: 'paso', dia: LUNES, hecho: false });
    const tareas = { ...nada, paraHoy: [normal, semanal, paso], sinDia: [espera, urgente] };
    const repetidas = new Set(['cada-lunes']);
    expect(paraElegir([], tareas, MARTES, ANOCHE, repetidas).pendientes).toEqual([urgente, normal]);
    // Al preparar hoy, lo de hoy ya está entre lo suyo.
    expect(paraElegir([], tareas, LUNES, ANOCHE, repetidas).pendientes).toEqual([urgente]);
  });
});

describe('una nueva', () => {
  const cuando = { ...ANOCHE, idioma: 'es' };

  it('se entiende como en la agenda, y es de ese día', () => {
    expect(nuevaDe('Llamar a Pedro a las 10', MARTES, cuando)).toMatchObject({
      clase: 'tarea',
      titulo: 'Llamar a Pedro',
      fecha: MARTES,
      hora: '10:00',
    });
    expect(nuevaDe('Entregar el informe el viernes', MARTES, cuando).fecha).toBe(MARTES);
  });
});

describe('apartar un rato', () => {
  it('uno por la mañana, otro por la tarde y otro por la noche, ese mismo día', () => {
    const horas = ratosPara(dondeCon([], ANOCHE), MARTES, undefined).map(({ hora }) => hora);
    expect(horas).toEqual(['08:00', '13:00', '19:00']);
  });

  it('si no cabe una hora, media; y en el día de descanso, ninguno', () => {
    const casiTodo = renglon({ dia: MARTES, hora: '08:30', horaFin: '21:00' });
    expect(ratosPara(dondeCon([casiTodo], ANOCHE), MARTES, undefined)).toEqual([
      { dia: MARTES, hora: '08:00', horaFin: '08:30' },
    ]);
    expect(ratosPara(dondeCon([casiTodo], ANOCHE), MARTES, 60)).toEqual([]);
    expect(ratosPara(dondeCon([], { ...ANOCHE, descanso: 2 }), MARTES, null)).toEqual([]);
  });

  it('a lo que ya tiene hora no le hace falta', () => {
    const elegida = (uno: Renglon): Elegida => ({ clave: claveDe(uno), renglon: uno });
    expect(pideRato(elegida(tarea({})))).toBe(true);
    expect(pideRato(elegida(tarea({ hora: '10:00' })))).toBe(false);
    expect(pideRato(elegida(renglon({ hora: null })))).toBe(false);
  });
});

describe('lo que se guarda', () => {
  const rato = { dia: MARTES, hora: '10:00', horaFin: '11:00' };
  const nadie = (): null => null;
  const elegida = (uno: Renglon): Elegida => ({ clave: claveDe(uno), renglon: uno });

  it('lo que era de otro día pasa a ese, y lo suyo no se toca', () => {
    const suelta = apunte({ id: 't1', clase: 'tarea', titulo: 'Informe', fecha: null });
    const suya = tarea({ id: 't2', dia: MARTES });
    const nueva: Elegida = {
      clave: 'nueva:1',
      nueva: nuevaDe('Llamar', MARTES, { ...ANOCHE, idioma: 'es' }),
    };
    const { porGuardar, importantes } = diaPorGuardar(
      [elegida(tarea({ id: 't1', dia: '' })), elegida(suya), nueva],
      MARTES,
      [suelta, apunte({ id: 't2', clase: 'tarea', fecha: MARTES })],
      null,
      nadie,
    );
    expect(porGuardar.map(({ borrador }) => [borrador.id, borrador.fecha])).toEqual([
      ['t1', MARTES],
      [undefined, MARTES],
    ]);
    expect(importantes(['recien'])).toEqual([
      `tarea:t1:${MARTES}`,
      `tarea:t2:${MARTES}`,
      `tarea:recien:${MARTES}`,
    ]);
  });

  it('el rato es de la primera: la tarea toma esa hora y lo que va a llevar', () => {
    const suya = tarea({ id: 't2', dia: MARTES });
    const { porGuardar } = diaPorGuardar(
      [elegida(suya)],
      MARTES,
      [apunte({ id: 't2', clase: 'tarea', fecha: MARTES, notas: 'Con calma' })],
      rato,
      nadie,
    );
    expect(porGuardar[0]?.borrador).toMatchObject({
      id: 't2',
      hora: '10:00',
      lleva: 60,
      notas: 'Con calma',
    });
  });

  it('lo que no es una tarea suelta lleva su rato aparte, y su clave no se mezcla', () => {
    const paso = renglon({ de: 'paso', id: 'p1', dia: MARTES, titulo: 'Bosquejo', hecho: false });
    const nueva: Elegida = {
      clave: 'nueva:1',
      nueva: nuevaDe('Llamar', MARTES, { ...ANOCHE, idioma: 'es' }),
    };
    const { porGuardar, importantes } = diaPorGuardar(
      [elegida(paso), nueva],
      MARTES,
      [],
      rato,
      () => 'predicacion-1',
    );
    expect(porGuardar[0]?.borrador).toMatchObject({
      clase: 'cita',
      titulo: 'Bosquejo',
      bloque: 'preparacion',
      preparaA: 'predicacion-1',
      hora: '10:00',
      horaFin: '11:00',
    });
    expect(importantes(['el-rato', 'recien'])).toEqual([
      `paso:p1:${MARTES}`,
      `tarea:recien:${MARTES}`,
    ]);
  });

  it('lo que alguien se propuso en un sermón se trae aparte', () => {
    const suya = renglon({ de: 'sermon', id: 's1', dia: MIERCOLES, hecho: false });
    const { porGuardar, acciones, importantes } = diaPorGuardar(
      [elegida(suya)],
      MARTES,
      [],
      null,
      nadie,
    );
    expect([porGuardar, acciones]).toEqual([[], ['s1']]);
    expect(importantes([])).toEqual([`sermon:s1:${MARTES}`]);
  });
});
