// Las veces de un pago fijo, y lo que se guarda de lo que se escribe.
import { abrirLibro } from '../use-cases/libro';
import {
  alElegirClase,
  alElegirDe,
  contenidoDePago,
  enOtraMoneda,
  formularioDeFijo,
  pagoDesdeMovimiento,
  pagoEnBlanco,
  type FormularioPago,
} from '../use-cases/formularioDePago';
import {
  compromisoDe,
  cuandoAlAbrir,
  cuandoAlGuardar,
  historiaDe,
  mediaDeLoPagado,
  vezDeLaQueSeHabla,
} from '../use-cases/historiaDeVeces';
import { aPorCiento, porMoneda } from '../use-cases/porMoneda';
import { ASPECTO_DE_PAGO, aspectoDeCategoria, aspectoDeMovimiento } from '../components/aspecto';
import { aspectoDeCompromiso, aspectoDeFijo } from '../components/pagos/aspectoDeVez';
import type { Finanzas } from '../models/finanzas';
import { cuando, fijo, finanzas, movimiento } from './datosDePrueba';

const HOY = '2026-08-15';

const historia = (mias: Finanzas, id = 'a') =>
  historiaDe(compromisoDe(mias, abrirLibro(mias), id)!, mias.movimientos, HOY);
const pago = (valor: number, dia: string, vez = dia) =>
  movimiento('gasto', valor, dia, { origen: { fijoId: 'a', dia: vez } });

describe('los totales', () => {
  it('cada moneda va aparte, y la de la persona primero', () => {
    expect(
      porMoneda(
        [
          { moneda: 'USD', valor: 500 },
          { moneda: 'COP', valor: 1000 },
          { moneda: 'COP', valor: null },
          { moneda: 'COP', valor: 200 },
        ],
        'COP',
      ),
    ).toEqual([
      { moneda: 'COP', suma: 1200, sinValor: 1 },
      { moneda: 'USD', suma: 500, sinValor: 0 },
    ]);
    expect(porMoneda([], 'COP')).toEqual([]);
  });

  it('mientras falte algo, no dice cien', () => {
    expect([0.999, 1, 0.004, -0.2].map(aPorCiento)).toEqual([99, 100, 0, 0]);
  });
});

describe('las veces de un pago', () => {
  const arriendo = fijo('a', { cuando: cuando('2026-06-05', { saltadas: ['2026-07-05'] }) });

  it('dice las que quedaron atrás, la próxima y las que ya pasaron', () => {
    const suya = historia(
      finanzas({ fijos: [arriendo], movimientos: [pago(900_000, '2026-06-07', '2026-06-05')] }),
    );
    expect(suya.vencidas.map(({ dia }) => dia)).toEqual(['2026-08-05']);
    expect(suya.proxima?.dia).toBe('2026-09-05');
    expect(suya.pasadas.map(({ dia, estado }) => [dia, estado])).toEqual([
      ['2026-07-05', 'saltada'],
      ['2026-06-05', 'pagada'],
    ]);
  });

  it('las que se pagaron siguen ahí aunque después cambiara el día', () => {
    const suya = historia(
      finanzas({
        fijos: [fijo('a', { cuando: cuando('2026-08-20') })],
        movimientos: [pago(1, '2026-07-05')],
      }),
    );
    expect(suya.pasadas.map(({ dia }) => dia)).toEqual(['2026-07-05']);
  });

  it('se habla de la que se pide; si no, de la más antigua por hacer', () => {
    const suya = historia(finanzas({ fijos: [arriendo] }));
    expect(vezDeLaQueSeHabla(suya, undefined)?.dia).toBe('2026-06-05');
    expect(vezDeLaQueSeHabla(suya, '2026-09-05')?.dia).toBe('2026-09-05');
    expect(vezDeLaQueSeHabla(suya, '2020-01-01')?.dia).toBe('2026-06-05');
    expect(vezDeLaQueSeHabla({ vencidas: [], proxima: null, pasadas: [] }, undefined)).toBeNull();
  });

  it('de lo que era una sola vez y ya se pagó, se habla de esa', () => {
    const suya = historia(
      finanzas({
        fijos: [fijo('a', { cuando: cuando('2026-08-01', { repeticion: null }) })],
        movimientos: [pago(5, '2026-08-01')],
      }),
    );
    expect(vezDeLaQueSeHabla(suya, undefined)?.estado).toBe('pagada');
  });

  it('en pausa también se puede mirar', () => {
    expect(historia(finanzas({ fijos: [{ ...arriendo, enPausa: true }] })).proxima?.dia).toBe(
      '2026-09-05',
    );
  });

  it('la media sale de las pagadas en su moneda, y con una no hay media', () => {
    const con = (...movimientos: Finanzas['movimientos']) =>
      mediaDeLoPagado(historia(finanzas({ fijos: [arriendo], movimientos })), 'COP');
    expect(con(pago(100, '2026-06-05'), pago(201, '2026-08-05'))).toBe(151);
    expect(con(pago(100, '2026-06-05'))).toBeNull();
    expect(con(pago(100, '2026-06-05'), { ...pago(300, '2026-08-05'), moneda: 'USD' })).toBeNull();
  });
});

