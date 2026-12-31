// Los dos avisos para organizarse: cuándo suenan, y cuándo se callan solos.
import { HORARIO_SUPUESTO, type ContenidoHorario } from '@modules/agenda/models/organizacion';
import { claveDelAviso, claveDeOrganizar } from '@modules/agenda/models/clave';
import { leerAvisoTocado } from '@shared/services/notificaciones/aperturaDeNotificacion';
import {
  avisosParaProgramar,
  decidirAvisos,
  MAXIMO_EN_EL_TELEFONO,
} from '@shared/services/notificaciones/planDeAvisos';
import type { Preferencias } from '@shared/services/notificaciones/servicioNotificaciones';
import { PREFERENCIAS_POR_DEFECTO } from '@shared/services/notificaciones/servicioNotificaciones';

import { recordatoriosDeAgenda, type ApunteConAviso } from '../use-cases/recordatoriosDeAgenda';
import {
  proximoDeOrganizar,
  recordatorioDeOrganizar,
  recordatoriosDeOrganizar,
  type ParaOrganizarse,
} from '../use-cases/recordatoriosDeOrganizar';

/** Un jueves, a las diez de la mañana. */
const AHORA = new Date(2027, 0, 7, 10, 0);
const HOY = '2027-01-07';
const PREFERENCIAS: Preferencias = { ...PREFERENCIAS_POR_DEFECTO, activas: true };

const para = (
  horario: Partial<ContenidoHorario>,
  {
    semanas = [],
    preparados = [],
  }: { semanas?: readonly string[]; preparados?: readonly string[] } = {},
): ParaOrganizarse => ({
  horario: { ...HORARIO_SUPUESTO, ...horario },
  semanas: new Set(semanas),
  dias: new Map(preparados.map((dia) => [dia, { preparado: true }])),
});
const LOS_DOS = { avisoDeSemana: '18:00', avisoDeManana: '21:00' };

const puestos = (uno: ParaOrganizarse, preferencias = PREFERENCIAS) =>
  avisosParaProgramar(
    decidirAvisos(recordatoriosDeOrganizar(uno, HOY), preferencias, AHORA),
    preferencias,
    AHORA,
  );
const cadencias = (uno: ParaOrganizarse) => puestos(uno).map(({ cadencia }) => cadencia);

it('sin pedirlos no hay ninguno', () => {
  expect(recordatoriosDeOrganizar(para({}), HOY)).toEqual([]);
});

it('uno el día de preparar la semana y otro cada noche, y siguen aunque no se abra', () => {
  expect(cadencias(para(LOS_DOS))).toEqual([{ tipo: 'semanal', dia: 7 }, { tipo: 'diaria' }]);
  expect(cadencias(para({ avisoDeSemana: '18:00', semanaEl: 1 }))).toEqual([
    { tipo: 'semanal', dia: 1 },
  ]);
});

it('con la semana preparada, o dejada para otra vez, ese domingo no suena; el siguiente sí', () => {
  const lista = para({ avisoDeSemana: '18:00' }, { semanas: ['2027-01-11'] });
  const fechas = cadencias(lista).map((una) => (una.tipo === 'unica' ? una.fecha : una.tipo));
  expect(fechas).not.toContain('2027-01-10');
  expect(fechas[0]).toBe('2027-01-17');
});

it('quien la prepara el lunes prepara la de ese lunes', () => {
  const cadaLunes = { avisoDeSemana: '08:00', semanaEl: 1 };
  const [uno] = recordatoriosDeOrganizar(para(cadaLunes, { semanas: ['2027-01-11'] }), HOY);
  expect(uno?.descansos).toEqual([{ desde: '2027-01-11', hasta: '2027-01-11' }]);
  // La de la semana anterior no cuenta para este.
  const [otro] = recordatoriosDeOrganizar(para(cadaLunes, { semanas: ['2027-01-04'] }), HOY);
  expect(otro?.descansos).toBeUndefined();
});

it('con mañana ya preparado, esta noche no suena; y las demás noches se siguen repitiendo', () => {
  const lista = cadencias(para({ avisoDeManana: '21:00' }, { preparados: ['2027-01-08'] }));
  expect(lista).not.toContainEqual({ tipo: 'unica', fecha: HOY });
  expect(lista).toContainEqual({ tipo: 'unica', fecha: '2027-01-14' });
  expect(lista.filter(({ tipo }) => tipo === 'semanal')).toHaveLength(6);
});

it('un día en el que solo se eligió lo importante todavía no está preparado', () => {
  const uno = { ...para({ avisoDeManana: '21:00' }), dias: new Map([[HOY, { preparado: false }]]) };
  expect(recordatoriosDeOrganizar(uno, HOY)[0]?.descansos).toBeUndefined();
});

