// Cómo va una deuda, el plan para salir de todas, y lo que se guarda de lo que se escribe.
import type { Deuda, Finanzas } from '../models/finanzas';
import {
  comoVaLaDeuda,
  cuotasDesde,
  diferenciaEntre,
  extraEn,
  laQueTocaAhora,
  mesDelFin,
  planDe,
  saldadaEl,
} from '../use-cases/comoVaLaDeuda';
import {
  contenidoDeDeuda,
  deudaEnBlanco,
  escribirTasa,
  formularioDeDeuda,
  leerTasa,
  type FormularioDeuda,
} from '../use-cases/formularioDeDeuda';
import { abrirLibro } from '../use-cases/libro';
import { cuando, deuda, finanzas, movimiento } from './datosDePrueba';

const HOY = '2026-08-15';
const como = (suya: Partial<Deuda>, movimientos: Finanzas['movimientos'] = []) => {
  const mias = finanzas({ deudas: [deuda('d', suya)], movimientos });
  return comoVaLaDeuda(mias.deudas[0]!, mias, abrirLibro(mias), HOY);
};
const pago = (valor: number, dia: string, vez: string | null = null) =>
  movimiento('pago', valor, dia, {
    deudaId: 'd',
    origen: vez === null ? null : { fijoId: 'd', dia: vez },
  });

describe('cómo va una deuda', () => {
  it('cuenta el avance desde el valor inicial, si se dijo', () => {
    const va = como({ valorInicial: 2_000_000, inicial: 1_000_000 }, [pago(500_000, '2026-08-01')]);
    expect(va).toMatchObject({ saldo: 500_000, deCuanto: 2_000_000, pagado: 1_500_000 });
    expect(va.parte).toBeCloseTo(0.75);
    expect(va.estado).toBe('alDia');
  });

  it('dice cuándo hay una cuota sin apuntar, y cuántas quedan', () => {
    const suya = { cuota: 100_000, cuotas: 12, pagadasAntes: 3, cuando: cuando('2026-07-05') };
    const va = como(suya, [pago(100_000, '2026-07-05', '2026-07-05')]);
    expect(va).toMatchObject({ estado: 'cuotaAtras', cuotasPagadas: 4, cuotasQueQuedan: 8 });
    expect(va.veces.vencidas.map(({ dia }) => dia)).toEqual(['2026-08-05']);
  });

  it('un abono aparte no es una cuota', () => {
    const suya = deuda('d', { cuando: cuando('2026-07-05') });
    const movimientos = [
      pago(1, '2026-07-05', '2026-07-05'),
      pago(1, '2026-07-20'),
      pago(1, '2026-06-05', '2026-06-05'),
    ];
    expect(cuotasDesde(suya, movimientos, '2026-07-05')).toBe(1);
    // Sin día de pago, cada pago que se apunta es una.
    expect(cuotasDesde(suya, movimientos, null)).toBe(3);
  });

  it('pagada del todo, dice cuándo; y lo que se pagó de más no es una deuda al revés', () => {
    const suya = deuda('d');
    const movimientos = [pago(1_100_000, '2026-08-02')];
    expect(como({}, movimientos)).toMatchObject({
      estado: 'saldada',
      saldo: 0,
      deMas: 100_000,
      parte: 1,
    });
    expect(saldadaEl(suya, movimientos)).toBe('2026-08-02');
    expect(saldadaEl(suya, [])).toBeNull();
  });

  it('una tarjeta sin saldo no está terminada, y no avanza hacia ningún sitio', () => {
    expect(como({ tipo: 'tarjeta', inicial: 0, cupo: 5_000_000 })).toMatchObject({
      estado: 'sinSaldo',
      parte: null,
      cupoLibre: 5_000_000,
    });
  });

  it('dice si con su cuota no baja', () => {
    expect(como({ tasa: 5, tasaEs: 'mensual', cuota: 50_000 }).noBaja).toBe(true);
    expect(como({ tasa: 5, tasaEs: 'mensual', cuota: 60_000 }).noBaja).toBe(false);
    expect(como({ tasa: 5, tasaEs: 'mensual' }).noBaja).toBe(false);
  });
});

