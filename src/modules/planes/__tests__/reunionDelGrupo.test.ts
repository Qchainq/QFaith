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

import type { CalendarioDelGrupo } from '../models/grupo';
import { apuntarReunion, loDeLaSemana, puntosDeLaReunion } from '../use-cases/reunionDelGrupo';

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

it('los puntos son lo leído y tres preguntas', () => {
  const puntos = puntosDeLaReunion(t, calendario(), '2026-12-31');
  expect(puntos).toHaveLength(4);
  expect(puntos[0]).toContain('Génesis 1–12');
  expect(puntos[0]).toContain('Mateo 1–4');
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
