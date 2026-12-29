// Qué días cae lo que se repite. Se comprueba también contra la cuenta lenta, día a día:
// un martes de menos no lo nota nadie hasta que falta a la reunión.
import { diaDeLaSemanaDe, mesDe, moverDia, ultimoDiaDe } from '@shared/i18n/calendario';
import type { Repeticion } from '@shared/services/contenido/agenda';

import {
  caeEn,
  diasEnQueCae,
  diasEntre,
  ordenDe,
  proximasVeces,
  proximaVez,
} from '../models/repeticion';

const REGLA: Repeticion = { cada: 'dia', intervalo: 1, dias: [], orden: null, hasta: null };
const serie = (
  fecha: string | null,
  regla: Partial<Repeticion> | null,
  saltadas: string[] = [],
) => ({
  fecha,
  repeticion: regla === null ? null : { ...REGLA, ...regla },
  saltadas,
});

describe('lo que no se repite', () => {
  it('cae su día y ninguno más', () => {
    expect(diasEnQueCae(serie('2026-12-29', null), '2026-12-01', '2027-12-31')).toEqual([
      '2026-12-29',
    ]);
    expect(diasEnQueCae(serie('2026-12-29', null), '2026-12-30', '2027-12-31')).toEqual([]);
    expect(diasEnQueCae(serie('2026-12-29', null), '2026-12-01', '2026-12-28')).toEqual([]);
  });

  it('sin día, ninguno', () => {
    expect(diasEnQueCae(serie(null, null), '2026-01-01', '2026-12-31')).toEqual([]);
    expect(proximaVez(serie(null, null), '2026-01-01')).toBeNull();
  });
});

describe('cada semana', () => {
  it('sin elegir días, el de la primera vez', () => {
    expect(proximasVeces(serie('2026-12-29', { cada: 'semana' }), '2026-12-29', 3)).toEqual([
      '2026-12-29',
      '2027-01-05',
      '2027-01-12',
    ]);
  });

  it('con varios días, en orden y sin los de antes de empezar', () => {
    // El 30 es miércoles: el lunes de esa semana ya había pasado.
    expect(
      proximasVeces(serie('2026-12-30', { cada: 'semana', dias: [5, 1, 3] }), '2026-01-01', 5),
    ).toEqual(['2026-12-30', '2027-01-01', '2027-01-04', '2027-01-06', '2027-01-08']);
  });

  it('una sí y otra no, se cuenta por semanas y no por días', () => {
    expect(
      proximasVeces(
        serie('2026-12-29', { cada: 'semana', intervalo: 2, dias: [2, 7] }),
        '2026-12-29',
        4,
      ),
    ).toEqual(['2026-12-29', '2027-01-03', '2027-01-12', '2027-01-17']);
  });
});

