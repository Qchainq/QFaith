// De los planes de lectura a recordatorios. Lo que más importa es lo que no viaja: ni cómo se
// llama el plan, que lo escribe la persona, ni qué está leyendo.
import { inscripcionDePrueba, planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import type { Inscripcion } from '@modules/planes/models/plan';

import { recordatoriosDeLectura } from '../use-cases/recordatoriosDeLectura';

const HOY = '2026-09-01';
const conAviso = (extra: Partial<Inscripcion> = {}): Inscripcion =>
  inscripcionDePrueba({ propio: planPropioDePrueba({ aviso: '07:30' }), ...extra });
const pedir = (...inscripciones: readonly Inscripcion[]) =>
  recordatoriosDeLectura(inscripciones, new Map(), HOY);

describe('qué se le pide al servicio', () => {
  it('uno en marcha, a su hora y sin nada de lo que se lee', () => {
    const [pedido] = pedir(conAviso());

    expect(pedido).toEqual({
      entidadId: 'inscripcion-1',
      categoria: 'lectura',
      ruta: 'Planes',
      recordatorio: { minutoDelDia: 450, repeticion: { tipo: 'diaria' } },
      creadoEn: '2026-08-01',
    });
    expect(JSON.stringify(pedido)).not.toMatch(/Rut|RUT|Judas/);
  });

  it('solo los días en que se lee', () => {
    const propio = planPropioDePrueba({ aviso: '21:00', dias: [6, 7] });

    expect(pedir(conAviso({ propio, aviso: '21:00', dias: [6, 7] }))[0]?.recordatorio).toEqual({
      minutoDelDia: 1260,
      repeticion: { tipo: 'semanal', dias: [6, 7] },
    });
  });

  it('uno que empieza más adelante lo dice, y uno en grupo, cuándo descansa', () => {
    const descansos = [{ desde: '2026-12-20', hasta: '2026-12-31' }];
    const propio = planPropioDePrueba({
      aviso: '07:30',
      empieza: '2026-10-01',
      grupo: { id: 'lectura-1', empieza: '2026-10-01', dias: [1, 2], descansos, comparto: false },
    });

    expect(pedir(conAviso({ propio }))[0]).toMatchObject({ desdeEl: '2026-10-01', descansos });
  });

  it.each(['paused', 'completed', 'abandoned'] as const)('uno «%s» no avisa', (estado) => {
    expect(pedir(conAviso({ estado }))).toEqual([]);
  });

  it('sin hora puesta, o con una que no es una hora, tampoco', () => {
    expect(pedir(conAviso({ aviso: null }), conAviso({ aviso: '25:99' }))).toEqual([]);
  });

  it('los que llevan más tiempo van antes: empezar otro no calla al de siempre', () => {
    const nuevo = conAviso({ id: 'nuevo', empezadoEn: '2026-08-20' });
    const deSiempre = conAviso({ id: 'de-siempre', empezadoEn: '2026-01-03' });

    expect(pedir(nuevo, deSiempre).map(({ entidadId }) => entidadId)).toEqual([
      'de-siempre',
      'nuevo',
    ]);
  });
});

it('si hoy ya se ha leído, hoy no se avisa, y del otro plan sí', () => {
  const leidos = new Map([
    ['leido', [{ completadoEn: `${HOY}T12:30:00.000Z` }]],
    ['de-ayer', [{ completadoEn: '2026-08-31T12:30:00.000Z' }]],
  ]);

  expect(
    recordatoriosDeLectura([conAviso({ id: 'leido' }), conAviso({ id: 'de-ayer' })], leidos, HOY),
  ).toEqual([
    expect.objectContaining({ entidadId: 'leido', hechoEl: HOY }),
    expect.not.objectContaining({ hechoEl: HOY }),
  ]);
});
