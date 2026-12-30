// Cuánto lleva cada clase de meta.
import type { Hecho } from '@modules/progreso/models/progreso';

import type { ContenidoMeta } from '../models/meta';
import {
  contarAvance,
  contarMeta,
  porAnotar,
  repartirMetas,
  sePuedeApuntar,
  type LoQueHayHecho,
  type PlanQueSeSigue,
} from '../use-cases/avance';
import { contenidoDeMeta, HOY, loQueHay, marcasDe, metaDePrueba } from './metaDePrueba';

const AYER = '2026-08-14';
const HACE_SEIS = '2026-08-09';
const HACE_SIETE = '2026-08-08';
const HACE_VEINTINUEVE = '2026-07-17';
const HACE_TREINTA = '2026-07-16';

const hecho = (que: Hecho['que'], dia: string, id = 'x', parteDe?: string): Hecho => ({
  que,
  dia,
  cuando: `${dia}T10:00:00.000Z`,
  de: { tipo: 'habits', id },
  ...(parteDe === undefined ? {} : { parteDe }),
});
const avance = (meta: Partial<ContenidoMeta>, hay: Partial<LoQueHayHecho> = {}) =>
  contarAvance(contenidoDeMeta(meta), loQueHay(hay));

describe('las que se cuentan solas', () => {
  it('leer: días distintos, los de un plan y los capítulos marcados', () => {
    expect(
      avance(
        { clase: 'leer', cuanto: 4 },
        {
          hechos: [
            hecho('lecturas', HOY),
            hecho('lecturas', HOY),
            hecho('lecturas', HACE_SEIS),
            hecho('lecturas', HACE_SIETE),
            hecho('diario', AYER),
          ],
          capitulos: [HOY, AYER],
        },
      ),
    ).toEqual({
      hecho: 3,
      cuanto: 4,
      unidad: 'dias',
      llego: false,
      dias: [HACE_SEIS, AYER, HOY],
      hoy: true,
    });
  });

  it('un hábito: solo el suyo', () => {
    const hechos = [
      hecho('habitos', AYER, 'h1'),
      hecho('habitos', HACE_SEIS, 'h1'),
      hecho('habitos', HOY, 'h2'),
    ];
    const meta = { clase: 'habito', de: { tipo: 'habits', id: 'h1' }, cuanto: 2 } as const;
    expect(avance(meta, { hechos })).toMatchObject({ hecho: 2, llego: true, hoy: false });
  });

  it('el diario, al mes: entra el primer día y no el de antes', () => {
    const hechos = [hecho('diario', HACE_VEINTINUEVE), hecho('diario', HACE_TREINTA)];
    const meta = { clase: 'diario', ventana: 'mes', cuanto: 8 } as const;
    expect(avance(meta, { hechos })).toMatchObject({ hecho: 1, dias: [HACE_VEINTINUEVE] });
  });

  it('acompañar: cada cita que pasó y cada una apuntada a mano, aunque sean del mismo día', () => {
    const meta = { clase: 'personas', cuanto: 2, marcas: marcasDe(HOY, HACE_SIETE) } as const;
    expect(avance(meta, { encuentros: [HOY, AYER] })).toMatchObject({
      hecho: 3,
      unidad: 'encuentros',
      llego: true,
      dias: [AYER, HOY],
    });
  });
});

describe('las que se apuntan a mano', () => {
  it('por semana: dos veces el mismo día es un día', () => {
    expect(avance({ marcas: marcasDe(HOY, HOY, AYER, HACE_SIETE) })).toMatchObject({
      hecho: 2,
      unidad: 'dias',
    });
  });

  it('hasta un total: cada una cuenta, sean de cuando sean', () => {
    const meta = { ventana: 'total', cuanto: 3, marcas: marcasDe('2025-01-01', HOY, HOY) } as const;
    expect(avance(meta)).toMatchObject({ hecho: 3, unidad: 'veces', llego: true });
  });

  it('un día que aquí todavía no ha llegado, espera a que llegue', () => {
    expect(avance({ marcas: marcasDe('2026-08-16') })).toMatchObject({ hecho: 0, dias: [] });
  });
});

