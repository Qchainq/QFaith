import { claveDeOrganizar, claveDeSemana, leerClaveDeOrganizar } from '../../models/clave';
import {
  diasDeLaSemana,
  esquemaOrganizacion,
  HORARIO_SUPUESTO,
  jornadaDe,
  lunesDe,
  MI_INICIO_SUPUESTO,
  nombreDe,
  semanaPorPreparar,
  SIN_RETRATO,
} from '../../models/organizacion';
import { ambitoDe } from '../../models/renglon';
import { DOMINGO, horarioCon, JUEVES, LUNES, MARTES, SABADO, VIERNES } from './deEjemplo';

describe('el horario', () => {
  it('mientras no se diga nada cuenta con todos los días, sin avisos ni nada automático', () => {
    expect(HORARIO_SUPUESTO).toMatchObject({
      descanso: null,
      respiro: 0,
      semanaEl: 7,
      avisoDeSemana: null,
      avisoDeManana: null,
      preparacion: { sola: false },
    });
    expect(HORARIO_SUPUESTO.jornadas).toHaveLength(7);
  });

  it('si algo no se entiende se pierde eso, y no lo demás', () => {
    const raro = esquemaOrganizacion.parse({
      clase: 'horario',
      jornadas: [{ desde: '22:00', hasta: '07:00' }, null, 3, null, null, null, null],
      descanso: 9,
      respiro: 15,
    });
    expect(raro).toMatchObject({ descanso: null, respiro: 15 });
    expect(raro.clase === 'horario' && raro.jornadas).toEqual([
      { desde: '08:00', hasta: '21:00' },
      null,
      { desde: '08:00', hasta: '21:00' },
      null,
      null,
      null,
      null,
    ]);
  });

  it('el día de descanso no tiene horas', () => {
    const jornadas = [null, ...HORARIO_SUPUESTO.jornadas.slice(1)];
    const horario = horarioCon({ jornadas, descanso: 2 });
    expect(jornadaDe(horario, LUNES)).toBeNull();
    expect(jornadaDe(horario, MARTES)).toBeNull();
    expect(jornadaDe(horario, JUEVES)).toEqual({ desde: '08:00', hasta: '21:00' });
  });
});

describe('las semanas', () => {
  it('empiezan en lunes', () => {
    expect([LUNES, JUEVES, DOMINGO].map(lunesDe)).toEqual([LUNES, LUNES, LUNES]);
  });

  it('desde el viernes se prepara la que viene; antes, lo que queda de esta', () => {
    expect([LUNES, JUEVES, VIERNES, SABADO, DOMINGO].map(semanaPorPreparar)).toEqual([
      LUNES,
      LUNES,
      '2027-01-11',
      '2027-01-11',
      '2027-01-11',
    ]);
  });

  it('los días que ya pasaron no se cuentan', () => {
    expect(diasDeLaSemana(LUNES, '2026-12-31')).toHaveLength(7);
    expect(diasDeLaSemana(LUNES, VIERNES)).toEqual([VIERNES, SABADO, DOMINGO]);
  });
});

it('cada cosa tiene un nombre, y de cada una hay una sola', () => {
  expect(nombreDe(HORARIO_SUPUESTO)).toBe('horario');
  expect(nombreDe({ clase: 'semana', lunes: LUNES, preparadaEl: null, apuntes: [] })).toBe(
    `semana/${LUNES}`,
  );
  expect(
    nombreDe({ clase: 'dia', dia: MARTES, importantes: [], preparado: false, repasado: false }),
  ).toBe(`dia/${MARTES}`);
  expect(nombreDe(MI_INICIO_SUPUESTO)).toBe('inicio');
  expect(nombreDe(SIN_RETRATO)).toBe('retrato');
});

it('una foto que no lo es, o que no cabe, no se enseña ni deja sin abrir nada', () => {
  const conFoto = (foto: unknown) => esquemaOrganizacion.parse({ clase: 'retrato', foto });
  expect(SIN_RETRATO).toEqual({ clase: 'retrato', foto: null });
  expect(conFoto('/9j/4AAQSkZJRg==')).toEqual({ clase: 'retrato', foto: '/9j/4AAQSkZJRg==' });
  for (const otra of [
    '',
    'https://ejemplo.invalid/a.jpg',
    'data:image/png,x',
    7,
    'A'.repeat(120_001),
  ]) {
    expect(conFoto(otra)).toEqual(SIN_RETRATO);
  }
});

describe('cómo acompaña Inicio', () => {
  it('mientras no se diga nada no se da por elegido nada', () => {
    expect(MI_INICIO_SUPUESTO).toEqual({
      clase: 'inicio',
      experiencia: null,
      pasos: null,
      ritmo: 'normal',
      accesos: null,
      rapidos: null,
    });
  });

  it.each([
    ['una experiencia que no se conoce', { experiencia: 'otra' }, { experiencia: null }],
    ['un camino sin pasos', { pasos: [] }, { pasos: null }],
    ['un paso que no se conoce', { pasos: ['lee', 'baila'] }, { pasos: null }],
    ['un ritmo que no se conoce', { ritmo: 'veloz' }, { ritmo: 'normal' }],
    ['más accesos de los que caben', { accesos: ['a', 'b', 'c', 'd', 'e'] }, { accesos: null }],
    ['más apuntes de los que caben', { rapidos: ['a', 'b', 'c', 'd', 'e'] }, { rapidos: null }],
  ])('%s no deja sin abrir lo demás', (_que, escrito, leido) => {
    const elegido = {
      experiencia: 'liderazgo',
      pasos: ['ora'],
      ritmo: 'breve',
      accesos: ['diario'],
      rapidos: [],
    };
    expect(esquemaOrganizacion.parse({ clase: 'inicio', ...elegido, ...escrito })).toEqual({
      clase: 'inicio',
      ...elegido,
      ...leido,
    });
  });
});

it('desde fuera se llega a cada herramienta, y lo desconocido lleva a todas', () => {
  expect(leerClaveDeOrganizar(claveDeOrganizar(claveDeSemana(LUNES)))).toEqual({
    que: 'semana',
    cuando: LUNES,
  });
  expect(leerClaveDeOrganizar(claveDeOrganizar('manana'))).toEqual({ que: 'manana', cuando: null });
  expect(leerClaveDeOrganizar(claveDeOrganizar('otra'))?.que).toBe('indice');
  expect(leerClaveDeOrganizar('encuentro:1')).toBeNull();
});

it('de qué parte de la vida es cada cosa: lo dicho manda sobre lo que se sobrentiende', () => {
  expect(ambitoDe({ de: 'cita' })).toBeNull();
  expect(ambitoDe({ de: 'iglesia' })).toBe('ministerio');
  expect(ambitoDe({ de: 'habito' })).toBe('personal');
  expect(ambitoDe({ de: 'cita', bloque: 'familia' })).toBe('familia');
  expect(ambitoDe({ de: 'cita', bloque: 'pendientes' })).toBeNull();
  expect(ambitoDe({ de: 'cita', bloque: 'estudio', ambito: 'trabajo' })).toBe('trabajo');
});
