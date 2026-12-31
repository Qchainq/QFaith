// Lo que se paga, visto desde la agenda y desde los avisos.
import { reunirDias } from '@modules/agenda/use-cases/reunirDias';
import { recordatoriosDeAgenda } from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';

import type { Finanzas } from '../models/finanzas';
import { pagosConAviso } from '../use-cases/avisos';
import { abrirLibro } from '../use-cases/libro';
import { ahorro, cuando, deuda, fijo, finanzas, movimiento } from './datosDePrueba';

const HOY = '2026-08-15';

const dias = (mias: Finanzas, desde: string, hasta: string) =>
  [
    ...reunirDias(
      {
        apuntes: [],
        habitos: [],
        peticiones: [],
        acciones: [],
        eventos: [],
        pagos: {
          finanzas: mias,
          libro: abrirLibro(mias),
          comoSeLlama: ({ compromiso }) => compromiso.nombre,
        },
      },
      { desde, hasta, hoy: HOY },
    ),
  ].flatMap(([, renglones]) =>
    renglones.map(({ de, dia, titulo, pagado, hecho }) => ({ de, dia, titulo, pagado, hecho })),
  );

const avisos = (mias: Finanzas, ahora: string) =>
  recordatoriosDeAgenda(
    { apuntes: [], pagos: pagosConAviso({ finanzas: mias, libro: abrirLibro(mias) }) },
    new Date(ahora),
  );

describe('en la agenda', () => {
  it('el arriendo sale en su día, pagado o por pagar, y no se marca desde allí', () => {
    const mias = finanzas({
      fijos: [fijo('Arriendo', { cuando: cuando('2026-07-20') })],
      movimientos: [
        movimiento('gasto', 1_000_000, '2026-07-19', {
          origen: { fijoId: 'Arriendo', dia: '2026-07-20' },
        }),
      ],
    });
    expect(dias(mias, '2026-07-01', '2026-08-31')).toEqual([
      { de: 'pago', dia: '2026-07-20', titulo: 'Arriendo', pagado: true, hecho: null },
      { de: 'pago', dia: '2026-08-20', titulo: 'Arriendo', pagado: false, hecho: null },
    ]);
  });

  it('también la cuota de una deuda y lo que se aparta; el salario y lo que se saltó, no', () => {
    const mias = finanzas({
      fijos: [
        fijo('Salario', { de: 'ingreso', cuando: cuando('2026-08-30') }),
        fijo('Internet', { cuando: cuando('2026-08-20', { saltadas: ['2026-08-20'] }) }),
      ],
      deudas: [deuda('Banco', { cuota: 100_000, cuando: cuando('2026-08-25') })],
      ahorros: [ahorro('Viaje', { aporte: 50_000, cuando: cuando('2026-08-28') })],
    });
    expect(dias(mias, '2026-08-01', '2026-08-31').map(({ titulo }) => titulo)).toEqual([
      'Banco',
      'Viaje',
    ]);
  });

  it('una deuda saldada ya no pide nada', () => {
    const mias = finanzas({
      deudas: [deuda('Banco', { inicial: 100_000, cuota: 100_000, cuando: cuando('2026-08-25') })],
      movimientos: [movimiento('pago', 100_000, '2026-08-10', { deudaId: 'Banco' })],
    });
    expect(dias(mias, HOY, '2026-08-31')).toEqual([]);
  });
});

describe('los avisos', () => {
  const conAviso = (primera: string, suyo = {}) => cuando(primera, { aviso: 0, ...suyo });

  it('suena el de la próxima vez, con su categoría, y dice qué día abrir', () => {
    const mias = finanzas({ fijos: [fijo('Arriendo', { cuando: conAviso('2026-07-20') })] });
    const [primero] = avisos(mias, `${HOY}T12:00:00.000Z`);
    expect(primero).toMatchObject({
      entidadId: 'Arriendo',
      categoria: 'finanzas',
      ruta: 'Finanzas',
      dia: '2026-08-20',
      recordatorio: { minutoDelDia: 9 * 60, repeticion: { tipo: 'unica', fecha: '2026-08-20' } },
    });
  });

  it('de lo que se pagó antes de tiempo ya no se avisa', () => {
    const mias = finanzas({
      fijos: [fijo('Arriendo', { cuando: conAviso('2026-07-20') })],
      movimientos: [
        movimiento('gasto', 1_000_000, '2026-08-14', {
          origen: { fijoId: 'Arriendo', dia: '2026-08-20' },
        }),
      ],
    });
    expect(avisos(mias, `${HOY}T12:00:00.000Z`)[0]?.dia).toBe('2026-09-20');
  });

  it('pasada la última cuota no queda ninguno, y sin aviso pedido tampoco', () => {
    const mias = finanzas({
      deudas: [deuda('Banco', { cuotas: 2, cuando: conAviso('2026-08-20') })],
      fijos: [fijo('Arriendo', { cuando: cuando('2026-08-20') })],
    });
    expect(avisos(mias, `${HOY}T12:00:00.000Z`).map(({ dia }) => dia)).toEqual([
      '2026-08-20',
      '2026-09-20',
    ]);
  });
});
