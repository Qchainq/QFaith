// La reunión que se prepara con un toque: qué se ha leído, de qué hablar, y en qué agenda queda.
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioEncuentros } from '@modules/agenda/repositories/repositorioEncuentros';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { inicializarI18n } from '@shared/i18n';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { LARGO_DE_UN_PASO } from '@shared/services/contenido/lider';

import { lecturasDelPlan, planDeLaCasa, planesDeLaCasa } from '../contenido/planesDeLaCasa';
import type { CalendarioDelGrupo } from '../models/grupo';
import {
  apuntarReunion,
  loDeLaSemana,
  proximaReunion,
  puntosDeLaReunion,
  temasDeLaSemana,
} from '../use-cases/reunionDelGrupo';

const t = inicializarI18n().getFixedT('es');

const calendario = (extra: Partial<CalendarioDelGrupo> = {}): CalendarioDelGrupo => ({
  lecturas: ['GEN 1-3|MAT 1', 'GEN 4-6|MAT 2', 'GEN 7-9|MAT 3', 'GEN 10-12|MAT 4'],
  empieza: '2026-12-28',
  dias: [1, 2, 3, 4, 5, 6, 7],
  descansos: [],
  ...extra,
});

describe('Lo de la semana', () => {
  it('junta lo de cada libro, aunque se hayan ido alternando', () => {
    expect(loDeLaSemana(calendario(), '2026-12-31')).toBe('GEN 1-12|MAT 1-4');
  });

  it('solo cuenta los siete días de antes de la reunión, y no lo que se lee después', () => {
    expect(loDeLaSemana(calendario(), '2026-12-29')).toBe('GEN 1-6|MAT 1-2');
    expect(loDeLaSemana(calendario(), '2027-01-05')).toBe('GEN 7-12|MAT 3-4');
  });

  it('en una semana sin lecturas no hay nada que decir', () => {
    expect(loDeLaSemana(calendario(), '2026-12-20')).toBeNull();
    expect(puntosDeLaReunion(t, calendario(), '2026-12-20')).toHaveLength(3);
  });
});

describe('Cuándo es', () => {
  // Miércoles por la mañana. Se reúnen los jueves.
  const ahora = { dia: '2026-12-30', hora: '08:41' };
  const jueves = { dias: [4], hora: '20:00', lugar: 'Salón 2' };

  it('la próxima vez que se reúne el grupo, con su hora', () => {
    expect(proximaReunion(jueves, ahora)).toEqual({ dia: '2026-12-31', hora: '20:00' });
  });

  it('si es hoy, hoy; y si ya ha empezado, la siguiente', () => {
    const unJueves = '2026-12-31';
    expect(proximaReunion(jueves, { dia: unJueves, hora: '19:59' })?.dia).toBe(unJueves);
    expect(proximaReunion(jueves, { dia: unJueves, hora: '20:00' })?.dia).toBe('2027-01-07');
  });

  it('con varios días, el que llega antes; y sin hora, sin inventarla', () => {
    const suya = proximaReunion({ dias: [2, 7], hora: null, lugar: null }, ahora);
    expect(suya).toEqual({ dia: '2027-01-03', hora: '' });
  });

  it('si no han dicho cuándo se reúnen, no se sabe', () => {
    expect(proximaReunion(null, ahora)).toBeNull();
    expect(proximaReunion({ dias: [], hora: '20:00', lugar: null }, ahora)).toBeNull();
  });
});

it('los puntos son lo leído y tres preguntas', () => {
  const puntos = puntosDeLaReunion(t, calendario(), '2026-12-31');
  expect(puntos).toHaveLength(4);
  expect(puntos[0]).toContain('Génesis 1–12');
  expect(puntos[0]).toContain('Mateo 1–4');
});