it('cambiar la hora sustituye al de antes: nunca hay dos', () => {
  const ids = (hora: string) => puestos(para({ avisoDeManana: hora })).map(({ id }) => id);
  expect(ids('21:00')).toEqual(ids('19:30'));
});

it('respeta las horas sin avisos, los avisos apagados y los de la agenda apagados', () => {
  const uno = para(LOS_DOS);
  expect(
    puestos(uno, { ...PREFERENCIAS, silencio: { desdeMinuto: 20 * 60, hastaMinuto: 7 * 60 } }).map(
      ({ minutoDelDia }) => minutoDelDia,
    ),
  ).toEqual([18 * 60]);
  expect(puestos(uno, { ...PREFERENCIAS, activas: false })).toEqual([]);
  expect(puestos(uno, { ...PREFERENCIAS, apagadas: new Set(['agenda']) })).toEqual([]);
});

it('no le quitan el sitio a un hábito: no cuentan para el máximo del día', () => {
  const ninguno = { ...PREFERENCIAS.limites, espiritualesAlDia: 0 };
  expect(puestos(para(LOS_DOS), { ...PREFERENCIAS, limites: ninguno })).toHaveLength(2);
});

it('con la agenda llena caben los de todos en un iPhone, y los que se repiten no se caen', () => {
  const cita = (i: number): ApunteConAviso => ({
    id: `c${i}`,
    clase: 'cita',
    fecha: '2027-01-08',
    hora: '10:00',
    aviso: i,
    repeticion: { cada: 'dia', intervalo: 1, dias: [], orden: null, hasta: null },
    completadaEn: null,
    saltadas: [],
    hechas: [],
  });
  const todos = [
    ...recordatoriosDeAgenda({ apuntes: [cita(5), cita(10), cita(15)] }, AHORA),
    ...recordatoriosDeOrganizar(
      para(LOS_DOS, { semanas: ['2027-01-11'], preparados: ['2027-01-08'] }),
      HOY,
    ),
  ];
  const lista = avisosParaProgramar(decidirAvisos(todos, PREFERENCIAS, AHORA), PREFERENCIAS, AHORA);
  expect(lista.length).toBeLessThanOrEqual(MAXIMO_EN_EL_TELEFONO);
  expect(lista.filter(({ cadencia }) => cadencia.tipo === 'semanal')).toHaveLength(6);
});

it('dice de qué es solo a quien lo ha pedido, y con palabras suyas', () => {
  const textos = (detalle: Preferencias['detalle']) =>
    puestos(para(LOS_DOS), { ...PREFERENCIAS, detalle }).map(({ claveCuerpo }) => claveCuerpo);
  expect(new Set(textos('generico'))).toEqual(new Set(['notificaciones.visible.generico.cuerpo']));
  expect(textos('area')).toEqual([
    'notificaciones.visible.semana.cuerpo',
    'notificaciones.visible.manana.cuerpo',
  ]);
});

it('al tocarlo se entiende, y lleva a su herramienta', () => {
  // Fuera de la aplicación solo viaja un identificador: con otra cosa el aviso no abriría nada.
  const abren = puestos(para(LOS_DOS)).map((aviso) => {
    const tocado = leerAvisoTocado({
      ruta: aviso.ruta,
      entidadId: aviso.entidadId,
      categoria: aviso.categoria,
    });
    return tocado === null ? null : claveDelAviso(tocado.entidadId);
  });
  expect(abren).toEqual([claveDeOrganizar('semana'), claveDeOrganizar('manana')]);
  expect(claveDelAviso('de-una-cita')).toBe('de-una-cita');
});

describe('cuándo suena el próximo', () => {
  const proximo = (cual: 'semana' | 'manana', uno: ParaOrganizarse, ahora = AHORA) => {
    const pedido = recordatorioDeOrganizar(cual, uno, HOY);
    return pedido === undefined ? null : proximoDeOrganizar(pedido, ahora);
  };
  it('hoy, si todavía no ha pasado la hora', () => {
    expect(proximo('manana', para(LOS_DOS))).toEqual({ dia: HOY, seSalta: false });
    const deNoche = new Date(2027, 0, 7, 21, 1);
    expect(proximo('manana', para(LOS_DOS), deNoche)).toEqual({
      dia: '2027-01-08',
      seSalta: false,
    });
  });
  it('y si ya está preparado, el siguiente', () => {
    const lista = para(LOS_DOS, { semanas: ['2027-01-11'], preparados: ['2027-01-08'] });
    expect(proximo('semana', lista)).toEqual({ dia: '2027-01-17', seSalta: true });
    expect(proximo('manana', lista)).toEqual({ dia: '2027-01-08', seSalta: true });
  });
});