describe('las de algo que está en otro módulo', () => {
  const dePlan = {
    clase: 'plan',
    ventana: 'total',
    cuanto: 21,
    titulo: 'Los salmos',
    de: { tipo: 'user_reading_plans', id: 'i1' },
  } as const;
  const plan = (cambio: Partial<PlanQueSeSigue> = {}): PlanQueSeSigue => ({
    id: 'i1',
    nombre: null,
    leidas: 9,
    lecturas: null,
    terminadoEn: null,
    ...cambio,
  });

  it('uno del catálogo: con el nombre y lo que duraba al elegirlo', () => {
    const hechos = [hecho('lecturas', AYER, 'x', 'i1'), hecho('lecturas', HOY, 'x', 'i2')];
    const contada = contarMeta(metaDePrueba(dePlan), loQueHay({ planes: [plan()], hechos }));
    expect(contada).toMatchObject({
      nombre: 'Los salmos',
      avance: { hecho: 9, cuanto: 21, unidad: 'lecturas', llego: false, dias: [AYER], hoy: false },
      estado: 'enMarcha',
      sinOrigen: false,
    });
  });

  it('uno hecho a medida: con lo que tenga ahora, que se ha podido cambiar', () => {
    const planes = [plan({ nombre: 'Mateo en marzo', lecturas: 28 })];
    expect(contarMeta(metaDePrueba(dePlan), loQueHay({ planes }))).toMatchObject({
      nombre: 'Mateo en marzo',
      avance: { hecho: 9, cuanto: 28 },
    });
  });

  it('nunca dice más lecturas de las que tiene', () => {
    expect(avance(dePlan, { planes: [plan({ leidas: 40 })] })).toMatchObject({
      hecho: 21,
      llego: false,
    });
  });

  it('terminado es terminado, y cumple la meta ese día', () => {
    const planes = [plan({ terminadoEn: `${AYER}T18:00:00.000Z` })];
    const hay = loQueHay({ planes });
    expect(contarMeta(metaDePrueba(dePlan), hay)).toMatchObject({
      avance: { hecho: 21, cuanto: 21, llego: true },
      estado: 'cumplida',
      cumplidaEl: AYER,
      sePuedeRetomar: false,
    });
    expect(porAnotar(repartirMetas([metaDePrueba(dePlan)], hay))).toEqual([
      { id: 'm1', dia: AYER },
    ]);
  });

  it('si el plan ya no está, se dice; y si se había cumplido, cumplida se queda', () => {
    expect(contarMeta(metaDePrueba(dePlan), loQueHay())).toMatchObject({
      sinOrigen: true,
      nombre: 'Los salmos',
      avance: { hecho: 0, cuanto: 21, llego: false },
    });
    expect(
      contarMeta(metaDePrueba({ ...dePlan, cumplida: AYER }), loQueHay()).avance,
    ).toMatchObject({ hecho: 21, llego: true });
  });

  const dePredicacion = {
    clase: 'predicacion',
    ventana: 'total',
    cuanto: 6,
    titulo: 'El buen pastor',
    de: { tipo: 'teachings', id: 'p1' },
  } as const;
  const predicacion = (hechos: number, pasos: number, fecha: string | null = null) => ({
    id: 'p1',
    titulo: 'El buen pastor, otra vez',
    fecha,
    pasos: Array.from({ length: pasos }, (_, i) => ({ hecho: i < hechos })),
  });

  it('una predicación: sus pasos y su día, los de ahora', () => {
    const predicaciones = [predicacion(3, 7, '2026-08-23')];
    expect(contarMeta(metaDePrueba(dePredicacion), loQueHay({ predicaciones }))).toMatchObject({
      nombre: 'El buen pastor, otra vez',
      avance: { hecho: 3, cuanto: 7, unidad: 'pasos', dias: [] },
      hasta: '2026-08-23',
      pasoSuDia: false,
    });
  });

  it('con todos los pasos hechos, hoy se cumple; sin pasos, no', () => {
    const contada = (hechos: number, pasos: number) =>
      contarMeta(
        metaDePrueba(dePredicacion),
        loQueHay({ predicaciones: [predicacion(hechos, pasos)] }),
      );
    expect(contada(7, 7).cumplidaEl).toBe(HOY);
    expect(contada(0, 0)).toMatchObject({ estado: 'enMarcha', avance: { cuanto: 0 } });
  });

  it('un hábito que cambió de nombre, con el de ahora; y el que ya no está, con el que tenía', () => {
    const meta = metaDePrueba({
      clase: 'habito',
      titulo: 'Orar',
      de: { tipo: 'habits', id: 'h1' },
    });
    const habitos = [{ id: 'h1', titulo: 'Orar temprano' }];
    expect(contarMeta(meta, loQueHay({ habitos }))).toMatchObject({
      nombre: 'Orar temprano',
      sinOrigen: false,
    });
    expect(contarMeta(meta, loQueHay())).toMatchObject({ nombre: 'Orar', sinOrigen: true });
  });
});