describe('cada mes', () => {
  it('el mismo número, o el último del mes si no lo hay', () => {
    expect(proximasVeces(serie('2026-12-31', { cada: 'mes' }), '2026-12-31', 5)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
  });

  it('el primer domingo', () => {
    expect(proximasVeces(serie('2027-01-03', { cada: 'mes', orden: 1 }), '2027-01-01', 4)).toEqual([
      '2027-01-03',
      '2027-02-07',
      '2027-03-07',
      '2027-04-04',
    ]);
  });

  it('el último viernes, tenga el mes cuatro o cinco', () => {
    expect(proximasVeces(serie('2027-01-29', { cada: 'mes', orden: 5 }), '2027-01-01', 4)).toEqual([
      '2027-01-29',
      '2027-02-26',
      '2027-03-26',
      '2027-04-30',
    ]);
  });

  it('sabe qué orden es el de un día', () => {
    expect(
      ['2027-01-01', '2027-01-07', '2027-01-08', '2027-01-28', '2027-01-29'].map(ordenDe),
    ).toEqual([1, 1, 2, 4, 5]);
  });
});

it('cada año: el 29 de febrero, donde no lo hay, es el 28', () => {
  expect(proximasVeces(serie('2028-02-29', { cada: 'ano' }), '2028-01-01', 5)).toEqual([
    '2028-02-29',
    '2029-02-28',
    '2030-02-28',
    '2031-02-28',
    '2032-02-29',
  ]);
});

describe('las excepciones y el final', () => {
  it('no cae en los días quitados', () => {
    const cadaDia = serie('2026-12-29', {}, ['2026-12-30']);
    expect(proximasVeces(cadaDia, '2026-12-29', 2)).toEqual(['2026-12-29', '2026-12-31']);
    expect(caeEn(cadaDia, '2026-12-30')).toBe(false);
    expect(caeEn(cadaDia, '2026-12-31')).toBe(true);
  });

  it('el último día cuenta, y después no hay más', () => {
    const acaba = serie('2026-12-29', { hasta: '2026-12-31' });
    expect(diasEnQueCae(acaba, '2026-12-01', '2027-06-01')).toHaveLength(3);
    expect(proximaVez(acaba, '2027-01-01')).toBeNull();
  });

  it('pedir ninguna vez no da ninguna', () => {
    expect(proximasVeces(serie('2026-12-29', {}), '2026-12-29', 0)).toEqual([]);
  });
});

describe('sale lo mismo que contando día a día', () => {
  /** La regla, preguntada de cada día por separado. Lenta y sin atajos. */
  function toca(fecha: string, { cada, intervalo, dias, orden, hasta }: Repeticion, dia: string) {
    if (dia < fecha || (hasta !== null && dia > hasta)) return false;
    const [uno, otro] = [mesDe(fecha), mesDe(dia)];
    const meses = (otro.ano - uno.ano) * 12 + otro.mes - uno.mes;
    const ultimo = ultimoDiaDe(otro).slice(8);
    const mismoNumero = dia.slice(8) === (fecha.slice(8) > ultimo ? ultimo : fecha.slice(8));
    switch (cada) {
      case 'dia':
        return diasEntre(fecha, dia) % intervalo === 0;
      case 'semana': {
        const lunes = (cual: string) => moverDia(cual, 1 - diaDeLaSemanaDe(cual));
        const cuales = dias.length === 0 ? [diaDeLaSemanaDe(fecha)] : dias;
        return (
          cuales.includes(diaDeLaSemanaDe(dia)) &&
          (diasEntre(lunes(fecha), lunes(dia)) / 7) % intervalo === 0
        );
      }
      case 'mes':
        if (meses % intervalo !== 0) return false;
        if (orden === null) return mismoNumero;
        return (
          diaDeLaSemanaDe(dia) === diaDeLaSemanaDe(fecha) &&
          (orden === 5 ? moverDia(dia, 7).slice(0, 7) !== dia.slice(0, 7) : ordenDe(dia) === orden)
        );
      case 'ano':
        return uno.mes === otro.mes && meses % (12 * intervalo) === 0 && mismoNumero;
    }
  }

  const reglas: readonly Partial<Repeticion>[] = [
    { cada: 'dia' },
    { cada: 'dia', intervalo: 10 },
    { cada: 'semana' },
    { cada: 'semana', dias: [1, 2, 3, 4, 5] },
    { cada: 'semana', intervalo: 3, dias: [6, 7] },
    { cada: 'mes' },
    { cada: 'mes', intervalo: 5 },
    { cada: 'mes', orden: 2 },
    { cada: 'mes', orden: 5, intervalo: 2 },
    { cada: 'ano' },
    { cada: 'ano', intervalo: 2 },
  ];

  it.each(reglas)('%j', (regla) => {
    for (const fecha of ['2026-12-31', '2028-02-29', '2027-03-28']) {
      for (const hasta of [null, '2029-07-04']) {
        const entera = { ...REGLA, ...regla, hasta };
        // A mitad de la serie, que es donde se salta de vuelta en vuelta.
        const [desde, fin] = ['2027-10-15', '2030-03-15'];
        const esperados: string[] = [];
        for (let dia = desde; dia <= fin; dia = moverDia(dia, 1)) {
          if (toca(fecha, entera, dia)) esperados.push(dia);
        }
        expect(diasEnQueCae({ fecha, repeticion: entera, saltadas: [] }, desde, fin)).toEqual(
          esperados,
        );
      }
    }
  });
});