it('en un plan guiado se dice de qué iban los días, y no una ristra de capítulos', () => {
  const guiado = calendario({ lecturas: lecturasDelPlan(19), empieza: '2026-12-21' });
  const temas = temasDeLaSemana({ ...guiado, guia: 19 }, '2026-12-29', 'es');
  // Del 23 al 29: sin el repaso del día 7, que no es un tema.
  const dias = planDeLaCasa(19, 'es')!.dias;
  expect(temas).toEqual([3, 4, 5, 6, 8, 9].map((numero) => dias[numero - 1]!.titulo));

  const puntos = puntosDeLaReunion(t, guiado, '2026-12-29', { temas, objetivo: 'Orar juntos' });
  expect(puntos[0]).toContain('Aprender a agradecer · La oración y el perdón');
  expect(puntos[1]).toContain('Orar juntos');
  expect(puntos.at(-1)).toBe(t('planes.grupo.reunion.practica'));
  expect(puntos.join()).not.toContain('Lucas');
  // Lo que cada quien se preguntó a solas no se propone para decirlo en voz alta.
  for (const pregunta of dias.flatMap(({ preguntas }) => preguntas)) {
    expect(puntos).not.toContain(pregunta);
  }
});

it.each(['es', 'en'])('los temas de una semana caben enteros en un punto, en %s', (idioma) => {
  const suya = inicializarI18n().getFixedT(idioma);
  for (const { guia } of planesDeLaCasa(idioma)) {
    const dias = planDeLaCasa(guia.numero, idioma)!.dias.map(({ titulo }) => titulo);
    for (let desde = 0; desde + 7 <= dias.length; desde += 1) {
      const temas = dias.slice(desde, desde + 7).join(' · ');
      const punto = suya('planes.grupo.reunion.temas', { temas });
      expect({ plan: guia.numero, largo: punto.length > LARGO_DE_UN_PASO }).toEqual({
        plan: guia.numero,
        largo: false,
      });
    }
  }
});

it('por capítulos no hay temas, ni en uno guiado que esta versión no conoce', () => {
  expect(temasDeLaSemana({ ...calendario(), guia: null }, '2026-12-31', 'es')).toEqual([]);
  expect(temasDeLaSemana({ ...calendario(), guia: 999 }, '2026-12-31', 'es')).toEqual([]);
});

it('queda en la agenda con sus puntos, y volver a guardarla no la repite', async () => {
  const almacen = crearAlmacenEnMemoria();
  const clave = crearClaveContenido('agenda');
  const derivadas = derivarClaves(generarClaveMaestra());
  const comun = {
    almacen,
    usuarioId: 'ana',
    motor: crearMotorSincronizacion({
      almacen,
      remoto: crearServidorEnMemoria(),
      usuarioId: 'ana',
      dispositivoId: 'telefono',
    }),
    claveHash: () => derivadas.claveHash,
  };
  const agenda = crearRepositorioAgenda({ ...comun, claveAgenda: () => clave });
  const encuentros = crearRepositorioEncuentros({ ...comun, clave: () => clave });
  const reunion = {
    id: '44444444-0000-4000-8000-000000000001',
    titulo: 'Reunión de los jueves',
    dia: '2026-12-31',
    hora: '19:30',
    puntos: puntosDeLaReunion(t, calendario(), '2026-12-31').map((texto, i) => ({
      id: `punto-${i}`,
      texto,
      hecho: false,
    })),
  };
  await apuntarReunion({ agenda, encuentros }, reunion);
  await apuntarReunion({ agenda, encuentros }, reunion);

  const { apuntes } = await agenda.leer();
  expect(apuntes).toMatchObject([
    { clase: 'cita', titulo: 'Reunión de los jueves', fecha: '2026-12-31', hora: '19:30' },
  ]);
  const { todos } = await encuentros.leer();
  expect(todos).toHaveLength(1);
  expect(todos[0]?.puntos).toEqual(reunion.puntos);
});

it('si el grupo buscaba algo esa semana, también se habla de eso', () => {
  const puntos = puntosDeLaReunion(t, calendario(), '2026-12-31', {
    objetivo: 'Llamar a alguien',
  });
  expect(puntos).toHaveLength(5);
  expect(puntos[1]).toContain('Llamar a alguien');
});