describe('cómo se ve cada pago', () => {
  const visto = (suyo: Parameters<typeof fijo>[1]) => {
    const uno = fijo('a', suyo);
    const mias = finanzas({ fijos: [uno] });
    const comoVez = aspectoDeCompromiso(compromisoDe(mias, abrirLibro(mias), 'a')!);
    // Se ve igual en lo que viene que en la lista de lo fijo.
    expect(aspectoDeFijo(uno)).toEqual(comoVez);
    return comoVez;
  };

  it('el diezmo se ve como en los movimientos, y no como «otro»', () => {
    const suyo = { categoria: 'generosidad', dar: 'diezmo' } as const;
    const comoMovimiento = aspectoDeMovimiento(movimiento('gasto', 1, HOY, suyo));
    expect(visto({ que: 'otro', ...suyo })).toEqual(comoMovimiento);
    expect(visto({ que: 'suscripcion', ...suyo })).toEqual(comoMovimiento);
  });

  it('en lo demás manda su clase, y de «otro», en qué se gasta', () => {
    expect(visto({ que: 'arriendo', categoria: 'familia' })).toEqual(ASPECTO_DE_PAGO.arriendo);
    expect(visto({ que: 'otro', categoria: 'salud' })).toEqual(aspectoDeCategoria('salud'));
    expect(visto({ que: 'otro', categoria: 'otros' })).toEqual(ASPECTO_DE_PAGO.otro);
    expect(visto({ que: 'otro', categoria: null })).toEqual(ASPECTO_DE_PAGO.otro);
    expect(visto({ de: 'ingreso', categoria: 'salario' })).toEqual(aspectoDeCategoria('salario'));
  });
});

describe('el día, al escribirlo', () => {
  it('se enseña el de la próxima vez, y si no se toca se queda el de siempre', () => {
    // El 28 de febrero de lo que cae el 31.
    const guardado = cuando('2025-12-31');
    const vez = { dia: '2026-02-28' } as Parameters<typeof cuandoAlAbrir>[1];
    const mostrado = cuandoAlAbrir(guardado, vez);
    expect(mostrado.primera).toBe('2026-02-28');
    expect(
      cuandoAlGuardar({ ...mostrado, aviso: 60 }, { guardado, mostrado }, '2026-02-20'),
    ).toEqual({ ...guardado, aviso: 60 });
  });

  it('si se cambia el día, vale el nuevo', () => {
    const guardado = cuando('2026-01-05');
    const mostrado = { ...guardado, primera: '2026-08-05' };
    const escrito = { ...mostrado, primera: '2026-08-10' };
    expect(cuandoAlGuardar(escrito, { guardado, mostrado }, HOY).primera).toBe('2026-08-10');
  });

  it('uno nuevo que empezó hace meses no nace con meses vencidos', () => {
    expect(cuandoAlGuardar(cuando('2026-01-05'), null, HOY).primera).toBe('2026-08-05');
    expect(cuandoAlGuardar(cuando('2026-08-20'), null, HOY).primera).toBe('2026-08-20');
    expect(cuandoAlGuardar(cuando('2026-01-31'), null, HOY).primera).toBe('2026-07-31');
  });
});

