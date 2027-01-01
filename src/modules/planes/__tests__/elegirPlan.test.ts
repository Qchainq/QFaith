// Encontrar el que hace falta entre más de cincuenta.
import es from '@shared/i18n/locales/es.json';

import { planesDeLaCasa } from '../contenido/planesDeLaCasa';
import { COLECCIONES, MINUTOS, NIVELES } from '../models/guia';
import {
  AFINAR,
  BUSCO,
  elSiguiente,
  filtrarPlanes,
  hayCon,
  MOTIVOS,
  recomendarPlanes,
  seAfina,
  SIN_FILTRO,
  TRATO_CON_LA_BIBLIA,
  type Afinado,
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

  /** Todo lo que se puede contestar. */
  const TODAS: readonly Respuestas[] = BUSCO.flatMap((busco) => {
    const afinados: readonly (Afinado | undefined)[] = seAfina(busco) ? AFINAR[busco] : [undefined];
    return afinados.flatMap((afina) =>
      MINUTOS.flatMap((minutos) =>
        TRATO_CON_LA_BIBLIA.map((trato) => ({
          busco,
          minutos,
          trato,
          ...(afina === undefined ? {} : { afina }),
        })),
      ),
    );
  });

  it('conteste lo que conteste, salen tres, y entre ellos está lo que busca', () => {
    for (const respuestas of TODAS) {
      const vistos = recomendarPlanes(PLANES, respuestas);
      expect(vistos).toHaveLength(3);
      expect(new Set(vistos.map(({ plan }) => plan.id)).size).toBe(3);
      expect(vistos.some(({ motivos }) => motivos.includes('busco'))).toBe(true);
    }
  });

  it('el primero cabe en el tiempo que hay; si ha dicho qué vive, pide como mucho un poco más', () => {
    for (const respuestas of TODAS) {
      const vistos = recomendarPlanes(PLANES, respuestas);
      const suyos = vistos.filter(({ motivos }) => motivos.includes('busco'));
      const primero = vistos[0]?.plan.guia.minutos ?? 0;
      if (suyos.some(({ motivos }) => motivos.includes('tiempo'))) {
        const tope = MINUTOS[MINUTOS.indexOf(respuestas.minutos) + 1] ?? 30;
        expect(primero).toBeLessThanOrEqual(
          respuestas.afina === undefined ? respuestas.minutos : tope,
        );
      }
      // Y de cada uno se dice si cabe o si pide más, sin callarlo.
      for (const { plan, motivos } of vistos) {
        expect(motivos.includes('pideMas')).toBe(plan.guia.minutos > respuestas.minutos);
        expect(motivos.includes('tiempo')).toBe(plan.guia.minutos <= respuestas.minutos);
      }
    }
  });

  it('a cada etapa, lo suyo: a quien cría sin pareja no se le ofrece uno para matrimonios', () => {
    const vistos = pedir({ busco: 'etapa', afina: 'criarASolas', minutos: 10 });
    expect(numeros(vistos.map(({ plan }) => plan))[0]).toBe(51);
    for (const { plan } of vistos) expect(plan.guia.para).not.toContain('matrimonio');
    const primeroDe = (afina: Afinado, minutos: Respuestas['minutos'] = 10) =>
      pedir({ busco: 'etapa', afina, minutos })[0]?.plan.guia.numero;
    expect(primeroDe('noviazgo')).toBe(43);
    expect(primeroDe('recienCasados')).toBe(32);
    expect(primeroDe('anosMaduros')).toBe(30);
  });

  it('y a quien está pasando algo, lo que tiene que ver con ello', () => {
    const primeroDe = (afina: Afinado) =>
      // También con cinco minutos: el suyo va antes que otro más corto.
      pedir({ busco: 'momentoDificil', afina, minutos: 5 })[0]?.plan.guia.numero;
    expect(primeroDe('duelo')).toBe(31);
    expect(primeroDe('separacion')).toBe(52);
    expect(primeroDe('perdonar')).toBe(2);
    expect(primeroDe('ansiedad')).toBe(1);
  });

  it('los que ya conoce van detrás: busca uno nuevo', () => {
    const [primero] = pedir();
    const otra = recomendarPlanes(
      PLANES,
      { minutos: 15, busco: 'orar', trato: 'empezando' },
      new Set([primero?.plan.id ?? '']),
    );
    expect(otra).toHaveLength(3);
    expect(otra[0]?.plan.id).not.toBe(primero?.plan.id);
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
  });

  it('a quien la lee a menudo, y con tiempo, algo más hondo', () => {
    const [primero] = pedir({ minutos: 30, busco: 'conocerLaBiblia', trato: 'aMenudo' });
    expect(primero?.plan.guia.nivel).not.toBe('principiante');
  });

  it('cada respuesta y cada motivo tienen sus palabras', () => {
    const { busco, afina, trato, minutos, motivos } = es.planes.encontrar;
    for (const cual of BUSCO) expect(busco[cual]).toBeTruthy();
    for (const cual of Object.values(AFINAR).flat()) expect(afina[cual]).toBeTruthy();
    for (const cual of TRATO_CON_LA_BIBLIA) expect(trato[cual]).toBeTruthy();
    for (const cual of MINUTOS) expect(minutos[cual]).toBeTruthy();
    for (const cual of MOTIVOS) {
      expect(cual === 'pideMas' ? motivos.pideMas_other : motivos[cual]).toBeTruthy();
    }
    for (const cual of NIVELES) {
      expect(es.planes.niveles[cual]).toBeTruthy();
      expect(es.planes.nivelesDetalle[cual]).toBeTruthy();
    }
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
