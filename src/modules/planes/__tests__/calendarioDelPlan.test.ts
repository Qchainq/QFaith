// Qué día toca cada lectura.
//
// Lo que más importa no es que salga una fecha, sino cuál no sale nunca: ninguna de antes de
// hoy. Dejar un plan un mes mueve el final un mes, y nada más (invariante 12).
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';

import {
  calendarioDelPlan,
  contarDiasDeLectura,
  cuandoTermina,
  finDelPlazo,
  primerDiaDeLectura,
  tocaLeer,
  type Plazo,
} from '../models/calendarioDelPlan';
import { TODOS_LOS_DIAS } from '../models/planPropio';
import { azarCon } from './planesDePrueba';

const DE_LUNES_A_VIERNES = [1, 2, 3, 4, 5];
/** Un miércoles. */
const HOY = '2026-12-30';

const base = { dias: TODOS_LOS_DIAS, hoy: HOY, leidoHoy: false };

describe('qué día toca cada una', () => {
  it('la que toca cae hoy, y las demás, una cada día', () => {
    expect(calendarioDelPlan({ ...base, pendientes: [4, 5, 6] })).toEqual([
      { numero: 4, dia: '2026-12-30' },
      { numero: 5, dia: '2026-12-31' },
      { numero: 6, dia: '2027-01-01' },
    ]);
  });

  it('si hoy ya se ha leído, la siguiente es mañana', () => {
    expect(calendarioDelPlan({ ...base, leidoHoy: true, pendientes: [5] })).toEqual([
      { numero: 5, dia: '2026-12-31' },
    ]);
  });

  it('solo en los días en que se lee', () => {
    const dias = calendarioDelPlan({
      ...base,
      dias: DE_LUNES_A_VIERNES,
      pendientes: [1, 2, 3, 4],
    }).map(({ dia }) => dia);
    // Miércoles, jueves, viernes, y el lunes.
    expect(dias).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-04']);
  });

  it('en un día en que no se lee, la que toca es para el siguiente', () => {
    expect(calendarioDelPlan({ ...base, dias: [7], pendientes: [1, 2] })).toEqual([
      { numero: 1, dia: '2027-01-03' },
      { numero: 2, dia: '2027-01-10' },
    ]);
  });

  it('si todavía no ha empezado, desde el día en que empieza', () => {
    const plan = { ...base, pendientes: [1], empieza: '2027-01-11' };
    expect(calendarioDelPlan(plan)[0]?.dia).toBe('2027-01-11');
    // Y cuando ya pasó, da igual cuándo fuera: se cuenta desde hoy.
    expect(calendarioDelPlan({ ...plan, empieza: '2020-01-01' })[0]?.dia).toBe(HOY);
  });

  it('los descansos del grupo se saltan enteros', () => {
    const descansos = [{ desde: '2026-12-31', hasta: '2027-01-06' }];
    expect(calendarioDelPlan({ ...base, descansos, pendientes: [1, 2] })).toEqual([
      { numero: 1, dia: '2026-12-30' },
      { numero: 2, dia: '2027-01-07' },
    ]);
  });

  it('sin nada que leer no hay fechas ni final', () => {
    expect(calendarioDelPlan({ ...base, pendientes: [] })).toEqual([]);
    expect(cuandoTermina([])).toBeNull();
  });

  it('dejarlo dos semanas mueve el final dos semanas, y nada más', () => {
    const pendientes = [10, 11, 12, 13];
    const termina = (hoy: string) =>
      cuandoTermina(calendarioDelPlan({ ...base, hoy, pendientes })) ?? '';
    expect(termina(moverDia(HOY, 14))).toBe(moverDia(termina(HOY), 14));
  });

  it('el cambio de hora no se come ni repite un día', () => {
    // En marzo y en octubre hay un día de 23 horas y otro de 25.
    for (const hoy of ['2027-03-25', '2027-10-28']) {
      const dias = calendarioDelPlan({ ...base, hoy, pendientes: [1, 2, 3, 4, 5, 6] }).map(
        ({ dia }) => dia,
      );
      expect(dias).toEqual(Array.from({ length: 6 }, (_, i) => moverDia(hoy, i)));
    }
  });
});