describe('el plan', () => {
  // La pequeña tiene poco interés; la grande, mucho.
  const mias = finanzas({
    deudas: [
      deuda('grande', { inicial: 3_000_000, tasa: 3, tasaEs: 'mensual', cuota: 200_000 }),
      deuda('chica', { inicial: 500_000, tasa: 1, tasaEs: 'mensual', cuota: 50_000 }),
      deuda('fuera', { inicial: 90_000, moneda: 'USD', cuota: 1000 }),
      deuda('pagada', { inicial: 0, tipo: 'tarjeta' }),
    ],
  });
  const libro = abrirLibro(mias);
  const plan = planDe(mias, libro, 'COP', 100_000);

  it('solo mezcla las de una moneda con algo por pagar', () => {
    expect(plan.deudas.map(({ id }) => id)).toEqual(['grande', 'chica']);
    expect(plan).toMatchObject({ saldo: 3_500_000, enCuotas: 250_000 });
    expect(plan.sinCuota).toEqual([]);
    expect(plan.sinTasa).toEqual([]);
    expect(plan.noBajan).toEqual([]);
  });

  it('cada forma empieza por la suya, y las dos acaban antes que ahora', () => {
    expect(plan.bola.orden[0]?.id).toBe('chica');
    expect(laQueTocaAhora(plan, 'bola', libro)?.id).toBe('chica');
    expect(laQueTocaAhora(plan, 'avalancha', libro)?.id).toBe('grande');
    expect(plan.bola.meses!).toBeLessThan(plan.comoAhora.meses!);
    expect(plan.avalancha.intereses).toBeLessThan(plan.bola.intereses);
  });

  it('dice en qué se diferencian', () => {
    const { menosIntereses, laPrimeraAntes } = diferenciaEntre(plan)!;
    expect(menosIntereses).toBe(plan.bola.intereses - plan.avalancha.intereses);
    expect(laPrimeraAntes).toBeGreaterThan(0);
  });

  it('señala lo que falta por saber y las que no bajan', () => {
    const otro = finanzas({
      deudas: [deuda('sinNada'), deuda('ahogada', { tasa: 10, tasaEs: 'mensual', cuota: 50_000 })],
    });
    const suyo = planDe(otro, abrirLibro(otro), 'COP', 0);
    expect(suyo.sinCuota.map(({ id }) => id)).toEqual(['sinNada']);
    expect(suyo.sinTasa.map(({ id }) => id)).toEqual(['sinNada']);
    expect(suyo.noBajan.map(({ id }) => id)).toEqual(['ahogada']);
    expect(suyo.comoAhora.meses).toBeNull();
    expect(diferenciaEntre(suyo)).toBeNull();
  });

  it('lo extra solo vale en la moneda de la persona', () => {
    expect(extraEn({ moneda: 'COP', extra: 5 }, 'COP')).toBe(5);
    expect(extraEn({ moneda: 'COP', extra: 5 }, 'USD')).toBe(0);
  });

  it('el mes en que se acabaría', () => {
    expect(mesDelFin(HOY, 1)).toBe('2026-09');
    expect(mesDelFin(HOY, 17)).toBe('2028-01');
  });
});

describe('lo que se escribe de una deuda', () => {
  const guardar = (valores: Partial<FormularioDeuda>) =>
    contenidoDeDeuda(
      { ...deudaEnBlanco('COP', HOY), acreedor: 'Banco', inicial: 1_000_000, ...valores },
      { hoy: HOY, movimientos: [], habia: null },
    );
  const queFalta = (valores: Partial<FormularioDeuda>): string => {
    try {
      guardar(valores);
      return '';
    } catch (fallo) {
      return (fallo as { claveMensaje: string }).claveMensaje.replace(
        'finanzas.deudas.errores.',
        '',
      );
    }
  };

  it('la tasa se lee con coma y con punto, y se escribe como en cada idioma', () => {
    expect(['26,8', '26.8 %', '', ' ', 'dos', '1.2.3', '.'].map(leerTasa)).toEqual([
      26.8,
      26.8,
      null,
      null,
      undefined,
      undefined,
      undefined,
    ]);
    expect(escribirTasa(26.804, 'es')).toBe('26,8');
    expect(escribirTasa(26.804, 'en')).toBe('26.8');
  });

  it('guarda lo que se sabe y deja en blanco lo demás', () => {
    expect(guardar({ tasa: '26,8', cuotas: '12', pagadas: '2', cuota: 100_000 })).toMatchObject({
      clase: 'deuda',
      tasa: 26.8,
      cuotas: 12,
      pagadasAntes: 2,
      cuando: null,
      cupo: null,
    });
    expect(guardar({ tipo: 'tarjeta', inicial: 0, cupo: 5, cuotas: '3' })).toMatchObject({
      inicial: 0,
      cupo: 5,
      cuotas: null,
    });
  });

  it('dice qué falta', () => {
    expect(queFalta({ acreedor: ' ' })).toBe('sinAcreedor');
    expect(queFalta({ acreedor: 'x'.repeat(300) })).toBe('acreedorLargo');
    expect(queFalta({ inicial: null })).toBe('sinSaldo');
    expect(queFalta({ inicial: 0 })).toBe('sinSaldo');
    expect(queFalta({ tasa: 'mucho' })).toBe('tasaRara');
    expect(queFalta({ cuotas: '1,5' })).toBe('cuotasRaras');
    expect(queFalta({ cuotas: '3', pagadas: '4' })).toBe('masPagadas');
  });

  it('abrirla y guardarla sin tocar nada no cambia nada', () => {
    const suya = deuda('d', {
      cuotas: 12,
      pagadasAntes: 3,
      tasa: 26.8,
      cuota: 100_000,
      cuando: cuando('2026-07-05'),
    });
    const movimientos = [pago(100_000, '2026-07-05', '2026-07-05')];
    const mostrado = { ...suya.cuando!, primera: '2026-08-05' };
    const valores = formularioDeDeuda(suya, { cuando: mostrado, movimientos, idioma: 'es' });
    // Lleva cuatro: las tres de antes y la que consta.
    expect(valores.pagadas).toBe('4');
    const { id, creadoEn, actualizadoEn, ...contenido } = suya;
    void [id, creadoEn, actualizadoEn];
    expect(
      contenidoDeDeuda(valores, { hoy: HOY, movimientos, habia: { deuda: suya, mostrado } }),
    ).toEqual(contenido);
  });
});
