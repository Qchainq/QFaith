// Encontrar el que hace falta entre cuarenta y dos.
import es from '@shared/i18n/locales/es.json';

import { planesDeLaCasa } from '../contenido/planesDeLaCasa';
import { COLECCIONES, MINUTOS, NIVELES } from '../models/guia';
import {
  BUSCO,
  elSiguiente,
  filtrarPlanes,
  hayCon,
  MOTIVOS,
  recomendarPlanes,
  SIN_FILTRO,
  TRATO_CON_LA_BIBLIA,
  type Respuestas,
} from '../use-cases/elegirPlan';

const PLANES = planesDeLaCasa('es');
const numeros = (planes: readonly { guia: { numero: number } }[]) =>
  planes.map(({ guia }) => guia.numero);

describe('los filtros', () => {
  it('sin ninguno están todos, y con varios se cumplen todos', () => {
    expect(filtrarPlanes(PLANES, SIN_FILTRO)).toHaveLength(PLANES.length);
    const cortos = filtrarPlanes(PLANES, { minutos: 5, nivel: 'principiante', para: 'padres' });
    expect(cortos.length).toBeGreaterThan(0);
    for (const { guia } of cortos) {
      expect(guia).toMatchObject({ minutos: 5, nivel: 'principiante' });
      expect(guia.para).toContain('padres');
    }
  });

  it('salen por temas, en el orden de la portada, y no por número', () => {
    const temas = filtrarPlanes(PLANES, SIN_FILTRO).map(({ guia }) => guia.coleccion);
    expect([...new Set(temas)]).toEqual([...COLECCIONES]);
    // Cada tema está junto: no vuelve a salir más abajo.
    expect(temas.filter((tema, puesto) => tema !== temas[puesto - 1])).toEqual([...COLECCIONES]);
  });

  it('se sabe antes de tocarlo si un filtro deja algo', () => {
    expect(hayCon(PLANES, SIN_FILTRO, { minutos: 30 })).toBe(true);
    expect(hayCon(PLANES, { ...SIN_FILTRO, minutos: 30 }, { para: 'padres' })).toBe(false);
    // Quitarlo siempre deja algo.
    expect(hayCon(PLANES, { minutos: 30, nivel: null, para: 'padres' }, { para: null })).toBe(true);
  });
});

describe('«Encuentra el tuyo»', () => {
  const pedir = (cambio: Partial<Respuestas> = {}) =>
    recomendarPlanes(PLANES, { minutos: 15, busco: 'orar', trato: 'empezando', ...cambio });

  it('conteste lo que conteste, salen tres, y el primero es de lo que busca', () => {
    for (const busco of BUSCO) {
      for (const minutos of MINUTOS) {
        for (const trato of TRATO_CON_LA_BIBLIA) {
          const vistos = pedir({ busco, minutos, trato });
          expect(vistos).toHaveLength(3);
          expect(new Set(vistos.map(({ plan }) => plan.id)).size).toBe(3);
          for (const { motivos } of vistos) expect(motivos[0]).toBe('busco');
        }
      }
    }
  });

  it('para aprender a orar, el de la vida de oración', () => {
    expect(pedir()[0]).toMatchObject({
      plan: { guia: { numero: 19 } },
      motivos: ['busco', 'tiempo', 'nivel'],
    });
  });

  it('a quien tiene cinco minutos no se le pone delante uno de quince', () => {
    const vistos = pedir({ minutos: 5, busco: 'servir' });
    expect(vistos[0]?.plan.guia.minutos).toBe(5);
    // Y si alguno no cabe, no se dice que quepa.
    for (const { plan, motivos } of pedir({ minutos: 5, busco: 'orar' })) {
      expect(motivos.includes('tiempo')).toBe(plan.guia.minutos <= 5);
    }
  });

  it('a quien la lee a menudo, y con tiempo, algo más hondo', () => {
    const [primero] = pedir({ minutos: 30, busco: 'conocerLaBiblia', trato: 'aMenudo' });
    expect(primero?.plan.guia.nivel).not.toBe('principiante');
  });

  it('cada respuesta y cada motivo tienen sus palabras', () => {
    const { busco, trato, minutos, motivos } = es.planes.encontrar;
    for (const cual of BUSCO) expect(busco[cual]).toBeTruthy();
    for (const cual of TRATO_CON_LA_BIBLIA) expect(trato[cual]).toBeTruthy();
    for (const cual of MINUTOS) expect(minutos[cual]).toBeTruthy();
    for (const cual of MOTIVOS) expect(motivos[cual]).toBeTruthy();
    for (const cual of NIVELES) expect(es.planes.niveles[cual]).toBeTruthy();
  });
});

describe('el que sigue a uno terminado', () => {
  it('es de lo mismo, y nunca uno que ya se hizo', () => {
    const siguiente = elSiguiente(PLANES, 3, new Set([3]));
    expect(siguiente?.guia.para).toContain('matrimonio');
    const otro = elSiguiente(PLANES, 3, new Set([3, siguiente?.guia.numero ?? 0]));
    expect(otro?.guia.numero).not.toBe(siguiente?.guia.numero);
  });

  it('va primero el elegido a mano, y hechos esos, el que más se parece', () => {
    const luego = PLANES.find(({ guia }) => guia.numero === 19)!.guia.luego;
    expect(elSiguiente(PLANES, 19, new Set([19]))?.guia.numero).toBe(luego[0]);
    const otro = elSiguiente(PLANES, 19, new Set([19, ...luego]));
    expect(otro?.guia.coleccion).toBe('transformacion');
    expect(luego).not.toContain(otro?.guia.numero);
  });

  it.each(PLANES.map(({ guia }) => [guia.numero, guia] as const))(
    'los de después del %i existen, no son él mismo ni de una fecha, y no se repiten',
    (numero, { luego }) => {
      expect(luego.length).toBeGreaterThan(0);
      expect(new Set(luego).size).toBe(luego.length);
      expect(luego).not.toContain(numero);
      for (const cual of luego) {
        const suyo = PLANES.find(({ guia }) => guia.numero === cual);
        expect(suyo?.guia.coleccion).toBeDefined();
        expect(suyo?.guia.coleccion).not.toBe('fechas');
      }
    },
  );

  it('los de una fecha no se proponen: nadie quiere el de Navidad en mayo', () => {
    const hechos = new Set(numeros(PLANES).filter((numero) => ![16, 17].includes(numero)));
    expect(elSiguiente(PLANES, 14, hechos)).toBeNull();
    // Y al terminar uno de ellos se propone otra cosa.
    expect(elSiguiente(PLANES, 17, new Set([17]))?.guia.coleccion).not.toBe('fechas');
  });

  it('de uno que no se conoce no se propone nada', () => {
    expect(elSiguiente(PLANES, 999, new Set())).toBeNull();
  });
});