describe('cómo está cada una', () => {
  it('una de cada semana no se cumple nunca sola: la siguiente se sigue contando', () => {
    const contada = contarMeta(
      metaDePrueba({ cuanto: 1, marcas: marcasDe(HOY, AYER) }),
      loQueHay(),
    );
    expect(contada).toMatchObject({
      estado: 'enMarcha',
      cumplidaEl: null,
      avance: { hecho: 2, llego: true },
    });
  });

  it('hasta un total, el día en que se apuntó la que faltaba', () => {
    const meta = metaDePrueba({
      ventana: 'total',
      cuanto: 2,
      marcas: marcasDe(HOY, HACE_SEIS, AYER),
    });
    expect(contarMeta(meta, loQueHay())).toMatchObject({
      estado: 'cumplida',
      cumplidaEl: AYER,
      sePuedeRetomar: false,
    });
  });

  it('pasado su día deja de salir en Inicio, y va detrás; no es un fallo', () => {
    const pasada = metaDePrueba({ id: 'pasada', ventana: 'total', hasta: AYER });
    const otra = metaDePrueba({ id: 'otra', creadoEn: '2026-08-02T10:00:00.000Z' });
    const { enMarcha, enInicio } = repartirMetas([pasada, otra], loQueHay());
    expect(enMarcha.map(({ meta }) => meta.id)).toEqual(['otra', 'pasada']);
    expect(enInicio.map(({ meta }) => meta.id)).toEqual(['otra']);
    // El mismo día todavía está a tiempo.
    const deHoy = metaDePrueba({ ventana: 'total', hasta: HOY });
    expect(contarMeta(deHoy, loQueHay()).pasoSuDia).toBe(false);
  });

  it('en Inicio, las tres primeras que se pusieron, sin las que han perdido lo suyo', () => {
    const metas = ['d', 'c', 'b', 'a'].map((id, i) =>
      metaDePrueba({ id, creadoEn: `2026-08-0${9 - i}T10:00:00.000Z` }),
    );
    const sinLoSuyo = metaDePrueba({
      id: 'z',
      clase: 'habito',
      de: { tipo: 'habits', id: 'no está' },
      creadoEn: '2026-07-01T10:00:00.000Z',
    });
    const { enInicio, enMarcha } = repartirMetas([...metas, sinLoSuyo], loQueHay());
    expect(enInicio.map(({ meta }) => meta.id)).toEqual(['a', 'b', 'c']);
    expect(enMarcha).toHaveLength(5);
  });

  it('en pausa y cumplidas, con lo último primero', () => {
    const { enPausa, cumplidas } = repartirMetas(
      [
        metaDePrueba({ id: 'p1', pausada: HACE_SIETE }),
        metaDePrueba({ id: 'p2', pausada: AYER }),
        metaDePrueba({ id: 'c1', cumplida: HACE_SIETE }),
        // Cumplida manda sobre en pausa: puede llegar así de juntar dos teléfonos.
        metaDePrueba({ id: 'c2', cumplida: AYER, pausada: HACE_SIETE }),
      ],
      loQueHay(),
    );
    expect(enPausa.map(({ meta }) => meta.id)).toEqual(['p2', 'p1']);
    expect(cumplidas.map(({ meta }) => meta.id)).toEqual(['c2', 'c1']);
    // Las que ya lo llevan escrito no se vuelven a anotar.
    expect(porAnotar({ enMarcha: [], enPausa, cumplidas, enInicio: [] })).toEqual([]);
    expect([...enPausa, ...cumplidas].every(({ sePuedeRetomar }) => sePuedeRetomar)).toBe(true);
  });
});

describe('cuándo se puede apuntar', () => {
  const puede = (cambio: Parameters<typeof metaDePrueba>[0]) =>
    sePuedeApuntar(contarMeta(metaDePrueba(cambio), loQueHay()));

  it('las de días, una vez al día; las demás, las que se quiera', () => {
    expect(puede({})).toBe(true);
    expect(puede({ marcas: marcasDe(HOY) })).toBe(false);
    expect(puede({ clase: 'personas', marcas: marcasDe(HOY) })).toBe(true);
    expect(puede({ ventana: 'total', cuanto: 9, marcas: marcasDe(HOY) })).toBe(true);
  });

  it('ni las que se cuentan solas, ni las que no están en marcha', () => {
    expect(puede({ clase: 'leer' })).toBe(false);
    expect(puede({ pausada: AYER })).toBe(false);
    expect(puede({ cumplida: AYER })).toBe(false);
  });
});
