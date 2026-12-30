// Lo que se dice al poner la hora, si ya hay muchos: qué días no sonará y cuál.
import { LIMITES_MAXIMOS } from '@shared/services/notificaciones/politica';
import type { Repeticion } from '@shared/services/notificaciones/programacion';
import {
  PREFERENCIAS_POR_DEFECTO,
  type RecordatorioPedido,
} from '@shared/services/notificaciones/servicioNotificaciones';

import { agruparDias, conEste, loQuePasaDelMaximo } from '../use-cases/maximoAlDia';

// Martes, y en Bogotá son las siete de la mañana.
const AHORA = new Date('2026-09-01T12:00:00.000Z');
const CADA_DIA: Repeticion = { tipo: 'diaria' };
const cada = (...dias: number[]): Repeticion => ({ tipo: 'semanal', dias });

const pedir = (
  entidadId: string,
  minutoDelDia: number,
  repeticion: Repeticion = CADA_DIA,
  categoria: 'habito' | 'oracion' | 'sermon' = 'habito',
): RecordatorioPedido => ({
  entidadId,
  categoria,
  ruta: 'Habitos',
  recordatorio: { minutoDelDia, repeticion },
});
const preguntar = (
  este: RecordatorioPedido,
  pedidos: readonly RecordatorioPedido[],
  espiritualesAlDia = 3,
) =>
  loQuePasaDelMaximo(
    este,
    pedidos,
    {
      ...PREFERENCIAS_POR_DEFECTO,
      activas: true,
      limites: { ...LIMITES_MAXIMOS, espiritualesAlDia },
    },
    AHORA,
  );

const TRES_LOS_LUNES = [540, 600, 660].map((minuto) => pedir(`${minuto}`, minuto, cada(1)));

it('uno de cada día dice qué días no sonará, y no que no sonará nunca', () => {
  expect(preguntar(pedir('nuevo', 720), TRES_LOS_LUNES)).toEqual({
    quien: 'este',
    dias: [{ cada: 1 }],
  });
});

it('si no queda sitio ninguno de sus días, se dice que no sonará', () => {
  expect(preguntar(pedir('nuevo', 720, cada(1)), TRES_LOS_LUNES)).toEqual({
    quien: 'este',
    dias: null,
  });
});

it('donde caben todos no se dice nada', () => {
  expect(preguntar(pedir('nuevo', 720, cada(2)), TRES_LOS_LUNES)).toBeNull();
  // A la misma hora que otro llegan juntos, y son uno.
  expect(preguntar(pedir('nuevo', 600, cada(1)), TRES_LOS_LUNES)).toBeNull();
});

it('un hábito va antes que una oración: la que calla es ella, y se dice cuándo', () => {
  const oracion = pedir('oracion', 660, cada(1, 4), 'oracion');
  expect(preguntar(pedir('nuevo', 720, cada(4)), [oracion], 1)).toEqual({
    quien: 'otro',
    dias: [{ cada: 4 }],
  });
  const diaria = pedir('oracion', 660, CADA_DIA, 'oracion');
  expect(preguntar(pedir('nuevo', 720), [diaria], 1)).toEqual({ quien: 'otro', dias: null });
});

it('lo que ya no cabía antes no es culpa de este', () => {
  const llenos = [...TRES_LOS_LUNES, pedir('cuarto', 690, cada(1))];
  expect(preguntar(pedir('nuevo', 720, cada(2)), llenos)).toBeNull();
});

it('al cambiar uno que ya estaba, no se cuenta dos veces', () => {
  expect(preguntar(pedir('600', 780, cada(1)), TRES_LOS_LUNES)).toBeNull();
});

it('uno nuevo se pone detrás de los de su tipo, que es donde quedará al guardarlo', () => {
  const habito = pedir('h', 540);
  const oracion = pedir('o', 600, CADA_DIA, 'oracion');
  const orden = conEste([habito, oracion], pedir('nuevo', 660)).map(({ entidadId }) => entidadId);
  expect(orden).toEqual(['h', 'nuevo', 'o']);
});

it('uno de hace tiempo al que se le pone aviso hoy va en su sitio, y calla el de después', () => {
  const deAntes = { ...pedir('viejo', 720), creadoEn: '2025-03-01T08:00:00.000Z' };
  const deDespues = { ...pedir('nuevo', 540), creadoEn: '2026-08-01T08:00:00.000Z' };
  const oracion = pedir('o', 600, CADA_DIA, 'oracion');
  const orden = conEste([deDespues, oracion], deAntes).map(({ entidadId }) => entidadId);
  expect(orden).toEqual(['viejo', 'nuevo', 'o']);
  expect(preguntar(deAntes, [deDespues], 1)).toEqual({ quien: 'otro', dias: null });
  // Al revés, el que no suena es el que se está poniendo.
  expect(preguntar(deDespues, [deAntes], 1)).toEqual({ quien: 'este', dias: null });
});

it('un día suelto se nombra por su fecha, y todos los de la semana por su nombre', () => {
  const martes = Array.from({ length: 8 }, (_, i) =>
    new Date(Date.UTC(2026, 8, 1 + i * 7)).toISOString().slice(0, 10),
  );
  expect(agruparDias(['2026-10-15', ...martes, '2026-09-17'])).toEqual([
    { cada: 2 },
    { fecha: '2026-09-17' },
    { fecha: '2026-10-15' },
  ]);
});