describe('invariantes, con trescientos planes al azar', () => {
  it('ninguna antes de hoy, una por día, en orden y solo cuando se lee', () => {
    const azar = azarCon(311);
    for (let i = 0; i < 300; i += 1) {
      const hoy = moverDia(HOY, azar.entero(0, 3000));
      const descansaDesde = moverDia(hoy, azar.entero(-20, 60));
      const plan = {
        dias: azar.algunas(TODOS_LOS_DIAS),
        hoy,
        leidoHoy: azar.deEntre([true, false]),
        empieza: azar.deEntre([null, moverDia(hoy, azar.entero(-90, 90))]),
        descansos: azar.deEntre([
          [],
          [{ desde: descansaDesde, hasta: moverDia(descansaDesde, azar.entero(0, 20)) }],
        ]),
        pendientes: Array.from({ length: azar.entero(1, 80) }, (_, n) => n + 5),
      };
      const calendario = calendarioDelPlan(plan);
      expect(calendario.map(({ numero }) => numero)).toEqual(plan.pendientes);

      const primero = [plan.leidoHoy ? moverDia(hoy, 1) : hoy, plan.empieza ?? ''].sort()[1] ?? '';
      let anterior = moverDia(primero, -1);
      for (const { dia } of calendario) {
        expect(dia > anterior).toBe(true);
        expect(plan.dias).toContain(diaDeLaSemanaDe(dia));
        expect(tocaLeer(dia, plan)).toBe(true);
        // Y no se deja pasar ninguno en que se pudiera leer.
        expect(contarDiasDeLectura(moverDia(anterior, 1), dia, plan)).toBe(1);
        anterior = dia;
      }
    }
  });
});

describe('los plazos', () => {
  const fin = (plazo: Plazo, empieza = HOY) => finDelPlazo(empieza, plazo);

  it('el último día cuenta: un año desde el 30 de diciembre acaba el 29', () => {
    expect(fin({ clase: 'anos', cuantos: 1 })).toBe('2027-12-29');
    expect(fin({ clase: 'meses', cuantos: 6 })).toBe('2027-06-29');
    expect(fin({ clase: 'semanas', cuantos: 1 })).toBe('2027-01-05');
    expect(fin({ clase: 'dias', cuantos: 1 })).toBe(HOY);
    expect(fin({ clase: 'hasta', dia: '2027-04-04' })).toBe('2027-04-04');
  });

  it('un mes desde el 31 acaba en el último que tenga el siguiente', () => {
    expect(fin({ clase: 'meses', cuantos: 1 }, '2027-01-31')).toBe('2027-02-27');
    expect(fin({ clase: 'anos', cuantos: 1 }, '2028-02-29')).toBe('2029-02-27');
  });

  it('un ritmo no tiene final hasta que se reparte', () => {
    expect(fin({ clase: 'alDia', capitulos: 3 })).toBeNull();
  });

  it('se cuentan los días en que se lee, con los dos extremos', () => {
    const cuantos = (dias: readonly number[]) =>
      contarDiasDeLectura('2027-01-01', '2027-12-31', { dias });
    expect(cuantos(TODOS_LOS_DIAS)).toBe(365);
    expect(cuantos(DE_LUNES_A_VIERNES)).toBe(261);
    expect(contarDiasDeLectura('2027-01-02', '2027-01-01', { dias: TODOS_LOS_DIAS })).toBe(0);
  });

  it('un descanso que no se acaba, o ningún día elegido, no cuelga nada', () => {
    const sinFin = { dias: TODOS_LOS_DIAS, descansos: [{ desde: HOY, hasta: '2099-12-31' }] };
    expect(primerDiaDeLectura(HOY, sinFin)).toBe(HOY);
    expect(primerDiaDeLectura(HOY, { dias: [] })).toBe(HOY);
  });
});