describe('lo que se escribe de un pago', () => {
  const blanco = pagoEnBlanco('pago', 'COP', HOY);
  const guardar = (valores: Partial<FormularioPago>) =>
    contenidoDePago({ ...blanco, ...valores }, { comoSeLlama: 'Arriendo', hoy: HOY, habia: null });

  it('la clase propone en qué se gasta, y lo elegido a mano no se cambia', () => {
    expect(alElegirClase(blanco, 'servicios')).toEqual({
      que: 'servicios',
      categoria: 'servicios',
      dar: null,
      varia: true,
    });
    expect(alElegirClase({ ...blanco, categoria: 'familia' }, 'servicios').categoria).toBe(
      undefined,
    );
    expect(alElegirDe(blanco, 'ingreso')).toEqual({
      de: 'ingreso',
      dar: null,
      categoria: 'salario',
    });
    expect(alElegirDe(blanco, 'pago')).toEqual({});
  });

  it('sin nombre se queda con el de su clase', () => {
    expect(guardar({ valor: 900_000 })).toMatchObject({
      clase: 'fijo',
      nombre: 'Arriendo',
      valor: 900_000,
      enPausa: false,
    });
  });

  it('dice qué falta', () => {
    const queFalta = (valores: Partial<FormularioPago>): string => {
      try {
        guardar(valores);
        return '';
      } catch (fallo) {
        return (fallo as { claveMensaje: string }).claveMensaje;
      }
    };
    expect(queFalta({})).toBe('finanzas.pagos.errores.sinValor');
    expect(queFalta({ valor: 1, que: 'otro' })).toBe('finanzas.pagos.errores.sinNombre');
    expect(queFalta({ valor: 1, nombre: 'x'.repeat(300) })).toBe(
      'finanzas.pagos.errores.nombreLargo',
    );
    expect(queFalta({ valor: 1, persona: 'x'.repeat(300) })).toBe(
      'finanzas.pagos.errores.personaLarga',
    );
    expect(queFalta({ valor: 1, nota: 'x'.repeat(50_000) })).toBe(
      'finanzas.pagos.errores.notaLarga',
    );
    expect(queFalta({ varia: true })).toBe('');
  });

  it('al cambiarlo conserva la pausa y el espacio', () => {
    const suyo = fijo('a', { enPausa: true, dar: 'diezmo', categoria: 'generosidad' });
    const contenido = contenidoDePago(formularioDeFijo(suyo, suyo.cuando), {
      comoSeLlama: '',
      hoy: HOY,
      habia: { fijo: suyo, mostrado: suyo.cuando },
    });
    expect(contenido).toMatchObject({ enPausa: true, dar: 'diezmo', cuando: suyo.cuando });
  });

  it('a partir de un gasto, empieza ese día; si es viejo, en la próxima', () => {
    const de = (dia: string) =>
      pagoDesdeMovimiento(
        movimiento('gasto', 40_000, dia, { descripcion: 'Gimnasio', categoria: 'salud' }),
        HOY,
      );
    expect(de('2026-08-10')).toMatchObject({
      de: 'pago',
      nombre: 'Gimnasio',
      valor: 40_000,
      categoria: 'salud',
    });
    expect(de('2026-08-10').cuando.primera).toBe('2026-08-10');
    expect(de('2026-03-20').cuando.primera).toBe('2026-08-20');
  });

  it('lo escrito es lo mismo en otra moneda', () => {
    // 45 dólares son 4500 centavos; 45 pesos chilenos, 45: no tienen centavos.
    expect(enOtraMoneda(4500, 'USD', 'CLP')).toBe(45);
    expect(enOtraMoneda(45, 'CLP', 'USD')).toBe(4500);
    expect(enOtraMoneda(null, 'USD', 'COP')).toBeNull();
  });
});
